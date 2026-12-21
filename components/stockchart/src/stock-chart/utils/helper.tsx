/**
 * Pure Stock Chart calculations: data normalization, range / zoom math, price-axis scaling, X-axis mapping,
 * pane layout, session boundaries and time-zone formatting.
 */
import type {
    StockChartIndicatorType, StockChartScaleMode, StockChartSeriesType, StockChartTimeScaleMode, StockChartTimeUnit
} from '../base/enum';
import type { AxisRange, FinancialRow, NumericRange, PaneLayout } from '../base/internal-interfaces';

/**
 * Tolerance (ms) under which two range endpoints are considered identical.
 *
 * @private
 */
export const RANGE_EPSILON: number = 1;

/**
 * Tolerance of zoom factor / position comparisons.
 *
 * @private
 */
export const ZOOM_EPSILON: number = 1e-6;

/* ------------------------------------------------------------------ */
/* Values                                                              */
/* ------------------------------------------------------------------ */

/**
 * Converts a Date, epoch milliseconds or date string to epoch milliseconds.
 *
 * @param {Date | number | string | null | undefined} value - Value to convert.
 * @returns {number} Epoch milliseconds, or `NaN` when missing / invalid.
 * @private
 */
export function toTime(value: Date | number | string | null | undefined): number {
    if (value === null || value === undefined || value === '') { return NaN; }
    if (value instanceof Date) { return value.getTime(); }
    if (typeof value === 'number') { return isFinite(value) ? value : NaN; }
    if (typeof value === 'string') { return new Date(value).getTime(); }
    return NaN;
}

/**
 * Converts a value to a finite number.
 *
 * @private
 * @param {number | string | null | undefined} value - Value to convert.
 * @returns {number} Finite number, or `NaN` when missing / invalid.
 */
function toNumber(value: number | string | null | undefined): number {
    if (value === null || value === undefined || value === '') { return NaN; }
    const n: number = typeof value === 'number' ? value : Number(value);
    return isFinite(n) ? n : NaN;
}

/**
 * Field mapping of financial data.
 *
 * @private
 */
export interface FieldMapping {
    xName: string;
    open: string;
    high: string;
    low: string;
    close: string;
    volume: string;
}

/**
 * Normalizes raw financial data: drops rows with an invalid X or close, fills missing open / high / low from the
 * available prices, sorts by X and keeps the last row of duplicate X values.
 *
 * @param {object[] | null | undefined} source - Raw rows.
 * @param {FieldMapping} map - Field names.
 * @returns {FinancialRow[]} Validated rows sorted by X.
 * @private
 */
export function normalizeData(source: object[] | null | undefined, map: FieldMapping): FinancialRow[] {
    if (!Array.isArray(source) || !source.length) { return []; }
    // Fast path for the usual case of strictly ascending times: no de-duplication map and no sort. Any duplicate or
    // out-of-order time falls back to the general path, which gives the same result for ascending data.
    const ascending: FinancialRow[] = [];
    let lastX: number = -Infinity;
    let ordered: boolean = true;
    for (const raw of source) {
        const row: FinancialRow | null = normalizeRecord(raw, map);
        if (!row) { continue; }
        if (row.x <= lastX) { ordered = false; break; }
        ascending.push(row);
        lastX = row.x;
    }
    if (ordered) { return ascending; }
    const byX: Map<number, FinancialRow> = new Map();
    for (const raw of source) {
        const row: FinancialRow | null = normalizeRecord(raw, map);
        if (row) { byX.set(row.x, row); }
    }
    return Array.from(byX.values()).sort((a: FinancialRow, b: FinancialRow) => a.x - b.x);
}

/**
 * Normalizes one source record (a missing open uses the close; high / low enclose open and close).
 *
 * @param {unknown} raw - Source record.
 * @param {FieldMapping} map - Field mapping.
 * @returns {FinancialRow | null} The bar, or `null` when the record has no valid time or close.
 */
