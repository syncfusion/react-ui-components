import { View, WeekRule } from '../types/enums';
import { ActiveViewProps, TimelineProcessedEvent, TimelineSlot, TimeSlot } from '../types/internal-interface';
import { TimeScaleProps, WorkHoursProps, EventModel } from '../types/scheduler-types';
import { cldrData, formatDate, getDefaultDateObject, getValue } from '@syncfusion/react-base';
import { TimelineYearService } from './TimelineYearService';
import { YearService } from './YearService';
import { useSchedulerLocalization } from '../../scheduler/common/locale';
import { Timezone } from './Timezone';

export const DAYS_PER_WEEK: number = 7;
export const MINUTES_PER_HOUR: number = 60;
export const WEEK_LENGTH: number = 7;
export const DEFAULT_WEEKS: number = 6;
export const MS_PER_MINUTE: number = 60000;
export const HOURS_PER_DAY: number = 24;
export const MINUTES_PER_DAY: number = 1440;
export const MS_PER_DAY: number = 86400000;
export const MS_PER_SECOND: number = 1000;

/**
 * Service for handling scheduler date operations
 *
 * @private
 */
export class DateService {
    /**
     * Generates a date key string in YYYY-MM-DD format
     *
     * @param {Date} date - The date to convert to a key
     * @returns {string} Date formatted as a string key
     */
    static generateDateKey(date: Date): string {
        return date.getFullYear() + '-' +
            String(date.getMonth() + 1).padStart(2, '0') + '-' +
            String(date.getDate()).padStart(2, '0');
    }

    /**
     * Gets the dates to render for a specific view
     *
     * @param {View} viewType - Type of view (Day, Week, WorkWeek)
     * @param {Date} selectedDate - The currently selected date
     * @param {ActiveViewProps} activeViewProps - The current active view props
     * @param {Date} startCellDate - The current view start date
     * @param {Date} endCellDate - The current view end date
     * @returns {Date[]} Array of dates to render
     */
    static getRenderDates(
        viewType: View,
        selectedDate: Date,
        activeViewProps: ActiveViewProps,
        startCellDate?: Date, endCellDate?: Date
    ): Date[] {

        const {
            interval,
            firstDayOfWeek,
            workDays,
            showWeekend,
            displayDate,
            useDisplayDate,
            numberOfWeeks,
            agendaDaysCount,
            monthsCount,
            firstMonthOfYear
        } = activeViewProps;

        let dates: Date[] = [];
        selectedDate = this.setValidDate(selectedDate);
        const isWeekViews: boolean = viewType === 'Week' || viewType === 'WorkWeek' ||
            viewType === 'TimelineWeek' || viewType === 'TimelineWorkWeek';
        const startDate: Date = isWeekViews
            ? this.getWeekFirstDate(selectedDate, firstDayOfWeek)
            : new Date(selectedDate);
        const totalDays: number = isWeekViews
            ? DAYS_PER_WEEK * interval
            : viewType === 'Agenda'
                ? (agendaDaysCount * interval)
                : interval;

        let currentDate: Date = new Date(startDate);
        if (viewType === 'Week' || viewType === 'TimelineWeek') {
            for (let i: number = 0; i < totalDays; i++) {
                if (showWeekend || this.isWorkDay(currentDate, workDays)) {
                    dates.push(new Date(currentDate));
                }
                currentDate = this.addDays(currentDate, 1);
            }
        }
        else if (viewType === 'WorkWeek' || viewType === 'TimelineWorkWeek') {
            for (let i: number = 0; i < totalDays; i++) {
                const dayOfWeek: number = currentDate.getDay();
                if (workDays.includes(dayOfWeek)) {
                    dates.push(new Date(currentDate));
                }
                currentDate = this.addDays(currentDate, 1);
            }
        }
        else if (viewType === 'Day' || viewType === 'TimelineDay') {
            do {
                if (showWeekend || this.isWorkDay(currentDate, workDays)) {
                    dates.push(new Date(currentDate));
                }
                currentDate = this.addDays(currentDate, 1);
            } while (interval !== dates.length);
        }
        else if (viewType === 'TimelineMonth') {
            dates = this.getTimelineMonthRenderDates(selectedDate, interval, workDays, showWeekend);
        }
        else if (viewType === 'TimelineYear') {
            dates = TimelineYearService.getRenderDates(selectedDate, firstMonthOfYear, monthsCount, interval);
        }
        else if (viewType === 'Year') {
            dates = YearService.getRenderDates(selectedDate, firstMonthOfYear, monthsCount, interval);
        }
        else if (viewType === 'Agenda') {
            for (let i: number = 0; i < totalDays; i++) {
                if (showWeekend || this.isWorkDay(currentDate, workDays)) {
                    dates.push(new Date(currentDate));
                }
                currentDate = this.addDays(currentDate, 1);
            }
        }
        else if (viewType === 'Month') {
            dates = this.getMonthRenderDates(selectedDate, interval, firstDayOfWeek, workDays, showWeekend,
                                             displayDate, numberOfWeeks, startCellDate, endCellDate, useDisplayDate);
        }
        return dates;
    }

    /**
     * First and last date of the period {@link getRenderDates} would return. Year and Timeline Year compute both ends
     * directly, because their period can span thousands of dates; every other view builds the period and reads its ends.
     * The standard Month view (no `displayDate`, no `numberOfWeeks`) returns the calendar-month span instead of the
     * rendered week grid, so leading and trailing days of the neighbouring months do not count as part of the period.
     *
     * @param {View} viewType - Type of view
     * @param {Date} selectedDate - The selected date
     * @param {ActiveViewProps} activeViewProps - The current active view props
     * @returns {{ first: Date, last: Date } | null} The first and last date, or null when the period has no dates
     * @private
     */
    static getRenderBounds(
        viewType: View,
        selectedDate: Date,
        activeViewProps: ActiveViewProps
    ): { first: Date; last: Date } | null {
        const { firstMonthOfYear, monthsCount, interval, displayDate, numberOfWeeks }: ActiveViewProps = activeViewProps;
        if (viewType === 'Month' && !displayDate && !(numberOfWeeks > 0)) {
            const first: Date = this.firstDateOfMonth(this.normalizeDate(this.setValidDate(selectedDate)));
            const last: Date = this.normalizeDate(this.lastDateOfMonth(this.addMonths(first, interval - 1)));
            return { first, last };
        }
        if (viewType === 'TimelineYear') {
            return TimelineYearService.getRenderBounds(this.setValidDate(selectedDate), firstMonthOfYear, monthsCount, interval);
        }
        if (viewType === 'Year') {
            return YearService.getRenderBounds(this.setValidDate(selectedDate), firstMonthOfYear, monthsCount, interval);
        }
        const dates: Date[] = this.getRenderDates(viewType, selectedDate, activeViewProps);
        return dates.length ? { first: dates[0], last: dates[dates.length - 1] } : null;
    }

