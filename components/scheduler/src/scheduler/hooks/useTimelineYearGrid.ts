import { useMemo } from 'react';
import { cldrData, formatDate, getDefaultDateObject, getValue, useProviderContext } from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { DateService } from '../services/DateService';
import { TimelineYearService } from '../services/TimelineYearService';
import { CSS_CLASSES, TIMELINE_YEAR_MONTH_FORMAT } from '../common/constants';
import { TimelineYearCell, TimelineYearGrid, TimelineYearRow, TimelineYearWeekday } from '../types/internal-interface';

const WEEKDAY_KEYS: string[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Abbreviated weekday names by weekday (0 is Sunday). Uses the CLDR data like the other views and falls back to
 * formatting a known Sunday-to-Saturday week when the locale data is not loaded.
 *
 * @param {string} locale - Active locale
 * @returns {Map<number, string>} Seven names
 */
function getWeekdayNames(locale: string): Map<number, string> {
    const mode: string = 'gregorian';
    const data: Record<string, string> | undefined = !locale || locale === 'en' || locale === 'en-US'
        ? getValue('days.stand-alone.abbreviated', getDefaultDateObject(mode))
        : getValue(`main.${locale}.dates.calendars.${mode}.days.format.abbreviated`, cldrData);
    const loaded: Map<string, string> = new Map<string, string>(Object.entries(data ?? {}));
    const names: Map<number, string> = new Map<number, string>();
    WEEKDAY_KEYS.forEach((key: string, dayIndex: number): void => {
        const reference: Date = new Date(2023, 0, 1);
        reference.setDate(1 + dayIndex);
        names.set(dayIndex, loaded.get(key) ?? formatDate(reference, { type: 'dateTime', format: 'E', locale }));
    });
    return names;
}

/**
 * Grid model of the not-grouped Timeline year layout: weekday headers, one row per month and one cell per visible column.
 * Rebuilt only when the content of its inputs changes, not when the view props are re-supplied with equal values.
 *
 * @returns {TimelineYearGrid} Columns, weekday headers and month rows
 * @private
 */
export function useTimelineYearGrid(): TimelineYearGrid {
    const { locale } = useProviderContext();
    const { firstDayOfWeek, showWeekend, workDays, dateRange, timezone, dateFormat } = useSchedulerPropsContext();
    const { renderDates } = useSchedulerRenderDatesContext();

    // The inputs below are compared by content: `renderDates` and `workDays` are arrays that may be new objects with equal content, and
    // `renderDates` is always one contiguous run of days, so its length and ends identify it. Today is read when an input changes,
    // as in the weekday header of the other views, so a tab left open past midnight updates on the next navigation.
    const datesKey: string = `${renderDates?.length ?? 0}:${renderDates?.[0]?.getTime()}:${renderDates?.[renderDates.length - 1]?.getTime()}`;
    const workDaysKey: string = (workDays ?? []).join(',');
    const minTime: number | undefined = dateRange?.min?.getTime();
    const maxTime: number | undefined = dateRange?.max?.getTime();

    return useMemo((): TimelineYearGrid => {
        const months: Date[] = TimelineYearService.getMonths(renderDates ?? []);
        const columns: number[] = TimelineYearService.getColumns(months, firstDayOfWeek, showWeekend, workDays ?? []);
        const today: Date = DateService.getCurrentTime(timezone);
        const todayMonthKey: string = TimelineYearService.getMonthKey(today);
        const todayMonth: Date | undefined = months.find(
            (month: Date): boolean => TimelineYearService.getMonthKey(month) === todayMonthKey);
        // The one column that holds today: the lead of today's month plus its day of the month.
        const todayColumn: number = todayMonth
            ? TimelineYearService.getLead(todayMonth, firstDayOfWeek) + today.getDate() - 1 : -1;
        const names: Map<number, string> = getWeekdayNames(locale);

        const weekdays: TimelineYearWeekday[] = columns.map((column: number): TimelineYearWeekday => {
            const dayIndex: number = TimelineYearService.getWeekdayAtColumn(column, firstDayOfWeek);
            return {
                key: `weekday-${column}`,
                dayIndex,
                name: names.get(dayIndex),
                className: column === todayColumn
                    ? `${CSS_CLASSES.HEADER_CELLS} ${CSS_CLASSES.CURRENT_DATE}` : CSS_CLASSES.HEADER_CELLS
            };
        });

        const rows: TimelineYearRow[] = months.map((month: Date): TimelineYearRow => {
            const monthKey: string = TimelineYearService.getMonthKey(month);
            const endDate: Date = new Date(2000, 0, 1);
            endDate.setFullYear(month.getFullYear(), month.getMonth() + 1, 1);
            const cells: TimelineYearCell[] = columns.map((column: number): TimelineYearCell => {
                const date: Date | null = TimelineYearService.getCellDate(month, column, firstDayOfWeek);
                const key: string = `${monthKey}-${column}`;
                if (!date) {
                    return { key, column, date, disabled: false, className: CSS_CLASSES.OTHER_MONTH, displayText: '' };
                }
                const disabled: boolean = !!dateRange && !DateService.isDateWithinRange(date, dateRange);
                let className: string = CSS_CLASSES.WORK_CELLS;
                if (DateService.isWorkDay(date, workDays)) { className += ` ${CSS_CLASSES.WORK_DAYS}`; }
                if (DateService.isSameDay(date, today)) { className += ` ${CSS_CLASSES.CURRENT_DATE}`; }
                if (disabled) { className += ` ${CSS_CLASSES.DISABLED}`; }
                return { key, column, date, disabled, className, displayText: formatDate(date, { type: 'dateTime', format: 'd', locale }) };
            });
            const title: string = formatDate(month, { type: 'dateTime', format: dateFormat || TIMELINE_YEAR_MONTH_FORMAT, locale });
            return {
                key: monthKey,
                month,
                endDate,
                title: dateFormat ? title : DateService.capitalizeFirstWord(title, 'single'),
                headerClassName: monthKey === todayMonthKey
                    ? `${CSS_CLASSES.TIMELINE_YEAR_MONTH_HEADER} ${CSS_CLASSES.CURRENT_DATE}` : CSS_CLASSES.TIMELINE_YEAR_MONTH_HEADER,
                cells
            };
        });

        return { weekdays, rows };
    }, [datesKey, firstDayOfWeek, showWeekend, workDaysKey, minTime, maxTime, timezone, locale, dateFormat]);
}

export default useTimelineYearGrid;