function normalizeRecord(raw: unknown, map: FieldMapping): FinancialRow | null {
    if (!raw || typeof raw !== 'object') { return null; }
    const record: Record<string, number | string | null | undefined> = raw as Record<string, number | string | null | undefined>;
    const x: number = toTime(record[map.xName]);
    const close: number = toNumber(record[map.close]);
    if (!isFinite(x) || !isFinite(close)) { return null; }
    let open: number = toNumber(record[map.open]);
    if (!isFinite(open)) { open = close; }
    let high: number = toNumber(record[map.high]);
    let low: number = toNumber(record[map.low]);
    high = Math.max(isFinite(high) ? high : -Infinity, open, close);
    low = Math.min(isFinite(low) ? low : Infinity, open, close);
    const volume: number = toNumber(record[map.volume]);
    return { x, open, high, low, close, volume: isFinite(volume) ? volume : 0 };
}

/**
 * Full X range of the data, optionally overridden by explicit bounds.
 *
 * @param {FinancialRow[]} rows - Sorted rows.
 * @param {Date | number | string | null | undefined} minimum - Explicit minimum.
 * @param {Date | number | string | null | undefined} maximum - Explicit maximum.
 * @returns {NumericRange | null} The range, or `null` when no valid range exists.
 * @private
 */
export function getFullRange(
    rows: FinancialRow[],
    minimum?: Date | number | string | null,
    maximum?: Date | number | string | null
): NumericRange | null {
    const explicitMin: number = toTime(minimum);
    const explicitMax: number = toTime(maximum);
    const start: number = isFinite(explicitMin) ? explicitMin : (rows.length ? rows[0].x : NaN);
    const end: number = isFinite(explicitMax) ? explicitMax : (rows.length ? rows[rows.length - 1].x : NaN);
    if (!isFinite(start) || !isFinite(end)) { return null; }
    if (end < start) { return { start: end, end: start }; }
    if (end === start) {
        // Zero span (a single point): widen by one day on each side so axes and sliders stay usable.
        return { start: start - 86400000, end: end + 86400000 };
    }
    return { start, end };
}

/**
 * Orders and clamps a range to the full range. Returns `null` for invalid input.
 *
 * @param {NumericRange} range - Proposed range.
 * @param {NumericRange} full - Full range.
 * @returns {NumericRange | null} Normalized range.
 * @private
 */
export function clampRange(range: NumericRange, full: NumericRange): NumericRange | null {
    if (!isFinite(range.start) || !isFinite(range.end)) { return null; }
    let start: number = Math.min(range.start, range.end);
    let end: number = Math.max(range.start, range.end);
    start = Math.min(Math.max(start, full.start), full.end);
    end = Math.min(Math.max(end, full.start), full.end);
    if (end - start < RANGE_EPSILON) {
        // Equal endpoints: keep a minimal visible span around the point.
        const span: number = Math.min(full.end - full.start, 3600000);
        start = Math.max(full.start, start - span / 2);
        end = Math.min(full.end, start + span);
    }
    return { start, end };
}

/**
 * Tells whether two ranges are equal within the tolerance.
 *
 * @param {NumericRange | null} a - First range.
 * @param {NumericRange | null} b - Second range.
 * @param {number} tolerance - Tolerance in ms.
 * @returns {boolean} `true` when equal.
 * @private
 */
export function rangesEqual(a: NumericRange | null, b: NumericRange | null, tolerance: number = RANGE_EPSILON): boolean {
    if (!a || !b) { return a === b; }
    return Math.abs(a.start - b.start) <= tolerance && Math.abs(a.end - b.end) <= tolerance;
}

/* ------------------------------------------------------------------ */
/* X-axis mapping                                                      */
/* ------------------------------------------------------------------ */

/**
 * Maps time to X-axis units. In `time` mode the axis is a DateTime axis and the units are milliseconds. In `index`
 * mode (inactivity gaps hidden) the axis is a numeric axis of bar indexes and time is interpolated between bars.
 *
 * @private
 */
