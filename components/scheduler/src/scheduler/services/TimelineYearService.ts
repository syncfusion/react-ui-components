const MONTHS_PER_YEAR: number = 12;
const MS_PER_DAY: number = 86400000;

/**
 * Date model of the Timeline year view: which months a view shows for a selected date.
 * Pure static code with no React or DateService import, so it adds little to the base bundle.
 *
 * @private
 */
export class TimelineYearService {

    /**
     * Number of months shown per block. The value is floored; a non-numeric value or a result below 1 gives 12.
     *
     * @param {number} value - The `monthsCount` prop
     * @returns {number} A whole number of months, 1 or more
     * @private
     */
    static normalizeMonthsCount(value: unknown): number {
        const count: number = typeof value === 'number' && isFinite(value) ? Math.floor(value) : 0;
        return count >= 1 ? count : MONTHS_PER_YEAR;
    }

    /**
     * First month of a year-based window. Anything but an integer from 0 (January) to 11 (December) gives 0.
     *
     * @param {number} value - The `firstMonthOfYear` prop
     * @returns {number} Month index 0-11
     * @private
     */
    static normalizeFirstMonth(value: unknown): number {
        return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MONTHS_PER_YEAR ? value : 0;
    }

    /**
     * Block multiplier. Anything but an integer of 1 or more gives 1.
     *
     * @param {number} value - The `interval` prop
     * @returns {number} Interval, 1 or more
     * @private
     */
    static normalizeInterval(value: unknown): number {
        return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1;
    }

    /**
     * Length of the window in months: `monthsCount x interval`, both normalized.
     *
     * @param {number} monthsCount - The `monthsCount` prop
     * @param {number} interval - The `interval` prop
     * @returns {number} Number of months in the window, which is also the previous / next step
     * @private
     */
    static getSpan(monthsCount: unknown, interval: unknown): number {
        return this.normalizeMonthsCount(monthsCount) * this.normalizeInterval(interval);
    }

    /**
     * Window that contains the selected date. With 12 months it starts at the latest `firstMonthOfYear` on or before the
     * date; with any other count it starts at the month of the date and `firstMonthOfYear` is ignored.
     *
     * @param {Date} selectedDate - The selected date
     * @param {number} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {number} monthsCount - The `monthsCount` prop
     * @param {number} interval - The `interval` prop
     * @returns {{ start: Date, end: Date }} First day of the first month, and first day after the last month (exclusive)
     * @private
     */
    static getWindow(
        selectedDate: Date, firstMonthOfYear: unknown, monthsCount: unknown, interval: unknown
    ): { start: Date; end: Date } {
        const month: number = selectedDate.getMonth();
        const startMonth: number = selectedDate.getFullYear() * MONTHS_PER_YEAR + month - (
            this.normalizeMonthsCount(monthsCount) === MONTHS_PER_YEAR
                ? (month - this.normalizeFirstMonth(firstMonthOfYear) + MONTHS_PER_YEAR) % MONTHS_PER_YEAR
                : 0
        );
        const span: number = this.getSpan(monthsCount, interval);
        return { start: this.firstOfMonth(startMonth), end: this.firstOfMonth(startMonth + span) };
    }

    /**
     * First day of a month given as `year x 12 + month`. Floor division keeps the month in 0-11 before year 0, and
     * `setFullYear` avoids the `Date` constructor treating years 0-99 as 1900-1999.
     *
     * @param {number} monthIndex - Whole months since year 0, January being 0
     * @returns {Date} Local midnight on the first day of that month
     */
    private static firstOfMonth(monthIndex: number): Date {
        const year: number = Math.floor(monthIndex / MONTHS_PER_YEAR);
        const date: Date = new Date(2000, 0, 1);
        date.setFullYear(year, monthIndex - year * MONTHS_PER_YEAR, 1);
        return date;
    }

    /**
     * Every date of the window at local midnight. Hidden weekdays are removed by the grid, not here.
     *
     * @param {Date} selectedDate - The selected date
     * @param {number} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {number} monthsCount - The `monthsCount` prop
     * @param {number} interval - The `interval` prop
     * @returns {Date[]} The dates of the window, in order
     * @private
     */
    static getRenderDates(selectedDate: Date, firstMonthOfYear: unknown, monthsCount: unknown, interval: unknown): Date[] {
        const { start, end }: { start: Date; end: Date } = this.getWindow(selectedDate, firstMonthOfYear, monthsCount, interval);
        const dates: Date[] = [];
        // Each date is rebuilt from a fresh local midnight with setFullYear: `new Date(y, m, d)` would map years 0-99 to
        // 1900-1999, and stepping with setDate would carry a 01:00 time (a DST day without midnight) into later days.
        for (let day: number = 0; ; day++) {
            const date: Date = new Date(2000, 0, 1);
            date.setFullYear(start.getFullYear(), start.getMonth(), start.getDate() + day);
            if (date.getTime() >= end.getTime()) { break; }
            dates.push(date);
        }
        return dates;
    }

