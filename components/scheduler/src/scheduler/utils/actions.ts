import { RefObject } from 'react';
import { CSS_CLASSES } from '../common/constants';
import { DateService, MINUTES_PER_DAY, MINUTES_PER_HOUR } from '../services/DateService';
import { EVENT_GAP, EventService, SLOT_ROW_HEIGHT } from '../services/EventService';
import { SchedulerEventClickEvent, EventModel, TimeScaleProps, SchedulerScrollToProps, SchedulerCellDetails } from '../types/scheduler-types';
import { GridPosition, RememberedCell, TimelineProcessedEvent, VerticalVirtualRegistry } from '../types/internal-interface';
import { ScrollToMode } from '../types/enums';
import { CloneBase } from './clone-manager';
import { VERTICAL_SCROLL_SYNC_EVENT } from '../virtualization/useVerticalViewScrollbars';
import { addClass, isNullOrUndefined, removeClass } from '@syncfusion/react-base';

type EventVisibilityBounds = {
    isOverflowLeft: boolean; isOverflowRight: boolean; visibleStart: number; visibleEnd: number; isVisibleOnDate: boolean;
};

/**
 * Converts an hour string to minutes after midnight.
 *
 * @param {string} [hour] Hour string to convert.
 * @returns {number} Minutes after midnight.
 *
 * @private
 */
export function parseHourStringToMinutes(hour?: string): number {
    if (!hour) { return 0; }
    const [h, m]: number[] = hour.split(':').map(Number);
    return (h || 0) * MINUTES_PER_HOUR + (m || 0);
}

const selectedCellMemory: WeakMap<HTMLElement, RememberedCell> = new WeakMap<HTMLElement, RememberedCell>();

const isGridCell: (element: HTMLElement) => boolean = (element: HTMLElement): boolean =>
    element.classList.contains(CSS_CLASSES.WORK_CELLS) && element.hasAttribute('data-date') && element.hasAttribute('data-group-index');

/**
 * Remembers the selected work cell of a Scheduler, or forgets the selection when the target is not a work cell.
 *
 * @private
 * @param {HTMLElement} root The `.sf-scheduler` element.
 * @param {HTMLElement} target The element that was just selected and focused.
 * @returns {void}
 */
const rememberSelectedCell: (root: HTMLElement, target: HTMLElement) => void = (root: HTMLElement, target: HTMLElement): void => {
    if (!isGridCell(target)) {
        selectedCellMemory.delete(root);
        return;
    }
    const colIndex: number = parseInt(target.getAttribute('aria-colindex') ?? '', 10);
    const rows: NodeListOf<Element> = root.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
    const rowElement: Element | null = target.closest(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
    // A windowed row carries its logical position; otherwise every row is mounted and the DOM index is the position.
    const rowIndex: number = parseInt(rowElement?.getAttribute('data-group-index') ?? '', 10) + 1;
    selectedCellMemory.set(root, {
        date: target.getAttribute('data-date') as string,
        groupIndex: target.getAttribute('data-group-index') as string,
        row: Number.isFinite(rowIndex) ? rowIndex - 1 : Array.prototype.indexOf.call(rows, rowElement),
        column: Number.isFinite(colIndex) ? colIndex - 1 : -1,
        hadFocus: true,
        parked: false
    });
};

/**
 * Returns the remembered selection of a Scheduler.
 *
 * @private
 * @param {HTMLElement} root The `.sf-scheduler` element.
 * @returns {RememberedCell | undefined} The remembered cell, if any.
 */
export const getRememberedCell: (root: HTMLElement) => RememberedCell | undefined = (root: HTMLElement): RememberedCell | undefined =>
    selectedCellMemory.get(root);

/**
 * Finds the mounted work cell that matches a remembered identity.
 *
 * @private
 * @param {HTMLElement} root The `.sf-scheduler` element.
 * @param {RememberedCell} cell The remembered identity.
 * @returns {HTMLElement | null} The mounted cell, or `null` when its column is not mounted.
 */
export const findRememberedCell: (root: HTMLElement, cell: RememberedCell) => HTMLElement | null = (
    root: HTMLElement, cell: RememberedCell
): HTMLElement | null => {
    const cells: NodeListOf<HTMLElement> = root.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}[data-date]`);
    for (let index: number = 0; index < cells.length; index++) {
        const candidate: HTMLElement = cells.item(index);
        if (candidate.getAttribute('data-date') === cell.date && candidate.getAttribute('data-group-index') === cell.groupIndex) {
            return candidate;
        }
    }
    return null;
};

/**
 * Whether an element is the remembered cell.
 *
 * @private
 * @param {HTMLElement} element The element to test.
 * @param {RememberedCell} cell The remembered identity.
 * @returns {boolean} `true` when the element has the remembered date and group index.
 */
export const isRememberedCell: (element: HTMLElement, cell: RememberedCell) => boolean = (
    element: HTMLElement, cell: RememberedCell
): boolean => isGridCell(element) && element.getAttribute('data-date') === cell.date &&
    element.getAttribute('data-group-index') === cell.groupIndex;

// Removes the selected-cell class and tab stop from the previously selected cell of the Scheduler.
const clearSelectedCell: (scheduler: HTMLElement | null) => void = (scheduler: HTMLElement | null): void => {
    const oldElement: HTMLElement | null = scheduler?.querySelector('.' + CSS_CLASSES.SELECTED_CELL) ?? null;
    if (oldElement) {
        oldElement.classList.remove(CSS_CLASSES.SELECTED_CELL);
        oldElement.removeAttribute('tabindex');
    }
};

// Ensures only one cell is selected at any time per Scheduler instance.
// `preventScroll` selects a cell that may be outside the viewport without scrolling it into view.
export const clearAndSelect: (target: HTMLElement, preventScroll?: boolean) => void =
(target: HTMLElement, preventScroll?: boolean): void => {
    const scheduler: HTMLElement = target.closest('.sf-scheduler');
    clearSelectedCell(scheduler);
    target.classList.add(CSS_CLASSES.SELECTED_CELL);
    target.tabIndex = 0;
    target.focus(preventScroll ? { preventScroll } : undefined);
    if (scheduler) { rememberSelectedCell(scheduler, target); }
};

/**
 * Logical column of the first mounted work cell. While resource columns are windowed the cells carry `aria-colindex`;
 * otherwise every column is mounted and the window starts at 0.
 *
 * @private
 * @param {HTMLElement | null | undefined} root The Scheduler (or a descendant that contains the work cells).
 * @returns {number} Zero-based logical column of the first mounted cell.
 */
export const getFirstVisibleColumn: (root: HTMLElement | null | undefined) => number =
(root: HTMLElement | null | undefined): number => {
    const first: HTMLElement | null = root?.querySelector<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}[aria-colindex]`) ?? null;
    const colIndex: number = parseInt(first?.getAttribute('aria-colindex') ?? '', 10);
    return Number.isFinite(colIndex) ? Math.max(0, colIndex - 1) : 0;
};