export interface XMapping {
    mode: StockChartTimeScaleMode;
    /** Minimum and maximum passed to the packaged axis, in axis units. */
    boundMin: number;
    boundMax: number;
    /** Actual axis range in axis units (the bounds plus the padding the packaged axis adds). */
    axisMin: number;
    axisMax: number;
    /** Padding the packaged axis adds on both sides of the actual range and, when zoomed, of the visible range. */
    padding: number;
    toAxis(time: number): number;
    toTime(axisValue: number): number;
}

/**
 * Creates the X mapping.
 *
 * @param {StockChartTimeScaleMode} mode - Mapping mode.
 * @param {FinancialRow[]} rows - Sorted rows.
 * @param {NumericRange} full - Full time range.
 * @param {number} [padding] - Padding.
 * @returns {XMapping} The mapping.
 * @private
 */
export function createXMapping(mode: StockChartTimeScaleMode, rows: FinancialRow[], full: NumericRange, padding: number = 0): XMapping {
    if (mode === 'time' || rows.length < 2) {
        return {
            mode: 'time', boundMin: full.start, boundMax: full.end, axisMin: full.start - padding, axisMax: full.end + padding, padding,
            toAxis: (t: number) => t, toTime: (v: number) => v
        };
    }
    const xs: number[] = rows.map((r: FinancialRow) => r.x);
    const last: number = xs.length - 1;
    const step: number = (valueAt(xs, last) - valueAt(xs, 0)) / last;
    const toAxis: (t: number) => number = (t: number): number => {
        if (t <= xs[0]) { return (t - xs[0]) / step; }
        if (t >= valueAt(xs, last)) { return last + (t - valueAt(xs, last)) / step; }
        let lo: number = 0;
        let hi: number = last;
        while (hi - lo > 1) {
            const mid: number = (lo + hi) >> 1;
            if (valueAt(xs, mid) <= t) { lo = mid; } else { hi = mid; }
        }
        return lo + (t - valueAt(xs, lo)) / (valueAt(xs, hi) - valueAt(xs, lo));
    };
    const toTimeFn: (v: number) => number = (v: number): number => {
        if (v <= 0) { return xs[0] + v * step; }
        if (v >= last) { return valueAt(xs, last) + (v - last) * step; }
        const lo: number = Math.floor(v);
        return valueAt(xs, lo) + (v - lo) * (valueAt(xs, lo + 1) - valueAt(xs, lo));
    };
    const boundMin: number = toAxis(full.start);
    const boundMax: number = toAxis(full.end);
    return { mode: 'index', boundMin, boundMax, axisMin: boundMin, axisMax: boundMax, padding: 0, toAxis, toTime: toTimeFn };
}

/**
 * Half-slot padding in milliseconds that the packaged DateTime axis adds on both sides for candle series.
 * The padding is based on half the minimum point spacing.
 *
 * @param {Array} seriesRows - Rows of every financial series on the axis.
 * @returns {number} Padding in ms (0 when fewer than two points).
 * @private
 */
export function candleSlotPadding(seriesRows: FinancialRow[][]): number {
    let minDelta: number = Infinity;
    for (const rows of seriesRows) {
        for (let i: number = 1; i < rows.length; i++) {
            const delta: number = valueAt(rows, i).x - valueAt(rows, i - 1).x;
            if (delta > 0 && delta < minDelta) { minDelta = delta; }
        }
    }
    return isFinite(minDelta) ? Math.max(0, Math.floor(minDelta / 2)) + 1 : 0;
}

/**
 * Visible axis range produced by the packaged axis for zoom values (it pads a zoomed visible range by `padding`).
 *
 * @param {XMapping} mapping - X mapping.
 * @param {number} zoomFactor - Zoom factor.
 * @param {number} zoomPosition - Zoom position.
 * @returns {{ min: number, max: number }} Visible range in axis units.
 * @private
 */
