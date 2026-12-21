/**
 * Shared Range Navigator logic: measurement, formatting, interval calculation,
 * coefficient conversion, snapping, paths and selected-data extraction.
 *
 * Algorithms are ports of the EJ2 implementations used by the Range Navigator
 * (Double / DateTime / Logarithmic / DateTimeCategory axis modules, NiceInterval,
 * range-navigator/utils/helper).
 */
import type { FontModel, RangeSelectedData, Rect, Size, BorderModel, MarginModel, MajorGridLinesModel, MajorTickLinesModel } from '../base/interfaces';
import type { AxisModel, DataPoint, VisibleLabel, VisibleRangeModel } from '../base/internal-interfaces';
import type { RangeIntervalTypeValue } from '../base/enum';
import { PdfBitmap, PdfDocument, PdfPageOrientation as PdfExportPageOrientation } from '@syncfusion/pdf-export';
import type { PdfPageOrientation } from '../base/enum';
import type { PdfPage, SizeF } from '@syncfusion/pdf-export';
import { createContext, useContext, type Context } from 'react';
import type {
    RangeNavigatorStyleProps, RangeNavigatorSeriesProps, RangeNavigatorTooltipProps, RangeNavigatorThumbSettingsProps
} from '../base/interfaces';

/** @private */
export interface RegistrationApi {
    setSeries(key: string, order: number, props: RangeNavigatorSeriesProps): void;
    removeSeries(key: string): void;
    setCollection(active: boolean): void;
    setTooltip(props: RangeNavigatorTooltipProps | null): void;
    setStyle(props: RangeNavigatorStyleProps | null): void;
    setThumb(props: RangeNavigatorThumbSettingsProps | null): void;
    setMargin(props: MarginModel | null): void;
    setBorder(props: BorderModel | null): void;
    setLabelStyle(props: FontModel | null): void;
    setGridLines(props: MajorGridLinesModel | null): void;
    setTickLines(props: MajorTickLinesModel | null): void;
}
/** @private */

export const RegistrationContext: Context<RegistrationApi | null> = createContext<RegistrationApi | null>(null);

const NOOP_REGISTRATION: RegistrationApi = {
    setSeries: () => undefined,
    removeSeries: () => undefined,
    setCollection: () => undefined,
    setTooltip: () => undefined,
    setStyle: () => undefined,
    setThumb: () => undefined,
    setMargin: () => undefined,
    setBorder: () => undefined,
    setLabelStyle: () => undefined,
    setGridLines: () => undefined,
    setTickLines: () => undefined
};

/**
 * Returns the registration API from context.
 *
 * @returns {RegistrationApi} The registration API instance.
 * @private
 */
export function useRegistration(): RegistrationApi {
    return useContext(RegistrationContext) || NOOP_REGISTRATION;
}


/* ------------------------------------------------------------------ */
/* Generic                                                             */
/* ------------------------------------------------------------------ */

/**
 * Type guard to check if a value is null or undefined.
 *
 * @template T The generic type
 * @param {*} value The value to check.
 * @returns {boolean} True if the value is null or undefined, false otherwise.
 * @private
 */
export function isNullOrUndefined<T>(value: T | null | undefined): value is null | undefined {
    return value === null || value === undefined;
}
/** @private */

export type RangeDataValue = string | number | boolean | bigint | symbol | object | null | undefined;

/**
 * Reads an array item by its numeric index.
 *
 * @template T
 * @param {T[]} values - The source array.
 * @param {number} index - The item index.
 * @returns {T} The item at the requested index.
 * @private
 */
export function arrayItem<T>(values: readonly T[], index: number): T {
    const descriptor: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(values, String(index));
    return descriptor?.value as T;
}

/**
 * Converts the first character of a string to lowercase.
 *
 * @param {string} str - The input string.
 * @returns {string} The string with the first character converted to lowercase.
 * @private
 */
export function firstToLowerCase(str: string): string {
    return str.substr(0, 1).toLowerCase() + str.substr(1);
}

/**
 * Converts a string to a number, with support for percentage values.
 * Percentage strings are resolved against the container size.
 *
 * @param {string | null | undefined} value - The value to convert (can be a percentage string like '50%').
 * @param {number} containerSize - The container size used to resolve percentages.
 * @returns {number | null} The converted number, or null if the value is null or undefined.
 * @private
 */
export function stringToNumber(value: string | null | undefined, containerSize: number): number | null {
    if (value !== null && value !== undefined) {
        return value.indexOf('%') !== -1 ? (containerSize / 100) * parseInt(value, 10) : parseFloat(value);
    }
    return null;
}

/**
 * Gets a value from an object using a dotted path (e.g., 'foo.bar.baz').
 *
 * @param {string | null | undefined} nameSpace - The dotted path to the property.
 * @param {object | null | undefined} obj - The object to traverse.
 * @returns {RangeDataValue} The value at the specified path, or undefined if not found.
 * @private
 */
export function getValue(nameSpace: string | null | undefined, obj: object | null | undefined): RangeDataValue {
    if (isNullOrUndefined(nameSpace) || isNullOrUndefined(obj)) { return undefined; }
    let value: RangeDataValue = obj;
    const parts: string[] = nameSpace.split('.');
    for (let index: number = 0; index < parts.length && !isNullOrUndefined(value); index++) {
        const descriptor: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(Object(value), arrayItem(parts, index));
        value = descriptor ? ('value' in descriptor ? descriptor.value : descriptor.get?.call(value)) as RangeDataValue : undefined;
    }
    return value;
}

/**
 * Calculates the logarithm of a value with a given base.
 *
 * @param {number} value - The value to calculate the logarithm for.
 * @param {number} base - The logarithmic base.
 * @returns {number} The logarithm of the value using the specified base.
 * @private
 */
export function logBase(value: number, base: number): number {
    return Math.log(value) / Math.log(base);
}

/**
 * Checks if a value is within a specified range (inclusive).
 *
 * @param {number} value - The value to check.
 * @param {Object} range - The range with min and max bounds.
 * @param {number} range.min - The minimum value.
 * @param {number} range.max - The maximum value.
 * @returns {boolean} True if the value is within the range, false otherwise.
 * @private
 */
export function withIn(value: number, range: { min: number; max: number }): boolean {
    return (value <= range.max) && (value >= range.min);
}

/**
 * EJ2 linear easing function for animation.
 *
 * @param {number} currentTime - The current time in milliseconds.
 * @param {number} startValue - The starting value.
 * @param {number} endValue - The ending value.
 * @param {number} duration - The total animation duration in milliseconds.
 * @returns {number} The interpolated value at the current time.
 * @private
 */
export function linear(currentTime: number, startValue: number, endValue: number, duration: number): number {
    return -endValue * Math.cos(currentTime / duration * (Math.PI / 2)) + endValue + startValue;
}

/**
 * EJ2 linear effect function used for animation interpolation.
 *
 * @param {number} currentTime - The current time in milliseconds.
 * @param {number} startValue - The starting value.
 * @param {number} endValue - The ending value.
 * @param {number} duration - The total animation duration in milliseconds.
 * @returns {number} The interpolated value at the current time.
 * @private
 */
export function linearEffect(currentTime: number, startValue: number, endValue: number, duration: number): number {
    return endValue * currentTime / duration + startValue;
}

/* ------------------------------------------------------------------ */
/* Text measurement                                                    */
/* ------------------------------------------------------------------ */

