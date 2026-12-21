import { MouseEvent, useCallback, useMemo } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { DateService } from '../services/DateService';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { MAX_EVENTS_STACK_MONTH } from '../utils/default-props';
import { ProcessedEventsData, TimelineYearCell, TimelineYearCellEvents, TimelineYearRow } from '../types/internal-interface';
import { useMonthEvents, UseMonthEventsResult } from './useMonthEvents';
import { useMoreIndicator } from './useMoreIndicator';

/**
 * Result of {@link useTimelineYearEvents}.
 *
 * @private
 */
export interface UseTimelineYearEventsResult {
    /**
     * Visible dates of the month row, in column order. Fillers and hidden weekdays have none. `DayEvent` positions a segment by them.
     */
    rowDates: Date[];

    /**
     * Number of event lanes the row has to fit: the drawn lanes, plus one for "+N more" when any day has hidden events. 0 without events.
     */
    lanes: number;

    /**
     * What one day cell draws besides its day number.
     */
    getCellEvents: (date: Date) => TimelineYearCellEvents;

    /**
     * Click handler of the "+N more" indicator: raises `onMoreEventsClick` and opens the more popup for that day.
     */
    handleMoreClick: (e: MouseEvent<HTMLElement>, startDate: Date, resource?: ResourceLevel, endDate?: Date) => void;
}

/**
 * A multi-day event is drawn once per row, by its first visible day; its other days only count towards "+N more".
 *
 * @param {ProcessedEventsData} eventInfo - One day of an event.
 * @returns {boolean} `true` when this day carries the drawn segment.
 * @private
 */
function isFirstOfEvent(eventInfo: ProcessedEventsData): boolean {
    const { totalSegments, isFirstSegmentInRenderRange } = eventInfo;
    return !totalSegments || totalSegments <= 1 || !!isFirstSegmentInRenderRange;
}

/**
 * Events of one month row of the not-grouped Timeline year layout.
 *
 * The visible dates of the row go through the Month pipeline (`useMonthEvents` -> `EventService.processDayEvents`), so lanes are
 * assigned per row: start ascending, then duration descending, each event taking the first free lane. An event that crosses a month
 * end has one segment in each row it touches, each with its own lane. Because the dates are the visible ones, a hidden weekday takes no
 * column and a segment is as wide as the visible days it covers.
 *
 * @param {TimelineYearRow} row - The month row.
 * @returns {UseTimelineYearEventsResult} Lanes, per-cell events and the "+N more" handler.
 * @private
 */
export function useTimelineYearEvents(row: TimelineYearRow): UseTimelineYearEventsResult {
    const { maxEventsStack, rowAutoHeight } = useSchedulerPropsContext();
    const limit: number = maxEventsStack ?? MAX_EVENTS_STACK_MONTH;
    const rowDates: Date[] = useMemo((): Date[] => row.cells
        .filter((cell: TimelineYearCell): boolean => !!cell.date)
        .map((cell: TimelineYearCell): Date => cell.date as Date), [row]);

    const {
        getVisibleEvents,
        getAlldayBlockEvent,
        getHiddenEventCount,
        getAllEventsForDate,
        hasBlockIndicator,
        hasAllDayBlock
    }: UseMonthEventsResult = useMonthEvents(rowDates, limit);
    const { handleMoreClick } = useMoreIndicator(getAllEventsForDate);

    const lanes: number = useMemo((): number => {
        let highest: number = -1;
        let hasMore: boolean = false;
        rowDates.forEach((date: Date): void => {
            const dateKey: string = DateService.generateDateKey(date);
            getVisibleEvents(dateKey).forEach((eventInfo: ProcessedEventsData): void => {
                highest = Math.max(highest, eventInfo.positionIndex ?? 0);
            });
            hasMore = hasMore || getHiddenEventCount(dateKey) > 0;
        });
        return highest + 1 + (hasMore ? 1 : 0);
    }, [rowDates, getVisibleEvents, getHiddenEventCount]);

    const getCellEvents: (date: Date) => TimelineYearCellEvents = useCallback((date: Date): TimelineYearCellEvents => {
        const dateKey: string = DateService.generateDateKey(date);
        const result: TimelineYearCellEvents = {
            segments: [],
            hiddenCount: rowAutoHeight ? 0 : getHiddenEventCount(dateKey),
            hasBlockIndicator: hasBlockIndicator(dateKey)
        };
        if (hasAllDayBlock(dateKey)) {
            const blockSegment: ProcessedEventsData = getAlldayBlockEvent(dateKey);
            if (blockSegment && isFirstOfEvent(blockSegment)) {
                result.blockSegment = blockSegment;
                return result;
            }
        }
        result.segments = getVisibleEvents(dateKey)
            .filter((eventInfo: ProcessedEventsData): boolean => !eventInfo.event.isBlock && isFirstOfEvent(eventInfo));
        return result;
    }, [rowAutoHeight, getHiddenEventCount, hasBlockIndicator, hasAllDayBlock, getAlldayBlockEvent, getVisibleEvents]);

    return { rowDates, lanes, getCellEvents, handleMoreClick };
}

export default useTimelineYearEvents;