export function getVisibleAxisRange(mapping: XMapping, zoomFactor: number, zoomPosition: number): { min: number; max: number } {
    const span: number = mapping.axisMax - mapping.axisMin;
    const min: number = mapping.axisMin + zoomPosition * span;
    const max: number = min + zoomFactor * span;
    const pad: number = zoomFactor < 1 ? mapping.padding : 0;
    return { min: min - pad, max: max + pad };
}

/**
 * Zoom factor and position of a range relative to the full axis range.
 *
 * @param {NumericRange} range - Visible range (time).
 * @param {XMapping} mapping - X mapping.
 * @returns {{ zoomFactor: number, zoomPosition: number }} Zoom values clamped to [0, 1].
 * @private
 */
export function getZoom(range: NumericRange, mapping: XMapping): { zoomFactor: number; zoomPosition: number } {
    const span: number = mapping.axisMax - mapping.axisMin;
    if (!(span > 0)) { return { zoomFactor: 1, zoomPosition: 0 }; }
    const start: number = mapping.toAxis(range.start);
    const end: number = mapping.toAxis(range.end);
    if (start <= mapping.boundMin && end >= mapping.boundMax) { return { zoomFactor: 1, zoomPosition: 0 }; }
    let zoomFactor: number = Math.min(Math.max((end - start) / span, ZOOM_EPSILON), 1);
    let zoomPosition: number = Math.min(Math.max((start - mapping.axisMin) / span, 0), 1 - zoomFactor);
    zoomFactor = +zoomFactor.toFixed(10);
    zoomPosition = +zoomPosition.toFixed(10);
    return { zoomFactor, zoomPosition };
}

/* ------------------------------------------------------------------ */
/* Y-axis scaling                                                      */
/* ------------------------------------------------------------------ */

/**
 * Index range of the rows inside a time range (one extra row on each side so edge candles keep their extremes).
 *
 * @param {FinancialRow[]} rows - Sorted rows.
 * @param {NumericRange} range - Time range.
 * @returns {[number, number]} First and last index (inclusive), or `[0, -1]` when empty.
 * @private
 */
export function visibleIndexes(rows: FinancialRow[], range: NumericRange): [number, number] {
    if (!rows.length) { return [0, -1]; }
    let lo: number = 0;
    let hi: number = rows.length;
    while (lo < hi) {
        const mid: number = (lo + hi) >> 1;
        if (valueAt(rows, mid).x < range.start) { lo = mid + 1; } else { hi = mid; }
    }
    const first: number = lo;
    lo = first; hi = rows.length;
    while (lo < hi) {
        const mid: number = (lo + hi) >> 1;
        if (valueAt(rows, mid).x <= range.end) { lo = mid + 1; } else { hi = mid; }
    }
    const last: number = lo - 1;
    if (last < first) {
        const nearest: number = Math.min(Math.max(first - 1, 0), rows.length - 1);
        return [nearest, nearest];
    }
    return [first, last];
}

/**
 * Nice step for a range divided into roughly `count` intervals.
 *
 * @param {number} span - Range span.
 * @param {number} count - Desired number of intervals.
 * @returns {number} The step.
 * @private
 */
export function niceStep(span: number, count: number): number {
    const raw: number = span / Math.max(count, 1);
    if (!(raw > 0) || !isFinite(raw)) { return 1; }
    const magnitude: number = Math.pow(10, Math.floor(Math.log10(raw)));
    const residual: number = raw / magnitude;
    const nice: number = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
    return nice * magnitude;
}

/**
 * Transform of source prices into price-axis units.
 *
 * @private
 */
export interface PriceTransform {
    /** `true` when axis values are prices (every scale except Percentage). */
    identity: boolean;
    toAxis(price: number): number;
    toPrice(axisValue: number): number;
}

/** Transform of the scales whose axis values are prices (shared, so it never invalidates memoised data). */
const IDENTITY_TRANSFORM: PriceTransform = { identity: true, toAxis: (p: number): number => p, toPrice: (v: number): number => v };