export const getCellFromIndex: (root: HTMLElement | null | undefined, rowIndex: number, colIndex: number) => HTMLElement | null =
(root: HTMLElement | null | undefined, rowIndex: number, colIndex: number): HTMLElement | null => {
    if (!root || rowIndex < 0 || colIndex < 0) { return null; }

    // Get all rows in the work cells container
    const rows: NodeListOf<HTMLElement> = root.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
    const row: HTMLElement | null = rows.item(rowIndex);
    if (!row) { return null; }

    // Get all cells in the selected row (work cells or all-day cells)
    const cells: NodeListOf<HTMLElement> = row.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}`);
    const cell: HTMLElement | null = cells.item(colIndex);
    return cell ?? null;
};

/**
 * Resolves where a navigation key leads on the full logical grid, independent of which columns are mounted.
 * Left and Right wrap to the neighboring row at the end of a row, as the non-virtualized grid does.
 * Up and Down are left to the existing handler: they keep the column and never leave the mounted columns.
 *
 * @private
 * @param {string} key The `KeyboardEvent.key` value.
 * @param {boolean} ctrl Whether Ctrl or Meta is held.
 * @param {GridPosition} from The focused cell.
 * @param {number} rowCount Number of rows.
 * @param {number} columnCount Number of last-level columns.
 * @returns {GridPosition | null} The target cell, or `null` when the key is not handled or there is nowhere to go.
 */
export const resolveKeyTarget: (key: string, ctrl: boolean, from: GridPosition | null, rowCount: number, columnCount: number) =>
GridPosition | null = (
    key: string, ctrl: boolean, from: GridPosition | null, rowCount: number, columnCount: number
): GridPosition | null => {
    if (rowCount <= 0 || columnCount <= 0) { return null; }
    if (key === 'Home') { return { row: 0, column: 0 }; }
    if (key === 'End' && ctrl) { return { row: rowCount - 1, column: columnCount - 1 }; }
    if (!from || ctrl) { return null; }
    if (key === 'ArrowRight') {
        if (from.column < columnCount - 1) { return { row: from.row, column: from.column + 1 }; }
        return from.row < rowCount - 1 ? { row: from.row + 1, column: 0 } : null;
    }
    if (key === 'ArrowLeft') {
        if (from.column > 0) { return { row: from.row, column: from.column - 1 }; }
        return from.row > 0 ? { row: from.row - 1, column: columnCount - 1 } : null;
    }
    return null;
};

/**
 * Computes the horizontal scroll offset that brings a column fully into view, with the least movement.
 *
 * @private
 * @param {number} column Last-level column index.
 * @param {number} columnSize Column width in pixels.
 * @param {number} currentOffset Current absolute horizontal offset.
 * @param {number} viewportWidth Scroll viewport width without the frozen pane.
 * @returns {number} The offset to scroll to.
 */
export const offsetToRevealColumn: (column: number, columnSize: number, currentOffset: number, viewportWidth: number) => number = (
    column: number, columnSize: number, currentOffset: number, viewportWidth: number
): number => {
    const start: number = column * columnSize;
    const end: number = start + columnSize;
    if (start < currentOffset) { return Math.max(0, start); }
    if (end > currentOffset + viewportWidth) { return Math.max(0, end - viewportWidth); }
    return currentOffset;
};

// Clears the previous appointment and cell selection, then selects the target appointment and every
// other segment of the same event (same guid). Moves no focus.
export const clearAndSelectAppointment: (target: HTMLElement) => void = (target: HTMLElement): void => {
    const scheduler: HTMLElement | null = target.closest('.' + CSS_CLASSES.SCHEDULER);
    const appointment: string = '.' + CSS_CLASSES.APPOINTMENT;
    removeClassFromElements(scheduler, appointment + '.' + CSS_CLASSES.APPOINTMENT_ACTIVE, CSS_CLASSES.APPOINTMENT_ACTIVE);
    clearSelectedCell(scheduler);
    target.classList.add(CSS_CLASSES.APPOINTMENT_ACTIVE);
    const guid: string | null = target.getAttribute('data-guid');
    if (guid) {
        applyClassToElements(scheduler, appointment + '[data-guid="' + guid + '"]', CSS_CLASSES.APPOINTMENT_ACTIVE);
    }
};

export const getSelectedEvents: (eventsData: EventModel[], schedulerElement?: HTMLElement) => SchedulerEventClickEvent =
    (eventsData: EventModel[], schedulerElement: HTMLElement) => {
        const selectedAppointment: HTMLElement = schedulerElement.querySelector('.' + CSS_CLASSES.APPOINTMENT + '.' + CSS_CLASSES.APPOINTMENT_ACTIVE);
        const guid: string = selectedAppointment?.getAttribute('data-guid');
        const eventDetails: EventModel | undefined = EventService.getEventByGuid(eventsData, guid);
        return {
            data: eventDetails,
            element: selectedAppointment
        };
    };

const getDate: (el: HTMLElement) => Date | undefined =
    (el: HTMLElement): Date | undefined => {
        let date: Date | undefined = undefined;
        const dateData: string | undefined = el?.getAttribute?.('data-date') ?? (el as HTMLElement).dataset?.date ?? undefined;
        if (dateData) {
            const dateInMS: number = parseInt(dateData, 10);
            date = new Date(dateInMS);
        }
        return date;
    };

export const getCellDetails: (
    input?: Element | Element[], timeScale?: TimeScaleProps
) => {
    startTime?: Date;
    endTime?: Date;
    isAllDay: boolean;
    element: HTMLElement;
} | null = (input?: Element | Element[], timeScale?: TimeScaleProps) => {

    const cell: HTMLElement = Array.isArray(input)
        ? (input?.[0] as HTMLElement | undefined)
        : (input as HTMLElement);
    const baseAllDay: boolean =
        cell.classList.contains(CSS_CLASSES.ALL_DAY_CELL) ||
        cell.classList.contains(CSS_CLASSES.WORK_DAYS) ||
        cell.classList.contains(CSS_CLASSES.HEADER_CELLS);
    const effectiveAllDay: boolean = baseAllDay || !(timeScale?.enable ?? true);
    const startTime: Date | undefined = getDate(cell);
    let endTime: Date | undefined = undefined;
    if (effectiveAllDay) {
        if (startTime) {
            endTime = DateService.addDays(startTime, 1);
        }
    } else if (startTime && timeScale) {
        const interval: number = timeScale.interval / timeScale.slotCount;
        const date: Date = new Date(startTime);
        date.setMinutes(date.getMinutes() + interval);
        endTime = date;
    }
    return {
        startTime: startTime,
        endTime: endTime ?? startTime,
        isAllDay: effectiveAllDay,
        element: cell
    };
};

/**
 * Cell details of a Timeline year cell: a day cell is that day, a month cell (grouped layout) is the whole month, both all-day.
 * A filler, or an element that is not a cell, gives `null`.
 *
 * @private
 * @param {Element | Element[] | null} input The cell, or a list whose first item is used.
 * @param {boolean} isMonthCell Whether the cells are month cells (grouped layout).
 * @returns {SchedulerCellDetails | null} The details, or `null`.
 */
export const getTimelineYearCellDetails: (input: Element | Element[] | null | undefined, isMonthCell: boolean) =>
SchedulerCellDetails | null = (input: Element | Element[] | null | undefined, isMonthCell: boolean): SchedulerCellDetails | null => {
    const cell: HTMLElement | undefined = (Array.isArray(input) ? input[0] : input) as HTMLElement | undefined;
    const startTime: Date | undefined = cell?.classList?.contains(CSS_CLASSES.WORK_CELLS) ? getDate(cell) : undefined;
    if (!startTime || isNaN(startTime.getTime())) { return null; }
    const endTime: Date = isMonthCell ? DateService.addMonths(startTime, 1) : DateService.addDays(startTime, 1);
    return { startTime, endTime, isAllDay: true, element: cell };
};

/**
 * Scrolls the Timeline year cell of a date into view, start-aligned: the day cell, or the month cell of the first resource row.
 *
 * @private
 * @param {Date} date The date to reveal.
 * @param {RefObject<HTMLDivElement>} schedulerElementRef The Scheduler root.
 * @param {boolean} isMonthCell Whether the layout is grouped (month cells).
 * @returns {void}
 */
export const scrollToTimelineYearDate: (date: Date, schedulerElementRef: RefObject<HTMLDivElement>, isMonthCell: boolean) => void =
(date: Date, schedulerElementRef: RefObject<HTMLDivElement>, isMonthCell: boolean): void => {
    const root: HTMLElement | null = schedulerElementRef.current ?? null;
    const container: HTMLElement | null = getScrollContainer(root);
    if (!root || !container) { return; }
    const stamp: number = isMonthCell
        ? new Date(date.getFullYear(), date.getMonth(), 1).getTime()
        : new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const target: HTMLElement | null = root.querySelector<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}[data-date="${stamp}"]`);
    if (!target) { return; }
    const box: DOMRect = container.getBoundingClientRect();
    const rect: DOMRect = target.getBoundingClientRect();
    const rtl: boolean = getComputedStyle(container).direction === 'rtl';
    container.scrollLeft += rtl ? rect.right - box.right : rect.left - box.left;
    if (!isMonthCell) {
        // The sticky weekday header covers the top of the container; the row is placed just below it.
        const header: HTMLElement | null = container.querySelector<HTMLElement>(`.${CSS_CLASSES.STICKY_HEADER}`);
        container.scrollTop += rect.top - box.top - (header?.getBoundingClientRect().height ?? 0);
    }
};