    /**
     * First and last date of the window, equal to the first and last item of {@link getRenderDates} without building the list.
     *
     * @param {Date} selectedDate - The selected date
     * @param {number} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {number} monthsCount - The `monthsCount` prop
     * @param {number} interval - The `interval` prop
     * @returns {{ first: Date, last: Date }} Local midnight on the first and on the last day of the window
     * @private
     */
    static getRenderBounds(
        selectedDate: Date, firstMonthOfYear: unknown, monthsCount: unknown, interval: unknown
    ): { first: Date; last: Date } {
        const { start, end }: { start: Date; end: Date } = this.getWindow(selectedDate, firstMonthOfYear, monthsCount, interval);
        const last: Date = new Date(2000, 0, 1);
        last.setFullYear(end.getFullYear(), end.getMonth(), end.getDate() - 1);
        return { first: start, last };
    }

    /**
     * First day of each distinct month among the dates, in order.
     *
     * @param {Date[]} dates - The render dates of the window
     * @returns {Date[]} Local midnight on the first day of each month that has a date
     * @private
     */
    static getMonths(dates: Date[]): Date[] {
        const months: Date[] = [];
        let last: number = NaN;
        for (const date of dates) {
            const monthIndex: number = date.getFullYear() * MONTHS_PER_YEAR + date.getMonth();
            if (monthIndex !== last) {
                months.push(this.firstOfMonth(monthIndex));
                last = monthIndex;
            }
        }
        return months;
    }

    /**
     * Stable key of the month a date is in, used for row keys and to find the row to scroll to.
     *
     * @param {Date} date - Any date in the month
     * @returns {string} `year-month`, month 0-11; years below 0 keep their sign
     * @private
     */
    static getMonthKey(date: Date): string {
        return `${date.getFullYear()}-${date.getMonth()}`;
    }

    /**
     * Number of days in a month. Day 0 of the next month is the last day of this one; `setFullYear` keeps years 0-99.
     *
     * @param {Date} month - Any date in the month
     * @returns {number} 28 to 31
     * @private
     */
    static getDaysInMonth(month: Date): number {
        const last: Date = new Date(2000, 0, 1);
        last.setFullYear(month.getFullYear(), month.getMonth() + 1, 0);
        return last.getDate();
    }

    /**
     * Number of filler cells before day 1 so that the 1st sits under its weekday.
     *
     * @param {Date} month - The first day of the month
     * @param {number} firstDayOfWeek - First weekday of the row, 0 (Sunday) to 6
     * @returns {number} 0 to 6
     * @private
     */
    static getLead(month: Date, firstDayOfWeek: number): number {
        return (month.getDay() - firstDayOfWeek + 7) % 7;
    }

    /**
     * Weekday shown in a column; every month row uses the same mapping.
     *
     * @param {number} column - Zero-based column of the full grid, before hidden weekdays are removed
     * @param {number} firstDayOfWeek - First weekday of the row, 0 (Sunday) to 6
     * @returns {number} Weekday, 0 (Sunday) to 6
     * @private
     */
    static getWeekdayAtColumn(column: number, firstDayOfWeek: number): number {
        return (firstDayOfWeek + column) % 7;
    }

    /**
     * Columns to render: every column, or only those of a work day when weekends are hidden.
     * Each column is one weekday, so removing a column keeps every date under its weekday.
     *
     * @param {Date[]} months - First days of the shown months
     * @param {number} firstDayOfWeek - First weekday of the row
     * @param {boolean} showWeekend - The `showWeekend` prop
     * @param {number[]} workDays - The `workDays` prop
     * @returns {number[]} Zero-based columns of the full grid, ascending
     * @private
     */
    static getColumns(months: Date[], firstDayOfWeek: number, showWeekend: boolean, workDays: number[]): number[] {
        let total: number = 0;
        for (const month of months) {
            total = Math.max(total, this.getLead(month, firstDayOfWeek) + this.getDaysInMonth(month));
        }
        const columns: number[] = [];
        for (let column: number = 0; column < total; column++) {
            if (showWeekend || workDays.includes(this.getWeekdayAtColumn(column, firstDayOfWeek))) {
                columns.push(column);
            }
        }
        return columns;
    }