/**
 * Creates the price transform of a scale mode.
 *
 * @param {StockChartScaleMode} mode - Scale mode.
 * @param {number} base - Base price of the percentage mode.
 * @returns {PriceTransform} The transform.
 * @private
 */
export function createPriceTransform(mode: StockChartScaleMode, base: number): PriceTransform {
    if (mode === 'Percentage' && isFinite(base) && base !== 0) {
        return { identity: false, toAxis: (p: number) => (p / base - 1) * 100, toPrice: (v: number) => base * (1 + v / 100) };
    }
    return IDENTITY_TRANSFORM;
}

/**
 * Price-axis range for the visible rows.
 *
 * @param {FinancialRow[]} rows - Rows that define the range.
 * @param {StockChartSeriesType} seriesType - Active series type (lines use only close values).
 * @param {StockChartScaleMode} mode - Scale mode.
 * @param {PriceTransform} transform - Price transform.
 * @param {number} desiredTicks - Desired number of intervals.
 * @returns {AxisRange | null} Axis range, or `null` when there are no rows.
 * @private
 */
export function computeYRange(rows: FinancialRow[], seriesType: StockChartSeriesType, mode: StockChartScaleMode,
                              transform: PriceTransform, desiredTicks: number): AxisRange | null {
    if (!rows.length) { return null; }
    const lineOnly: boolean = seriesType === 'Line' || seriesType === 'Spline';
    let min: number = Infinity;
    let max: number = -Infinity;
    for (const r of rows) {
        const lo: number = lineOnly ? r.close : r.low;
        const hi: number = lineOnly ? r.close : r.high;
        if (lo < min) { min = lo; }
        if (hi > max) { max = hi; }
    }
    if (mode === 'Logarithmic') {
        // The packaged logarithmic axis rounds to whole powers of the base; the transform mirrors it.
        const positiveMin: number = min > 0 ? min : 1;
        const logMin: number = Math.floor(Math.log10(positiveMin));
        let logMax: number = Math.ceil(Math.log10(Math.max(max, positiveMin)));
        if (logMax === logMin) { logMax += 1; }
        return { minimum: Math.pow(10, logMin), maximum: Math.pow(10, logMax), interval: 1 };
    }
    let a: number = transform.toAxis(min);
    let b: number = transform.toAxis(max);
    if (a > b) { const t: number = a; a = b; b = t; }
    if (b - a < 1e-9) {
        const pad: number = Math.abs(a) * 0.05 || 1;
        a -= pad; b += pad;
    }
    const padding: number = (b - a) * 0.06;
    a -= padding;
    b += padding;
    const step: number = niceStep(b - a, desiredTicks);
    return { minimum: Math.floor(a / step) * step, maximum: Math.ceil(b / step) * step, interval: step };
}

/**
 * Tells whether all prices are positive (required by the logarithmic scale).
 *
 * @param {FinancialRow[]} rows - Rows.
 * @returns {boolean} `true` when every low price is > 0.
 * @private
 */
export function allPositive(rows: FinancialRow[]): boolean {
    return rows.length > 0 && rows.every((r: FinancialRow) => r.low > 0);
}

/* ------------------------------------------------------------------ */
/* Panes                                                               */
/* ------------------------------------------------------------------ */

/**
 * Indicators that can occupy a separate pane, in the fixed order of their axes.
 *
 * @private
 */
export const PANE_INDICATORS: StockChartIndicatorType[] = ['AccumulationDistribution', 'Atr', 'Macd', 'Momentum', 'Rsi', 'Stochastic'];

/**
 * Pane layout for the active indicators. The packaged Chart sizes rows bottom-up and gives the last row the
 * remaining height. The row and axis collections keep a constant size (one slot per pane-capable indicator plus
 * the price pane), because the packaged Chart does not handle axes being added or removed reliably; unused slots
 * have a height of 0%. Active panes occupy the slots right below the price pane, first indicator on top.
 *
 * @param {StockChartIndicatorType[]} indicators - Active indicators.
 * @returns {PaneLayout} Layout.
 * @private
 */