/**
 * Finds the main scroll container within a scheduler root.
 *
 * @param {HTMLElement | null} root Scheduler root.
 * @returns {HTMLElement | null} Main scroll container, if present.
 */
export const getScrollContainer: (root: HTMLElement) => HTMLElement = (root: HTMLElement | null): HTMLElement | null => {
    if (!root) { return null; }
    const scrollElement: HTMLElement | null = root.querySelector('.' + CSS_CLASSES.MAIN_SCROLL_CONTAINER);
    return scrollElement;
};

/**
 * Checks whether the scheduler root contains a timeline view.
 *
 * @param {HTMLElement | null} root Scheduler root.
 * @returns {boolean} Whether a timeline view is present.
 */
function isTimelineView(root: HTMLElement | null): boolean {
    if (!root) { return false; }
    return !!root.querySelector(`.${CSS_CLASSES.TIMELINE_VIEW}`);
}

/**
 * Resets the main scroll position for the active view.
 *
 * @param {HTMLElement} root Scheduler root.
 * @returns {void}
 */
function resetScrollPosition(root: HTMLElement): void {
    const scrollElement: HTMLElement | null = getScrollContainer(root);
    if (!scrollElement) { return; }
    if (isTimelineView(root)) {
        scrollElement.scrollLeft = 0;
    } else {
        scrollElement.scrollTop = 0;
    }
}

