import { KeyboardEvent, MouseEvent, useCallback, useMemo, useRef, useState, RefObject } from 'react';
import { formatDate, useProviderContext } from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useMoreIndicator } from './useMoreIndicator';
import { useSchedulerPopupContext } from '../context/scheduler-popup-state-context';
import { clearAndSelect } from '../utils/actions';
import { SchedulerCellClickEvent } from '../types/scheduler-types';
import { useSchedulerLocalization } from '../common/locale';
import { DateService } from '../services/DateService';
import { EventService } from '../services/EventService';
import { YearMonthGrid, YearService } from '../services/YearService';
import { CSS_CLASSES, YEAR_CELL_NAME_FORMAT, YEAR_MONTH_FORMAT, YEAR_WEEKDAY_FORMAT, YEAR_WEEKDAY_LABEL_FORMAT } from '../common/constants';
import { ProcessedEventsData, YearCellEvents, YearCellModel, YearGridModel, YearMonthModel, YearWeekModel, YearWeekdayModel } from '../types/internal-interface';

/** @private */
export interface UseYearViewResult {
    /** Months, weeks and cells of the range, and the weekday header names. */
    grid: YearGridModel;
    /** Time value of the one cell that is a tab stop: the focused or selected date, else the first active date of the range. */
    tabStopTime: number;
    /** Time value of the selected date, or -1 when nothing is selected in this range. */
    selectedTime: number;
    /** Records the in-month cell that has focus, so it becomes the tab stop. */
    handleFocusCell: (date: Date) => void;
    /** Time value of today in the scheduler time zone. */
    todayTime: number;
    /** Whether a week-number column is drawn. */
    showWeekNumber: boolean;
    /**
     * Event state of the 42 cells of a month by cell key. The map keeps its identity while its content is
     * unchanged, so a memoised month does not re-render when events change in another month.
     */
    getMonthEvents: (monthKey: string) => Map<string, YearCellEvents>;
    /** Click, Enter or Space on a cell: select it, raise `onCellClick`, then open the More Events popup for the date. */
    handleActivate: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => void;
    /** Double-click on a cell: open the editor in Add mode, all-day. */
    handleDoubleClick: (e: MouseEvent<HTMLElement>, date: Date) => void;
}

/**
 * Model of the Year view: the Month Grids of the range with their formatted text, computed from the selected date and the
 * view props. It does not read the render dates, so the grids are right in the frame before the render dates catch up.
 *
 * @returns {UseYearViewResult} The grid model and the cell states that depend on the date
 * @private
 */