    static getTimelineMonthRenderDates(
        selectedDate: Date,
        interval: number,
        workDays: number[],
        showWeekend: boolean
    ): Date[] {
        const dates: Date[] = [];
        const startDate: Date = this.firstDateOfMonth(this.normalizeDate(selectedDate));
        const endDate: Date = this.lastDateOfMonth(this.addMonths(startDate, Math.max(0, interval - 1)));
        let currentDate: Date = new Date(startDate);

        while (currentDate.getTime() <= endDate.getTime()) {
            if (showWeekend || this.isWorkDay(currentDate, workDays)) {
                dates.push(new Date(currentDate));
            }
            currentDate = this.addDays(currentDate, 1);
        }

        return dates;
    }

    static getRenderWeeks(renderDates: Date[], showWeekend: boolean, workDays: number[]): Date[][] {
        const weeks: Date[][] = [];
        const daysPerRow: number = showWeekend ? WEEK_LENGTH : workDays?.length;
        for (let i: number = 0; i < renderDates.length; i += daysPerRow) {
            weeks.push(renderDates.slice(i, i + daysPerRow));
        }
        return weeks;
    }
    static getWeekNumber(
        date: Date,
        weekRule: WeekRule,
        firstDayOfWeek: number
    ): number {
        switch (weekRule) {
        case 'FirstDay': {
            const lastDate: Date = this.getWeekLastDate(date, firstDayOfWeek);
            return this.getWeekNumberValue(lastDate);
        }
        case 'FirstFourDayWeek': {
            const firstDate: Date = this.getWeekFirstDate(date, firstDayOfWeek);
            const lastDate: Date = this.getWeekLastDate(date, firstDayOfWeek);
            const middleDate: Date   = this.getWeekMiddleDate(firstDate, lastDate);
            return this.getWeekNumberValue(middleDate);
        }
        case 'FirstFullWeek': {
            const firstDate: Date = this.getWeekFirstDate(date, firstDayOfWeek);
            return this.getWeekNumberValue(firstDate);
        }
        default: {
            const firstDate: Date = this.getWeekFirstDate(date, firstDayOfWeek);
            return this.getWeekNumberValue(firstDate);
        }
        }
    }
    static getMonthRenderDates(
        selectedDate: Date,
        interval: number,
        firstDayOfWeek: number,
        workDays: number[],
        showWeekend: boolean,
        displayDate?: Date,
        numberOfWeeks? : number,
        startCellDate?: Date,
        lastCellDate?: Date,
        useDisplayDate?: boolean
    ): Date[] {
        const renderDates: Date[] = [];
        displayDate = this.setValidDate(displayDate);
        const currentDate: Date = this.normalizeDate(selectedDate);
        let start: Date = startCellDate ?? this.getMonthStart(currentDate, displayDate, firstDayOfWeek, numberOfWeeks, useDisplayDate);
        const monthEnd: Date = lastCellDate ??
            this.getMonthEnd(currentDate, displayDate, firstDayOfWeek, numberOfWeeks, interval, useDisplayDate);
        do {
            if (showWeekend) {
                renderDates.push(start);
            } else {
                if (this.isWorkDay(start, workDays)) {
                    renderDates.push(start);
                }
            }
            start = this.addDays(start, 1);
            if (start.getHours() > 0) {
                start = this.normalizeDate(start);
            }
        } while (start.getTime() <= monthEnd.getTime());
        return renderDates;
    }

    /**
     * Adds the specified number of days to a date
     *
     * @param {Date} date - The date to which days will be added
     * @param {number} days - The number of days to add
     * @returns {Date} A new Date object with the days added
     */
    static addDays(date: Date, days: number): Date {
        const result: Date = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    }

    /**
     * Adds the specified number of months to a date
     *
     * @param {Date} date - The date to which months will be added
     * @param {number} months - The number of months to add
     * @returns {Date} A new Date object with the months added
     */
    static addMonths(date: Date, months: number): Date {
        const result: Date = new Date(date);
        const originalDay: number = result.getDate();
        result.setDate(1);
        result.setMonth(result.getMonth() + months);
        const daysInTargetMonth: number = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
        result.setDate(Math.min(originalDay, daysInTargetMonth));
        return result;
    }

    static isFullDayEvent(startTime: Date, endTime: Date): boolean {
        const startDate: Date = this.normalizeDate(startTime);
        const endDate: Date = this.normalizeDate(endTime);

        const nextDay: Date = new Date(startDate);
        nextDay.setDate(startDate.getDate() + 1);

        return this.isMidnight(startTime) && this.isMidnight(endTime) && endDate.getTime() === nextDay.getTime();
    }

    /**
     * Gets the first date of the month for the specified date
     *
     * @param {Date} date - The date from which to get the first date of the month
     * @returns {Date} A new Date object representing the first date of the month
     */
    static firstDateOfMonth(date: Date): Date {
        const result: Date = new Date(date);
        result.setDate(1);
        return result;
    }
    static getWeekMiddleDate(weekFirst: Date, weekLast: Date): Date {
        return new Date(weekLast.valueOf() - ((weekLast.valueOf() - weekFirst.valueOf()) / 2));
    }
    /**
     * Gets the last date of the month for the specified date
     *
     * @param {Date} date - The date from which to get the last date of the month
     * @returns {Date} A new Date object representing the last date of the month
     */
    static lastDateOfMonth(date: Date): Date {
        const result: Date = new Date(date);
        result.setMonth(result.getMonth() + 1);
        result.setDate(0);
        return result;
    }

    static getMonthStart(
        currentDate: Date,
        displayDate: Date,
        firstDayOfWeek: number,
        numberOfWeeks?: number,
        useDisplayDate?: boolean
    ): Date {
        const date: Date = useDisplayDate ? displayDate :
            (displayDate || numberOfWeeks > 0) ? currentDate : this.firstDateOfMonth(currentDate);
        const monthStart: Date = this.getWeekFirstDate(date, firstDayOfWeek);
        return new Date(monthStart.getFullYear(), monthStart.getMonth(), monthStart.getDate());
    }