export const setScroll: (root: HTMLElement, target: HTMLElement | null, offset?: number) =>
void = (root: HTMLElement, target: HTMLElement | null, offset?: number) => {
    if (!root || !target) { return; }
    const scrollElement: HTMLElement | null = getScrollContainer(root);
    if (!scrollElement) { return; }
    const safeOffset: number = offset ?? 10;
    if (isTimelineView(root)) {
        scrollElement.scrollLeft = Math.max(0, target.offsetLeft - safeOffset);
    } else {
        scrollElement.scrollTop = Math.max(0, target.offsetTop - safeOffset);
    }
};

type RowTop = VerticalVirtualRegistry['rowTop'];

// Scrolls to a time of day whose row may not be mounted, when the time-slot rows are windowed. Returns whether it did.
const scrollToRowTime: (root: HTMLElement, minutes: number, rowTop?: RowTop, offset?: number) => boolean = (
    root: HTMLElement, minutes: number, rowTop?: RowTop, offset: number = 10
): boolean => {
    const top: number | null = rowTop?.(minutes) ?? null;
    const scrollElement: HTMLElement | null = getScrollContainer(root);
    if (top === null || !scrollElement) { return false; }
    scrollElement.scrollTop = Math.max(0, top - offset);
    // The scroll event only arrives with the next frame; committing the row window now keeps the jumped-to rows from painting blank.
    scrollElement.dispatchEvent(new Event(VERTICAL_SCROLL_SYNC_EVENT));
    return true;
};

export const scrollToWorkHour: (
    scrollTo: SchedulerScrollToProps, schedulerElementRef: RefObject<HTMLDivElement>, selectedDate?: Date,
    rowTop?: RowTop, workStart?: string, keepCrossAxis?: boolean
) => void = (
    scrollTo: SchedulerScrollToProps, schedulerElementRef: RefObject<HTMLDivElement>, selectedDate?: Date,
    rowTop?: RowTop, workStart?: string, keepCrossAxis: boolean = false
): void => {
    const root: HTMLElement | null = schedulerElementRef.current ?? null;
    if (!root || !scrollTo?.enable) { return; }
    // The work-hour rows are not mounted while the rows are windowed, so the start time gives the offset directly.
    const scrollToWorkStart: () => boolean = (): boolean =>
        scrollToRowTime(root, parseHourStringToMinutes(workStart), rowTop, scrollTo.offset);
    if (scrollTo.mode === ScrollToMode.WorkHour && scrollToWorkStart()) { return; }
    let targetEl: HTMLElement | null = null;

    const getCellForSelectedDate: () => HTMLElement | null = (): HTMLElement | null => {
        if (!selectedDate) { return null; }
        const dateKey: string = `[data-date-key="${DateService.generateDateKey(selectedDate)}"]`;
        return root.querySelector(`.${CSS_CLASSES.WORK_HOURS}${dateKey}, .${CSS_CLASSES.WORK_DAYS}${dateKey},
            .${CSS_CLASSES.WEEKEND}${dateKey}`);
    };

    if (scrollTo.mode === ScrollToMode.WorkHour) {
        targetEl = getCellForSelectedDate() ?? root.querySelector(`.${CSS_CLASSES.WORK_HOURS}`);
    }
    if (!targetEl && selectedDate && DateService.isToday(selectedDate)) {
        targetEl = root.querySelector(`.${CSS_CLASSES.CURRENT_TIMELINE}`);
    }
    if (!targetEl && selectedDate && isTimelineView(root)) {
        targetEl = getCellForSelectedDate();
    }
    else if (!targetEl) {
        targetEl = root.querySelector(`.${CSS_CLASSES.CURRENT_TIMELINE}`)
            || root.querySelector(`.${CSS_CLASSES.WORK_HOURS}`)
            || root.querySelector(`.${CSS_CLASSES.CURRENT_DATE}`);
    }
    if (!targetEl) {
        // Timeline Year has no date-key target; its grid owns the row scroll and navigation keeps the column position.
        if (!scrollToWorkStart() && !keepCrossAxis) { resetScrollPosition(root); }
        return;
    }
    setScroll(root, targetEl, scrollTo.offset);
};