const measureCache: WeakMap<Document, Map<string, Size>> = new WeakMap();

/**
 * Resolves a font against the theme font (EJ2 `measureText` precedence).
 *
 * @private
 */
export interface ResolvedFont { size: string; fontFamily: string; fontWeight: string; fontStyle: string }

/**
 * Resolves font properties against theme defaults.
 * Uses provided font properties, falling back to theme font, then to hardcoded defaults.
 *
 * @param {FontModel | undefined} font - The font model to resolve.
 * @param {FontModel | undefined} themeFont - The theme font model to use as fallback.
 * @returns {ResolvedFont} A resolved font object with all properties.
 * @private
 */
export function resolveFont(font: FontModel | undefined, themeFont: FontModel | undefined): ResolvedFont {
    return {
        size: (font && font.size) || (themeFont && themeFont.size) || '12px',
        fontFamily: (font && font.fontFamily) || (themeFont && themeFont.fontFamily) || 'Segoe UI',
        fontWeight: (font && font.fontWeight) || (themeFont && themeFont.fontWeight) || 'Normal',
        fontStyle: (font && font.fontStyle) || (themeFont && themeFont.fontStyle) || 'Normal'
    };
}

/**
 * Measures text dimensions using an off-screen span element.
 * Width and line height match the rendered SVG text.
 * Results are cached per document for performance.
 *
 * @param {string} text - The text to measure.
 * @param {FontModel | undefined} font - The font model to use.
 * @param {FontModel | undefined} [themeFont] - The theme font model to use as fallback.
 * @returns {Size} A Size object with width and height in pixels.
 * @private
 */
export function measureText(text: string, font: FontModel | undefined, themeFont?: FontModel): Size {
    const resolvedFont: ResolvedFont = resolveFont(font, themeFont);
    const key: string = text + '|' + resolvedFont.size + '|' + resolvedFont.fontFamily + '|' + resolvedFont.fontWeight + '|' + resolvedFont.fontStyle;
    if (typeof document === 'undefined' || !document.body) {
        const fontSize: number = parseFloat(resolvedFont.size) || 12;
        return { width: text.length * fontSize * 0.55, height: fontSize * 1.25 };
    }
    let cache: Map<string, Size> | undefined = measureCache.get(document);
    if (!cache) { cache = new Map(); measureCache.set(document, cache); }
    const cached: Size | undefined = cache.get(key);
    if (cached) { return cached; }
    let span: HTMLSpanElement | null = document.getElementById('chartmeasuretext') as HTMLSpanElement | null;
    if (!span) {
        span = document.createElement('span');
        span.id = 'chartmeasuretext';
        document.body.appendChild(span);
    }
    span.innerText = text;
    span.style.position = 'fixed';
    span.style.fontSize = resolvedFont.size;
    span.style.fontWeight = resolvedFont.fontWeight;
    span.style.fontStyle = resolvedFont.fontStyle;
    span.style.fontFamily = resolvedFont.fontFamily;
    span.style.visibility = 'hidden';
    span.style.top = '-100';
    span.style.left = '0';
    span.style.whiteSpace = 'nowrap';
    span.style.lineHeight = 'normal';
    const size: { width: number; height: number; } = { width: span.offsetWidth, height: span.offsetHeight };
    if (size.height > 0) { cache.set(key, size); }
    return size;
}

/**
 * Removes the shared measuring span (EJ2 `removeElement('chartmeasuretext')`).
 *
 * @returns {void} -
 * @private
 */
export function removeMeasureElement(): void {
    if (typeof document === 'undefined') { return; }
    const span: HTMLElement | null = document.getElementById('chartmeasuretext');
    if (span && span.parentNode) { span.parentNode.removeChild(span); }
}

/**
 * Clears the measure cache (EJ2 `TextMeasureCache.clear()` on resize).
 *
 * @returns {void} -
 * @private
 */
export function clearMeasureCache(): void {
    if (typeof document !== 'undefined') { measureCache.delete(document); }
}

/* ------------------------------------------------------------------ */
/* Internationalization                                                */
/* ------------------------------------------------------------------ */
/** @private */

export type DateFormatter = (value: Date) => string;
/** @private */

export type NumberFormatter = (value: number) => string;
/** @private */

export interface SvgFontStyle {
    fontSize: string;
    fontFamily: string;
    fontWeight: string;
    fontStyle: string;
    opacity?: number;
}

interface NumberFormatOptions {
    format?: string;
    useGrouping?: boolean;
    maximumFractionDigits?: number;
}

interface AnimationOptions {
    duration: number;
    delay?: number;
    progress(timeStamp: number, duration: number): void;
    end(): void;
}

const SKELETON_STYLES: string[] = ['short', 'medium', 'long', 'full'];

/**
 * Converts a CLDR skeleton such as `yMMMd` into `Intl.DateTimeFormat` options.
 *
 * @param {string} skeleton - CLDR skeleton string.
 * @returns {Intl.DateTimeFormatOptions} The matching `Intl.DateTimeFormat` options.
 * @private
 */
function skeletonToOptions(skeleton: string): Intl.DateTimeFormatOptions {
    const options: Intl.DateTimeFormatOptions = {};
    const count: (symbol: string) => number = (symbol: string): number => {
        const start: number = skeleton.indexOf(symbol);
        if (start < 0) { return 0; }
        let end: number = start;
        while (skeleton.charAt(end) === symbol) { end++; }
        return end - start;
    };
    const yearCount: number = count('y'); const monthCount: number = count('M'); const dayCount: number = count('d'); const weekdayCount: number = count('E');
    const hour12Count: number = count('h'); const hour24Count: number = count('H'); const minuteCount: number = count('m'); const secondCount: number = count('s');
    if (yearCount) { options.year = yearCount === 2 ? '2-digit' : 'numeric'; }
    if (monthCount) { options.month = monthCount >= 4 ? 'long' : monthCount === 3 ? 'short' : monthCount === 2 ? '2-digit' : 'numeric'; }
    if (dayCount) { options.day = dayCount === 2 ? '2-digit' : 'numeric'; }
    if (weekdayCount) { options.weekday = weekdayCount >= 4 ? 'long' : 'short'; }
    if (hour12Count) { options.hour = 'numeric'; options.hour12 = true; }
    if (hour24Count) { options.hour = '2-digit'; options.hourCycle = 'h23'; }
    if (minuteCount) { options.minute = '2-digit'; }
    if (secondCount) { options.second = '2-digit'; }
    return options;
}

/**
 * Left-pads a number with zeros to the requested width.
 *
 * @param {number} value - Number to pad
 *
 * @param {number} length - Target width
 * @returns {void} The zero-padded string
 * @private
 */
function pad(value: number, length: number): string {
    let padded: string = String(Math.abs(value));
    while (padded.length < length) { padded = '0' + padded; }
    return padded;
}

/**
 * Custom date pattern formatter (EJ2 date format patterns: yyyy, MMM, dd, HH, hh, mm, ss, a, EEE, fff …).
 *
 * @param {string} pattern - The date pattern string.
 * @param {string} locale - The locale for date formatting.
 * @returns {DateFormatter} A function that formats dates according to the pattern.
 * @private
 */
