import type { FinancialRow } from '../base/internal-interfaces';
import { valueAt } from './helper';

/**
 * Horizontal pixels per drawn bar below which consecutive bars are merged for display (merging starts at sub-pixel bars).
 *
 * @private
 */
export const PIXELS_PER_DRAWN_BAR: number = 1;

/**
 * Bars merged for display, with the index of the first source bar of every merged bar.
 *
 * @private
 */
export interface AggregatedRows {
    bucket: number;
    rows: FinancialRow[];
    /** `starts[i]` is the index, in the source rows, of the first bar merged into `rows[i]`. */
    starts: number[];
}

const cache: WeakMap<FinancialRow[], Map<number, AggregatedRows>> = new WeakMap<FinancialRow[], Map<number, AggregatedRows>>();

/**
 * Number of consecutive bars merged into one drawn bar: 1 while every visible bar gets at least `PIXELS_PER_DRAWN_BAR`
 * pixels, otherwise the smallest power of two that brings the visible bars under that density. Powers of two keep the
 * merged bars stable while zooming, so the data handed to the Chart only changes when the density crosses a step.
 *
 * @param {number} visibleBars - Bars in the visible range.
 * @param {number | null} plotWidth - Plot width in pixels.
 * @returns {number} The bucket size.
 * @private
 */
export function aggregationBucket(visibleBars: number, plotWidth: number | null): number {
    if (!plotWidth || plotWidth <= 0 || visibleBars <= 0) { return 1; }
    const capacity: number = Math.max(1, Math.floor(plotWidth / PIXELS_PER_DRAWN_BAR));
    if (visibleBars <= capacity) { return 1; }
    return Math.pow(2, Math.ceil(Math.log2(visibleBars / capacity)));
}

/**
 * Merges every `bucket` consecutive bars (aligned on the absolute bar index) into one OHLC bar: the open of the first bar,
 * the highest high, the lowest low, the close of the last bar and the summed volume, stamped with the time of the first
 * bar. This is the same rule as resampling to a coarser timeframe, so the merged bars stay financially exact.
 *
 * @param {FinancialRow[]} rows - Source bars, sorted by time.
 * @param {number} bucket - Bars per merged bar.
 * @returns {AggregatedRows} The merged bars (the source rows themselves when `bucket` is 1).
 * @private
 */
export function aggregateRows(rows: FinancialRow[], bucket: number): AggregatedRows {
    if (bucket <= 1 || rows.length <= 1) {
        return { bucket: 1, rows, starts: [] };
    }
    let byBucket: Map<number, AggregatedRows> | undefined = cache.get(rows);
    const cached: AggregatedRows | undefined = byBucket?.get(bucket);
    if (cached) { return cached; }
    const merged: FinancialRow[] = [];
    const starts: number[] = [];
    for (let start: number = 0; start < rows.length; start += bucket) {
        const span: FinancialRow[] = rows.slice(start, start + bucket);
        const first: FinancialRow = span[0] as FinancialRow;
        let high: number = first.high;
        let low: number = first.low;
        let volume: number = 0;
        for (const r of span) {
            if (r.high > high) { high = r.high; }
            if (r.low < low) { low = r.low; }
            volume += r.volume;
        }
        merged.push({ x: first.x, open: first.open, high, low, close: valueAt(span, span.length - 1).close, volume });
        starts.push(start);
    }
    const result: AggregatedRows = { bucket, rows: merged, starts };
    if (!byBucket) {
        byBucket = new Map<number, AggregatedRows>();
        cache.set(rows, byBucket);
    }
    byBucket.set(bucket, result);
    return result;
}

/**
 * How the drawn primary series relates to the source bars.
 *
 * @private
 */
export interface DrawnWindow {
    /** Merged bars (`bucket` 1: the source bars). */
    aggregated: AggregatedRows;
    /** Index, in `aggregated.rows`, of the first drawn point. */
    offset: number;
    /** Number of drawn points. */
    count: number;
}

/** Smallest window chunk, in drawn bars. */
const MIN_WINDOW_CHUNK: number = 64;

/**
 * Part of the (merged) bars handed to the Chart: the visible bars plus about one chunk on each side, with chunk boundaries on
 * powers of two so the data handed to the Chart only changes when the view crosses a boundary. The axis bounds come from
 * the full data, so the axes are unaffected; only bars far outside the view are left out.
 *
 * @param {number} total - Number of (merged) bars.
 * @param {number} firstVisible - First visible (merged) bar index.
 * @param {number} lastVisible - Last visible (merged) bar index.
 * @returns {[number, number]} First index and count of the drawn bars.
 * @private
 */
export function drawnWindow(total: number, firstVisible: number, lastVisible: number): [number, number] {
    if (total <= 0 || lastVisible < firstVisible) { return [0, total]; }
    const span: number = lastVisible - firstVisible + 1;
    // The packaged Chart draws every point it receives, visible or not: quarter-span chunks keep the margin small.
    const chunk: number = Math.max(MIN_WINDOW_CHUNK, Math.pow(2, Math.ceil(Math.log2(span))) / 4);
    if (total <= span + chunk * 4) { return [0, total]; }
    const start: number = Math.max(0, (Math.floor(firstVisible / chunk) - 1) * chunk);
    const end: number = Math.min(total, (Math.floor(lastVisible / chunk) + 2) * chunk);
    return [start, end - start];
}

/**
 * Index of the source bar for a point index of the drawn primary series.
 *
 * @param {DrawnWindow | null} drawn - Drawn window (`null`: every source bar is drawn).
 * @param {number} pointIndex - Point index reported by the Chart.
 * @returns {number} The source bar index (the first source bar of a merged point).
 * @private
 */
export function sourceIndex(drawn: DrawnWindow | null, pointIndex: number): number {
    if (!drawn) { return pointIndex; }
    const index: number = drawn.offset + pointIndex;
    return drawn.aggregated.bucket > 1 ? valueAt(drawn.aggregated.starts, index) ?? index : index;
}
