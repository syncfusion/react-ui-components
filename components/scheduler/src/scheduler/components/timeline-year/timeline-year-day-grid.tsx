import { FC, JSX, ReactNode, RefObject, useLayoutEffect, useRef } from 'react';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { useOnScroll } from '../../hooks/useOnScroll';
import { useTimelineYearGrid } from '../../hooks/useTimelineYearGrid';
import { TimelineYearService } from '../../services/TimelineYearService';
import { CSS_CLASSES, TIMELINE_YEAR_MONTH_KEY_ATTRIBUTE } from '../../common/constants';
import { TimelineYearGrid, TimelineYearRow as TimelineYearRowModel } from '../../types/internal-interface';
import { TimelineYearHeader } from './timeline-year-header';
import { TimelineYearRow } from './timeline-year-row';

/**
 * Not-grouped Timeline year layout: a weekday header row and one row per month, inside the scroll container.
 * After the selected date moves to another month, that month's row is scrolled to the top, below the sticky header.
 *
 * @private
 * @returns {JSX.Element} The day grid.
 */
export const TimelineYearDayGrid: FC = (): JSX.Element => {
    const { selectedDate, firstMonthOfYear, monthsCount, interval } = useSchedulerPropsContext();
    const { onScroll } = useOnScroll();
    const grid: TimelineYearGrid = useTimelineYearGrid();
    const scrollRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const headerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const handledMonth: RefObject<string | null> = useRef<string | null>(null);
    const selectedMonth: string = TimelineYearService.getMonthKey(selectedDate);
    // The render dates follow the selected date one commit later. Rows belong to the current selection only when they start
    // where the window of the selected date starts; a window that overlaps the old one would otherwise be scrolled too early.
    const windowStart: number = TimelineYearService.getWindow(selectedDate, firstMonthOfYear, monthsCount, interval).start.getTime();
    const rowsReady: boolean = grid.rows.length > 0 && grid.rows[0].month.getTime() === windowStart;

    // The first render keeps the initial top-left position. After that the selected month's row is scrolled once, when its rows are ready.
    useLayoutEffect(() => {
        if (handledMonth.current === null) {
            handledMonth.current = selectedMonth;
            return;
        }
        if (handledMonth.current === selectedMonth || !rowsReady) { return; }
        const container: HTMLDivElement = scrollRef.current;
        const row: Element | null = container.querySelector(`[${TIMELINE_YEAR_MONTH_KEY_ATTRIBUTE}="${selectedMonth}"]`);
        if (!row) { return; }
        handledMonth.current = selectedMonth;
        const headerHeight: number = headerRef.current.getBoundingClientRect().height;
        const rowOffset: number = row.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientTop;
        container.scrollTop += rowOffset - headerHeight;
    }, [selectedMonth, rowsReady]);

    return (
        <div ref={scrollRef} className={CSS_CLASSES.MAIN_SCROLL_CONTAINER} tabIndex={0} onScroll={onScroll} role="grid">
            <div ref={headerRef} className={CSS_CLASSES.STICKY_HEADER}>
                <TimelineYearHeader weekdays={grid.weekdays} />
            </div>
            <div className={CSS_CLASSES.CONTENT_SECTION}>
                <div className={CSS_CLASSES.WORK_CELLS_CONTAINER}>
                    <div className={CSS_CLASSES.DAY_CLONE_CONTAINER} />
                    {grid.rows.map((row: TimelineYearRowModel): ReactNode => (
                        <TimelineYearRow key={row.key} row={row} />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default TimelineYearDayGrid;