function patternDateFormatter(pattern: string, locale: string): DateFormatter {
    const tokens: [] | RegExpMatchArray = pattern.match(/'[^']*'|y+|M+|L+|d+|E+|c+|h+|H+|m+|s+|f+|a+|z+|./g) || [];
    return (date: Date): string => {
        let formatted: string = '';
        for (const token of tokens) {
            const symbol: string = token[0];
            const width: number = token.length;
            switch (symbol) {
            case '\'': formatted += token.length > 2 ? token.slice(1, -1) : '\''; break;
            case 'y': formatted += width === 2 ? pad(date.getFullYear() % 100, 2) : pad(date.getFullYear(), width); break;
            case 'M': case 'L':
                formatted += width >= 4 ? date.toLocaleString(locale, { month: 'long' }) :
                    width === 3 ? date.toLocaleString(locale, { month: 'short' }) : pad(date.getMonth() + 1, width);
                break;
            case 'd': formatted += pad(date.getDate(), width); break;
            case 'E': case 'c': formatted += date.toLocaleString(locale, { weekday: width >= 4 ? 'long' : 'short' }); break;
            case 'h': formatted += pad(date.getHours() % 12 || 12, width); break;
            case 'H': formatted += pad(date.getHours(), width); break;
            case 'm': formatted += pad(date.getMinutes(), width); break;
            case 's': formatted += pad(date.getSeconds(), width); break;
            case 'f': formatted += pad(date.getMilliseconds(), 3).substr(0, width); break;
            case 'a': formatted += date.getHours() < 12 ? 'AM' : 'PM'; break;
            case 'z': {
                const offset: number = -date.getTimezoneOffset();
                formatted += 'GMT' + (offset >= 0 ? '+' : '-') + pad(Math.floor(Math.abs(offset) / 60), 2) + ':' + pad(Math.abs(offset) % 60, 2);
                break;
            }
            default: formatted += token;
            }
        }
        return formatted;
    };
}

/**
 * EJ2 `intl.getDateFormat({ format, type, skeleton })`.
 *
 * @param {Object} options Date format options.
 * @param {string} [options.format] An explicit format pattern.
 * @param {string} [options.type] The date format type.
 * @param {string} [options.skeleton] The date skeleton.
 * @param {string} locale The locale for date formatting.
 * @returns {DateFormatter} A function that formats dates according to the options.
 * @private
 */
export function getDateFormat(options: { format?: string; type?: string; skeleton?: string }, locale: string): DateFormatter {
    if (options.format) {
        return patternDateFormatter(options.format, locale);
    }
    const skeleton: string = options.skeleton || 'short';
    let intlOptions: Intl.DateTimeFormatOptions;
    if (SKELETON_STYLES.indexOf(skeleton) > -1) {
        const style: 'short' | 'medium' | 'long' | 'full' = skeleton as 'short' | 'medium' | 'long' | 'full';
        const type: string = options.type || 'date';
        intlOptions = type === 'time' ? { timeStyle: style } : type === 'dateTime' ? { dateStyle: style, timeStyle: style } : { dateStyle: style };
    } else {
        intlOptions = skeletonToOptions(skeleton);
    }
    let formatter: Intl.DateTimeFormat;
    try {
        formatter = new Intl.DateTimeFormat(locale, intlOptions);
    } catch {
        formatter = new Intl.DateTimeFormat('en-US', intlOptions);
    }
    return (value: Date) => (isNaN(value.getTime()) ? '' : formatter.format(value));
}

/**
 * EJ2 `intl.getNumberFormat({ format, useGrouping, maximumFractionDigits })`.
 *
 * @param {Object} options Format options (pattern, grouping, fraction digits).
 * @param {string} locale Locale used for formatting.
 * @returns {NumberFormatter} A function that formats a number using the resolved rules.
 * @private
 */
