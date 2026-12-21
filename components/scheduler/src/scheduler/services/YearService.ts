const MONTHS_PER_YEAR: number = 12;
const DAYS_PER_WEEK_ROW: number = 7;
const WEEKS_PER_GRID: number = 6;

/**
 * One Month Grid of the Year view: a fixed 6-week grid of 42 dates.
 *
 * @private
 */
export interface YearMonthGrid {
    /** Stable key: `year-month`, month 0-11. */
    key: string;
    /** Local midnight on the first day of the month. */
    month: Date;
    /** Six weeks of seven dates. Dates before and after the month belong to the neighboring months. */
    weeks: Date[][];
}

/**
 * Keys the Year view moves focus with.
 *
 * @private
 */
export type YearFocusKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

/**
 * Date model of the Year view: which months a view shows for a selected date, and where keyboard focus goes.
 * Pure static code with no React or DateService import, so it adds little to the base bundle.
 *
 * @private
 */
export class YearService {

    /**
     * Number of months shown per block. The value is floored; a non-numeric value or a result below 1 gives 12.
     * There is no upper limit.
     *
     * @param {unknown} value - The `monthsCount` prop
     * @returns {number} A whole number of months, 1 or more
     * @private
     */
    static normalizeMonthsCount(value: unknown): number {
        const count: number = typeof value === 'number' && isFinite(value) ? Math.floor(value) : 0;
        return count >= 1 ? count : MONTHS_PER_YEAR;
    }

    /**
     * First month of a year-based range. Anything but an integer from 0 (January) to 11 (December) gives 0.
     *
     * @param {unknown} value - The `firstMonthOfYear` prop
     * @returns {number} Month index 0-11
     * @private
     */
    static normalizeFirstMonth(value: unknown): number {
        return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MONTHS_PER_YEAR ? value : 0;
    }

    /**
     * Block multiplier. Anything but an integer of 1 or more gives 1.
     *
     * @param {unknown} value - The `interval` prop
     * @returns {number} Interval, 1 or more
     * @private
     */
    static normalizeInterval(value: unknown): number {
        return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1;
    }

    /**
     * Length of the range in months: `monthsCount x interval`, both normalized. Also the previous / next step.
     *
     * @param {unknown} monthsCount - The `monthsCount` prop
     * @param {unknown} interval - The `interval` prop
     * @returns {number} Number of months in the range
     * @private
     */
    static getSpan(monthsCount: unknown, interval: unknown): number {
        return this.normalizeMonthsCount(monthsCount) * this.normalizeInterval(interval);
    }