    static getMonthEnd(
        currentDate: Date,
        displayDate: Date,
        firstDayOfWeek: number,
        numberOfWeeks: number,
        interval: number,
        useDisplayDate?: boolean
    ): Date {
        if (displayDate || numberOfWeeks > 0) {
            const start: Date = this.getMonthStart(currentDate, displayDate, firstDayOfWeek, numberOfWeeks, useDisplayDate);
            const numberOfDays: number = WEEK_LENGTH * (numberOfWeeks > 0 ?
                numberOfWeeks : DEFAULT_WEEKS);
            return this.addDays(start, (numberOfDays - 1));
        } else {
            const endDate: Date = this.addMonths(currentDate, interval - 1);
            const lastWeekOfMonth: Date =
                this.getWeekFirstDate(this.lastDateOfMonth(endDate), firstDayOfWeek);
            return this.addDays(lastWeekOfMonth, WEEK_LENGTH - 1);
        }
    }

    /**
     * Gets the number of days in the month for the specified date
     *
     * @param {number} month - The month (0-11)
     * @param {number} year - The year
     * @returns {number} The number of days in the month
     */
    static getDaysInMonth(month: number, year: number): number {
        return new Date(year, month + 1, 0).getDate();
    }

    /**
     * Gets the week number for the specified date
     *
     * @param {Date} date - The date for which to get the week number
     * @returns {number} The week number
     */
    static getWeekNumberValue(date: Date): number {
        const firstDayOfYear: Date = new Date(date.getFullYear(), 0, 1);
        const dayOfYear: number = ((date.getTime() - firstDayOfYear.getTime()) / MS_PER_DAY) + 1;
        return Math.ceil(dayOfYear / 7);
    }

    /**
     * Gets the number of days between two dates
     *
     * @param {Date} startDate - The start date
     * @param {Date} endDate - The end date
     * @param {boolean} isAllday - Denotes event is all day.
     * @returns {number} The number of days between the dates
     */
    static getDaysCount(startDate: Date, endDate: Date, isAllday?: boolean): number {
        if (this.isSameDay(startDate, endDate)) {
            return 1;
        }
        const isStartMidnight: boolean = this.isMidnight(startDate);
        const isEndMidnight: boolean = this.isMidnight(endDate);
        const start: Date = this.normalizeDate(startDate);
        const end: Date = this.normalizeDate(endDate);
        const timeInMs: number = end.getTime() - start.getTime();
        const daysDiff: number = Math.floor(timeInMs / MS_PER_DAY);
        if (isAllday) {
            return Math.max(1, daysDiff + 1);
        }
        if (isEndMidnight || (isStartMidnight && isEndMidnight)) {
            return daysDiff;
        }
        return daysDiff + 1;
    }

