import { useState, useCallback, useMemo, MouseEvent, KeyboardEvent } from 'react';
import { DateService } from '../services/DateService';
import { useProviderContext, formatDate } from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { SchedulerDateChangeEvent } from '../types/scheduler-types';
import { ViewService } from '../services/ViewService';
import { CSS_CLASSES } from '../common/constants';

/**
 * Interface for date header cell data
 *
 * @private
 */
export interface DateHeaderCell {
    /**
     * The date for this cell
     */
    date?: Date;

    /**
     * Display name of the weekday
     */
    dayName: string;

    /**
     * The date for this cell
     */
    dateNumber?: string;

    /**
     * Whether this date is today
     */
    isToday?: boolean;

    /**
     * Whether this date is a weekend
     */
    isWeekend?: boolean;

    /**
     * Whether the date is outside the configured minDate/maxDate range
     */
    isDisabled?: boolean;

    /**
     * CSS class names for the cell
     */
    className: string;

    /**
     * Unique key for React rendering
     */
    key: string;
}

/**
 * Interface for date header hook result
 *
 * @private
 */
interface DateHeaderResult {
    /**
     * Processed header cells data for date headers
     * (For day/week/workweek views: date cells)
     */
    headerCells: DateHeaderCell[];

    /**
     * Whether the all-day section is collapsed
     */
    isAllDayCollapsed: boolean;

    /**
     * Whether to show the all-day toggle button
     */
    showAllDayToggle: boolean;

    /**
     * Week number for the current date range
     */
    weekNumber: number | null;

    /**
     * Toggle the collapsed state of all-day section
     */
    toggleAllDayCollapse: () => void;

    /**
     * Callback to handle changes in more events indicator state
     */
    handleMoreEventsChange: (hasMoreEvents: boolean) => void;
}

/**
 * Custom hook for date header logic
 *
 * @returns {DateHeaderResult} Date header data and functions
 * @private
 */
export function useDateHeader(): DateHeaderResult {

    const { renderDates } = useSchedulerRenderDatesContext();
    const { showWeekNumber, workDays, weekRule, firstDayOfWeek, timezone, dateRange } = useSchedulerPropsContext();
    const { locale } = useProviderContext();

    const [isAllDayCollapsed, setIsAllDayCollapsed] = useState<boolean>(true);
    const [showAllDayToggle, setShowAllDayToggle] = useState<boolean>(false);

    const weekNumber: number | null = renderDates.length > 0 && showWeekNumber
        ? DateService.getWeekNumber(renderDates[0], weekRule, firstDayOfWeek)
        : null;

    const handleMoreEventsChange: (hasMoreEvents: boolean) => void = useCallback((hasMoreEvents: boolean): void => {
        setShowAllDayToggle(hasMoreEvents);
    }, []);

    const toggleAllDayCollapse: () => void = useCallback((): void => {
        setIsAllDayCollapsed((prevState: boolean) => !prevState);
    }, []);

    const currentTime: Date = DateService.getCurrentTime(timezone);
    const headerCells: DateHeaderCell[] = useMemo((): DateHeaderCell[] => {
        return renderDates.map((date: Date, index: number): DateHeaderCell => {
            const isToday: boolean = DateService.isSameDay(date, currentTime);
            const isWeekend: boolean = DateService.isWeekend(date, workDays);
            const dayName: string = formatDate(date, { type: 'date', skeleton: 'E', locale });
            const dateNumber: string = formatDate(date, { type: 'date', skeleton: 'd', locale });

            const isDisabled: boolean = !DateService.isDateWithinRange(date, dateRange);
            const cellClassNames: string = [
                'sf-header-cells',
                isDisabled ? CSS_CLASSES.DISABLED : '',
                isToday ? 'sf-current-day' : '',
                isWeekend ? 'sf-weekend' : ''
            ].filter(Boolean).join(' ');

            return {
                date,
                dayName,
                dateNumber,
                isToday,
                isWeekend,
                isDisabled,
                className: cellClassNames,
                key: `sf-header-cells-${index}`
            };
        });
    }, [renderDates, currentTime, workDays, locale, dateRange]);

    return {
        headerCells,
        isAllDayCollapsed,
        showAllDayToggle,
        weekNumber,
        toggleAllDayCollapse,
        handleMoreEventsChange
    };
}

/**
 * Interface for navigate hook result
 */
interface NavigateResult {

    /**
     * Handle date click or key activation to navigate to day view (for vertical views).
     * With `isTimelineYear` the target is TimelineDay, else Day, whichever is offered.
     */
    handleDateClick: (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date, isTimelineView?: boolean,
        isTimelineYear?: boolean) => void;
}

/**
 * Custom hook for date navigation logic
 *
 * @returns {NavigateResult} Date header data and functions
 * @private
 */
export function useNavigate(): NavigateResult {

    const {
        onViewChange,
        onSelectedDateChange, getAvailableViews, dateRange
    } = useSchedulerPropsContext();

    /**
     * Handle date click or key activation to navigate to day view
     *
     * @param {MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>} event - The event that initiated the date activation.
     * @param {Date} date - The date that was activated
     * @param {boolean} isTimeline - Whether the activation occurred in a timeline view
     * @param {boolean} isTimelineYear - Whether it occurred on a Timeline year day number: leads to TimelineDay, else Day
     */
    const handleDateClick: (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date, isTimeline?: boolean,
        isTimelineYear?: boolean) => void =
    useCallback((event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date, isTimeline?: boolean,
                 isTimelineYear?: boolean): void => {
        event.preventDefault();
        event.stopPropagation();
        if (!DateService.isDateWithinRange(date, dateRange)) { return; }
        const dateChangeEvent: SchedulerDateChangeEvent = { value: date };
        let targetView: string | null;
        if (isTimelineYear) {
            targetView = ViewService.getDateActivationTarget(getAvailableViews);
        } else {
            const isDayViewAvailable: boolean = ViewService.isDayViewAvailable(getAvailableViews);
            const isAgendaViewAvailable: boolean = ViewService.isAgendaViewAvailable(getAvailableViews);
            targetView = isTimeline ? (isAgendaViewAvailable ? 'Agenda' : null) : (isDayViewAvailable ? 'Day' : null);
        }
        if (targetView) {
            onSelectedDateChange(dateChangeEvent);
            onViewChange({ value: targetView });
        }
    }, [onSelectedDateChange, onViewChange, getAvailableViews, dateRange]);

    return {
        handleDateClick
    };
}