    /**
     * Number of rendered columns: the longest month row including its lead, less hidden weekdays.
     *
     * @param {Date[]} months - First days of the shown months
     * @param {number} firstDayOfWeek - First weekday of the row
     * @param {boolean} showWeekend - The `showWeekend` prop
     * @param {number[]} workDays - The `workDays` prop
     * @returns {number} Column count, 0 when there are no months
     * @private
     */
    static getColumnCount(months: Date[], firstDayOfWeek: number, showWeekend: boolean, workDays: number[]): number {
        return this.getColumns(months, firstDayOfWeek, showWeekend, workDays).length;
    }

    /**
     * Date in a cell of a month row.
     *
     * @param {Date} month - The first day of the month
     * @param {number} column - Zero-based column of the full grid
     * @param {number} firstDayOfWeek - First weekday of the row
     * @returns {Date | null} Local midnight of the date, or null for a filler (before day 1 or after the last day)
     * @private
     */
    static getCellDate(month: Date, column: number, firstDayOfWeek: number): Date | null {
        const day: number = column - this.getLead(month, firstDayOfWeek) + 1;
        if (day < 1 || day > this.getDaysInMonth(month)) { return null; }
        const date: Date = new Date(2000, 0, 1);
        date.setFullYear(month.getFullYear(), month.getMonth(), day);
        return date;
    }

    /**
     * Copy of a time with its calendar date replaced; the time of day of `time` is kept.
     *
     * @param {Date} time - Source of the time of day
     * @param {number} year - Target year
     * @param {number} month - Target month index
     * @param {number} day - Target day of month
     * @returns {Date} The new date
     * @private
     */
    private static withDate(time: Date, year: number, month: number, day: number): Date {
        const result: Date = new Date(time.getTime());
        result.setFullYear(year, month, day);
        return result;
    }

    /**
     * Same day of month in another month, clamped to that month's length (31 Jan into February gives 28 or 29).
     *
     * @param {Date} time - Source of the day of month and the time of day
     * @param {number} year - Target year
     * @param {number} month - Target month index
     * @returns {Date} The new date
     * @private
     */
    private static withClampedDay(time: Date, year: number, month: number): Date {
        const lastDay: number = new Date(year, month + 1, 0).getDate();
        return this.withDate(time, year, month, Math.min(time.getDate(), lastDay));
    }