export function getNumberFormat(options: NumberFormatOptions, locale: string): NumberFormatter {
    const format: string = options.format || '';
    const useGrouping: boolean | undefined = options.useGrouping;
    const createFormatter: (formatOptions: Intl.NumberFormatOptions) => Intl.NumberFormat =
        (formatOptions: Intl.NumberFormatOptions): Intl.NumberFormat => {
            try {
                return new Intl.NumberFormat(locale, formatOptions);
            } catch {
                return new Intl.NumberFormat('en-US', formatOptions);
            }
        };
    const standard: RegExpExecArray | null = /^([NnCcPpEe])(\d*)$/.exec(format);
    if (standard) {
        const type: string = standard[1].toUpperCase();
        const digits: number | undefined = standard[2] === '' ? undefined : Math.min(+standard[2], 20);
        if (type === 'E') {
            return (value: number) => value.toExponential(digits === undefined ? 6 : digits);
        }
        const standardOptions: Intl.NumberFormatOptions = {
            useGrouping: useGrouping === undefined ? true : useGrouping,
            style: type === 'C' ? 'currency' : type === 'P' ? 'percent' : 'decimal'
        };
        if (type === 'C') { standardOptions.currency = 'USD'; }
        if (digits !== undefined) { standardOptions.minimumFractionDigits = digits; standardOptions.maximumFractionDigits = digits; }
        const standardFormatter: Intl.NumberFormat = createFormatter(standardOptions);
        return (value: number) => standardFormatter.format(value);
    }
    if (format && /[0#]/.test(format)) {
        // Custom pattern: prefix, #,##0.00, suffix
        let patternStart: number = 0;
        while (patternStart < format.length && !'0#,.'.includes(format.charAt(patternStart))) { patternStart++; }
        let integerEnd: number = patternStart;
        while (integerEnd < format.length && '0#,'.includes(format.charAt(integerEnd))) { integerEnd++; }
        let fractionStart: number = integerEnd;
        let fractionEnd: number = integerEnd;
        if (format.charAt(integerEnd) === '.') {
            fractionStart++;
            fractionEnd = fractionStart;
            while (fractionEnd < format.length && '0#'.includes(format.charAt(fractionEnd))) { fractionEnd++; }
        }
        const prefix: string = format.slice(0, patternStart);
        const intPart: string = format.slice(patternStart, integerEnd);
        const frac: string = format.slice(fractionStart, fractionEnd);
        const suffix: string = format.slice(fractionEnd);
        const minFrac: number = (frac.match(/0/g) || []).length;
        const customFormatter: Intl.NumberFormat = createFormatter({
            useGrouping: intPart.indexOf(',') > -1 || !!useGrouping,
            minimumFractionDigits: minFrac, maximumFractionDigits: frac.length,
            minimumIntegerDigits: Math.max(1, (intPart.match(/0/g) || []).length)
        });
        const percent: boolean = suffix.indexOf('%') > -1;
        return (value: number) => prefix + customFormatter.format(percent ? value * 100 : value) + suffix;
    }
    const defaultOptions: Intl.NumberFormatOptions = { useGrouping: useGrouping === undefined ? true : useGrouping };
    defaultOptions.maximumFractionDigits = options.maximumFractionDigits !== undefined ? options.maximumFractionDigits : 3;
    const defaultFormatter: Intl.NumberFormat = createFormatter(defaultOptions);
    return (value: number) => defaultFormatter.format(value);
}

/**
 * EJ2 `Double.formatValue`.
 *
 * @param {NumberFormatter} axisFormat - axisFormat.
 *
 * @param {boolean} isCustom - isCustom.
 * @param {string} format - format.
 * @param {number} value - value.
 * @private
 * @returns {string} The computed result.
 */
export function formatNumericValue(axisFormat: NumberFormatter, isCustom: boolean, format: string, value: number): string {
    const labelValue: number = !(value % 1) ? value : Number(value.toLocaleString('en-US').split(',').join(''));
    return isCustom ? format.replace('{value}', axisFormat(labelValue)) : format ? axisFormat(value) : axisFormat(labelValue);
}

/* ------------------------------------------------------------------ */
/* Axis helpers (Double / NiceInterval / DateTime / Log / DTC)         */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `getActualDesiredIntervalsCount`.
 *
 * @param {Size} availableSize - availableSize.
 *
 * @param {AxisModel} axis - axis.
 * @private
 * @returns {number} The computed result.
 */
export function getActualDesiredIntervalsCount(availableSize: Size, axis: AxisModel): number {
    const size: number = axis.orientation === 'Horizontal' ? availableSize.width : availableSize.height;
    let desiredIntervalsCount: number = (axis.orientation === 'Horizontal' ? 0.533 : 1) * axis.maximumLabels;
    desiredIntervalsCount = Math.max((size * (desiredIntervalsCount / 100)), 1);
    return desiredIntervalsCount;
}

/**
 * EJ2 `Double.calculateNumericNiceInterval`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {number} delta - delta.
 * @param {Size} size - size.
 * @private
 * @returns {number} The computed result.
 */
export function calculateNumericNiceInterval(axis: AxisModel, delta: number, size: Size): number {
    const actualDesiredIntervalsCount: number = getActualDesiredIntervalsCount(size, axis);
    let niceInterval: number = delta / actualDesiredIntervalsCount;
    const minInterval: number = Math.pow(10, Math.floor(logBase(niceInterval, 10)));
    for (const interval of axis.intervalDivs) {
        const currentInterval: number = minInterval * interval;
        if (actualDesiredIntervalsCount < (delta / currentInterval)) {
            break;
        }
        niceInterval = currentInterval;
    }
    return niceInterval;
}

/**
 * EJ2 `Logarithmic.calculateLogNiceInterval`.
 *
 * @param {number} delta - delta.
 *
 * @param {Size} size - size.
 * @param {AxisModel} axis - axis.
 * @private
 * @returns {number} The computed result.
 */
export function calculateLogNiceInterval(delta: number, size: Size, axis: AxisModel): number {
    const actualDesiredIntervalsCount: number = getActualDesiredIntervalsCount(size, axis);
    let niceInterval: number = delta;
    const minInterval: number = Math.pow(axis.logBase, Math.floor(logBase(niceInterval, 10)));
    axis.intervalDivs = niceInterval >= 10 ? [10, 5, 2, 1, 0.5, 0.2] : axis.intervalDivs;
    for (let index: number = 0; index < axis.intervalDivs.length; index++) {
        const currentInterval: number = minInterval * arrayItem(axis.intervalDivs, index);
        if (actualDesiredIntervalsCount < (delta / currentInterval)) {
            break;
        }
        niceInterval = currentInterval;
    }
    return niceInterval;
}

/**
 * EJ2 `NiceInterval.calculateDateTimeNiceInterval`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {Size} size - size.
 * @param {number} start - start.
 * @param {number} end - end.
 * @param {boolean} isChart - isChart.
 * @private
 * @returns {number} The computed result.
 */
export function calculateDateTimeNiceInterval(axis: AxisModel, size: Size, start: number, end: number, isChart: boolean = true): number {
    const oneDay: number = 24 * 60 * 60 * 1000;
    const startDate: Date = new Date(start);
    const endDate: Date = new Date(end);
    const totalDays: number = (Math.abs((startDate.getTime() - endDate.getTime()) / (oneDay)));
    let interval: number = 0;
    axis.actualIntervalType = axis.intervalType;
    const type: RangeIntervalTypeValue = axis.intervalType;
    switch (type) {
    case 'Years': interval = calculateNumericNiceInterval(axis, totalDays / 365, size); break;
    case 'Quarter': interval = calculateNumericNiceInterval(axis, (totalDays / 365) * 4, size); break;
    case 'Months': interval = calculateNumericNiceInterval(axis, totalDays / 30, size); break;
    case 'Weeks': interval = calculateNumericNiceInterval(axis, totalDays / 7, size); break;
    case 'Days': interval = calculateNumericNiceInterval(axis, totalDays, size); break;
    case 'Hours': interval = calculateNumericNiceInterval(axis, totalDays * 24, size); break;
    case 'Minutes': interval = calculateNumericNiceInterval(axis, totalDays * 24 * 60, size); break;
    case 'Seconds': interval = calculateNumericNiceInterval(axis, totalDays * 24 * 60 * 60, size); break;
    case 'Auto':
        interval = calculateNumericNiceInterval(axis, totalDays / 365, size);
        if (interval >= 1) { axis.actualIntervalType = 'Years'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays / 30, size);
        if (interval >= 1) { axis.actualIntervalType = 'Months'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays / 7, size);
        if (interval >= 1 && !isChart) { axis.actualIntervalType = 'Weeks'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays, size);
        if (interval >= 1) { axis.actualIntervalType = 'Days'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays * 24, size);
        if (interval >= 1) { axis.actualIntervalType = 'Hours'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays * 24 * 60, size);
        if (interval >= 1) { axis.actualIntervalType = 'Minutes'; return interval; }
        interval = calculateNumericNiceInterval(axis, totalDays * 24 * 60 * 60, size);
        axis.actualIntervalType = 'Seconds';
        return interval;
    }
    return interval;
}

/**
 * EJ2 `NiceInterval.getSkeleton`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @private
 * @returns {string} The computed result.
 */
export function getSkeleton(axis: AxisModel): string {
    const intervalType: RangeIntervalTypeValue = axis.actualIntervalType;
    if (axis.skeleton) { return axis.skeleton; }
    if (intervalType === 'Years') {
        return axis.isChart ? ((axis.valueType === 'DateTime' && axis.isIntervalInDecimal) ? 'y' : 'yMMM') : 'y';
    } else if (intervalType === 'Quarter') {
        return 'yMMM';
    } else if (intervalType === 'Months') {
        return axis.isChart ? 'MMMd' : 'MMM';
    } else if (intervalType === 'Weeks') {
        return 'MEd';
    } else if (intervalType === 'Days') {
        return axis.isChart ? (axis.valueType === 'DateTime' ? 'MMMd' : 'yMd') : 'MMMd';
    } else if (intervalType === 'Hours') {
        return axis.isChart ? (axis.valueType === 'DateTime' ? 'Hm' : 'EHm') : 'h';
    } else if (intervalType === 'Minutes') {
        return axis.isChart ? 'Hms' : 'hm';
    }
    return axis.isChart ? 'Hms' : 'hms';
}

/**
 * EJ2 `NiceInterval.findCustomFormats`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @private
 * @returns {string} The computed result.
 */
export function findCustomFormats(axis: AxisModel): string {
    let labelFormat: string = axis.labelFormat ? axis.labelFormat : '';
    if (axis.isChart && !axis.skeleton && axis.actualIntervalType === 'Months' && !labelFormat) {
        labelFormat = axis.valueType === 'DateTime' ? 'MMM yyyy' : 'yMMM';
    }
    return labelFormat;
}

/**
 * EJ2 `DateTime.getDecimalInterval`.
 *
 * @param {Date} result - result.
 *
 * @param {number} interval - interval.
 * @param {RangeIntervalTypeValue} intervalType - intervalType.
 * @returns {Date} The computed result.
 */
function getDecimalInterval(result: Date, interval: number, intervalType: RangeIntervalTypeValue): Date {
    const roundValue: number = Math.floor(interval);
    const decimalValue: number = interval - roundValue;
    switch (intervalType) {
    case 'Years': {
        const month: number = Math.round(12 * decimalValue);
        result.setFullYear(result.getFullYear() + roundValue);
        result.setMonth(result.getMonth() + month);
        return result;
    }
    case 'Quarter': result.setMonth(result.getMonth() + (3 * interval)); return result;
    case 'Months': {
        const days: number = Math.round(30 * decimalValue);
        result.setMonth(result.getMonth() + roundValue);
        result.setDate(result.getDate() + days);
        return result;
    }
    case 'Weeks': result.setDate(result.getDate() + (interval * 7)); return result;
    case 'Days': {
        const hour: number = Math.round(24 * decimalValue);
        result.setDate(result.getDate() + roundValue);
        result.setHours(result.getHours() + hour);
        return result;
    }
    case 'Hours': {
        const min: number = Math.round(60 * decimalValue);
        result.setHours(result.getHours() + roundValue);
        result.setMinutes(result.getMinutes() + min);
        return result;
    }
    case 'Minutes': {
        const sec: number = Math.round(60 * decimalValue);
        result.setMinutes(result.getMinutes() + roundValue);
        result.setSeconds(result.getSeconds() + sec);
        return result;
    }
    case 'Seconds': {
        const milliSec: number = Math.round(1000 * decimalValue);
        result.setSeconds(result.getSeconds() + roundValue);
        result.setMilliseconds(result.getMilliseconds() + milliSec);
        return result;
    }
    }
    return result;
}

/**
 * EJ2 `DateTime.increaseDateTimeInterval`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {number} value - value.
 * @param {number} interval - interval.
 * @private
 * @returns {Date} The computed result.
 */
export function increaseDateTimeInterval(axis: AxisModel, value: number, interval: number): Date {
    let result: Date = new Date(value);
    if (axis.interval) {
        axis.isIntervalInDecimal = (interval % 1) === 0;
        axis.visibleRange.interval = interval;
    } else {
        interval = Math.ceil(interval);
        axis.visibleRange.interval = interval;
    }
    const intervalType: RangeIntervalTypeValue = axis.actualIntervalType;
    if (axis.isIntervalInDecimal) {
        switch (intervalType) {
        case 'Years': result.setFullYear(result.getFullYear() + interval); return result;
        case 'Quarter': result.setMonth(result.getMonth() + (3 * interval)); return result;
        case 'Months': result.setMonth(result.getMonth() + interval); return result;
        case 'Weeks': result.setDate(result.getDate() + (interval * 7)); return result;
        case 'Days': result.setDate(result.getDate() + interval); return result;
        case 'Hours': result.setHours(result.getHours() + interval); return result;
        case 'Minutes': result.setMinutes(result.getMinutes() + interval); return result;
        case 'Seconds': result.setSeconds(result.getSeconds() + interval); return result;
        }
    } else {
        result = getDecimalInterval(result, interval, intervalType);
    }
    return result;
}

/**
 * EJ2 `DateTime.alignRangeStart`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {number} sDate - sDate.
 * @param {number} intervalSize - intervalSize.
 * @private
 * @returns {Date} The computed result.
 */
export function alignRangeStart(axis: AxisModel, sDate: number, intervalSize: number): Date {
    let sResult: Date = new Date(sDate);
    switch (axis.actualIntervalType) {
    case 'Years': {
        const year: number = Math.floor(Math.floor(sResult.getFullYear() / intervalSize) * intervalSize);
        sResult = new Date(year, sResult.getMonth(), sResult.getDate(), 0, 0, 0);
        return sResult;
    }
    case 'Months': {
        const month: number = Math.floor(Math.floor((sResult.getMonth()) / intervalSize) * intervalSize);
        sResult = new Date(sResult.getFullYear(), month, sResult.getDate(), 0, 0, 0);
        return sResult;
    }
    case 'Days': {
        const day: number = Math.floor(Math.floor((sResult.getDate()) / intervalSize) * intervalSize);
        sResult = new Date(sResult.getFullYear(), sResult.getMonth(), day, 0, 0, 0);
        return sResult;
    }
    case 'Hours': {
        const hour: number = Math.floor(Math.floor((sResult.getHours()) / intervalSize) * intervalSize);
        sResult = new Date(sResult.getFullYear(), sResult.getMonth(), sResult.getDate(), hour, 0, 0);
        return sResult;
    }
    case 'Minutes': {
        const minutes: number = Math.floor(Math.floor((sResult.getMinutes()) / intervalSize) * intervalSize);
        sResult = new Date(sResult.getFullYear(), sResult.getMonth(), sResult.getDate(), sResult.getHours(), minutes, 0, 0);
        return sResult;
    }
    case 'Seconds': {
        const seconds: number = Math.floor(Math.floor((sResult.getSeconds()) / intervalSize) * intervalSize);
        sResult = new Date(
            sResult.getFullYear(), sResult.getMonth(), sResult.getDate(), sResult.getHours(),
            sResult.getMinutes(), seconds, 0
        );
        return sResult;
    }
    }
    return sResult;
}

/**
 * EJ2 `DateTimeCategory.sameInterval`.
 *
 * @param {number} currentDate - currentDate.
 *
 * @param {number} previousDate - previousDate.
 * @param {RangeIntervalTypeValue} type - type.
 * @param {number} index - index.
 * @private
 * @returns {boolean} The computed result.
 */
export function sameInterval(currentDate: number, previousDate: number, type: RangeIntervalTypeValue, index: number): boolean {
    if (index === 0) { return false; }
    const currentDateValue: Date = new Date(currentDate); const previousDateValue: Date = new Date(previousDate);
    switch (type) {
    case 'Years': return currentDateValue.getFullYear() === previousDateValue.getFullYear();
    case 'Quarter': return currentDateValue.getFullYear() === previousDateValue.getFullYear() && Math.floor(currentDateValue.getMonth() / 3) === Math.floor(previousDateValue.getMonth() / 3);
    case 'Months': return currentDateValue.getFullYear() === previousDateValue.getFullYear() && currentDateValue.getMonth() === previousDateValue.getMonth();
    case 'Weeks': return currentDateValue.getFullYear() === previousDateValue.getFullYear() && currentDateValue.getMonth() === previousDateValue.getMonth() &&
            Math.floor((currentDateValue.getDate() - 1) / 7) === Math.floor((previousDateValue.getDate() - 1) / 7);
    case 'Days': return (Math.abs(currentDate - previousDate) < 24 * 60 * 60 * 1000 && currentDateValue.getDay() === previousDateValue.getDay());
    case 'Hours': return (Math.abs(currentDate - previousDate) < 60 * 60 * 1000 && currentDateValue.getDay() === previousDateValue.getDay());
    case 'Minutes': return (Math.abs(currentDate - previousDate) < 60 * 1000 && currentDateValue.getMinutes() === previousDateValue.getMinutes());
    case 'Seconds': return (Math.abs(currentDate - previousDate) < 1000 && currentDateValue.getDay() === previousDateValue.getDay());
    }
    return false;
}

/**
 * EJ2 `DateTimeCategory.isMaximum`.
 *
 * @param {number} index - index.
 *
 * @param {number} previousIndex - previousIndex.
 * @param {AxisModel} axis - axis.
 * @private
 * @returns {boolean} The computed result.
 */
export function isMaximum(index: number, previousIndex: number, axis: AxisModel): boolean {
    if (index === 0) { return true; }
    const axisLabelMaximumLength: number = 100;
    const pointX: number = valueToCoefficient(index, axis) * axis.rect.width;
    const previousPointX: number = valueToCoefficient(previousIndex, axis) * axis.rect.width;
    return (pointX - previousPointX >= (axis.labels.length >= 15 ? axisLabelMaximumLength : axisLabelMaximumLength / 2));
}

/**
 * EJ2 `DateTimeCategory.StartOfWeek`.
 *
 * @param {number} currentDate - currentDate.
 *
 * @param {number} previousDate - previousDate.
 * @param {AxisModel} axis - axis.
 * @param {number} index - index.
 * @param {number} previousIndex - previousIndex.
 * @private
 * @returns {boolean} The computed result.
 */
export function startOfWeek(currentDate: number, previousDate: number, axis: AxisModel, index: number, previousIndex: number): boolean {
    if (index === 0) { return true; }
    let isMonday: boolean = false;
    const labelsCount: number = 30;
    if (axis.labels.length >= labelsCount) {
        const previousDay: Date = new Date(previousDate);
        const currentday: Date = new Date(currentDate);
        previousDay.setDate(previousDay.getDate() - previousDay.getDay());
        currentday.setDate(currentday.getDate() - currentday.getDay());
        isMonday = !(previousDay.getTime() === currentday.getTime()) && isMaximum(index, previousIndex, axis);
    } else {
        isMonday = isMaximum(index, previousIndex, axis);
    }
    return isMonday;
}

/**
 * Creates an EJ2 `VisibleLabels` entry.
 *
 * @param {string} text - text.
 *
 * @param {number} value - value.
 * @param {FontModel} labelStyle - labelStyle.
 * @param {string} originalText - originalText.
 * @private
 * @returns {VisibleLabel} The computed result.
 */
export function createVisibleLabel(text: string, value: number, labelStyle: FontModel, originalText: string): VisibleLabel {
    return { text, value, labelStyle, originalText, size: { width: 0, height: 0 } };
}

/**
 * EJ2 `DoubleRange`.
 *
 * @param {number} start - start.
 *
 * @param {number} end - end.
 * @private
 * @returns {Object} The computed result.
 */
export function doubleRange(start: number, end: number): { start: number; end: number; delta: number } {
    const rangeStart: number = start < end ? start : end;
    const rangeEnd: number = start < end ? end : start;
    return { start: rangeStart, end: rangeEnd, delta: rangeEnd - rangeStart };
}

/* ------------------------------------------------------------------ */
/* Coefficient conversion                                              */
/* ------------------------------------------------------------------ */

/**
 * EJ2 common `valueToCoefficient`.
 *
 * @param {number} value - value.
 *
 * @param {AxisModel} axis - axis.
 * @private
 * @returns {number} The computed result.
 */
export function valueToCoefficient(value: number, axis: AxisModel): number {
    const range: VisibleRangeModel = axis.visibleRange;
    const result: number = range.delta === 0 ? 0.5 : (value - range.min) / range.delta;
    return axis.isInversed ? (1 - result) : result;
}

/**
 * EJ2 Range Navigator `rangeValueToCoefficient`.
 *
 * @param {number} value - value.
 *
 * @param {VisibleRangeModel} range - range.
 * @param {boolean} inversed - inversed.
 * @private
 * @returns {number} The computed result.
 */
export function rangeValueToCoefficient(value: number, range: VisibleRangeModel, inversed: boolean): number {
    const result: number = (value - range.min) / (range.delta);
    return inversed ? (1 - result) : result;
}

/**
 * EJ2 Range Navigator `getXLocation`.
 *
 * @param {number} x - x.
 *
 * @param {VisibleRangeModel} range - range.
 * @param {number} size - size.
 * @param {boolean} inversed - inversed.
 * @private
 * @returns {number} The computed result.
 */
export function getXLocation(x: number, range: VisibleRangeModel, size: number, inversed: boolean): number {
    return rangeValueToCoefficient(x, range, inversed) * size;
}

/**
 * EJ2 Range Navigator `getRangeValueXByPoint`.
 *
 * @param {number} value - value.
 *
 * @param {number} size - size.
 * @param {VisibleRangeModel} range - range.
 * @param {boolean} inversed - inversed.
 * @private
 * @returns {number} The computed result.
 */
export function getRangeValueXByPoint(value: number, size: number, range: VisibleRangeModel, inversed: boolean): number {
    const actualValue: number = !inversed ? value / size : (1 - (value / size));
    return actualValue * (range.delta) + range.min;
}

/**
 * EJ2 `getPoint` (series coordinates relative to the clip rect).
 *
 * @param {number} x - X-axis value
 *
 * @param {number} y - Y-axis value
 * @param {AxisModel} xAxis - Resolved X-axis model
 * @param {AxisModel} yAxis - Resolved Y-axis model
 * @returns {void} Point coordinates relative to the clip rect
 * @private
 */
export function getPoint(x: number, y: number, xAxis: AxisModel, yAxis: AxisModel): { x: number; y: number } {
    x = (xAxis.valueType === 'Logarithmic') ?
        logBase(((x > 0) ? x : Math.pow(xAxis.logBase, xAxis.visibleRange.min)), xAxis.logBase) : x;
    const xCoefficient: number = valueToCoefficient(x, xAxis);
    const yCoefficient: number = valueToCoefficient(y, yAxis);
    return { x: xCoefficient * xAxis.rect.width, y: (1 - yCoefficient) * yAxis.rect.height };
}

/* ------------------------------------------------------------------ */
/* Selection helpers                                                   */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `getExactData`. For Logarithmic axes the point value is compared in log space so that it
 * matches the log-space slider values.
 *
 * @param {DataPoint[]} points - points.
 *
 * @param {number} start - start.
 * @param {number} end - end.
 * @param {*} logBaseValue - parameter.
 * @private
 * @returns {RangeSelectedData[]} The computed result.
 */
export function getExactData(points: DataPoint[], start: number, end: number, logBaseValue?: number): RangeSelectedData[] {
    const selectedData: RangeSelectedData[] = [];
    for (const point of points) {
        const xValue: number = logBaseValue ? logBase(point.xValue, logBaseValue) : point.xValue;
        if (xValue >= start && xValue <= end) {
            selectedData.push({ x: point.x, y: point.y });
        }
    }
    return selectedData;
}

/**
 * EJ2 `getNearestValue`.
 *
 * @param {number[]} values - values.
 *
 * @param {number} point - point.
 * @private
 * @returns {number} The computed result.
 */
export function getNearestValue(values: number[], point: number): number {
    return values.reduce((prev: number, curr: number) => (Math.abs(curr - point) < Math.abs(prev - point) ? curr : prev));
}

/* ------------------------------------------------------------------ */
/* Paths / geometry                                                    */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `drawSymbol(..., 'Circle')` path for an ellipse of the given size centered at (x, y).
 *
 * @param {number} x - Center X
 *
 * @param {number} y - Center Y
 * @param {number} width - Ellipse width
 * @param {number} height - Ellipse height
 * @returns {void} SVG path data for the circle
 * @private
 */
export function circlePath(x: number, y: number, width: number, height: number): string {
    const radiusX: number = width / 2;
    const radiusY: number = height / 2;
    return 'M ' + (x - radiusX) + ' ' + y + ' A ' + radiusX + ' ' + radiusY + ' 0 1 1 ' + (x + radiusX) + ' ' + y +
        ' A ' + radiusX + ' ' + radiusY + ' 0 1 1 ' + (x - radiusX) + ' ' + y + ' Z';
}

/**
 * Frame-based animation equivalent to EJ2 `Animation.animate` (progress receives elapsed `timeStamp`).
 * Returns a cancel function. A zero duration completes synchronously.
 *
 * @param {AnimationOptions} options - The animation duration, callbacks and optional delay.
 * @returns {Function} A function that cancels the animation.
 * @private
 */
export function animate(options: AnimationOptions): () => void {
    const { duration, delay = 0, progress, end } = options;
    if (!(duration > 0) || typeof requestAnimationFrame === 'undefined') {
        end();
        return () => undefined;
    }
    let frame: number = 0;
    let startTime: number | null = null;
    let cancelled: boolean = false;
    const step: (now: number) => void = (now: number): void => {
        if (cancelled) { return; }
        if (startTime === null) { startTime = now; }
        const elapsed: number = now - startTime - delay;
        if (elapsed < 0) { frame = requestAnimationFrame(step); return; }
        if (elapsed < duration) {
            progress(elapsed, duration);
            frame = requestAnimationFrame(step);
        } else {
            end();
        }
    };
    frame = requestAnimationFrame(step);
    return () => { cancelled = true; cancelAnimationFrame(frame); };
}

/**
 * Rectangle bounds helper.
 *
 * @param {number} x - x.
 *
 * @param {number} y - y.
 * @param {number} width - width.
 * @param {number} height - height.
 * @private
 * @returns {Rect} The computed result.
 */
export function rect(x: number, y: number, width: number, height: number): Rect {
    return { x, y, width, height };
}

/**
 * Sanitizes a number for SVG output (never NaN/Infinity).
 *
 * @param {number} value - value.
 *
 * @private
 * @returns {number} The computed result.
 */
export function n(value: number): number {
    return isFinite(value) ? value : 0;
}

/**
 * Converts a font model to React SVG text props.
 *
 * @param {FontModel} font - Font model to convert
 *
 * @param {*} themeFont - Theme font model used as fallback
 * @returns {void} SVG text style props
 * @private
 */
export function fontToSvgStyle(font: FontModel, themeFont?: FontModel): SvgFontStyle {
    const resolvedFont: ResolvedFont = resolveFont(font, themeFont);
    const style: SvgFontStyle = {
        fontSize: resolvedFont.size,
        fontFamily: resolvedFont.fontFamily,
        fontWeight: resolvedFont.fontWeight,
        fontStyle: resolvedFont.fontStyle
    };
    const opacity: number | undefined = font.opacity !== undefined && font.opacity !== null ? font.opacity : themeFont?.opacity;
    if (opacity !== undefined && opacity !== null) { style.opacity = opacity; }
    return style;
}

/* ------------------------------------------------------------------ */
/* Value normalization                                                 */
/* ------------------------------------------------------------------ */

/**
 * Converts a Date / string / number to a timestamp.
 *
 * @param {Date | string | number | null | undefined} value - value.
 *
 * @private
 * @returns {number} The computed result.
 */
export function toTime(value: Date | string | number | null | undefined): number {
    if (value instanceof Date) { return value.getTime(); }
    if (typeof value === 'number') { return value; }
    if (isNullOrUndefined(value)) { return NaN; }
    return new Date(String(value)).getTime();
}

/**
 * Stable key for a value array (Dates compared by timestamp).
 *
 * @param {(Date | string | number)[]} value - Values to compare.
 *
 * @returns {string} A stable string representation of the values.
 * @private
 */
export function valueKey(value: (Date | string | number)[] | null | undefined): string {
    if (!value || !value.length) { return ''; }
    return value.map((v: string | number | Date) => (v instanceof Date ? 'd' + v.getTime() : String(v))).join('|');
}

/* ------------------------------------------------------------------ */
/* Print / export                                                      */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `PrintUtils.getHTMLContent`.
 *
 * @param {HTMLElement | null} element - Root element to clone when no explicit elements are given
 *
 * @param {string} theme - Active theme name, used to resolve the print background
 * @param {*} elements - Element, element id, or ids to include in the print output
 * @returns {void} A container holding the cloned print content
 * @private
 */
export function getPrintContent(element: HTMLElement | null, theme: string, elements?: string[] | string | Element): HTMLDivElement {
    const container: HTMLDivElement = document.createElement('div');
    const byId: (id: string) => Element | null = (id: string): Element | null => document.getElementById(id);
    if (elements) {
        if (elements instanceof Array) {
            for (const value of elements) {
                const targetElement: Element | null = byId(value);
                if (targetElement) { container.appendChild(targetElement.cloneNode(true)); }
            }
        } else if (elements instanceof Element) {
            container.appendChild(elements.cloneNode(true));
        } else {
            const targetElement: Element | null = byId(elements);
            if (targetElement) { container.appendChild(targetElement.cloneNode(true)); }
        }
    } else if (element) {
        container.appendChild(element.cloneNode(true));
    }
    const backgroundColor: string = getThemeBackground(theme);
    for (let index: number = 0; index < container.children.length; index++) {
        const childContainer: Element | null = container.children.item(index);
        if (!childContainer) { continue; }
        for (let childIndex: number = 0; childIndex < childContainer.children.length; childIndex++) {
            const child: Element | null = childContainer.children.item(childIndex);
            if (!child) { continue; }
            if (child.id.indexOf('_svg') > -1 && child.children[0]) {
                let actual: string | null = child.children[0].getAttribute('fill');
                actual = actual === 'transparent' ? backgroundColor : actual;
                if (actual) { child.children[0].setAttribute('fill', actual); }
            }
        }
    }
    return container;
}

/**
 * Resolves the print and export background colour for a theme name.
 * Dark and high-contrast themes get black, every other theme gets white.
 *
 * @param {string} theme - Active theme name.
 * @returns {string} The background colour.
 * @private
 */
export function getThemeBackground(theme: string): string {
    return (theme.indexOf('Dark') > -1 || theme.indexOf('HighContrast') > -1) ? 'rgba(0, 0, 0, 1)' : 'rgba(255, 255, 255, 1)';
}

/**
 * EJ2 `print(content, printWindow)` from ej2-base.
 *
 * @param {Element} content - content.
 *
 * @param {Window} printWindow - printWindow.
 * @private
 * @returns {void} No return value.
 */
export function printContent(content: Element, printWindow: Window): void {
    const links: Element[] = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
    const head: string = links.map((l: Element) => l.outerHTML).join('');
    printWindow.document.open();
    printWindow.document.write('<!DOCTYPE html><html><head>' + head + '</head><body>' + content.outerHTML +
        '<script>(function() { window.ready = true; })();</' + 'script></body></html>');
    printWindow.document.close();
    printWindow.focus();
    const interval: number = window.setInterval(() => {
        if ((printWindow as Window & { ready?: boolean }).ready || printWindow.document.readyState === 'complete') {
            printWindow.print();
            printWindow.close();
            window.clearInterval(interval);
        }
    }, 500);
}

/**
 * @param {string} fileName - fileName.
 *
 * @param {string} type - type.
 * @param {Blob} blob - Download content.
 * @returns {void} No return value.
 */
function triggerDownload(fileName: string, type: string, blob: Blob): void {
    if (typeof document === 'undefined') {
        return;
    }
    const url: string = URL.createObjectURL(blob);
    const anchor: HTMLAnchorElement = document.createElement('a');
    anchor.download = fileName + '.' + type.toLowerCase();
    anchor.href = url;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    // Revoking synchronously can cancel downloads in browsers that begin
    // consuming the blob URL after the click event has completed.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports one or more SVG sources using browser canvas APIs.
 * Multiple controls are stacked vertically (`isVertical`, default) or horizontally.
 *
 * @param {*} sources - Array of SVG elements to export
 *
 * @param {*} type - Export format ('PNG', 'JPEG', 'SVG', 'PDF')
 * @param {*} fileName - Output file name without extension
 * @param {*} orientation - PDF page orientation ('Landscape' or 'Portrait')
 * @param {*} width - Optional custom export width
 * @param {*} height - Optional custom export height
 * @param {boolean} isVertical - Stack sources vertically (default: true) or horizontally
 * @param {string} theme - Active theme name, used to resolve the export background
 * @private
 * @returns {void} No return value.
 */
export function exportSvgs(sources: SVGSVGElement[], type: 'PNG' | 'JPEG' | 'SVG' | 'PDF', fileName: string,
                           orientation: PdfPageOrientation = 'Landscape', width?: number, height?: number, isVertical: boolean = true,
                           theme: string = 'Material'): void {
    if (!sources.length) { return; }

    exportSvgsWithCanvas(sources, type, fileName, orientation, width, height, isVertical, theme);
}

/**
 * Exports SVG sources as images or through the Syncfusion PDF exporter.
 *
 * @param {SVGSVGElement[]} sources - SVG elements to export.
 *
 * @param {'PNG' | 'JPEG' | 'SVG' | 'PDF'} type - The export format.
 * @param {string} fileName - The output file name.
 * @param {'Landscape' | 'Portrait'} orientation - The PDF page orientation.
 * @param {number} [width] - Optional output width.
 * @param {number} [height] - Optional output height.
 * @param {boolean} isVertical - Whether to stack sources vertically.
 * @param {string} theme - Active theme name, used to resolve the export background.
 * @returns {void} No return value.
 * @private
 */
function exportSvgsWithCanvas(sources: SVGSVGElement[], type: 'PNG' | 'JPEG' | 'SVG' | 'PDF', fileName: string,
                              orientation: 'Landscape' | 'Portrait' = 'Landscape', width?: number, height?: number, isVertical: boolean = true,
                              theme: string = 'Material'): void {
    if (!sources.length) { return; }
    const sizes: { width: number; height: number; }[] = sources.map((svg: SVGSVGElement) => {
        const viewBox: DOMRect | SVGRect | undefined = svg.viewBox?.baseVal;
        const bounds: DOMRect = svg.getBoundingClientRect();
        const readDimension: (attribute: string | null, measured: number, viewBoxValue: number, baseValue: number) => number =
            (attribute: string | null, measured: number, viewBoxValue: number, baseValue: number): number => {
                const parsed: number = attribute ? Number.parseFloat(attribute) : 0;
                return Number.isFinite(parsed) && parsed > 0 ? parsed :
                    measured > 0 ? measured : viewBoxValue > 0 ? viewBoxValue : baseValue > 0 ? baseValue : 1;
            };
        return {
            width: readDimension(svg.getAttribute('width'), bounds.width, viewBox?.width || 0, svg.width?.baseVal?.value || 0),
            height: readDimension(svg.getAttribute('height'), bounds.height, viewBox?.height || 0, svg.height?.baseVal?.value || 0)
        };
    });
    const totalW: number = Math.max(1, width || (isVertical
        ? Math.max(...sizes.map((size: { width: number; height: number }) => size.width))
        : sizes.reduce((total: number, size: { width: number; height: number }) => total + size.width, 0)));
    const totalH: number = Math.max(1, height || (isVertical
        ? sizes.reduce((total: number, size: { width: number; height: number }) => total + size.height, 0)
        : Math.max(...sizes.map((size: { width: number; height: number }) => size.height))));
    const svgNamespace: string = 'http://www.w3.org/2000/svg';
    const combined: SVGSVGElement = document.createElementNS(svgNamespace, 'svg') as SVGSVGElement;
    combined.setAttribute('xmlns', svgNamespace);
    combined.setAttribute('width', String(totalW));
    combined.setAttribute('height', String(totalH));
    combined.setAttribute('viewBox', '0 0 ' + totalW + ' ' + totalH);
    combined.setAttribute('preserveAspectRatio', 'xMinYMin meet');
    const backgroundColor: string = getThemeBackground(theme);
    const background: SVGRectElement = document.createElementNS(svgNamespace, 'rect') as SVGRectElement;
    background.setAttribute('x', '0');
    background.setAttribute('y', '0');
    background.setAttribute('width', String(totalW));
    background.setAttribute('height', String(totalH));
    background.setAttribute('fill', backgroundColor);
    combined.appendChild(background);
    let offset: number = 0;
    sources.forEach((svg: SVGSVGElement, index: number) => {
        const clone: SVGSVGElement = svg.cloneNode(true) as SVGSVGElement;
        const size: { width: number; height: number } = arrayItem(sizes, index);
        clone.setAttribute('width', String(size.width));
        clone.setAttribute('height', String(size.height));
        clone.setAttribute(isVertical ? 'y' : 'x', String(offset));
        combined.appendChild(clone);
        offset += isVertical ? size.height : size.width;
    });
    const svgData: string = new XMLSerializer().serializeToString(combined);
    const svgBlob: Blob = new Blob([svgData], { type: 'image/svg+xml' });
    if (type === 'SVG') {
        triggerDownload(fileName, type, svgBlob);
        return;
    }
    const svgUrl: string = URL.createObjectURL(svgBlob);
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
    const image: HTMLImageElement = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
        if (!ctx) {
            URL.revokeObjectURL(svgUrl);
            return;
        }
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, totalW, totalH);
        ctx.drawImage(image, 0, 0);
        URL.revokeObjectURL(svgUrl);
        if (type === 'PDF') {
            const pdfDocument: PdfDocument = new PdfDocument();
            pdfDocument.pageSettings.orientation = orientation === 'Portrait'
                ? PdfExportPageOrientation.Portrait
                : PdfExportPageOrientation.Landscape;
            const page: PdfPage = pdfDocument.pages.add();
            const clientSize: SizeF = page.getClientSize();
            const scale: number = Math.min(clientSize.width / canvas.width, clientSize.height / canvas.height);
            const imageData: string = canvas.toDataURL('image/jpeg').split(',')[1];
            page.graphics.drawImage(new PdfBitmap(imageData), 0, 0, canvas.width * scale, canvas.height * scale);
            pdfDocument.save(fileName + '.pdf');
            pdfDocument.destroy();
            return;
        }
        const mimeType: string = type === 'JPEG' ? 'image/jpeg' : 'image/png';
        canvas.toBlob((blob: Blob | null): void => {
            if (blob) {
                triggerDownload(fileName, type, blob);
            }
        }, mimeType, type === 'JPEG' ? 0.95 : undefined);
    };
    image.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        console.error('Range Navigator export failed while decoding the SVG image.');
    };
    image.src = svgUrl;
}
