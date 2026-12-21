import type { DrawingBar, DrawingIndicatorValues, DrawingPane, StockChartDrawingPoint, DrawingSnapSettings } from '../base/interfaces';
import type { MagnetMode } from '../base/enum';

/** Result of snapping a pointer position. */
export interface SnapResult {
    point: StockChartDrawingPoint;
    /** Price snapping applied. */
    snapped: boolean;
    /** Name of the snap target (`Open`, `High`, `Low`, `Close` or an indicator name). */
    target: string | null;
}

/**
 * Index of the bar nearest to a time (binary search on sorted bars).
 *
 * @param {DrawingBar[]} bars - Bars sorted by time.
 * @param {number} x - Time.
 * @returns {number} The index, or -1 without bars.
 */
export function nearestBarIndex(bars: DrawingBar[], x: number): number {
    if (!bars.length) {
        return -1;
    }
    let lo: number = 0;
    let hi: number = bars.length - 1;
    while (hi - lo > 1) {
        const mid: number = (lo + hi) >> 1;
        if ((bars.slice(mid, mid + 1)[0] as DrawingBar).x <= x) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    return Math.abs((bars.slice(lo, lo + 1)[0] as DrawingBar).x - x) <= Math.abs((bars.slice(hi, hi + 1)[0] as DrawingBar).x - x) ? lo : hi;
}

/**
 * Effective magnet mode: the modifier key toggles the magnet (off → strong, weak / strong → off).
 *
 * @param {MagnetMode} mode - Configured mode.
 * @param {boolean} modifier - Modifier key pressed.
 * @returns {MagnetMode} The mode to apply.
 */
export function effectiveMagnet(mode: MagnetMode, modifier: boolean): MagnetMode {
    if (!modifier) {
        return mode;
    }
    return mode === 'None' ? 'Strong' : 'None';
}

/**
 * Snap candidates of a bar.
 *
 * @param {DrawingBar} bar - Bar.
 * @param {DrawingSnapSettings} settings - Settings.
 * @param {DrawingIndicatorValues[]} indicators - Indicator outputs.
 * @returns {[string, number][]} Named candidate prices.
 */
function candidates(bar: DrawingBar, settings: DrawingSnapSettings, indicators: DrawingIndicatorValues[]): [string, number][] {
    const prices: [string, number][] = settings.target === 'OHLC' ?
        [['Open', bar.open], ['High', bar.high], ['Low', bar.low], ['Close', bar.close]] :
        [[settings.target, settings.target === 'Open' ? bar.open : settings.target === 'High' ? bar.high :
            settings.target === 'Low' ? bar.low : bar.close]];
    if (settings.toIndicators) {
        for (const indicator of indicators) {
            const value: number | undefined = indicator.values.get(bar.x);
            if (value !== undefined && isFinite(value)) {
                prices.push([indicator.name, value]);
            }
        }
    }
    return prices.filter((entry: [string, number]): boolean => isFinite(entry[1]));
}

/**
 * Snaps a pointer position (pixels) to data values according to the magnet settings.
 *
 * @param {number} px - Pointer X in overlay pixels.
 * @param {number} py - Pointer Y in overlay pixels.
 * @param {DrawingPane} pane - Pane under the pointer.
 * @param {DrawingSnapSettings} settings - Snap settings.
 * @param {boolean} modifier - Modifier key pressed (toggles the magnet).
 * @returns {SnapResult} The snapped point.
 */
export function snapPoint(px: number, py: number, pane: DrawingPane, settings: DrawingSnapSettings, modifier: boolean): SnapResult {
    const raw: StockChartDrawingPoint = { x: pane.scale.toValueX(px), y: pane.scale.toValueY(py) };
    const index: number = nearestBarIndex(pane.bars, raw.x);
    const bar: DrawingBar | undefined = index < 0 ? undefined : pane.bars.slice(index, index + 1)[0];
    const magnet: MagnetMode = effectiveMagnet(settings.magnet, modifier);
    if (!bar) {
        return { point: raw, snapped: false, target: null };
    }
    const first: DrawingBar = pane.bars[0] as DrawingBar;
    const last: DrawingBar = pane.bars[pane.bars.length - 1] as DrawingBar;
    const insideData: boolean = raw.x >= first.x && raw.x <= last.x;
    const x: number = settings.toTime && insideData || magnet !== 'None' ? bar.x : raw.x;
    if (magnet === 'None') {
        return { point: { x, y: raw.y }, snapped: false, target: null };
    }
    let best: [string, number] | null = null;
    let bestDistance: number = Number.POSITIVE_INFINITY;
    for (const candidate of candidates(bar, settings, pane.indicators)) {
        const d: number = Math.abs(pane.scale.toPixelY(candidate[1]) - py);
        if (d < bestDistance) {
            best = candidate;
            bestDistance = d;
        }
    }
    if (!best || magnet === 'Weak' && bestDistance > settings.threshold) {
        return { point: { x, y: raw.y }, snapped: false, target: null };
    }
    return { point: { x, y: best[1] }, snapped: true, target: best[0] };
}