export function getPaneLayout(indicators: StockChartIndicatorType[]): PaneLayout {
    const paneIndicators: StockChartIndicatorType[] = indicators.filter((type: StockChartIndicatorType): boolean =>
        type !== 'Sma' && type !== 'Ema' && type !== 'Tma' && type !== 'BollingerBands');
    const count: number = paneIndicators.length;
    const indicatorHeight: number = count === 0 ? 0 : count === 1 ? 25 : count === 2 ? 20 : Math.floor(60 / count);
    return { paneIndicators, indicatorHeight, mainRowIndex: PANE_INDICATORS.length, mainFraction: 1 - (count * indicatorHeight) / 100 };
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

/**
 * Typical spacing of the data (median difference between consecutive X values).
 *
 * @param {FinancialRow[]} rows - Sorted rows.
 * @returns {number} Spacing in ms (one day when unknown).
 * @private
 */
export function dataSpacing(rows: FinancialRow[]): number {
    if (rows.length < 2) { return 86400000; }
    const diffs: number[] = [];
    const stride: number = Math.max(1, Math.floor(rows.length / 400));
    for (let i: number = stride; i < rows.length; i += stride) {
        diffs.push((valueAt(rows, i).x - valueAt(rows, i - stride).x) / stride);
    }
    diffs.sort((a: number, b: number) => a - b);
    return diffs[Math.floor(diffs.length / 2)] || 86400000;
}

/**
 * Session boundaries inside a range, between the last bar of a session and the first bar of the next: trading day for
 * intraday data, of each week for daily data and of each month for coarser data. Calendar parts are evaluated in the display time zone.
 *
 * @param {FinancialRow[]} rows - Sorted rows.
 * @param {NumericRange} range - Visible range.
 * @param {string} timeZone - Display time zone.
 * @returns {{ times: number[], unit: string }} Boundary times and the session unit.
 * @private
 */
export function getSessionBoundaries(rows: FinancialRow[], range: NumericRange, timeZone: string): { times: number[]; unit: string } {
    const spacing: number = dataSpacing(rows);
    const unit: StockChartTimeUnit = spacing < 86400000 * 0.9 ? 'day' : spacing < 86400000 * 6 ? 'week' : 'month';
    const [first, last] = visibleIndexes(rows, range);
    const times: number[] = [];
    let previousKey: string | null = null;
    for (let i: number = Math.max(first - 1, 0); i <= last; i++) {
        const parts: ZonedParts = zonedParts(valueAt(rows, i).x, timeZone);
        const key: string = unit === 'day' ? parts.year + '-' + parts.month + '-' + parts.day :
            unit === 'month' ? parts.year + '-' + parts.month : weekKey(parts);
        if (previousKey !== null && key !== previousKey && valueAt(rows, i).x >= range.start) {
            // The break is drawn between the last bar of the previous session and the first bar of the new one.
            times.push((valueAt(rows, i - 1).x + valueAt(rows, i).x) / 2);
        }
        previousKey = key;
    }
    return { times: times.slice(0, 400), unit };
}

/**
 *
 * @param {ZonedParts} parts - Parts.
 * @returns {string} The result.
 */
function weekKey(parts: ZonedParts): string {
    // Days since epoch of the zoned calendar date, shifted so weeks start on Monday.
    const days: number = Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86400000);
    return String(Math.floor((days + 3) / 7));
}

/* ------------------------------------------------------------------ */
/* Time zones                                                          */
/* ------------------------------------------------------------------ */

/**
 * Calendar parts of an instant in a time zone.
 *
 * @private
 */
export interface ZonedParts {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
}

const partsFormatters: Map<string, Intl.DateTimeFormat> = new Map();

/**
 *
 * @param {string} timeZone - Time zone.
 * @returns {string | undefined} The result.
 */
function resolveZone(timeZone: string): string | undefined {
    return !timeZone || timeZone === 'Local' ? undefined : timeZone;
}