    /**
     * Whole calendar days from one date to another (negative when `to` is earlier). Not affected by daylight saving.
     *
     * @param {Date} from - First date
     * @param {Date} to - Second date
     * @returns {number} Day difference
     * @private
     */
    private static dayDiff(from: Date, to: Date): number {
        return Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
            Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / MS_PER_DAY);
    }

    /**
     * End of an event moved to a new start: the same number of calendar days later and the same time of day as before.
     * Counting calendar days keeps the wall-clock end across a daylight saving change.
     *
     * @param {Date} start - Original start
     * @param {Date} end - Original end
     * @param {Date} newStart - Moved start
     * @returns {Date} Moved end
     * @private
     */
    private static followEnd(start: Date, end: Date, newStart: Date): Date {
        const target: Date = new Date(newStart.getFullYear(), newStart.getMonth(), newStart.getDate() + this.dayDiff(start, end));
        return this.withDate(end, target.getFullYear(), target.getMonth(), target.getDate());
    }

    /**
     * Drag in a day cell: the start moves to the dropped day, keeping its time of day and the duration (`SCHED-DND-004`).
     *
     * @param {Date} start - Original start
     * @param {Date} end - Original end
     * @param {Date} dropDay - Any time on the day that was dropped on; its time part is ignored
     * @returns {{ start: Date, end: Date }} The moved span
     * @private
     */
    static moveByDays(start: Date, end: Date, dropDay: Date): { start: Date; end: Date } {
        const newStart: Date = this.withDate(start, dropDay.getFullYear(), dropDay.getMonth(), dropDay.getDate());
        return { start: newStart, end: this.followEnd(start, end, newStart) };
    }

    /**
     * Drag in a month cell: the start moves to the dropped month, keeping its day of month (clamped to the month's length),
     * its time of day and the duration. A day-based duration is kept, so 31 Jan 09:00 to 10:00 dropped on February gives 28 Feb.
     *
     * @param {Date} start - Original start
     * @param {Date} end - Original end
     * @param {Date} dropMonth - Any date in the month that was dropped on
     * @returns {{ start: Date, end: Date }} The moved span
     * @private
     */
    static moveByMonths(start: Date, end: Date, dropMonth: Date): { start: Date; end: Date } {
        const newStart: Date = this.withClampedDay(start, dropMonth.getFullYear(), dropMonth.getMonth());
        return { start: newStart, end: this.followEnd(start, end, newStart) };
    }

    /**
     * Whether an event is a whole-month event: it starts at 00:00 on the 1st of a month and ends at 00:00 on the 1st of a later
     * month. This is what a click on a month cell proposes.
     *
     * @param {Date} start - Event start
     * @param {Date} end - Event end
     * @returns {boolean} True for a whole-month event
     * @private
     */
    static isWholeMonthEvent(start: Date, end: Date): boolean {
        const isMonthStart: (date: Date) => boolean = (date: Date): boolean =>
            date.getDate() === 1 && date.getHours() === 0 && date.getMinutes() === 0 &&
            date.getSeconds() === 0 && date.getMilliseconds() === 0;
        return isMonthStart(start) && isMonthStart(end) && end.getTime() > start.getTime();
    }

    /**
     * Drag of a whole-month event in a month cell: it starts on the 1st of the dropped month and keeps its span in months,
     * not in days (1 Feb to 1 Mar dropped on April gives 1 Apr to 1 May).
     *
     * @param {Date} start - Original start, the 1st of a month
     * @param {Date} end - Original end, the 1st of a later month
     * @param {Date} dropMonth - Any date in the month that was dropped on
     * @returns {{ start: Date, end: Date }} The moved span
     * @private
     */
    static moveWholeMonthSpan(start: Date, end: Date, dropMonth: Date): { start: Date; end: Date } {
        const months: number = (end.getFullYear() - start.getFullYear()) * MONTHS_PER_YEAR + end.getMonth() - start.getMonth();
        return {
            start: new Date(dropMonth.getFullYear(), dropMonth.getMonth(), 1),
            end: new Date(dropMonth.getFullYear(), dropMonth.getMonth() + months, 1)
        };
    }

    /**
     * Resize in day cells: the dragged edge moves to the hovered day and keeps its own time of day. An edge stops at the day of
     * the other edge. If that would leave the end at or before the start, the span is returned unchanged.
     *
     * @param {Date} start - Original start
     * @param {Date} end - Original end
     * @param {'start' | 'end'} edge - The edge being dragged
     * @param {Date} hoveredDay - Any time on the hovered day
     * @returns {{ start: Date, end: Date }} The resized span
     * @private
     */
    static resizeEdgeByDays(start: Date, end: Date, edge: 'start' | 'end', hoveredDay: Date): { start: Date; end: Date } {
        const moved: Date = edge === 'end'
            ? (this.dayDiff(start, hoveredDay) < 0 ? start : hoveredDay)
            : (this.dayDiff(hoveredDay, end) < 0 ? end : hoveredDay);
        const result: { start: Date; end: Date } = edge === 'end'
            ? { start, end: this.withDate(end, moved.getFullYear(), moved.getMonth(), moved.getDate()) }
            : { start: this.withDate(start, moved.getFullYear(), moved.getMonth(), moved.getDate()), end };
        return result.end.getTime() > result.start.getTime() ? result : { start, end };
    }

    /**
     * Resize in month cells: the dragged edge moves to the hovered month and keeps its own day of month (clamped to that month's
     * length) and time of day. An edge cannot pass the other edge's month. If that would leave the end at or before the start,
     * the span is returned unchanged. The day of month is kept on purpose, not reset to the second day as in EJ2 (R-18).
     *
     * @param {Date} start - Original start
     * @param {Date} end - Original end
     * @param {'start' | 'end'} edge - The edge being dragged
     * @param {Date} hoveredMonth - Any date in the hovered month
     * @returns {{ start: Date, end: Date }} The resized span
     * @private
     */
    static resizeEdgeByMonths(start: Date, end: Date, edge: 'start' | 'end', hoveredMonth: Date): { start: Date; end: Date } {
        const index: (date: Date) => number = (date: Date): number => date.getFullYear() * MONTHS_PER_YEAR + date.getMonth();
        const target: number = edge === 'end'
            ? Math.max(index(hoveredMonth), index(start)) : Math.min(index(hoveredMonth), index(end));
        const year: number = Math.floor(target / MONTHS_PER_YEAR);
        const month: number = target % MONTHS_PER_YEAR;
        const result: { start: Date; end: Date } = edge === 'end'
            ? { start, end: this.withClampedDay(end, year, month) }
            : { start: this.withClampedDay(start, year, month), end };
        return result.end.getTime() > result.start.getTime() ? result : { start, end };
    }
}
