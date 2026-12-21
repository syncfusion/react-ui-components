import { KeyboardEvent } from 'react';
import { ActiveViewProps, GridPosition, RememberedCell, VerticalVirtualRegistry, ViewsInfo } from '../types/internal-interface';
import { CSS_CLASSES } from '../common/constants';
import { closest } from '@syncfusion/react-base';
import {
    getSelectedEvents, clearAndSelectAppointment, clearAndSelect, getCellFromIndex, focusElement,
    getRememberedCell, resolveKeyTarget, offsetToRevealColumn
} from '../utils/actions';
import { getElementDirection, getHorizontalScrollOffset, getViewportHeight, getViewportWidth } from '../virtualization/horizontal-scroll';
import { VerticalRange } from '../virtualization/vertical-range';
import { EventModel } from '../types/scheduler-types';
import { CrudAction, Direction, AlertAction } from '../types/enums';
import { EventService } from '../services/EventService';
import { DateService } from '../services/DateService';
import { YearFocusKey, YearService } from '../services/YearService';
import { useClipboard } from './useClipboard';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';

/**
 * Hook to add keyboard interactions for the Scheduler component.
 * with the React scheduler refs (schedulerRef, quickPopupRef, morePopupRef).
 *
 * @returns {void}
 * @private
 */