/**
 * Calendar parts of an instant in a time zone.
 *
 * @param {number} time - Epoch ms.
 * @param {string} timeZone - IANA zone or `'Local'`.
 * @returns {ZonedParts} Parts.
 * @private
 */
export function zonedParts(time: number, timeZone: string): ZonedParts {
    const zone: string | undefined = resolveZone(timeZone);
    if (!zone) {
        const d: Date = new Date(time);
        return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(),
            second: d.getSeconds() };
    }
    let formatter: Intl.DateTimeFormat | undefined = partsFormatters.get(zone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
            second: 'numeric'
        });
        partsFormatters.set(zone, formatter);
    }
    const out: Record<string, number> = {};
    for (const part of formatter.formatToParts(new Date(time))) {
        if (part.type !== 'literal') { out[part.type] = Number(part.value); }
    }
    return { year: out.year, month: out.month, day: out.day, hour: out.hour % 24, minute: out.minute, second: out.second };
}

const displayFormatters: Map<string, Intl.DateTimeFormat> = new Map();

/**
 * Formats an instant in a time zone without changing the instant.
 *
 * @param {number} time - Epoch ms.
 * @param {string} timeZone - IANA zone or `'Local'`.
 * @param {string} locale - Locale.
 * @param {Intl.DateTimeFormatOptions} options - Format options.
 * @returns {string} Formatted text.
 * @private
 */
export function formatInZone(time: number, timeZone: string, locale: string, options: Intl.DateTimeFormatOptions): string {
    if (!isFinite(time)) { return ''; }
    const zone: string | undefined = resolveZone(timeZone);
    const key: string = (locale || '') + '|' + (zone || '') + '|' + JSON.stringify(options);
    let formatter: Intl.DateTimeFormat | undefined = displayFormatters.get(key);
    if (!formatter) {
        try {
            formatter = new Intl.DateTimeFormat(locale || undefined, { ...options, timeZone: zone });
        } catch {
            formatter = new Intl.DateTimeFormat(undefined, options);
        }
        displayFormatters.set(key, formatter);
    }
    return formatter.format(new Date(time));
}

/**
 * Date format options suited to a visible span.
 *
 * @param {number} span - Visible span in ms.
 * @param {number} spacing - Data spacing in ms.
 * @returns {Intl.DateTimeFormatOptions} Options.
 * @private
 */