export function useYearView(): UseYearViewResult {
    const { locale } = useProviderContext();
    const { selectedDate, firstMonthOfYear, monthsCount, interval, firstDayOfWeek, weekRule, showWeekNumber, timezone,
        showWeekend, workDays, resources, cellClickCallback, onCellDoubleClick, readOnly, quickPopupRef,
        dateRange } = useSchedulerPropsContext();
    const { eventsData } = useSchedulerEventsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { groupConfig } = useResourceGroupingContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');

    // Selection and the roving tab stop belong to one range: a different range starts with neither, as a new view does.
    const [interaction, setInteraction] = useState<{ rangeStart: number; selected: number; active: number }>(
        { rangeStart: NaN, selected: -1, active: -1 });
    const minTime: number | undefined = dateRange?.min?.getTime();
    const maxTime: number | undefined = dateRange?.max?.getTime();
    const range: { start: Date; end: Date } = YearService.getRange(selectedDate, firstMonthOfYear, monthsCount, interval);
    const rangeStart: number = range.start.getTime();
    const rangeEnd: number = range.end.getTime();
    const ownInteraction: boolean = interaction.rangeStart === rangeStart;
    const selectedTime: number = ownInteraction ? interaction.selected : -1;
    const activeTime: number = ownInteraction ? interaction.active : -1;

    // `workDays` may be a new array with equal content on every parent render; compare it by content so the 12 months are not rebuilt.
    const visibleWeekdays: number[] = YearService.getVisibleWeekdays(firstDayOfWeek, showWeekend, workDays);
    const visibleKey: string = visibleWeekdays.join(',');
    const workDaysKey: string = Array.isArray(workDays) ? workDays.join(',') : '';

    const grid: YearGridModel = useMemo((): YearGridModel => {
        const grids: YearMonthGrid[] = YearService.getMonthGrids(
            { start: new Date(rangeStart), end: new Date(rangeEnd) }, firstDayOfWeek, visibleWeekdays);
        const format: (date: Date, pattern: string) => string = (date: Date, pattern: string): string =>
            formatDate(date, { type: 'dateTime', format: pattern, locale });
        const months: YearMonthModel[] = grids.map((monthGrid: YearMonthGrid): YearMonthModel => ({
            key: monthGrid.key,
            month: monthGrid.month,
            title: DateService.capitalizeFirstWord(format(monthGrid.month, YEAR_MONTH_FORMAT), 'single'),
            weeks: monthGrid.weeks.map((dates: Date[]): YearWeekModel => ({
                key: String(dates[0].getTime()),
                // The number of the full calendar week, as in Month: it is derived from the week of the date, so it is the same
                // for the first visible date and for the first date of the week.
                weekNumber: DateService.getWeekNumber(dates[0], weekRule, firstDayOfWeek),
                cells: dates.map((date: Date): YearCellModel => ({
                    key: String(date.getTime()),
                    date,
                    time: date.getTime(),
                    inMonth: date.getMonth() === monthGrid.month.getMonth() && date.getFullYear() === monthGrid.month.getFullYear(),
                    text: format(date, 'd'),
                    isWorkDay: DateService.isWorkDay(date, workDays)
                }))
            }))
        }));
        const firstWeek: YearCellModel[] = months.length > 0 ? months[0].weeks[0].cells : [];
        const weekdays: YearWeekdayModel[] = firstWeek.map((cell: YearCellModel): YearWeekdayModel => ({
            name: format(cell.date, YEAR_WEEKDAY_FORMAT),
            label: format(cell.date, YEAR_WEEKDAY_LABEL_FORMAT)
        }));
        return { months, weekdays, weekLabel: getString('week'), columns: visibleWeekdays.length };
    }, [rangeStart, rangeEnd, firstDayOfWeek, weekRule, locale, visibleKey, workDaysKey]);

    // The Day Index is used only while the render dates are the dates of this range. In the one frame where they still hold the
    // previous view's or range's dates, the grids draw with no markers instead of showing markers on the wrong dates.
    const datesMatchRange: boolean = !!renderDates?.length && renderDates[0].getTime() === rangeStart &&
        DateService.addDays(renderDates[renderDates.length - 1], 1).getTime() === rangeEnd;

    const eventsByDate: Map<string, ProcessedEventsData[]> = useMemo((): Map<string, ProcessedEventsData[]> => {
        if (!datesMatchRange) { return new Map<string, ProcessedEventsData[]>(); }
        // Same pipeline as Month: a date has the same events in both views. Grouping is ignored on purpose: one aggregate marker per date.
        const processed: ProcessedEventsData[] = EventService.processDayEvents(renderDates, eventsData, resources, groupConfig);
        return EventService.getEventsMap(renderDates, processed);
    }, [datesMatchRange, renderDates, eventsData, resources, groupConfig]);

    const cache: RefObject<Map<string, { signature: string; value: Map<string, YearCellEvents> }>> =
        useRef<Map<string, { signature: string; value: Map<string, YearCellEvents> }>>(new Map());
    const monthEvents: Map<string, Map<string, YearCellEvents>> = useMemo((): Map<string, Map<string, YearCellEvents>> => {
        const result: Map<string, Map<string, YearCellEvents>> = new Map<string, Map<string, YearCellEvents>>();
        grid.months.forEach((month: YearMonthModel): void => {
            const dates: Date[] = month.weeks.flatMap((week: YearWeekModel): Date[] =>
                week.cells.map((cell: YearCellModel): Date => cell.date));
            // A date outside minDate / maxDate shows no marker and no count, even when an event spans into it.
            const entries: { date: Date; count: number }[] = dates.map((date: Date): { date: Date; count: number } => ({
                date,
                count: !DateService.isDateWithinRange(date, dateRange) ? 0 : (eventsByDate.get(DateService.generateDateKey(date)) ?? [])
                    .filter((eventInfo: ProcessedEventsData): boolean => !eventInfo.event.isBlock).length
            }));
            const signature: string = `${locale}|${month.key}|${entries[0].date.getTime()}|${minTime}|${maxTime}|${entries.map(
                (entry: { count: number }): number => entry.count).join(',')}`;
            const previous: { signature: string; value: Map<string, YearCellEvents> } | undefined = cache.current.get(month.key);
            if (previous && previous.signature === signature) {
                result.set(month.key, previous.value);
                return;
            }
            const value: Map<string, YearCellEvents> = new Map<string, YearCellEvents>();
            entries.forEach(({ date, count }: { date: Date; count: number }): void => {
                const name: string = formatDate(date, { type: 'dateTime', format: YEAR_CELL_NAME_FORMAT, locale });
                value.set(String(date.getTime()), {
                    count,
                    disabled: !DateService.isDateWithinRange(date, dateRange),
                    label: count > 0 ? `${name}, ${YearService.getCountText(count, getString)}` : name
                });
            });
            cache.current.set(month.key, { signature, value });
            result.set(month.key, value);
        });
        return result;
    }, [grid, eventsByDate, locale, minTime, maxTime]);
    const getMonthEvents: (monthKey: string) => Map<string, YearCellEvents> = (monthKey: string): Map<string, YearCellEvents> =>
        monthEvents.get(monthKey);

    const getAllEventsForDate: (dateKey: string) => ProcessedEventsData[] = useCallback(
        (dateKey: string): ProcessedEventsData[] => (eventsByDate.get(dateKey) ?? []).filter(
            (eventInfo: ProcessedEventsData): boolean => !eventInfo.event.isBlock), [eventsByDate]);
    const { handleMoreClick } = useMoreIndicator(getAllEventsForDate);
    const { morePopupHide } = useSchedulerPopupContext();

    // The In-Month Cell of a date, which is the one that is selected, even when its Other-Month copy was the target.
    const getInMonthCell: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => HTMLElement =
        (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date): HTMLElement => {
            const scheduler: HTMLElement | null = (e.currentTarget as HTMLElement).closest(`.${CSS_CLASSES.SCHEDULER}`);
            return scheduler?.querySelector<HTMLElement>(
                `.${CSS_CLASSES.YEAR_VIEW} [data-date="${date.getTime()}"]:not(.${CSS_CLASSES.OTHER_MONTH})`) ?? e.currentTarget as HTMLElement;
        };

    const createArgs: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => SchedulerCellClickEvent =
        (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date): SchedulerCellClickEvent => {
            const startTime: Date = new Date(date);
            startTime.setHours(0, 0, 0, 0);
            return {
                cancel: false,
                nativeEvent: e.nativeEvent as globalThis.MouseEvent,
                startTime,
                endTime: new Date(startTime),
                isAllDay: true,
                element: getInMonthCell(e, date)
            };
        };

    // clearAndSelect keeps the shared selection memory and moves focus. The selected class, aria-selected and the tab stop are
    // rendered by React from `interaction`, so a later re-render of the cell cannot drop or duplicate them.
    const selectCell: (cell: HTMLElement, date: Date) => void = (cell: HTMLElement, date: Date): void => {
        clearAndSelect(cell);
        setInteraction({ rangeStart, selected: date.getTime(), active: date.getTime() });
    };

    const handleFocusCell: (date: Date) => void = (date: Date): void => {
        if (!DateService.isDateWithinRange(date, dateRange)) { return; }
        setInteraction((previous: { rangeStart: number; selected: number; active: number }) =>
            previous.rangeStart === rangeStart && previous.active === date.getTime()
                ? previous : { rangeStart, selected: previous.rangeStart === rangeStart ? previous.selected : -1, active: date.getTime() });
    };

    // Year has its own handler instead of useCellInteraction: that one is skipped under readOnly, ignores header targets
    // and its onCellClick opens the cell quick info popup, none of which fits a Year cell.
    const handleActivate: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => void =
        (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date): void => {
            if (!DateService.isDateWithinRange(date, dateRange)) { return; }
            const inMonthCell: HTMLElement = getInMonthCell(e, date);
            selectCell(inMonthCell, date);
            if (cellClickCallback) {
                const args: SchedulerCellClickEvent = createArgs(e, date);
                cellClickCallback(args);
                if (args.cancel) { return; }
            }
            handleMoreClick(
                e as MouseEvent<HTMLElement>, date, undefined, undefined, { anchor: e.currentTarget as HTMLElement, allowEmpty: true }
            );
        };

    const handleDoubleClick: (e: MouseEvent<HTMLElement>, date: Date) => void = (e: MouseEvent<HTMLElement>, date: Date): void => {
        if (readOnly || !DateService.isDateWithinRange(date, dateRange)) { return; }
        selectCell(getInMonthCell(e, date), date);
        quickPopupRef?.current?.hide?.();
        morePopupHide();
        const args: SchedulerCellClickEvent = createArgs(e, date);
        onCellDoubleClick?.(args);
    };

    const today: Date = DateService.getCurrentTime(timezone);
    const todayTime: number = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

    // The one tab stop is the first date of the range that has a cell and is enabled: a visible weekday inside the range and inside
    // minDate / maxDate. A stored focus or selection on a date that has since become hidden (showWeekend or workDays changed) is ignored.
    const hasCell: (time: number) => boolean = (time: number): boolean =>
        time >= rangeStart && time < rangeEnd && visibleWeekdays.includes(new Date(time).getDay());
    const firstActive: Date = DateService.clampDate(new Date(rangeStart), dateRange);
    while (firstActive.getTime() < rangeEnd && !(hasCell(firstActive.getTime()) && DateService.isDateWithinRange(firstActive, dateRange))) {
        firstActive.setDate(firstActive.getDate() + 1);
    }
    const firstActiveTime: number = firstActive.getTime() < rangeEnd ? firstActive.getTime() : rangeStart;
    const tabStopTime: number = activeTime >= 0 && hasCell(activeTime) ? activeTime
        : selectedTime >= 0 && hasCell(selectedTime) ? selectedTime : firstActiveTime;

    return { grid, tabStopTime, selectedTime, handleFocusCell, todayTime, showWeekNumber: !!showWeekNumber, getMonthEvents,
        handleActivate, handleDoubleClick };
}

export default useYearView;
