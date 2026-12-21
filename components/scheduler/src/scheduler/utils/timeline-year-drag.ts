import { CSS_CLASSES } from '../common/constants';
import { EventModel, SchedulerResource } from '../types/scheduler-types';
import { ProcessedEventsData } from '../types/internal-interface';
import { EventService, EVENTS_GAP } from '../services/EventService';
import { DateService } from '../services/DateService';

/**
 * Cell of a Timeline year month row that a pointer is over (T-032, spec 9.8).
 *
 * A filler (`sf-other-month`) is not a drop target of its own: a leading filler resolves to the first real day of its row and a trailing
 * filler to the last one, so the row comes from where the pointer is, never from the filler's date. Month cells of the grouped layout and
 * day cells resolve to themselves.
 *
 * @param {Element[]} elements - Elements under the pointer, topmost first
 * @param {Element | null} target - Event target, used when nothing under the pointer matches
 * @returns {HTMLElement | null} The real cell, or null when the pointer is not over a cell or filler
 * @private
 */
export function resolveTimelineYearCell(elements: Element[], target: Element | null): HTMLElement | null {
    const candidates: Element[] = target ? [...elements, target] : elements;
    for (const element of candidates) {
        const cell: HTMLElement | null = element?.closest?.(`.${CSS_CLASSES.WORK_CELLS}[data-date]`) as HTMLElement | null;
        if (cell) { return cell; }
        const filler: HTMLElement | null = element?.closest?.(`.${CSS_CLASSES.OTHER_MONTH}`) as HTMLElement | null;
        const row: HTMLElement | null = filler?.parentElement ?? null;
        if (!filler || !row) { continue; }
        const days: HTMLElement[] = Array.from(row.children).filter((child: Element): boolean =>
            child.classList.contains(CSS_CLASSES.WORK_CELLS) && child.hasAttribute('data-date')) as HTMLElement[];
        if (days.length === 0) { continue; }
        const isLeading: boolean = !!(filler.compareDocumentPosition(days[0]) & Node.DOCUMENT_POSITION_FOLLOWING);
        return isLeading ? days[0] : days[days.length - 1];
    }
    return null;
}

/**
 * Clone segments of a dragged event in the not-grouped Timeline year layout. A thin wrapper over the Month pipeline: the mounted month rows
 * are the "weeks" handed to `EventService.splitEventByWeek` (segments, overflow flags, columns) and the width and span count follow
 * `cloneEventPosition` / `processCloneEvent` (visible days x cell width - EVENTS_GAP, `getDaysCount`). Only the cell lookup is specific:
 * rows hold fillers and are virtualized, so cells are found by `data-date`, not by index.
 *
 * @param {HTMLElement | null} root - The Scheduler element
 * @param {EventModel} event - The event at its previewed position
 * @param {boolean} isRtl - Whether the layout is right-to-left
 * @param {SchedulerResource[]} [resources] - Resources used to resolve the clone color
 * @param {string} [resourceColorField] - Resource level whose color is used
 * @returns {ProcessedEventsData[]} Segments for `DayEventClone`; empty when the clone container is not mounted
 * @private
 */
export function buildTimelineYearCloneSegments(
    root: HTMLElement | null, event: EventModel, isRtl: boolean,
    resources?: SchedulerResource[], resourceColorField?: string
): ProcessedEventsData[] {
    const container: HTMLElement | null = root?.querySelector(`.${CSS_CLASSES.DAY_CLONE_CONTAINER}`) ?? null;
    if (!root || !container) { return []; }
    const containerRect: DOMRect = container.getBoundingClientRect();
    const rows: HTMLElement[] = Array.from(root.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS_ROW}`));
    const rowCells: HTMLElement[][] = rows.map((row: HTMLElement): HTMLElement[] =>
        Array.from(row.querySelectorAll(`.${CSS_CLASSES.WORK_CELLS}[data-date]`)));
    const rowDates: Date[][] = rowCells.map((cells: HTMLElement[]): Date[] =>
        cells.map((cell: HTMLElement): Date => new Date(Number(cell.getAttribute('data-date')))));
    const populated: Date[][] = rowDates.filter((dates: Date[]): boolean => dates.length > 0);
    const segments: ProcessedEventsData[] = EventService.splitEventByWeek(populated, event);
    const isMultiDay: boolean = EventService.isMultiDayEvent(event);
    const resourceColor: string | undefined = EventService.getResourceColor(event, resources, resourceColorField);
    return segments.map((segment: ProcessedEventsData, index: number): ProcessedEventsData => {
        const cells: HTMLElement[] = rowCells.filter((row: HTMLElement[]): boolean => row.length > 0)[segment.rowIndex];
        const startKey: number = DateService.normalizeDate(segment.startDate).getTime();
        const first: HTMLElement = cells[Math.max(0, cells.findIndex((cell: HTMLElement): boolean => Number(cell.getAttribute('data-date')) === startKey))];
        const { visibleDayCount } = DateService.getVisibleAndStartDays(
            segment.week, DateService.normalizeDate(segment.startDate), DateService.normalizeDate(segment.endDate), event);
        const firstRect: DOMRect = first.getBoundingClientRect();
        const header: HTMLElement | null = first.querySelector(`.${CSS_CLASSES.DATE_HEADER_CONTAINER}`);
        segment.eventStyle = {
            top: `${firstRect.top - containerRect.top + (header?.offsetHeight ?? 0)}px`,
            width: `${Math.max(0, firstRect.width * visibleDayCount - EVENTS_GAP)}px`,
            insetInlineStart: `${isRtl ? containerRect.right - firstRect.right : firstRect.left - containerRect.left}px`,
            ...(resourceColor ? { backgroundColor: resourceColor } : {})
        };
        segment.guid = event.guid;
        segment.eventKey = `${event.guid}-clone-${index}`;
        segment.segmentIndex = index;
        segment.totalSegments = isMultiDay ? DateService.getDaysCount(segment.startDate, segment.endDate, event.isAllDay) : 1;
        return segment;
    });
}