    /**
     * Gets the first day of the week for the specified date
     *
     * @param {Date} date - The date from which to get the first day of the week
     * @param {number} firstDayOfWeek - The first day of the week (0 for Sunday, 1 for Monday, etc.)
     * @returns {Date} A new Date object representing the first day of the week
     */
    static getWeekFirstDate(date: Date, firstDayOfWeek: number): Date {
        if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
            date = new Date();
        }
        const day: number = date.getDay();
        const diff: number = (day < firstDayOfWeek ? 7 : 0) + day - firstDayOfWeek;
        return this.addDays(date, -diff);
    }

    /**
     * Gets the last day of the week for the specified date
     *
     * @param {Date} date - The date from which to get the last day of the week
     * @param {number} firstDayOfWeek - The first day of the week (0 for Sunday, 1 for Monday, etc.)
     * @returns {Date} A new Date object representing the last day of the week
     */
    static getWeekLastDate(date: Date, firstDayOfWeek: number): Date {
        const firstDate: Date = this.getWeekFirstDate(date, firstDayOfWeek);
        return this.addDays(firstDate, 6);
    }

    /**
     * Checks if two dates are in the same month
     *
     * @param {Date} date1 - The first date
     * @param {Date} date2 - The second date
     * @returns {boolean} True if the dates are in the same month, false otherwise
     */
    static isSameMonth(date1: Date, date2: Date): boolean {
        return date1.getFullYear() === date2.getFullYear() && date1.getMonth() === date2.getMonth();
    }

    /**
     * Checks if two dates are on the same day
     *
     * @param {Date} date1 - The first date
     * @param {Date} date2 - The second date
     * @returns {boolean} True if the dates are on the same day, false otherwise
     */
    static isSameDay(date1: Date, date2: Date): boolean {
        return (
            date1.getFullYear() === date2.getFullYear() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getDate() === date2.getDate()
        );
    }

    /**
     * Normalizes a min/max date pair to whole-day boundaries.
     * `minDate` becomes the start of its day and `maxDate` becomes the last millisecond of its day.
     * An invalid or reversed pair falls back to the default range.
     *
     * @param {Date} minDate - The configured minimum date
     * @param {Date} maxDate - The configured maximum date
     * @returns {{ min: Date, max: Date }} The normalized inclusive range
     */
    static getDateRange(minDate?: Date, maxDate?: Date): { min: Date, max: Date } {
        let min: Date = this.normalizeDate(minDate) ?? new Date(1900, 0, 1);
        let max: Date = this.normalizeDate(maxDate) ?? new Date(2099, 11, 31);
        if (min.getTime() > max.getTime()) {
            min = new Date(1900, 0, 1);
            max = new Date(2099, 11, 31);
        }
        return { min, max: new Date(max.getFullYear(), max.getMonth(), max.getDate(), 23, 59, 59, 999) };
    }

    /**
     * Checks whether the day of the given date lies within a pre-computed range (inclusive).
     * Allocation-free, intended for per-cell checks where the range is computed once per render via `getDateRange`.
     *
     * @param {Date} date - The date to check
     * @param {{ min: Date, max: Date }} range - The range returned by `getDateRange`; defaults to the full default range when omitted
     * @param {Date} range.min - Inclusive start of the range
     * @param {Date} range.max - Inclusive end of the range
     * @returns {boolean} True if the date is within the range
     */
    static isDateWithinRange(date: Date, range: { min: Date, max: Date } = this.getDateRange()): boolean {
        if (!date || !(date instanceof Date)) { return false; }
        const time: number = date.getTime();
        // `range.min` is a start of day and `range.max` an end of day, so the raw timestamp can be compared directly.
        return !isNaN(time) && time >= range.min.getTime() && time <= range.max.getTime();
    }

    /**
     * Clamps a date into the min/max range.
     *
     * @param {Date} date - The date to clamp
     * @param {{ min: Date, max: Date }} range - The range returned by `getDateRange`; defaults to the full default range when omitted
     * @param {Date} range.min - Inclusive start of the range
     * @param {Date} range.max - Inclusive end of the range
     * @returns {Date} The date itself when in range, otherwise the nearest boundary day
     */
    static clampDate(date: Date, range: { min: Date, max: Date } = this.getDateRange()): Date {
        const day: Date = this.normalizeDate(date);
        if (!day) { return date; }
        if (day.getTime() < range.min.getTime()) { return new Date(range.min); }
        if (day.getTime() > range.max.getTime()) { return this.normalizeDate(range.max); }
        return date;
    }

    /**
     * Checks whether an event lies entirely within a pre-computed range.
     * An event ending exactly at midnight of the following day is treated as ending on the previous day.
     *
     * @param {Date} startTime - The event start
     * @param {Date} endTime - The event end
     * @param {{ min: Date, max: Date }} range - The range returned by `getDateRange`; defaults to the full default range when omitted
     * @param {Date} range.min - Inclusive start of the range
     * @param {Date} range.max - Inclusive end of the range
     * @returns {boolean} True if the whole event is within the range
     */
    static isEventWithinDateRange(startTime: Date | string | number, endTime: Date | string | number,
                                  range: { min: Date, max: Date } = this.getDateRange()): boolean {
        if (!startTime || !endTime) { return false; }
        const start: Date = new Date(startTime);
        const end: Date = new Date(endTime);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return false;
        }
        const spanEnd: Date = end.getTime() > start.getTime() && this.isMidnight(end)
            ? new Date(end.getTime() - 1) : end;
        return start.getTime() >= range.min.getTime() && spanEnd.getTime() <= range.max.getTime();
    }

    /**
     * Checks whether an event overlaps a pre-computed range.
     *
     * @param {Date} startTime - The event start
     * @param {Date} endTime - The event end
     * @param {{ min: Date, max: Date }} range - The range returned by `getDateRange`; defaults to the full default range when omitted
     * @param {Date} range.min - Inclusive start of the range
     * @param {Date} range.max - Inclusive end of the range
     * @returns {boolean} True if any part of the event is within the range
     */
    static isEventOverlappingDateRange(startTime: Date | string | number, endTime: Date | string | number,
                                       range: { min: Date, max: Date } = this.getDateRange()): boolean {
        if (!startTime || !endTime) { return false; }
        const start: Date = new Date(startTime);
        const end: Date = new Date(endTime);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return false;
        }
        const spanEnd: Date = end.getTime() > start.getTime() && this.isMidnight(end)
            ? new Date(end.getTime() - 1) : end;
        return start.getTime() <= range.max.getTime() && spanEnd.getTime() >= range.min.getTime();
    }



    /**
     * Checks whether the interval [start, end] overlaps a pre-computed range.
     *
     * @param {Date} start - First day of the period
     * @param {Date} end - Last day of the period
     * @param {{ min: Date, max: Date }} range - The range returned by `getDateRange`; defaults to the full default range when omitted
     * @param {Date} range.min - Inclusive start of the range
     * @param {Date} range.max - Inclusive end of the range
     * @returns {boolean} True if any day of the period is within the range
     */
    static isPeriodWithinRange(start: Date, end: Date, range: { min: Date, max: Date } = this.getDateRange()): boolean {
        if (!start || !end || !(start instanceof Date) || !(end instanceof Date)) { return false; }
        const periodStart: number = start.getTime();
        const periodEnd: number = end.getTime();
        if (isNaN(periodStart) || isNaN(periodEnd)) { return false; }
        return periodEnd >= range.min.getTime() && periodStart <= range.max.getTime();
    }

    /**
     * Checks if date is on mid night
     *
     * @param {Date} date - The date
     * @returns {boolean} True if the date on mid night, false otherwise
     */
    static isMidnight(date: Date): boolean {
        if (!date || !(date instanceof Date)) { return null; }
        return (
            date.getHours() === 0 && date.getMinutes() === 0 &&
            date.getSeconds() === 0 && date.getMilliseconds() === 0
        );
    }

    static isLessthan24Hours(startTime: Date, endTime: Date): boolean {
        const duration: number = endTime.getTime() - startTime.getTime();
        return duration < MS_PER_DAY;
    }

    /**
     * Parses a time string into hours and minutes
     *
     * @param {string} timeString - The time string to parse (e.g., '09:00')
     * @returns {Object} An object with hours and minutes
     */
    static parseTimeString(timeString: string): { hours: number; minutes: number } {
        const [hours, minutes] = timeString.split(':').map(Number);
        return { hours, minutes };
    }

    /**
     * Creates a date with the specified time
     *
     * @param {Date} date - The base date
     * @param {string} timeString - The time string to set (e.g., '09:00')
     * @returns {Date} A new Date object with the specified time
     */
    static createDateWithTime(date: Date, timeString: string): Date {
        const { hours, minutes } = this.parseTimeString(timeString);
        const result: Date = new Date(date);
        result.setHours(hours, minutes, 0, 0);
        return result;
    }

    static combineDateAndTime(date?: Date, time?: Date): Date | undefined {
        if (!date && !time) { return undefined; }
        const combinedDate: Date = date ? new Date(date) : new Date();
        if (time) {
            combinedDate.setHours(time.getHours(), time.getMinutes(), 0, 0);
        }
        return combinedDate;
    }

    /**
     * Checks if a date is a weekend
     *
     * @param {Date} date - The date to check
     * @param {number[]} workDays - The work days (0 for Sunday, 1 for Monday, etc.)
     * @returns {boolean} True if the date is a weekend, false otherwise
     */
    static isWeekend(date: Date, workDays: number[]): boolean {
        return !workDays.includes(date.getDay());
    }

    /**
     * Checks if a date is within the specified work days
     *
     * @param {Date} date - The date to check
     * @param {number[]} workDays - The work days (0 for Sunday, 1 for Monday, etc.)
     * @returns {boolean} True if the date is a work day, false otherwise
     */
    static isWorkDay(date: Date, workDays: number[]): boolean {
        return !!workDays && workDays.includes(date.getDay());
    }

    /**
     * Check if a date is the current date
     *
     * @param {Date} date - The date to check
     * @returns {boolean} True if it's the current date
     */
    static isToday(date: Date): boolean {
        const today: Date = new Date();
        return this.isSameDay(date, today);
    }

    /**
     * Checks if a date is within work hours
     *
     * @param {Date} date - The date to check
     * @param {WorkHoursProps} workHours - The work hours configuration
     * @param {number[]} workDays - The work days (0 for Sunday, 1 for Monday, etc.)
     * @returns {boolean} True if the date is within work hours, false otherwise
     */
    static isWorkHour(date: Date, workHours: WorkHoursProps, workDays: number[]): boolean {
        if (!workHours || !workHours.highlight) {
            return false;
        }
        if (!this.isWorkDay(date, workDays)) {
            return false;
        }
        const { hours: startWorkHours, minutes: startWorkMinutes } = this.parseTimeString(workHours.start);
        const { hours: endWorkHours, minutes: endWorkMinutes } = this.parseTimeString(workHours.end);
        const hours: number = date.getHours();
        const minutes: number = date.getMinutes();
        const dateMinutes: number = hours * MINUTES_PER_HOUR + minutes;
        const startWorkMinutesTotal: number = startWorkHours * MINUTES_PER_HOUR + startWorkMinutes;
        const endWorkMinutesTotal: number = endWorkHours * MINUTES_PER_HOUR + endWorkMinutes;
        return dateMinutes >= startWorkMinutesTotal && dateMinutes < endWorkMinutesTotal;
    }

    /**
     * Gets a date object for a time string, handling special cases
     *
     * @param {string} timeString - The time string (e.g., '09:00', '24:00')
     * @returns {Date} A date object with the correct time set
     */
    static getStartEndHours(timeString: string = '00:00'): Date {
        const [hourStr, minuteStr] = timeString.split(':');
        const hour: number = parseInt(hourStr, 10);
        const minute: number = parseInt(minuteStr, 10);
        const date: Date = new Date();
        if (hour === 0 && minute === 0) {
            date.setHours(0, 0, 0, 0);
        } else if (hour === 24 && minute === 0) {
            // Set to midnight of the next day
            date.setDate(date.getDate() + 1);
            date.setHours(0, 0, 0, 0);
        } else {
            date.setHours(hour, minute, 0, 0);
        }
        return date;
    }

    static getSchedulerStartAndEndMinutes(startHour: string, endHour: string):
    { schedulerStartMinutes: number; schedulerEndMinutes: number } {
        const startHourDate: Date = this.getStartEndHours(startHour);
        const endHourDate: Date = this.getStartEndHours(endHour);
        const schedulerStartMinutes: number = startHour === '00:00' ? 0 :
            DateService.getTimeOfDayInMinutes(startHourDate);
        const schedulerEndMinutes: number = endHour === '24:00' ? MINUTES_PER_DAY :
            DateService.getTimeOfDayInMinutes(endHourDate);

        return { schedulerStartMinutes, schedulerEndMinutes};
    }

    static getEventRange(evt: TimelineProcessedEvent): { start: Date; end: Date } {
        const startTime: Date = evt.event?.startTime ?? evt.startDate;
        const endTime: Date = evt.event?.endTime ?? evt.endDate;
        if (evt.event?.isAllDay) {
            return {
                start: DateService.normalizeDate(startTime),
                end: DateService.addDays(DateService.normalizeDate(endTime), 1)
            };
        }
        return { start: startTime, end: endTime };
    }

    /**
     * Normalizes a date by removing time components
     *
     * @param {Date} date - The date to normalize
     * @returns {Date} A new date with time component set to midnight
     */
    static normalizeDate(date: Date): Date {
        if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
            return null;
        }
        return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }

    /**
     * Converts a date's time portion (hours and minutes) to absolute minutes from midnight.
     * Use this for time-of-day math such as overlap detection, slot snapping, and view-boundary
     * calculations. Returns `NaN` for null/invalid inputs so that invalidity propagates naturally
     * to downstream calculations (mirroring the prior inline `getHours() * 60 + getMinutes()` behavior).
     *
     * @param {Date | null | undefined} date - The date whose time-of-day is converted
     * @returns {number} Minutes from midnight (0-1439), or `NaN` when `date` is null/invalid
     */
    static getTimeOfDayInMinutes(date: Date | null | undefined): number {
        if (!date || !(date instanceof Date) || isNaN(date.getTime())) { return NaN; }
        return date.getHours() * MINUTES_PER_HOUR + date.getMinutes();
    }

    /**
     * Reassign a time from required time components
     *
     * @param {Date} newTime - The time to set hours
     * @param {Date} setTimeFrom - The time to get hours
     * @returns {void}
     */
    static setHours(newTime: Date, setTimeFrom: Date): void {
        if (!newTime || !(newTime instanceof Date) || !setTimeFrom || !(setTimeFrom instanceof Date)) {
            return null;
        }
        newTime.setHours(
            setTimeFrom.getHours(),
            setTimeFrom.getMinutes(),
            setTimeFrom.getSeconds(),
            setTimeFrom.getMilliseconds()
        );
    }

    /**
     * Reassign a year from required year components
     *
     * @param {Date} newYear - The time to set year
     * @param {Date} setYearFrom - The time to get year
     * @returns {void}
     */
    static setYear(newYear: Date, setYearFrom: Date): void {
        if (!newYear || !(newYear instanceof Date) || !setYearFrom || !(setYearFrom instanceof Date)) {
            return null;
        }
        newYear.setFullYear(setYearFrom.getFullYear(), setYearFrom.getMonth(), setYearFrom.getDate());
    }

    /**
     * Method to get date object from date string
     *
     * @param {string} date Accepts the date string
     * @returns {Date} Returns the date object
     */
    static getDateFromString(date: string): Date {
        return date.indexOf('Date') !== -1 ? new Date(parseInt(date.match(/\d+/g).toString(), 10)) :
            date.indexOf('T') !== -1 ? new Date(date) : new Date(date.replace(/-/g, '/'));
    }

    /**
     * Formats the start date of a date range based on context
     *
     * @param {string} locale - The locale to use for formatting
     * @param {Date} date - The date to format
     * @param {Date} endDate - The end date (for context)
     * @param {string} format - Base format type ('d' for day-first, 'm' for month-first)
     * @param {string} mode - Calendar mode
     * @returns {string} Formatted start date string
     */
    static formatRangeStart(locale: string, date: Date, endDate: Date, format: string, mode: string = 'gregorian'): string {
        if (date.getFullYear() === endDate.getFullYear() && date.getMonth() === endDate.getMonth()) {
            if (format === 'd') {
                return formatDate(date, { format: 'dd', calendar: mode, locale: locale });
            } else {
                return formatDate(date, { format: 'MMMM dd', calendar: mode, locale: locale });
            }
        }

        if (date.getFullYear() === endDate.getFullYear()) {
            if (format === 'd') {
                return formatDate(date, { format: 'dd MMM', calendar: mode, locale: locale });
            } else {
                return formatDate(date, { format: 'MMM dd', calendar: mode, locale: locale });
            }
        }

        if (format === 'd') {
            return formatDate(date, { format: 'dd MMM yyyy', calendar: mode, locale: locale });
        } else {
            return formatDate(date, { format: 'MMM dd, yyyy', calendar: mode, locale: locale });
        }
    }

    /**
     * Formats the end date of a date range based on context
     *
     * @param {string} locale - The locale to use for formatting
     * @param {Date} date - The date to format
     * @param {Date} startDate - The start date (for context)
     * @param {string} format - Base format type ('d' for day-first, 'm' for month-first)
     * @param {string} mode - Calendar mode
     * @returns {string} Formatted end date string
     */
    static formatRangeEnd(locale: string, date: Date, startDate: Date, format: string, mode: string = 'gregorian'): string {
        if (date.getFullYear() === startDate.getFullYear() && date.getMonth() === startDate.getMonth()) {
            if (format === 'd') {
                return formatDate(date, { format: 'dd MMMM yyyy', calendar: mode, locale: locale });
            } else {
                return formatDate(date, { format: 'dd, yyyy', calendar: mode, locale: locale });
            }
        }

        if (format === 'd') {
            return formatDate(date, { format: 'dd MMM yyyy', calendar: mode, locale: locale });
        } else {
            return formatDate(date, { format: 'MMM dd, yyyy', calendar: mode, locale: locale });
        }
    }

    /**
     * Sorts events by start time ascending, then by duration descending when start times are equal.
     *
     * @param {EventModel[]} events - Array of events to sort; each should include a startTime and may include an endTime.
     * @returns {EventModel[]} The sorted array reference, ordered by start time (ASC) then duration (DESC).
     */
    static sortByTimeAndSpan: (events: EventModel[]) => EventModel[] = (events: EventModel[]): EventModel[] => {
        return events.sort((a: EventModel, b: EventModel) => {
            if (!a.startTime || !b.startTime) {
                return 0;
            }
            const aStartMs: number = a.isAllDay ? this.normalizeDate(a.startTime).getTime() : a.startTime.getTime();
            const bStartMs: number = b.isAllDay ? this.normalizeDate(b.startTime).getTime() : b.startTime.getTime();
            const startDiff: number = aStartMs - bStartMs;
            if (startDiff !== 0) {
                return startDiff;
            }
            // For events with same start time, calculate duration in milliseconds
            const aEndTime: number = a.endTime ? a.endTime.getTime() : a.startTime.getTime();
            const bEndTime: number = b.endTime ? b.endTime.getTime() : b.startTime.getTime();
            const aDuration: number = aEndTime - a.startTime.getTime();
            const bDuration: number = bEndTime - b.startTime.getTime();
            // Sort by duration in descending order (longest first)
            return bDuration - aDuration;
        });
    };

    static formatTimeDisplay(event: EventModel, locale: string, timeFormat: string): string {
        if (!event.startTime || !event.endTime) {
            return '';
        }

        const startTimeDisplay: string = formatDate(event.startTime, {
            type: 'time',
            skeleton: 'short',
            format: timeFormat,
            locale: locale
        });

        const endTimeDisplay: string = formatDate(event.endTime, {
            type: 'time',
            skeleton: 'short',
            format: timeFormat,
            locale: locale
        });

        return `${startTimeDisplay} - ${endTimeDisplay}`;
    }

    /**
     * Capitalizes the first word of a string based on the specified type
     *
     * @param {string} inputString - The string to capitalize
     * @param {'single' | 'multiple'} type - The type of capitalization ('single' or 'multiple')
     * @returns {string} The capitalized string
     */
    static capitalizeFirstWord(inputString: string, type: 'single' | 'multiple'): string {
        if (!inputString) {
            return inputString;
        }

        if (type === 'multiple') {
            return inputString.split(' ').map((word: string) =>
                word.charAt(0).toLocaleUpperCase() + word.substring(1)
            ).join(' ');
        } else if (type === 'single') {
            let result: string = inputString;

            if (result[0] >= '0' && result[0] <= '9') {
                const letterMatch: RegExpMatchArray | null = result.match(/[a-zA-Z]/);
                if (letterMatch && letterMatch.index !== undefined) {
                    result = result.slice(0, letterMatch.index) +
                        result[letterMatch.index].toLocaleUpperCase() +
                        result.slice(letterMatch.index + 1);
                }
            }

            result = result[0].toLocaleUpperCase() + result.slice(1);
            return result;
        }

        return inputString;
    }

    /**
     * Method that formats a date range as a string
     *
     * @param {string} locale The locale to use for formatting
     * @param {Date} startDate The start date
     * @param {Date} endDate The end date
     * @param {string} customDateFormat Optional custom date format
     * @returns {string} Returns the formatted date range
     */
    static formatDateRange(
        locale: string,
        startDate: Date,
        endDate?: Date,
        customDateFormat?: string
    ): string {
        const mode: string = 'gregorian';

        if (endDate && this.isSameDay(startDate, endDate)) {
            endDate = undefined;
        }

        if (customDateFormat) {
            let text: string = '';
            if (!endDate) {
                text = formatDate(startDate, { format: customDateFormat, calendar: mode, locale: locale });
                return this.capitalizeFirstWord(text, 'multiple');
            }
            text = (formatDate(startDate, { format: customDateFormat, calendar: mode, locale: locale }) +
                ' - ' + formatDate(endDate, { format: customDateFormat, calendar: mode, locale: locale }));
            return this.capitalizeFirstWord(text, 'multiple');
        }

        let longDateFormat: string;

        if (!locale || locale === 'en' || locale === 'en-US') {
            longDateFormat = getValue('dateFormats.long', getDefaultDateObject(mode));
        } else {
            longDateFormat = getValue(`main.${locale}.dates.calendars.${mode}.dateFormats.long`, cldrData);
        }

        if (!endDate) {
            return this.capitalizeFirstWord(
                formatDate(startDate, { format: longDateFormat, calendar: mode, locale: locale }),
                'single'
            );
        }

        const dateFormat: string = longDateFormat.trim().toLocaleLowerCase();
        const formatType: string = dateFormat.substring(0, 1) === 'd' ? 'd' : 'm';

        const formattedStr: string = this.formatRangeStart(locale, startDate, endDate, formatType, mode) + ' - ' +
            this.formatRangeEnd(locale, endDate, startDate, formatType, mode);

        return this.capitalizeFirstWord(formattedStr, 'multiple');
    }

    static setValidDate(date: Date | number): Date {
        return typeof date === 'number' ? new Date(date) : date;
    }

    static setValidFirstDayOfWeek(viewFirstDayOfWeek?: number, rootFirstDayOfWeek?: number): number {
        const firstDayOfWeek: number = viewFirstDayOfWeek ?? rootFirstDayOfWeek;
        const isValidDay: boolean = typeof firstDayOfWeek === 'number' && firstDayOfWeek >= 0 && firstDayOfWeek <= 6;
        return isValidDay ? firstDayOfWeek : 0;
    }

    /**
     * Range text of a whole-month window (Year and Timeline year views): `2026` for January to December of one year,
     * `October 2026` for a single month, otherwise `Apr 2026 – Mar 2027`.
     *
     * @param {Date} start - First rendered date
     * @param {Date} end - Last rendered date (inclusive)
     * @param {string} locale - The locale to use for formatting
     * @returns {string} The text shown in the toolbar date button
     */
    static getYearRangeText(start: Date, end: Date, locale: string): string {
        const options: { calendar: string, locale: string } = { calendar: 'gregorian', locale };
        const isSameMonth: boolean = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
        if (isSameMonth) {
            return this.capitalizeFirstWord(formatDate(start, { format: 'MMMM y', ...options }), 'single');
        }
        const isOneYear: boolean = start.getMonth() === 0 && start.getDate() === 1 && end.getMonth() === 11 &&
            end.getDate() === 31 && start.getFullYear() === end.getFullYear();
        if (isOneYear) {
            return formatDate(start, { format: 'y', ...options });
        }
        return this.capitalizeFirstWord(formatDate(start, { format: 'MMM y', ...options }), 'single') + ' \u2013 ' +
            this.capitalizeFirstWord(formatDate(end, { format: 'MMM y', ...options }), 'single');
    }

    static getMonthRangeText(
        selectedDate: Date,
        interval: number,
        displayDate: Date,
        numberOfWeeks: number,
        dateFormat: string,
        renderDates: Date[],
        locale: string
    ): string {
        displayDate = this.setValidDate(displayDate);
        const modeOfCalendar: string = 'gregorian';
        if (!dateFormat) {
            selectedDate = renderDates && renderDates.length > WEEK_LENGTH - 1
                ? renderDates[WEEK_LENGTH - 1] : selectedDate;
            let endDate: Date;
            let updateCustomRange: boolean = false;

            if (displayDate || numberOfWeeks > 0) {
                updateCustomRange = renderDates[0].getMonth() !== renderDates[renderDates.length - 1].getMonth() ||
                    renderDates[0].getFullYear() !== renderDates[renderDates.length - 1].getFullYear();
                if (updateCustomRange) {
                    selectedDate = renderDates[0];
                    endDate = renderDates[renderDates.length - 1];
                }
            }

            if (interval > 1 && !(displayDate || numberOfWeeks > 0) || updateCustomRange) {
                endDate = endDate ? endDate : this.addMonths(this.lastDateOfMonth(selectedDate), interval - 1);
                if (selectedDate.getFullYear() === endDate.getFullYear()) {
                    const monthNames: string = (formatDate(
                        selectedDate, { format: 'MMMM', calendar: modeOfCalendar })) + ' - ' +
                        (formatDate(endDate, { format: 'MMMM ', calendar: modeOfCalendar })) +
                        formatDate(endDate, { skeleton: 'y', calendar: modeOfCalendar });
                    return this.capitalizeFirstWord(monthNames, 'single');
                }
                const text: string = (formatDate(
                    selectedDate, { format: 'MMMM', calendar: modeOfCalendar })) + ' ' +
                    selectedDate.getFullYear() + ' - ' +
                    formatDate(endDate, { format: 'MMMM ', calendar: modeOfCalendar }) +
                    formatDate(endDate, { skeleton: 'y', calendar: modeOfCalendar });
                return this.capitalizeFirstWord(text, 'single');
            }
            const format: string = (dateFormat) ? dateFormat : 'MMMM y';
            return this.capitalizeFirstWord(
                formatDate(selectedDate, { format: format, calendar: modeOfCalendar, locale: locale }), 'single');
        }
        return this.formatDateRange(locale, renderDates?.length > 0 ? renderDates[0] : selectedDate);
    }

    /**
     * Generates a human-readable string for the date range with time display.
     *
     * @param {EventModel} eventData Start date and time
     * @param {string} locale Locale string for formatting
     * @param {string} timeFormat Optional time format
     * @returns {string} Formatted date range string
     */
    static formatPopupDateRange(eventData: EventModel, locale: string, timeFormat?: string): string {
        const resolvedLocale: string = locale || 'en-US';
        const { getString } = useSchedulerLocalization(resolvedLocale);

        const start: Date = eventData.startTime;
        const end: Date = eventData.endTime;
        const isAllDay: boolean = !!eventData.isAllDay;

        const startDateDetails: string = formatDate(start, { type: 'date', skeleton: 'long', locale: resolvedLocale });

        const endDateDetails: string = formatDate(end, { type: 'date', skeleton: 'long', locale: resolvedLocale });

        const startTimeStr: string = timeFormat
            ? formatDate(start, { type: 'time', format: timeFormat, locale: resolvedLocale })
            : formatDate(start, { type: 'time', skeleton: 'short', locale: resolvedLocale });
        const endTimeStr: string = timeFormat
            ? formatDate(end, { type: 'time', format: timeFormat, locale: resolvedLocale })
            : formatDate(end, { type: 'time', skeleton: 'short', locale: resolvedLocale });

        const isMultiDay: boolean = this.getDaysCount(start, end, isAllDay) > 1;

        if (isAllDay) {
            return isMultiDay
                ? `${startDateDetails} (${getString('allDay')}) - ${endDateDetails} (${getString('allDay')})`
                : `${startDateDetails} (${getString('allDay')})`;
        }

        return isMultiDay
            ? `${startDateDetails} (${startTimeStr}) - ${endDateDetails} (${endTimeStr})`
            : `${startDateDetails} (${startTimeStr} - ${endTimeStr})`;
    }

    /**
     * Gets localized month names from CLDR data
     *
     * @param {string} locale The locale string
     * @returns {string[]} Array of localized month names
     */
    static getMonthNames(locale: string): string[] {
        const monthNames: string[] = [];
        const mode: string = 'gregorian';
        let cldrObj: string[];
        if (!locale || locale === 'en' || locale === 'en-US') {
            cldrObj = getValue('months.stand-alone.wide', getDefaultDateObject(mode));
        } else {
            const nameSpace: string = `main.${locale}.dates.calendars.${mode}.months.format.wide`;
            cldrObj = getValue(nameSpace, cldrData);
        }
        for (const obj of Object.keys(cldrObj)) {
            monthNames.push(getValue(obj, cldrObj));
        }
        return monthNames;
    }

    static getVisibleAndStartDays(renderDates: Date[], eventStartDay: Date, eventEndDay: Date, originalEvent: EventModel):
    { visibleDayCount: number, startDayIndex: number } {

        let visibleDayCount: number = 0;
        let startDayIndex: number = -1;
        // If all-day, include the end day even if the end time is midnight
        const includeEndMidnight: boolean = originalEvent.isAllDay ? true : !this.isMidnight(originalEvent.endTime);
        // Find how many days of this event are visible in this week
        for (let i: number = 0; i < renderDates.length; i++) {
            const currentDate: Date = this.normalizeDate(renderDates[i >= 0 && i < renderDates.length ? i : 0]);
            // If this date is between event start and end
            const shouldIncludeDate: boolean = currentDate >= eventStartDay && (currentDate < eventEndDay ||
                (currentDate.getTime() === eventEndDay.getTime() && includeEndMidnight)
            );
            if (shouldIncludeDate) {
                visibleDayCount++;
                if (startDayIndex === -1) {
                    startDayIndex = i;
                }
            }
        }
        return { visibleDayCount, startDayIndex };
    }

    static formatStartAndEndDateRange(start: Date, end: Date, locale?: string): string {
        const mode: string = 'gregorian';

        if (this.isSameDay(start, end)) {
            return formatDate(start, { type: 'date', skeleton: 'long', locale });
        }
        const sameYear: boolean = start.getFullYear() === end.getFullYear();

        let startFmt: string;
        let endFmt: string;

        if (this.isSameMonth(start, end)) {
            startFmt = 'MMM d';
            endFmt = 'd, y';
        } else if (sameYear) {
            startFmt = 'MMM d';
            endFmt = 'MMM d, y';
        } else {
            startFmt = 'MMM d, y';
            endFmt = 'MMM d, y';
        }

        const startStr: string = formatDate(start, { format: startFmt, calendar: mode, locale });
        const endStr: string = formatDate(end, { format: endFmt, calendar: mode, locale });
        return `${startStr} - ${endStr}`;
    }

    static resetTime(date: Date): Date {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }

    /**
     * Converts the given date string into a `Date` object and returns in `HH:mm` format.
     *
     * @param {string} hour - The date string from which the time should be normalized.
     * @returns {string} A formatted time string in `HH:mm` format
     */
    static normalizeTime: (hour: string) => string = (hour: string): string => {
        const parsedDate: Date = DateService.getDateFromString(hour);
        if (parsedDate instanceof Date && !isNaN(parsedDate.getTime())) {
            const dateHour: string = String(parsedDate.getHours()).padStart(2, '0');
            const dateMinute: string = String(parsedDate.getMinutes()).padStart(2, '0');
            return `${dateHour}:${dateMinute}`;
        }
        return hour;
    };

    /**
     * Returns the display time adjusted for the scheduler timezone when provided.
     *
     * @param {string} timezone Optional timezone identifier
     * @returns {Date} Date adjusted to display timezone if provided, otherwise the base date
     */
    static getCurrentTime(timezone?: string): Date {
        const base: Date = new Date();
        return timezone ? Timezone.add(base, timezone) : base;
    }

    /**
     * Generates core slot metadata shared by vertical and timeline views.
     *
     * @param {string} startHour - Start hour in HH:mm format
     * @param {string} endHour - End hour in HH:mm format
     * @param {number} interval - Interval in minutes between slots
     * @param {number} slotCount - Number of slots to generate
     * @returns {TimeSlot[]} Array of time slot metadata
     */
    static getSlotMetadata(
        startHour: string,
        endHour: string,
        interval: number,
        slotCount: number
    ): TimeSlot[] {
        const { schedulerStartMinutes, schedulerEndMinutes } = this.getSchedulerStartAndEndMinutes(startHour, endHour);
        const endMinutes: number = schedulerEndMinutes > schedulerStartMinutes ? schedulerEndMinutes : schedulerStartMinutes + interval;
        const minorStep: number = interval / slotCount;
        const majorCount: number = Math.max(1, Math.ceil((endMinutes - schedulerStartMinutes) / Math.max(1, interval ?? 60)));
        const totalMinorSlots: number = majorCount * slotCount;
        const slots: TimeSlot[] = [];

        for (let i: number = 0; i < totalMinorSlots; i++) {
            const minutesFromStart: number = i * minorStep;
            const absMinutes: number = schedulerStartMinutes + minutesFromStart;

            if (absMinutes >= endMinutes) {
                break;
            }

            const currentHourValue: number = Math.floor(absMinutes / MINUTES_PER_HOUR) % 24;
            const currentMinuteValue: number = Math.floor(absMinutes % MINUTES_PER_HOUR);
            const date: Date = new Date();
            date.setHours(currentHourValue, currentMinuteValue, 0, 0);
            const slotIdx: number = i % slotCount;
            const isMajorSlot: boolean = slotIdx === 0;
            const isLastSlotOfInterval: boolean = slotIdx === slotCount - 1;
            const nextSlotTimeInMinutes: number = absMinutes + minorStep;
            const isLastSlotBeforeEnd: boolean = nextSlotTimeInMinutes >= endMinutes;

            slots.push({
                date,
                hour: currentHourValue,
                minute: currentMinuteValue,
                index: i,
                slotIndex: slotIdx,
                isMajorSlot,
                isLastSlotOfInterval,
                isLastSlotBeforeEnd,
                minutesFromStart
            } as TimeSlot);
        }
        return slots;
    }

    static getTimelineSlots(
        view: View | string,
        startHour: string = '00:00',
        endHour: string = '24:00',
        timeScale?: TimeScaleProps,
        timeFormat?: string,
        locale?: string
    ): { timeSlots: TimelineSlot[]; slotCount: number } {
        if (view === 'TimelineMonth' || view === 'TimelineYear') {
            return {
                timeSlots: [{
                    hour: 0,
                    minute: 0,
                    slotIndex: 0,
                    isMajorBoundary: true,
                    minutesFromStart: 0,
                    state: true,
                    // Matches EventService.BASE_COLUMN_WIDTH without importing EventService (avoids cycle).
                    width: 50,
                    label: 'Day'
                }],
                slotCount: 1
            };
        }

        const { interval = 60, slotCount = 2 } = timeScale ?? {};
        const metadata: TimeSlot[] = DateService.getSlotMetadata(startHour ?? '00:00', endHour ?? '24:00', interval, slotCount);
        const timeSlots: TimelineSlot[] = metadata.map((item: TimeSlot) => ({
            hour: item.hour,
            minute: item.minute,
            slotIndex: item.slotIndex,
            isMajorBoundary: !item.isMajorSlot,
            minutesFromStart: item.minutesFromStart,
            state: true,
            date: item.date,
            templateProps: { date: item.date, type: item.isMajorSlot ? 'majorSlot' : 'minorSlot' },
            label: item.isMajorSlot
                ? (timeFormat
                    ? formatDate(item.date, { type: 'time', format: timeFormat, locale })
                    : formatDate(item.date, { type: 'time', skeleton: 'short', locale }))
                : undefined
        }));

        return { timeSlots, slotCount };
    }
}