export function labelFormatForSpan(span: number, spacing: number): Intl.DateTimeFormatOptions {
    const day: number = 86400000;
    if (span > 4 * 365 * day) { return { year: 'numeric' }; }
    if (span > 700 * day) { return { month: 'short', year: '2-digit' }; }
    if (span > 3 * day || spacing >= day) { return { month: 'short', day: 'numeric' }; }
    return { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
}

/**
 * Formats an X-axis label. Labels on calendar boundaries of the display time zone get boundary formats
 * (year, month, day); other labels use a format suited to the visible span.
 *
 * @param {number} time - Label value (epoch ms).
 * @param {string} timeZone - Display time zone.
 * @param {string} locale - Locale.
 * @param {number} span - Visible span in ms.
 * @param {number} spacing - Data spacing in ms.
 * @returns {string} Label text.
 * @private
 */
export function formatAxisLabel(time: number, timeZone: string, locale: string, span: number, spacing: number): string {
    const parts: ZonedParts = zonedParts(time, timeZone);
    const day: number = 86400000;
    if (parts.hour === 0 && parts.minute === 0 && parts.second === 0) {
        if (parts.month === 1 && parts.day === 1) { return formatInZone(time, timeZone, locale, { year: 'numeric' }); }
        if (parts.day === 1) {
            return formatInZone(time, timeZone, locale, span > 700 * day ? { month: 'short', year: '2-digit' } : { month: 'short' });
        }
        if (span > 3 * day) { return formatInZone(time, timeZone, locale, { month: 'short', day: 'numeric' }); }
    }
    return formatInZone(time, timeZone, locale, labelFormatForSpan(span, spacing));
}

/**
 * Tooltip / crosshair date format for a data spacing.
 *
 * @param {number} spacing - Data spacing in ms.
 * @returns {Intl.DateTimeFormatOptions} Options.
 * @private
 */
export function pointFormat(spacing: number): Intl.DateTimeFormatOptions {
    return spacing >= 86400000 ? { year: 'numeric', month: 'short', day: 'numeric' } :
        { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
}

/**
 * Display name of an indicator.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @returns {string} Name.
 * @private
 */
export function indicatorName(type: StockChartIndicatorType): string {
    switch (type) {
    case 'AccumulationDistribution': return 'Accumulation Distribution';
    case 'Atr': return 'ATR';
    case 'BollingerBands': return 'Bollinger Bands';
    case 'Ema': return 'EMA';
    case 'Macd': return 'MACD';
    case 'Momentum': return 'Momentum';
    case 'Rsi': return 'RSI';
    case 'Sma': return 'SMA';
    case 'Stochastic': return 'Stochastic';
    case 'Tma': return 'TMA';
    }
}

/**
 * Display name of a series type.
 *
 * @param {StockChartSeriesType} type - Series type.
 * @returns {string} Name.
 * @private
 */
export function seriesTypeName(type: StockChartSeriesType): string {
    switch (type) {
    case 'HiloOpenClose': return 'Hilo Open Close';
    default: return type;
    }
}

/**
 * Display name of a trendline type.
 *
 * @param {string} type - Trendline type.
 * @returns {string} Name.
 * @private
 */
export function trendlineName(type: string): string {
    return type === 'MovingAverage' ? 'Moving Average' : type;
}

/**
 * Element of an array at an index (the index is always inside the array where this is used).
 *
 * @template T
 * @param {T[]} list - Array.
 * @param {number} index - Index.
 * @returns {*} The element.
 * @private
 */
export function valueAt<T>(list: T[], index: number): T {
    return list.slice(index, index + 1)[0] as T;
}

/**
 * Filters configured tools (drawing palette or top toolbar): removes duplicates and unsupported values and keeps the
 * configured order. Returns `undefined` (render every tool) when no list is configured or the list equals all tools in
 * their canonical order.
 *
 * @param {string[] | undefined} tools - Configured tools (may contain duplicates or invalid values).
 * @param {string[]} allTools - All supported tools in canonical order.
 * @returns {string[] | undefined} Filtered unique tools in configured order, or `undefined` to render all.
 * @private
 */
export function filterTools(tools: string[] | undefined, allTools: string[]): string[] | undefined {
    if (!tools || !Array.isArray(tools)) {
        return undefined;
    }
    if (tools.length === 0) {
        return [];
    }
    const supportedSet: Set<string> = new Set(allTools);
    const seenSet: Set<string> = new Set();
    const result: string[] = [];
    for (const tool of tools) {
        if (typeof tool === 'string' && supportedSet.has(tool) && !seenSet.has(tool)) {
            result.push(tool);
            seenSet.add(tool);
        }
    }
    const canonical: boolean = result.length === allTools.length && tools.length === allTools.length &&
        result.join('\u0000') === allTools.join('\u0000');
    return canonical ? undefined : result;
}

/**
 * Filters and validates drawing tools (see filterTools).
 *
 * @param {string[] | undefined} tools - Configured tools.
 * @param {string[]} allTools - All supported drawing tools.
 * @returns {string[] | undefined} Filtered tools, or `undefined` to render all.
 * @private
 */
export const filterDrawingTools: (tools: string[] | undefined, allTools: string[]) => string[] | undefined = filterTools;

/**
 * Filters and validates top-toolbar tools (see filterTools).
 *
 * @param {string[] | undefined} tools - Configured tools.
 * @param {string[]} allTools - All supported tools.
 * @returns {string[] | undefined} Filtered tools, or `undefined` to render all.
 * @private
 */
export const filterTopToolbarTools: (tools: string[] | undefined, allTools: string[]) => string[] | undefined = filterTools;
