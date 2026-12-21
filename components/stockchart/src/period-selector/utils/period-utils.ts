import { PeriodProps } from '../base/interfaces';

/**
 * Relative tolerance used when matching a range with a period.
 * A period matches when its start and end are within this fraction of the full range.
 *
 * @private
 */
const MATCH_TOLERANCE: number = 0.005;

/**
 * Represents a closed numeric range expressed in axis units (epoch milliseconds for a DateTime axis).
 *
 * @private
 */
export interface NumericRange {
    start: number;
    end: number;
}

/**
 * Moves a date by a number of calendar months using local time.
 * The day of the month is clamped to the length of the target month, so Mar 31 minus one month is Feb 28/29
 * instead of overflowing into March.
 *
 * @param {Date} date - The date to move.
 * @param {number} months - Number of months to add. Use a negative value to move backwards.
 * @returns {Date} A new date.
 * @private
 */
export function addMonthsClamped(date: Date, months: number): Date {
    const result: Date = new Date(date.getTime());
    const day: number = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() + months);
    const lastDay: number = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(day, lastDay));
    return result;
}

/**
 * Subtracts the interval of a period from a date.
 *
 * @param {Date} end - The date from which the interval is subtracted.
 * @param {PeriodProps} period - The period that defines the interval and its unit.
 * @returns {Date} A new date that is `interval` units before `end`.
 * @private
 */
export function subtractInterval(end: Date, period: PeriodProps): Date {
    const interval: number = period.interval === undefined || period.interval === null ? 1 : period.interval;
    const result: Date = new Date(end.getTime());
    switch (period.intervalType) {
    case 'Years':
        return addMonthsClamped(result, -12 * interval);
    case 'Quarter':
        return addMonthsClamped(result, -3 * interval);
    case 'Months':
        return addMonthsClamped(result, -interval);
    case 'Weeks':
        result.setDate(result.getDate() - 7 * interval);
        return result;
    case 'Days':
        result.setDate(result.getDate() - interval);
        return result;
    case 'Hours':
        return new Date(result.getTime() - interval * 3600000);
    case 'Minutes':
        return new Date(result.getTime() - interval * 60000);
    case 'Seconds':
        return new Date(result.getTime() - interval * 1000);
    default:
        return result;
    }
}

/**
 * Resolves the range that a period selects.
 * The range always ends at the last data point and is clamped to the first data point.
 *
 * @param {PeriodProps} period - The period to resolve.
 * @param {number} dataMinimum - The first X value of the data in axis units.
 * @param {number} dataMaximum - The last X value of the data in axis units.
 * @returns {NumericRange} The start and end of the selected range in axis units.
 * @private
 */
export function resolvePeriodRange(period: PeriodProps, dataMinimum: number, dataMaximum: number): NumericRange {
    if (period.intervalType === 'All') {
        return { start: dataMinimum, end: dataMaximum };
    }
    const end: Date = new Date(dataMaximum);
    let start: number;
    if (period.intervalType === 'YTD') {
        // Built from local date parts; parsing the year string would produce UTC midnight and shift the start in other time zones.
        start = new Date(end.getFullYear(), 0, 1).getTime();
    } else {
        start = subtractInterval(end, period).getTime();
    }
    return { start: Math.max(start, dataMinimum), end: dataMaximum };
}

/**
 * Tells whether two ranges are the same within a tolerance relative to the full range.
 * A tolerance (0.5 % of the full range, at least 1 unit) is used instead of strict equality so leap years,
 * DST changes and months of different length do not break the match.
 *
 * @param {NumericRange} expected - The range a period resolves to.
 * @param {NumericRange} actual - The range to compare with.
 * @param {number} fullRange - The length of the full range in the same units.
 * @returns {boolean} `true` when both ends are within the tolerance.
 * @private
 */
export function rangesMatch(expected: NumericRange, actual: NumericRange, fullRange: number): boolean {
    const tolerance: number = Math.max(fullRange * MATCH_TOLERANCE, 1);
    return Math.abs(expected.start - actual.start) <= tolerance && Math.abs(expected.end - actual.end) <= tolerance;
}

/**
 * Finds the first enabled period whose range matches the given range.
 *
 * @param {PeriodProps[]} periods - The configured periods.
 * @param {NumericRange} visible - The range currently shown.
 * @param {number} dataMinimum - The first X value of the data in axis units.
 * @param {number} dataMaximum - The last X value of the data in axis units.
 * @param {number} fullRange - The length of the full range in axis units.
 * @returns {number} Index of the matching period, or `-1` when no period matches.
 * @private
 */
export function findMatchingPeriodIndex(
    periods: PeriodProps[],
    visible: NumericRange,
    dataMinimum: number,
    dataMaximum: number,
    fullRange: number
): number {
    for (let index: number = 0; index < periods.length; index++) {
        const period: PeriodProps = periods[index as number];
        if (period.disabled) {
            continue;
        }
        if (rangesMatch(resolvePeriodRange(period, dataMinimum, dataMaximum), visible, fullRange)) {
            return index;
        }
    }
    return -1;
}

/**
 * Range selected with a date-range picker. The picker returns calendar days at local midnight; the range covers both days
 * completely (the end becomes the last millisecond of the end day), so intraday bars of the end day are included and a
 * single day is a valid range. The result is clamped to the data bounds.
 *
 * @param {Date} first - One picked day.
 * @param {Date} second - The other picked day.
 * @param {number} minimum - Data minimum.
 * @param {number} maximum - Data maximum.
 * @returns {NumericRange | null} The range, or `null` when it does not overlap the data.
 * @private
 */
export function pickedDayRange(first: Date, second: Date, minimum: number, maximum: number): NumericRange | null {
    const from: Date = first.getTime() <= second.getTime() ? first : second;
    const to: Date = from === first ? second : first;
    const dayStart: number = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
    const dayEnd: number = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).getTime() - 1;
    const start: number = Math.max(dayStart, minimum);
    const end: number = Math.min(dayEnd, maximum);
    return end > start ? { start, end } : null;
}