    /**
     * Range that contains the selected date. With 12 months it starts at the latest `firstMonthOfYear` on or before the
     * date; with any other count it starts at the month of the date and `firstMonthOfYear` is ignored.
     *
     * @param {Date} selectedDate - The selected date
     * @param {unknown} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {unknown} monthsCount - The `monthsCount` prop
     * @param {unknown} interval - The `interval` prop
     * @returns {{ start: Date, end: Date }} First day of the first month, and first day after the last month (exclusive)
     * @private
     */
    static getRange(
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
     * Every date of the range at local midnight, from the first to the last day. The list is not widened to full weeks, so
     * the leading and trailing dates drawn in Other-Month Cells do not extend the data request.
     *
     * @param {Date} selectedDate - The selected date
     * @param {unknown} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {unknown} monthsCount - The `monthsCount` prop
     * @param {unknown} interval - The `interval` prop
     * @returns {Date[]} The dates of the range, in order
     * @private
     */
    static getRenderDates(selectedDate: Date, firstMonthOfYear: unknown, monthsCount: unknown, interval: unknown): Date[] {
        const { start, end }: { start: Date; end: Date } = this.getRange(selectedDate, firstMonthOfYear, monthsCount, interval);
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
     * First and last date of the range, equal to the first and last item of {@link getRenderDates} without building the list.
     *
     * @param {Date} selectedDate - The selected date
     * @param {unknown} firstMonthOfYear - The `firstMonthOfYear` prop
     * @param {unknown} monthsCount - The `monthsCount` prop
     * @param {unknown} interval - The `interval` prop
     * @returns {{ first: Date, last: Date }} Local midnight on the first and on the last day of the range
     * @private
     */
    static getRenderBounds(
        selectedDate: Date, firstMonthOfYear: unknown, monthsCount: unknown, interval: unknown
    ): { first: Date; last: Date } {
        const { start, end }: { start: Date; end: Date } = this.getRange(selectedDate, firstMonthOfYear, monthsCount, interval);
        const last: Date = new Date(2000, 0, 1);
        last.setFullYear(end.getFullYear(), end.getMonth(), end.getDate() - 1);
        return { first: start, last };
    }

    /**
     * The weekdays Year draws, as weekday numbers (0 = Sunday) in column order starting at `firstDayOfWeek`.
     * `showWeekend` true shows all seven. `showWeekend` false keeps only the valid entries of `workDays` (integers 0-6; anything else
     * is ignored). When none is valid, all seven are shown: an empty grid would be unusable, and no warning is logged.
     *
     * @param {number} firstDayOfWeek - First weekday column, 0 (Sunday) to 6
     * @param {boolean} showWeekend - The `showWeekend` prop
     * @param {unknown} workDays - The `workDays` prop
     * @returns {number[]} 1 to 7 weekday numbers, each once
     * @private
     */
    static getVisibleWeekdays(firstDayOfWeek: number, showWeekend: boolean, workDays: unknown): number[] {
        const all: number[] = [];
        for (let column: number = 0; column < DAYS_PER_WEEK_ROW; column++) {
            all.push((firstDayOfWeek + column) % DAYS_PER_WEEK_ROW);
        }
        if (showWeekend || !Array.isArray(workDays)) { return all; }
        const visible: number[] = all.filter((weekday: number): boolean => workDays.includes(weekday));
        return visible.length > 0 ? visible : all;
    }

    /**
     * The Month Grids of a range, one per month. Every grid has 6 week rows, so grids line up and week rows are never
     * omitted; leading and trailing dates come from the neighboring months. A row has 7 dates, or only those whose weekday is in
     * `visibleWeekdays`; the column order always follows `firstDayOfWeek`, so pass a list built by {@link getVisibleWeekdays} for the same
     * `firstDayOfWeek`. The list must not be empty.
     *
     * @param {{ start: Date, end: Date }} range - The range from {@link getRange}
     * @param {Date} range.start - First date in the range
     * @param {Date} range.end - First date after the range
     * @param {number} firstDayOfWeek - First weekday column, 0 (Sunday) to 6
     * @param {number[]} visibleWeekdays - Weekdays to draw from {@link getVisibleWeekdays}; all seven when omitted
     * @returns {YearMonthGrid[]} The grids in order
     * @private
     */
    static getMonthGrids(range: { start: Date; end: Date }, firstDayOfWeek: number, visibleWeekdays?: number[]): YearMonthGrid[] {
        const first: number = range.start.getFullYear() * MONTHS_PER_YEAR + range.start.getMonth();
        const last: number = range.end.getFullYear() * MONTHS_PER_YEAR + range.end.getMonth();
        const grids: YearMonthGrid[] = [];
        for (let monthIndex: number = first; monthIndex < last; monthIndex++) {
            const month: Date = this.firstOfMonth(monthIndex);
            const lead: number = (month.getDay() - firstDayOfWeek + DAYS_PER_WEEK_ROW) % DAYS_PER_WEEK_ROW;
            const weeks: Date[][] = [];
            for (let week: number = 0; week < WEEKS_PER_GRID; week++) {
                const dates: Date[] = [];
                for (let day: number = 0; day < DAYS_PER_WEEK_ROW; day++) {
                    const date: Date = new Date(2000, 0, 1);
                    date.setFullYear(month.getFullYear(), month.getMonth(), 1 - lead + week * DAYS_PER_WEEK_ROW + day);
                    if (!visibleWeekdays || visibleWeekdays.includes(date.getDay())) { dates.push(date); }
                }
                weeks.push(dates);
            }
            grids.push({ key: `${month.getFullYear()}-${month.getMonth()}`, month, weeks });
        }
        return grids;
    }

    /**
     * The date keyboard focus moves to. The caller decides whether the result is inside the range and focusable.
     *
     * @param {YearFocusKey} key - Arrow, Home or End key
     * @param {Date} date - The date of the focused cell
     * @param {boolean} rtl - True in a right-to-left layout, which mirrors Left and Right
     * @param {number[]} visibleWeekdays - Weekdays that are drawn; Left, Right, Home and End skip the others. All seven when omitted
     * @returns {Date} Local midnight of the target date
     * @private
     */
    static getNextFocusDate(key: YearFocusKey, date: Date, rtl: boolean, visibleWeekdays?: number[]): Date {
        const year: number = date.getFullYear();
        const month: number = date.getMonth();
        const day: number = date.getDate();
        const target: Date = new Date(2000, 0, 1);
        // Left / Right and Home / End step over weekdays that are not drawn. The loop is bounded by one week, and a list that
        // holds every weekday needs no step.
        const skipHidden: (step: number) => void = (step: number): void => {
            const reach: Date = new Date(target);
            const isHidden: () => boolean = (): boolean => !!visibleWeekdays && !visibleWeekdays.includes(reach.getDay());
            for (let tries: number = 0; tries < DAYS_PER_WEEK_ROW && isHidden(); tries++) {
                reach.setFullYear(reach.getFullYear(), reach.getMonth(), reach.getDate() + step);
            }
            target.setTime(reach.getTime());
        };
        switch (key) {
        case 'ArrowLeft':
        case 'ArrowRight': {
            const step: number = (key === 'ArrowLeft') !== rtl ? -1 : 1;
            target.setFullYear(year, month, day + step);
            skipHidden(step);
            break;
        }
        case 'ArrowUp':
            target.setFullYear(year, month, day - DAYS_PER_WEEK_ROW);
            break;
        case 'ArrowDown':
            target.setFullYear(year, month, day + DAYS_PER_WEEK_ROW);
            break;
        case 'Home':
            target.setFullYear(year, month, 1);
            skipHidden(1);
            break;
        default:
            // End: day 0 of the next month is the last day of this one.
            target.setFullYear(year, month + 1, 0);
            skipHidden(-1);
            break;
        }
        return target;
    }

    /**
     * Localised event count for the accessible name of a marked date, such as "3 events". One event uses the `eventCount`
     * string, any other count uses `eventCounts`. The number is substituted into a whole phrase (`{0}`), never concatenated
     * with a noun, so a locale supplies both phrases through the localization strings.
     *
     * @param {number} count - Number of events on the date
     * @param {Function} getString - Returns the localised string for a key, or an empty string when the key is missing
     * @returns {string} The count phrase
     * @private
     */
    static getCountText(count: number, getString: (key: string) => string): string {
        return getString(count === 1 ? 'eventCount' : 'eventCounts').replace('{0}', String(count));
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
}