export const useKeyboard: () => (event: KeyboardEvent<HTMLDivElement>) => void = (): ((event: KeyboardEvent<HTMLDivElement>) => void) => {
    const context: ActiveViewProps = useSchedulerPropsContext();
    const eventsData: EventModel[] = useSchedulerEventsContext().eventsData as EventModel[];
    const { schedulerRef, keyboardNavigation, handleTodayClick, eventSettings, readOnly, showDeleteAlert, showQuickInfoPopup,
        getAvailableViews, handleCurrentViewChange, handlePreviousClick, handleNextClick, verticalVirtualRef } = context;

    const { processCopy, processCut, processPaste, processEscape } = useClipboard();

    const focusCell: (targetCell: HTMLElement, event: KeyboardEvent<HTMLDivElement>) => void =
        (targetCell: HTMLElement, event: KeyboardEvent<HTMLDivElement>): void => {
            if (targetCell.getAttribute('tabindex') !== '0') {
                targetCell.setAttribute('tabindex', '0');
            }
            targetCell.focus();
            event.preventDefault();
        };

    const processHome: (event: KeyboardEvent<HTMLDivElement>) => void = (event: KeyboardEvent<HTMLDivElement>) => {
        const scheduleRootElement: HTMLElement = schedulerRef.current?.element;
        const targetCell: HTMLElement = scheduleRootElement?.querySelector(`.${CSS_CLASSES.CONTENT_TABLE} .${CSS_CLASSES.WORK_CELLS}`) as HTMLElement | null;
        if (targetCell) {
            focusCell(targetCell, event);
            targetCell.classList.add(CSS_CLASSES.SELECTED_CELL);
        }
    };

    const processToday: (event: KeyboardEvent<HTMLDivElement>) => void = (event: KeyboardEvent<HTMLDivElement>) => {
        if (handleTodayClick) {
            handleTodayClick();
            event.preventDefault();
        }
    };

    const processPreviousView: (event: KeyboardEvent<HTMLDivElement>) => void =
        (event: KeyboardEvent<HTMLDivElement>): void => {
            if (handlePreviousClick) {
                handlePreviousClick();
                event.preventDefault();
                event.stopPropagation();
            }
        };

    const processNextView: (event: KeyboardEvent<HTMLDivElement>) => void =
        (event: KeyboardEvent<HTMLDivElement>): void => {
            if (handleNextClick) {
                handleNextClick();
                event.preventDefault();
                event.stopPropagation();
            }
        };

    const processViewNavigation: (event: KeyboardEvent<HTMLDivElement>) => void =
        (event: KeyboardEvent<HTMLDivElement>): void => {
            const digit: string = event.code.replace('Digit', '');
            const index: number = parseInt(digit, 10) - 1;
            if (isNaN(index) || index < 0) {
                return;
            }
            const availableViews: ViewsInfo[] = getAvailableViews?.();
            if (!availableViews || availableViews.length === 0) {
                return;
            }
            if (index < availableViews.length) {
                const targetView: ViewsInfo = availableViews[parseInt(index.toString(), 10)];
                if (handleCurrentViewChange) {
                    handleCurrentViewChange(targetView.name);
                    event.preventDefault();
                    event.stopPropagation();
                }
            }
        };

    const processDelete: (event: KeyboardEvent<HTMLDivElement>) => void = (event: KeyboardEvent<HTMLDivElement>): void => {
        let activeEle: Element = document?.activeElement;
        const scheduleRootElement: HTMLElement = schedulerRef.current?.element;
        if ((!(activeEle) || !(activeEle as HTMLElement).classList?.contains(CSS_CLASSES.APPOINTMENT) || closest(activeEle, '.' + CSS_CLASSES.POPUP_WRAPPER))) {
            activeEle = getSelectedEvents(eventsData || [], scheduleRootElement).element as HTMLElement;
        }
        // The Year view marker is an .sf-appointment without an event behind it: Delete must not act on it.
        if (activeEle && activeEle.classList.contains(CSS_CLASSES.APPOINTMENT) && !closest(activeEle, '.' + CSS_CLASSES.YEAR_VIEW)) {
            clearAndSelectAppointment(activeEle as HTMLElement);
            if (readOnly || (eventSettings && !eventSettings.allowDeleting)) {
                return;
            }
            const isMorePopupAppointment: boolean = Boolean(closest(activeEle, '.' + CSS_CLASSES.MORE_POPUP_WRAPPER));
            let selectedEvent: EventModel | undefined;
            if (isMorePopupAppointment) {
                const guid: string | null = activeEle.getAttribute('data-guid');
                selectedEvent = EventService.getEventByGuid(eventsData ?? [], guid);
            } else {
                selectedEvent = getSelectedEvents(eventsData ?? [], scheduleRootElement).data;
            }
            if (!selectedEvent || selectedEvent.isReadonly) {
                return;
            }
            if (!isMorePopupAppointment && showQuickInfoPopup && context.quickPopupRef?.current?.element) {
                context.quickPopupRef.current.handleDelete();
            } else if (showDeleteAlert) {
                if (selectedEvent.recurrenceID && context.showRecurrenceAlert) {
                    const handleRecurrenceDelete: (selectOption: string) => void = (selectOption: string): void => {
                        schedulerRef?.current?.deleteEvent?.(selectedEvent, selectOption as CrudAction);
                    };
                    context.showRecurrenceAlert(AlertAction.RecurrenceDelete, handleRecurrenceDelete);
                } else {
                    const performDelete: () => void = (): void => {
                        schedulerRef?.current?.deleteEvent?.(selectedEvent);
                    };
                    showDeleteAlert(performDelete);
                }
            }
            event.preventDefault();
        }
    };

    const getNextCellPosition: (direction: Direction, rowIndex: number, colIndex: number, rows: NodeListOf<HTMLElement>,
        fetchCells: (r: number) => NodeListOf<HTMLElement>, cellsInCurrentRow: NodeListOf<HTMLElement>) => {
        nextRow: number;
        nextCol: number;
    } | null = (
        direction: Direction,
        rowIndex: number,
        colIndex: number,
        rows: NodeListOf<HTMLElement>,
        fetchCells: (r: number) => NodeListOf<HTMLElement>,
        cellsInCurrentRow: NodeListOf<HTMLElement>
    ): { nextRow: number; nextCol: number } | null => {
        let nextRow: number = rowIndex;
        let nextCol: number = colIndex;

        switch (direction) {
        case Direction.Left: {
            if (colIndex > 0) {
                nextCol = colIndex - 1;
            } else if (rowIndex > 0) {
                nextRow = rowIndex - 1;
                const prevRowCells: NodeListOf<HTMLElement> = fetchCells(nextRow);
                nextCol = Math.max(0, (prevRowCells?.length ?? 1) - 1);
            }
            break;
        }
        case Direction.Right: {
            if (colIndex < (cellsInCurrentRow?.length ?? 0) - 1) {
                nextCol = colIndex + 1;
            } else if (rowIndex < rows.length - 1) {
                nextRow = rowIndex + 1;
                nextCol = 0;
            }
            break;
        }
        case Direction.Up: {
            if (rowIndex === 0) { return null; }
            nextRow = rowIndex - 1;
            const upperCells: NodeListOf<HTMLElement> = fetchCells(nextRow);
            nextCol = Math.min(colIndex, Math.max(0, (upperCells?.length ?? 1) - 1));
            break;
        }
        case Direction.Down: {
            if (rowIndex >= rows.length - 1) { return null; }
            nextRow = rowIndex + 1;
            const lowerCells: NodeListOf<HTMLElement> = fetchCells(nextRow);
            nextCol = Math.min(colIndex, Math.max(0, (lowerCells?.length ?? 1) - 1));
            break;
        }
        }

        return { nextRow: nextRow, nextCol: nextCol };
    };

    // Makes a logical row visible while the time-slot rows are windowed; the pending target is selected once its row mounts.
    const revealRow: (next: GridPosition, scrollElement: HTMLElement, state: VerticalVirtualRegistry['state']) => void = (
        next: GridPosition, scrollElement: HTMLElement, state: VerticalVirtualRegistry['state']
    ): void => {
        const top: number = offsetToRevealColumn(next.row, state.rowHeight, scrollElement.scrollTop, getViewportHeight(scrollElement));
        if (top !== scrollElement.scrollTop) { scrollElement.scrollTop = top; }
    };

    const processCellNavigation: (dir: Direction, event: KeyboardEvent<HTMLDivElement>) => void =
        (dir: Direction, event: KeyboardEvent<HTMLDivElement>): void => {
            const root: HTMLElement | null | undefined = schedulerRef.current?.element;
            const activeRowCell: HTMLElement | null = (event.target as HTMLElement).closest?.('.' + CSS_CLASSES.WORK_CELLS_ROW);
            const rowCells: NodeListOf<HTMLElement> = root.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
            const rowIndex: number = Array.prototype.indexOf.call(rowCells, activeRowCell);
            const registry: VerticalVirtualRegistry | null | undefined = verticalVirtualRef?.current;
            const rowWindow: VerticalRange | null | undefined = registry?.state.rows;
            // Up and Down at the edge of the mounted rows continue into rows that are not mounted yet.
            if (rowWindow && registry.scrollElement && ((dir === Direction.Up && rowIndex === 0 && rowWindow.startIndex > 0) ||
                (dir === Direction.Down && rowIndex === rowCells.length - 1 && rowWindow.endIndex < registry.state.rowCount - 1))) {
                const column: number = Array.prototype.indexOf.call(activeRowCell.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS}`), event.target);
                const next: GridPosition = {
                    row: rowWindow.startIndex + rowIndex + (dir === Direction.Up ? -1 : 1), column: registry.state.startIndex + column
                };
                registry.pending = next;
                revealRow(next, registry.scrollElement, registry.state);
                event.preventDefault();
                event.stopPropagation();
                return;
            }

            const getCells: (r: number) => NodeListOf<HTMLElement> = (r: number): NodeListOf<HTMLElement> => rowCells.item(r)?.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS}`);
            const cellsInRow: NodeListOf<HTMLElement> = getCells(rowIndex);
            const colIndex: number = Array.prototype.indexOf.call(cellsInRow, (event.target as HTMLElement));

            let nextRow: number = rowIndex;
            let nextCol: number = colIndex;

            const nextCellPosition: {
                nextRow: number;
                nextCol: number;
            } = getNextCellPosition(dir, rowIndex, colIndex, rowCells, getCells, cellsInRow);
            if (!nextCellPosition) { return; }
            nextRow = nextCellPosition.nextRow;
            nextCol = nextCellPosition.nextCol;

            const targetCell: HTMLElement | null = getCellFromIndex(root, nextRow, nextCol);
            if (targetCell) {
                clearAndSelect(targetCell);
                event.preventDefault();
                event.stopPropagation();
            }
        };

    /**
     * Left, Right, Home and Ctrl+End over the full logical column range while resource columns are virtualized.
     * The target column is scrolled into view; its cell is selected as soon as it is mounted.
     *
     * @param {KeyboardEvent<HTMLDivElement>} event The key event.
     * @returns {boolean} `true` when the key was handled.
     */
    const processVirtualNavigation: (event: KeyboardEvent<HTMLDivElement>) => boolean = (event: KeyboardEvent<HTMLDivElement>): boolean => {
        const registry: VerticalVirtualRegistry | null | undefined = verticalVirtualRef?.current;
        const scrollElement: HTMLElement | null | undefined = registry?.scrollElement;
        const target: HTMLElement = event.target as HTMLElement;
        if (!registry?.state.enabled || !scrollElement || !scrollElement.contains(target)) { return false; }
        if (event.altKey || event.shiftKey) { return false; }
        const ctrl: boolean = event.ctrlKey || event.metaKey;
        const focusedCell: HTMLElement | null = target.closest<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}`);
        // Focus is parked on the scroll container while the selected cell's column is unmounted: continue from that cell.
        const remembered: RememberedCell | undefined = target === scrollElement
            ? getRememberedCell(schedulerRef.current?.element) : undefined;
        const parkedFrom: GridPosition | null = remembered?.parked && remembered.row >= 0 && remembered.column >= 0
            ? { row: remembered.row, column: remembered.column } : null;
        if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !focusedCell && !registry.pending && !parkedFrom) { return false; }

        const rows: NodeListOf<HTMLElement> = scrollElement.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
        const state: VerticalVirtualRegistry['state'] = registry.state;
        // Rows are counted from the first mounted one; with windowed rows that is the logical row `rowOffset`.
        const rowOffset: number = state.rows?.startIndex ?? 0;
        // A target that is still waiting for its column to mount is where the next key continues from; deriving it
        // from the old focus would drop the presses of a held key.
        let from: GridPosition | null = registry.pending ?? parkedFrom;
        if (!from && focusedCell) {
            const row: HTMLElement | null = focusedCell.closest<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS_ROW}`);
            const rowIndex: number = Array.prototype.indexOf.call(rows, row);
            const local: number = row ? Array.prototype.indexOf.call(row.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS}`), focusedCell) : -1;
            if (rowIndex >= 0 && local >= 0) { from = { row: rowOffset + rowIndex, column: state.startIndex + local }; }
        }
        const rowCount: number = state.rows ? state.rowCount : rows.length;
        const next: GridPosition | null = resolveKeyTarget(event.key, ctrl, from, rowCount, state.columnCount);
        if (!next) { return false; }

        event.preventDefault();
        event.stopPropagation();
        const sign: number = getElementDirection(scrollElement) === 'rtl' ? -1 : 1;
        const current: number = getHorizontalScrollOffset(scrollElement);
        const wanted: number = offsetToRevealColumn(next.column, state.columnSize, current, getViewportWidth(scrollElement));
        // The mounted cells start at the first visible column, so a logical column maps to `column - firstVisibleColumn`.
        const cell: HTMLElement | null = getCellFromIndex(scrollElement, next.row - rowOffset, next.column - state.startIndex);
        if (cell) {
            registry.pending = null;
            clearAndSelect(cell);
        } else {
            registry.pending = next;
        }
        if (wanted !== current) { scrollElement.scrollLeft = sign * wanted; }
        if (state.rows) { revealRow(next, scrollElement, state); }
        return true;
    };

    /**
     * Arrow, Home and End keys in Timeline year (SCHED-VIEW-016). Not grouped: a month row per date line, Left/Right step through the
     * real days and wrap to the adjacent month row, Up/Down keep the weekday column and land on the nearest date when that column is a
     * filler, Home/End go to the first/last date of the row. Grouped (timeline engine): Home/End go to the first/last month of the row.
     * Fillers are never focused and the window edge does nothing. Left/Right are mirrored in right-to-left.
     *
     * @param {KeyboardEvent<HTMLDivElement>} event The key event.
     * @returns {boolean} `true` when the key was handled here.
     */
    const processTimelineYearNavigation: (event: KeyboardEvent<HTMLDivElement>) => boolean =
        (event: KeyboardEvent<HTMLDivElement>): boolean => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) { return false; }
            const key: string = event.key;
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) { return false; }
            const target: HTMLElement = event.target as HTMLElement;
            const current: HTMLElement | null = target.closest?.<HTMLElement>('.' + CSS_CLASSES.WORK_CELLS) ?? null;
            if (!current || target !== current) { return false; }
            const row: HTMLElement | null = current.closest<HTMLElement>('.' + CSS_CLASSES.WORK_CELLS_ROW);
            if (!row) { return false; }
            const grouped: boolean = !!row.closest('.' + CSS_CLASSES.TIMELINE_YEAR_GROUPED_VIEW);
            const root: HTMLElement | null | undefined = schedulerRef.current?.element;
            const rtl: boolean = !!root && getElementDirection(root) === 'rtl';
            const realCells: (r: HTMLElement) => HTMLElement[] = (r: HTMLElement): HTMLElement[] =>
                Array.from(r.querySelectorAll<HTMLElement>(`:scope > .${CSS_CLASSES.WORK_CELLS}`));
            const cells: HTMLElement[] = realCells(row);
            const index: number = cells.indexOf(current);
            const rows: HTMLElement[] = Array.from(row.parentElement.querySelectorAll<HTMLElement>(`:scope > .${CSS_CLASSES.WORK_CELLS_ROW}`));
            const rowIndex: number = rows.indexOf(row);
            let next: HTMLElement | undefined;
            let horizontal: string = key;
            if (rtl && (key === 'ArrowLeft' || key === 'ArrowRight')) {
                horizontal = key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
            }
            if (key === 'Home') {
                next = cells[0];
            } else if (key === 'End') {
                next = cells[cells.length - 1];
            } else if (horizontal === 'ArrowLeft' || horizontal === 'ArrowRight') {
                const step: number = horizontal === 'ArrowLeft' ? -1 : 1;
                if (cells[index + step]) {
                    next = cells[index + step];
                } else if (!grouped && rows[rowIndex + step]) {
                    const adjacent: HTMLElement[] = realCells(rows[rowIndex + step]);
                    next = step < 0 ? adjacent[adjacent.length - 1] : adjacent[0];
                } else if (grouped) {
                    return true;
                }
            } else if (!grouped) {
                const adjacentRow: HTMLElement | undefined = rows[rowIndex + (key === 'ArrowUp' ? -1 : 1)];
                if (adjacentRow) {
                    const column: number = Array.prototype.indexOf.call(row.children, current);
                    let distance: number = Infinity;
                    realCells(adjacentRow).forEach((candidate: HTMLElement): void => {
                        const gap: number = Math.abs(Array.prototype.indexOf.call(adjacentRow.children, candidate) - column);
                        if (gap < distance) { distance = gap; next = candidate; }
                    });
                }
            } else {
                return false;
            }
            event.preventDefault();
            event.stopPropagation();
            if (next) { clearAndSelect(next); }
            return true;
        };

    /**
     * Year view keys: arrows, Home and End move focus by date, not by cell index, and always land on the In-Month Cell of the target
     * date. A target outside the range, or on a disabled date, does nothing. Ctrl / Meta + Left / Right are left to the range code.
     *
     * @param {KeyboardEvent<HTMLDivElement>} event - The key event
     * @param {HTMLElement} cell - The focused Year cell
     * @returns {boolean} `true` when the key was a Year cell key and has been handled
     */
    const processYearNavigation: (event: KeyboardEvent<HTMLDivElement>, cell: HTMLElement) => boolean =
        (event: KeyboardEvent<HTMLDivElement>, cell: HTMLElement): boolean => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) ||
                event.ctrlKey || event.metaKey || event.altKey) { return false; }
            const yearView: HTMLElement | null = cell.closest(`.${CSS_CLASSES.YEAR_VIEW}`);
            const stamp: number = parseInt(cell.getAttribute('data-date') ?? '', 10);
            if (!yearView || isNaN(stamp)) { return false; }
            event.preventDefault();
            event.stopPropagation();
            // The Scheduler marks RTL with its `sf-rtl` class (from the Provider direction) as well as through CSS direction.
            const rtl: boolean = !!yearView.closest(`.${CSS_CLASSES.RTL}`) || getElementDirection(yearView) === 'rtl';
            const visibleWeekdays: number[] = YearService.getVisibleWeekdays(context.firstDayOfWeek, context.showWeekend, context.workDays);
            const target: Date = YearService.getNextFocusDate(event.key as YearFocusKey, new Date(stamp), rtl, visibleWeekdays);
            const targetCell: HTMLElement | null = yearView.querySelector<HTMLElement>(
                `[data-date="${target.getTime()}"]:not(.${CSS_CLASSES.OTHER_MONTH})`);
            // No in-month cell means the date is outside the range; a disabled date is not focusable either.
            if (!targetCell || (context.dateRange && !DateService.isDateWithinRange(target, context.dateRange))) { return true; }
            yearView.querySelectorAll<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}[tabindex="0"]`).forEach((other: HTMLElement): void => {
                other.tabIndex = -1;
            });
            targetCell.tabIndex = 0;
            targetCell.focus();
            return true;
        };

    const handleKey: (event: KeyboardEvent<HTMLDivElement>) => void = (event: KeyboardEvent<HTMLDivElement>): void => {
        if (!keyboardNavigation) { return; }

        const targetElement: HTMLElement = event.target as HTMLElement;

        if (targetElement && ['INPUT', 'TEXTAREA', 'SELECT'].indexOf(targetElement.tagName) > -1 && targetElement.closest(`.${CSS_CLASSES.POPUP_WRAPPER}`)) {
            return;
        }

        if (targetElement?.closest?.(`.${CSS_CLASSES.INLINE_SUBJECT}`)) {
            return;
        }

        const isClipboardCombo: boolean = event.ctrlKey || event.metaKey;
        const inEditableContext: boolean = !!targetElement && (
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(targetElement.tagName) ||
            targetElement.isContentEditable === true ||
            !!targetElement.closest?.(
                `[role="dialog"], [role="textbox"], .${CSS_CLASSES.POPUP_WRAPPER}, ` +
                `.${CSS_CLASSES.MORE_POPUP_WRAPPER}, .${CSS_CLASSES.CALENDAR_POPUP_CONTAINER}`)
        );
        const clipboardEnabled: boolean = context.clipboard?.enable === true && !inEditableContext;
        if (clipboardEnabled && isClipboardCombo) {
            if (event.key === 'c' || event.key === 'C') {
                processCopy(event);
                return;
            }
            if (event.key === 'x' || event.key === 'X') {
                processCut(event);
                return;
            }
            if (event.key === 'v' || event.key === 'V') {
                processPaste(event);
                return;
            }
        }
        if (clipboardEnabled && event.key === 'Escape') {
            processEscape(event);
            return;
        }

        if (event.shiftKey && event.altKey && event.code === 'KeyY') {
            processToday(event);
            return;
        }

        if (event.altKey && event.code >= 'Digit1' && event.code <= 'Digit6') {
            processViewNavigation(event);
            return;
        }

        if (context.isTimelineYearView && processTimelineYearNavigation(event)) { return; }

        const yearCell: HTMLElement | null = targetElement?.closest?.(`.${CSS_CLASSES.YEAR_VIEW} .${CSS_CLASSES.WORK_CELLS}`) ?? null;
        if (yearCell && processYearNavigation(event, yearCell)) {
            return;
        }

        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) &&
            !(targetElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(targetElement.tagName)) && processVirtualNavigation(event)) {
            return;
        }

        switch (event.key) {
        case 'Home': {
            processHome(event);
            break;
        }
        case 'ArrowUp': {
            if (!event.ctrlKey && !event.metaKey && (targetElement?.closest?.('.' + CSS_CLASSES.WORK_CELLS))) {
                processCellNavigation(Direction.Up, event);
            }
            break;
        }
        case 'ArrowDown': {
            if (!event.ctrlKey && !event.metaKey) {
                if (targetElement?.closest?.('.' + CSS_CLASSES.WORK_CELLS)) {
                    processCellNavigation(Direction.Down, event);
                }
            }
            break;
        }
        case 'Delete': {
            processDelete(event);
            break;
        }
        case 'ArrowLeft': {
            if (event.ctrlKey || event.metaKey) {
                processPreviousView(event);
                focusElement(schedulerRef?.current?.element, '.sf-previous-icon');
            } else {
                if (targetElement?.closest?.('.' + CSS_CLASSES.WORK_CELLS)) {
                    processCellNavigation(Direction.Left, event);
                }
            }
            break;
        }
        case 'ArrowRight': {
            if (event.ctrlKey || event.metaKey) {
                processNextView(event);
                focusElement(schedulerRef?.current?.element, '.sf-next-icon');
            } else {
                if (targetElement?.closest?.('.' + CSS_CLASSES.WORK_CELLS)) {
                    processCellNavigation(Direction.Right, event);
                }
            }
            break;
        }
        default:
            break;
        }
    };

    return handleKey;
};

export default useKeyboard;