export const scrollToHour: (
    hour: string, date: Date | undefined, schedulerElementRef: RefObject<HTMLDivElement>, columnsMayBeVirtualized?: boolean,
    rowTop?: RowTop
) => void = (
    hour: string,
    date: Date | undefined,
    schedulerElementRef: RefObject<HTMLDivElement>,
    columnsMayBeVirtualized: boolean = false,
    rowTop?: RowTop
): void => {
    const root: HTMLElement | null = schedulerElementRef.current ?? null;
    if (!hour || !root) { return; }
    if (scrollToRowTime(root, parseHourStringToMinutes(DateService.normalizeTime(hour)), rowTop)) { return; }
    let targetDateTime: Date | undefined;
    if (date instanceof Date && !isNaN(date.getTime())) {
        const selectedDate: Date = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const selectedHour: string = DateService.normalizeTime(hour);
        targetDateTime = DateService.createDateWithTime(selectedDate, selectedHour);
    } else {
        const firstCell: HTMLElement | null = root.querySelector(`.${CSS_CLASSES.WORK_CELLS}[data-date]`);
        if (firstCell) {
            const dateValue: string | null = firstCell.getAttribute('data-date');
            const cellTs: number = dateValue ? parseInt(dateValue, 10) : NaN;
            if (!Number.isNaN(cellTs)) {
                const workCellDate: Date = new Date(cellTs);
                const baseDate: Date = new Date(workCellDate.getFullYear(), workCellDate.getMonth(), workCellDate.getDate());
                const time: string = DateService.normalizeTime(hour);
                targetDateTime = DateService.createDateWithTime(baseDate, time);
            }
        }
    }
    if (!targetDateTime) { return; }
    const dateValue: number = targetDateTime.getTime();
    let targetElement: HTMLElement | null = root.querySelector(`.${CSS_CLASSES.WORK_CELLS}[data-date="${dateValue}"]`);
    if (!targetElement && columnsMayBeVirtualized) {
        // With resource-column virtualization the cells of that date may not be mounted. The vertical position depends
        // only on the time of day, so any mounted cell with the same time of day gives the same offset.
        const wantedTime: number = targetDateTime.getHours() * MINUTES_PER_HOUR + targetDateTime.getMinutes();
        targetElement = Array.from(root.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}[data-date]`)).find(
            (cell: HTMLElement): boolean => {
                const cellDate: Date = new Date(parseInt(cell.getAttribute('data-date') as string, 10));
                return cellDate.getHours() * MINUTES_PER_HOUR + cellDate.getMinutes() === wantedTime;
            }) ?? null;
    }
    if (!targetElement) {
        resetScrollPosition(root);
        return;
    }
    setScroll(root, targetElement);
};

/**
 * Focuses the first element matching the selector within the root.
 *
 * @param {HTMLElement} root Scheduler root.
 * @param {string} selector Element selector.
 * @returns {void}
 *
 * @private
 */
export function focusElement(root: HTMLElement, selector: string): void {
    if (!root) { return; }
    const element: HTMLElement = root.querySelector<HTMLElement>(selector);
    element?.focus();
}

/**
 * Gets the id type used by the event data.
 *
 * @param {EventModel[]} [eventsData] Event data.
 * @returns {string} Type of event ids.
 *
 * @private
 */
export function getEventIDType(eventsData?: EventModel[]): string {
    if (eventsData && eventsData.length > 0) {
        return typeof eventsData[0].id;
    }
    return 'string';
}

/**
 * Creates the next event id based on existing events and an optional resource id.
 *
 * @param {EventModel[]} [eventsData] Existing event data.
 * @param {number} [resourceId] Resource id offset.
 * @returns {string | number} New event id.
 *
 * @private
 */
export function getEventMaxID(eventsData?: EventModel[], resourceId?: number): string | number {
    if (!eventsData || eventsData.length === 0) {
        return EventService.generateEventGuid();
    }
    let eventId: string | number;
    const idType: string = getEventIDType(eventsData);

    if (idType === 'string') {
        eventId = EventService.generateEventGuid();
    } else if (idType === 'number') {
        const numericIds: number[] = eventsData
            .map((event: EventModel) => event.id as number)
            .filter((id: number) => typeof id === 'number');

        if (numericIds.length === 0) {
            eventId = 1;
        } else {
            let maxId: number = Math.max(...numericIds);
            maxId = !isNullOrUndefined(resourceId) ? maxId + resourceId : maxId;
            eventId = maxId + 1;
        }
    } else {
        eventId = EventService.generateEventGuid();
    }
    return eventId;
}

/**
 * Finds the index of a record whose field matches the supplied value.
 *
 * @param {Object[]} data Records to search.
 * @param {string} field Field name to inspect.
 * @param {string | number} value Value to match.
 * @returns {number} Matching index, or -1 when absent.
 *
 * @private
 */
export function findIndexInData(data: Record<string, any>[], field: string, value: string | number): number {
    for (let i: number = 0, length: number = data?.length; i < length; i++) {
        if (data[parseInt(i.toString(), 10)][`${field}`] === value) {
            return i;
        }
    }
    return -1;
}

/**
 * Reads a finite resource group index from an element.
 *
 * @param {HTMLElement | null} element Element to inspect.
 * @returns {number | undefined} Parsed group index, if valid.
 *
 * @private
 */
export function getGroupIndexFromElement(element: HTMLElement | null): number | undefined {
    if (!element) { return undefined; }
    const groupIndexAttr: string | null = element.getAttribute('data-group-index');
    const index: number | undefined = !isNullOrUndefined(groupIndexAttr) ? parseInt(groupIndexAttr, 10) : undefined;
    return Number.isFinite(index) ? index : undefined;
}

/**
 * Gets the top offset for a clone in its target timeline group.
 *
 * @param {HTMLElement | null} element Scheduler root.
 * @param {number | null | undefined} groupIndex Target group index.
 * @param {CloneBase} cloneInfo Clone positioning information.
 * @param {boolean} [isTimelineYearGrouped] Whether the target is a grouped Timeline year.
 * @returns {number} Clone top offset.
 *
 * @private
 */
export function getCloneTop(
    element: HTMLElement | null, groupIndex: number | null | undefined, cloneInfo: CloneBase, isTimelineYearGrouped: boolean = false
): number {
    // The grouped Timeline year runs the timeline clone path but has no time scale, so cloneInfo.isTimelineView is false there.
    if (!(cloneInfo.isTimelineView || isTimelineYearGrouped) || isNullOrUndefined(groupIndex)) {
        return cloneInfo.sourceTopPx;
    }
    const targetResourceSelector: string = `.${CSS_CLASSES.TIMELINE_EVENT_ROW}[data-group-index="${groupIndex}"]`;
    const destinationRow: HTMLElement | null = element?.querySelector(targetResourceSelector) ?? null;
    return destinationRow ? destinationRow.offsetTop : cloneInfo.sourceTopPx;
}

export const applyClassToElements: (element: HTMLElement | null, selector: string, className: string) => void =
    (element: HTMLElement | null, selector: string, className: string): void => {
        if (!element) { return; }
        const elements: NodeListOf<Element> = element.querySelectorAll(selector);
        addClass(elements, className);
    };

export const removeClassFromElements: (element: HTMLElement | null, selector: string, className: string) => void =
    (element: HTMLElement | null, selector: string, className: string): void => {
        if (!element) { return; }
        const elements: NodeListOf<Element> = element.querySelectorAll(selector);
        removeClass(elements, className);
    };

/**
 * Calculates event visibility bounds within the scheduler time range.
 *
 * @param {number} startMins Event start in minutes.
 * @param {number} endMins Event end in minutes.
 * @param {number} schedulerStartMinutes Scheduler start in minutes.
 * @param {number} schedulerEndMinutes Scheduler end in minutes.
 * @returns {Object} Event visibility bounds.
 *
 * @private
 */
export function getEventVisibilityBounds(
    startMins: number, endMins: number, schedulerStartMinutes: number, schedulerEndMinutes: number
): EventVisibilityBounds {
    return {
        isOverflowLeft: startMins < schedulerStartMinutes, isOverflowRight: endMins > schedulerEndMinutes,
        visibleStart: Math.max(startMins, schedulerStartMinutes), visibleEnd: Math.min(endMins, schedulerEndMinutes),
        isVisibleOnDate: endMins > schedulerStartMinutes && startMins < schedulerEndMinutes
    };
}

/**
 * Gets the start and exclusive end of the given day.
 *
 * @param {Date} date Date to bound.
 * @returns {Object} Start and exclusive end of the day.
 *
 * @private
 */
export function getDayBounds(date: Date): { dayStart: Date; dayEnd: Date } {
    const dayStart: Date = DateService.normalizeDate(date);
    const dayEnd: Date = DateService.normalizeDate(date);
    dayEnd.setDate(dayEnd.getDate() + 1);
    return { dayStart, dayEnd };
}

/**
 * Bounds of the month a Timeline year month cell covers (T-030): first day of the month to the first day of the
 * next month, so clamping treats the cell as one whole-month range like `getDayBounds` treats a day cell.
 *
 * @param {Date} date - Any date in the month.
 * @returns {{ dayStart: Date, dayEnd: Date }} Month start and exclusive month end, named like `getDayBounds`.
 *
 * @private
 */
export function getMonthBounds(date: Date): { dayStart: Date; dayEnd: Date } {
    const dayStart: Date = DateService.normalizeDate(date);
    const dayEnd: Date = DateService.addMonths(new Date(dayStart.getTime()), 1);
    return { dayStart, dayEnd };
}

/**
 * Gets event minutes clamped to the provided date range.
 *
 * @param {Date} eventStart Event start.
 * @param {Date} eventEnd Event end.
 * @param {Date} rangeStart Range start.
 * @param {Date} rangeEnd Range end.
 * @returns {Object} Clamped start and end minutes.
 *
 * @private
 */
export function getClampedEventMinutesInRange(
    eventStart: Date, eventEnd: Date, rangeStart: Date, rangeEnd: Date
): { startMins: number; endMins: number } {
    return {
        startMins: eventStart.getTime() <= rangeStart.getTime() ? 0 : DateService.getTimeOfDayInMinutes(eventStart),
        endMins: eventEnd.getTime() >= rangeEnd.getTime() ? MINUTES_PER_DAY : DateService.getTimeOfDayInMinutes(eventEnd)
    };
}

/**
 * Determines whether an event should be rendered as a block indicator.
 *
 * @param {EventModel} event Event to inspect.
 * @param {Date} startDate Segment start.
 * @param {Date} endDate Segment end.
 * @returns {boolean} Whether the event is a block indicator.
 *
 * @private
 */
export function isBlockEventIndicator(event: EventModel, startDate: Date, endDate: Date): boolean {
    return Boolean(event.isBlock && !event.isAllDay && !DateService.isFullDayEvent(startDate, endDate));
}

/**
 * Checks whether an event overlaps the provided time range.
 *
 * @param {Date | number | null} [eventStart] Event start.
 * @param {Date | number | null} [eventEnd] Event end.
 * @param {Date | number | null} [rangeStart] Range start.
 * @param {Date | number | null} [rangeEnd] Range end.
 * @returns {boolean} Whether the event overlaps the range.
 *
 * @private
 */
export function getEventOverlappingInfo(
    eventStart?: Date | number | null, eventEnd?: Date | number | null, rangeStart?: Date | number | null, rangeEnd?: Date | number | null
): boolean {
    if (isNullOrUndefined(eventStart) || isNullOrUndefined(eventEnd) || isNullOrUndefined(rangeStart) || isNullOrUndefined(rangeEnd)) {
        return false;
    }
    const startMs: number = eventStart instanceof Date ? eventStart.getTime() : eventStart;
    const endMs: number = eventEnd instanceof Date ? eventEnd.getTime() : eventEnd;
    const rangeStartMs: number = rangeStart instanceof Date ? rangeStart.getTime() : rangeStart;
    const rangeEndMs: number = rangeEnd instanceof Date ? rangeEnd.getTime() : rangeEnd;
    if (!startMs || !endMs) { return false; }
    return (startMs >= rangeStartMs && endMs >= rangeStartMs && startMs < rangeEndMs)
        || (startMs <= rangeStartMs && endMs > rangeStartMs);
}

/**
 * Finds the highest number of events overlapping any single time slot.
 *
 * When the supplied slot ranges are contiguous, a difference-array sweep is used so the cost is
 * `O(slots + events * log slots)`. Non-contiguous ranges fall back to a per-slot scan because the
 * sweep cannot express gaps. Ranges are epoch millisecond boundaries.
 *
 * @param {TimelineProcessedEvent[]} events - Events to measure overlap against the slot ranges.
 * @param {Array<{ start: number, end: number }>} slotRanges - Slot boundaries in epoch milliseconds.
 * @returns {number} The largest overlap count found in any slot, or 0 when there are no slots or no events.
 */
export const getDensestSlotEventCount: (
    events: TimelineProcessedEvent[], slotRanges: Array<{ start: number; end: number }>
) => number = (
    events: TimelineProcessedEvent[], slotRanges: Array<{ start: number; end: number }>
): number => {
    const slotCount: number = slotRanges.length;
    if (slotCount === 0 || events.length === 0) { return 0; }

    const contiguous: boolean = slotRanges.every((range: { start: number; end: number }, index: number) =>
        index === 0 || slotRanges[index - 1 as number].end === range.start
    );
    const counts: number[] = new Array<number>(slotCount + 1).fill(0);
    if (!contiguous) {
        for (let slotIndex: number = 0; slotIndex < slotCount; slotIndex++) {
            const range: { start: number; end: number } = slotRanges[slotIndex as number];
            for (const event of events) {
                const { start, end } = DateService.getEventRange(event);
                if (getEventOverlappingInfo(start, end, range.start, range.end)) {
                    counts[slotIndex as number]++;
                }
            }
        }
        return Math.max(...counts.slice(0, slotCount));
    }

    const firstSlotEndingAfter: (time: number) => number = (time: number): number => {
        let low: number = 0;
        let high: number = slotCount;
        while (low < high) {
            const middle: number = Math.floor((low + high) / 2);
            if (slotRanges[middle as number].end <= time) { low = middle + 1; } else { high = middle; }
        }
        return low;
    };
    const firstSlotStartingAtOrAfter: (time: number) => number = (time: number): number => {
        let low: number = 0;
        let high: number = slotCount;
        while (low < high) {
            const middle: number = Math.floor((low + high) / 2);
            if (slotRanges[middle as number].start < time) { low = middle + 1; } else { high = middle; }
        }
        return low;
    };
    const addRange: (start: number, end: number) => void = (start: number, end: number): void => {
        if (start < end) {
            counts[start as number]++;
            counts[end as number]--;
        }
    };

    for (const event of events) {
        const { start, end } = DateService.getEventRange(event);
        const startMs: number = start.getTime();
        const endMs: number = end.getTime();
        if (!startMs || !endMs || !Number.isFinite(startMs) || !Number.isFinite(endMs)) { continue; }

        if (startMs > endMs) {
            for (let slotIndex: number = 0; slotIndex < slotCount; slotIndex++) {
                const range: { start: number; end: number } = slotRanges[slotIndex as number];
                if (getEventOverlappingInfo(startMs, endMs, range.start, range.end)) {
                    addRange(slotIndex, slotIndex + 1);
                }
            }
        } else if (startMs === endMs) {
            const slotIndex: number = firstSlotEndingAfter(startMs);
            const range: { start: number; end: number } | undefined = slotRanges[slotIndex as number];
            if (range && getEventOverlappingInfo(startMs, endMs, range.start, range.end)) {
                addRange(slotIndex, slotIndex + 1);
            }
        } else {
            const firstSlot: number = firstSlotEndingAfter(startMs);
            const afterLastSlot: number = firstSlotStartingAtOrAfter(endMs);
            addRange(firstSlot, afterLastSlot);
        }
    }

    let overlappingCount: number = 0;
    let densestCount: number = 0;
    for (let slotIndex: number = 0; slotIndex < slotCount; slotIndex++) {
        overlappingCount += counts[slotIndex as number];
        densestCount = Math.max(densestCount, overlappingCount);
    }
    return densestCount;
};

/** @private */
export type TimelineEventMetadata = {
    isMultiDay: boolean; isFirstDay: boolean; isLastDay: boolean; firstIdx?: number; lastIdx?: number; isAllDay?: boolean;
};

/** @private */
export type TimelineEventsByDateMap = {
    multiDayEventMap: Map<string, { event: EventModel; firstIdx: number; lastIdx: number }>;
    singleDayEventsPerDate: Map<number, EventModel[]>; allDayEventsPerDate: Map<number, EventModel[]>;
};

/** @private */
export type TimelineEventBuilders = {
    buildMultiDayEventForRender: (
        event: EventModel, firstDateIndex: number, lastDateIndex: number, positionIndex: number
    ) => TimelineProcessedEvent | null;
    buildAllDayEventForRender: (
        dateIndex: number, date: Date, event: EventModel, positionIndex: number
    ) => TimelineProcessedEvent | null;
    buildMultiDayAllDayEventForRender: (
        event: EventModel, firstDateIndex: number, lastDateIndex: number, positionIndex: number
    ) => TimelineProcessedEvent | null;
    buildSingleDayEventForRender: (
        dateIndex: number, date: Date, event: EventModel, isFirstDay: boolean, isLastDay: boolean, positionIndex: number
    ) => TimelineProcessedEvent | null;
};

/**
 * Collects timeline events and metadata for a date index.
 *
 * @param {number} dateIndex Render-date index.
 * @param {TimelineEventsByDateMap} eventsByDateMap Events grouped by date.
 * @returns {Object} Events and metadata for the date.
 *
 * @private
 */
export function collectTimelineEventsForDate(
    dateIndex: number, eventsByDateMap: TimelineEventsByDateMap
): { eventsOnThisDate: EventModel[]; eventMetadata: Map<string, TimelineEventMetadata> } {
    const eventsOnThisDate: EventModel[] = [];
    const eventMetadata: Map<string, TimelineEventMetadata> = new Map();
    const addEvent: (event: EventModel, meta: TimelineEventMetadata) => void = (
        event: EventModel, meta: TimelineEventMetadata
    ): void => {
        eventsOnThisDate.push(event);
        const lookupKey: string = meta.isAllDay
            ? EventService.getEventIdentityKeys(event).eventKey
            : EventService.getEventIdentityKeys(event).eventID;
        eventMetadata.set(lookupKey, meta);
    };
    for (const { event, firstIdx, lastIdx } of eventsByDateMap.multiDayEventMap.values()) {
        if (dateIndex >= firstIdx && dateIndex <= lastIdx) {
            const { isAllDay } = EventService.getEventIdentityKeys(event);
            addEvent(event, {
                isMultiDay: true, isFirstDay: dateIndex === firstIdx, isLastDay: dateIndex === lastIdx,
                firstIdx, lastIdx, isAllDay
            });
        }
    }
    for (const event of eventsByDateMap.singleDayEventsPerDate.get(dateIndex) ?? []) {
        addEvent(event, { isMultiDay: false, isFirstDay: true, isLastDay: true });
    }
    for (const event of eventsByDateMap.allDayEventsPerDate.get(dateIndex) ?? []) {
        addEvent(event, { isMultiDay: false, isFirstDay: true, isLastDay: true, isAllDay: true });
    }
    return { eventsOnThisDate, eventMetadata };
}

/**
 * Assigns vertical positions to timeline events while accounting for overlaps.
 *
 * @param {EventModel[]} sortedEvents Events in display order.
 * @param {Map} eventMetadata Metadata keyed by event identity.
 * @param {Map} multiDayPositionCache Cached positions for multi-day events.
 * @param {Function} [eventsOverlap] Optional event overlap predicate.
 * @returns {Map} Event positions keyed by event identity.
 *
 * @private
 */
export function assignTimelineEventPositions(
    sortedEvents: EventModel[], eventMetadata: Map<string, TimelineEventMetadata>,
    multiDayPositionCache: Map<string, number>, eventsOverlap?: (eventA: EventModel, eventB: EventModel) => boolean
): Map<string, number> {
    const eventPositions: Map<string, number> = new Map();
    for (const event of sortedEvents) {
        const { eventID, eventKey } = EventService.getEventIdentityKeys(event);
        const meta: TimelineEventMetadata | undefined =
            eventMetadata.get(eventKey) ?? eventMetadata.get(eventID);
        if (event.isBlock) {
            eventPositions.set(eventKey, 0);
            if (meta?.isMultiDay) { multiDayPositionCache.set(eventID, 0); }
            continue;
        }
        if (meta?.isMultiDay && multiDayPositionCache.has(eventID)) {
            eventPositions.set(eventKey, multiDayPositionCache.get(eventID)!);
            continue;
        }
        const overlappingPositions: number[] = [];
        for (const otherEvent of sortedEvents) {
            if (event === otherEvent || otherEvent.isBlock) { continue; }
            if (eventsOverlap && !eventsOverlap(event, otherEvent)) { continue; }
            const { eventKey: otherEventKey } = EventService.getEventIdentityKeys(otherEvent);
            const otherPosition: number | undefined = eventPositions.get(otherEventKey);
            if (otherPosition !== undefined) {
                overlappingPositions.push(otherPosition);
            }
        }
        const assignedPosition: number = EventService.getSmallestMissingNumber(overlappingPositions);
        eventPositions.set(eventKey, assignedPosition);
        if (meta?.isMultiDay) {
            multiDayPositionCache.set(eventID, assignedPosition);
        }
    }
    return eventPositions;
}

/**
 * Builds a positioned timeline event for the given date.
 *
 * @param {EventModel} event Event to position.
 * @param {TimelineEventMetadata} meta Event metadata.
 * @param {number} positionIndex Vertical position.
 * @param {number} dateIndex Render-date index.
 * @param {Date} date Event date.
 * @param {TimelineEventBuilders} eventBuilders Event rendering callbacks.
 * @param {Map} [multiDayPositionedCache] Cache of positioned multi-day events.
 * @returns {TimelineProcessedEvent | null} Positioned event, if produced.
 *
 * @private
 */
export function buildPositionedTimelineEvent(
    event: EventModel, meta: TimelineEventMetadata, positionIndex: number, dateIndex: number, date: Date,
    eventBuilders: TimelineEventBuilders, multiDayPositionedCache?: Map<string, TimelineProcessedEvent>
): TimelineProcessedEvent | null {
    const { eventID, isAllDay, eventKey } = EventService.getEventIdentityKeys(event);
    if (isAllDay) {
        if (meta.isMultiDay) {
            if (multiDayPositionedCache?.has(eventKey)) {
                return multiDayPositionedCache.get(eventKey)!;
            }
            const positioned: TimelineProcessedEvent | null = eventBuilders.buildMultiDayAllDayEventForRender(
                event, meta.firstIdx!, meta.lastIdx!, positionIndex
            );
            if (positioned && multiDayPositionedCache) {
                multiDayPositionedCache.set(eventKey, positioned);
            }
            return positioned;
        }
        return eventBuilders.buildAllDayEventForRender(dateIndex, date, event, positionIndex);
    }
    if (meta.isMultiDay) {
        if (multiDayPositionedCache?.has(eventID)) {
            return multiDayPositionedCache.get(eventID)!;
        }
        const positioned: TimelineProcessedEvent | null = eventBuilders.buildMultiDayEventForRender(
            event, meta.firstIdx!, meta.lastIdx!, positionIndex
        );
        if (positioned && multiDayPositionedCache) {
            multiDayPositionedCache.set(eventID, positioned);
        }
        return positioned;
    }
    return eventBuilders.buildSingleDayEventForRender(
        dateIndex, date, event, meta.isFirstDay, meta.isLastDay, positionIndex
    );
}

/**
 * Calculates the row height required by the visible timeline events.
 *
 * @param {number} visibleStackCount Number of visible events.
 * @param {number} eventHeight Height of one event.
 * @param {boolean} hasMoreIndicator Whether a more-events indicator is shown.
 * @param {boolean} [ignoreWhitespace] Whether to omit trailing event whitespace.
 * @returns {number} Required row height.
 *
 * @private
 */
export function calculateTimelineEventRowHeight(
    visibleStackCount: number, eventHeight: number, hasMoreIndicator: boolean, ignoreWhitespace: boolean = false
): number {
    if (visibleStackCount === 0) {
        return SLOT_ROW_HEIGHT;
    }
    const heightCalc: number = (EVENT_GAP * 2) + ((visibleStackCount + (ignoreWhitespace ? 0 : 1)) * eventHeight) +
        (Math.max(0, visibleStackCount - 1) * EVENT_GAP) + (hasMoreIndicator ? EVENT_GAP : 0);
    return Math.max(SLOT_ROW_HEIGHT, heightCalc);
}
