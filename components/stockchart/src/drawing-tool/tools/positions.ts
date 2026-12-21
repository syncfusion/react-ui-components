import type { DrawingBar, DrawingFill, DrawingOf, StockChartDrawingPoint, MeasureParams, PositionParams } from '../base/interfaces';
import { measureStyle, positionStyle } from '../common/defaults';
import { rectFromPoints, type PixelPoint } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type CompleteContext, type RegisteredTool } from '../common/tool';
import { anchor, area, barsBetween, barsInRange, ICONS, line, pt, text } from './common';

/** Statistics of a long or short position. */
export interface PositionStats {
    entry: number;
    target: number;
    stop: number;
    /** Price distance to the target (positive when the target is on the profitable side). */
    reward: number;
    /** Price distance to the stop (positive when the stop is on the losing side). */
    risk: number;
    ratio: number;
    quantity: number;
    targetPercent: number;
    stopPercent: number;
    targetAmount: number;
    stopAmount: number;
}

/** Outcome of a position evaluated on the bars after the entry. */
export type PositionOutcome = 'Target' | 'Stop' | 'Open' | 'Pending';

/**
 * Computes position statistics.
 *
 * @param {boolean} long - Long (`true`) or short position.
 * @param {StockChartDrawingPoint[]} anchors - Entry, target and stop anchors.
 * @param {PositionParams} p - Parameters.
 * @returns {PositionStats} The statistics.
 */
export function positionStats(long: boolean, anchors: StockChartDrawingPoint[], p: PositionParams): PositionStats {
    const entry: number = anchor(anchors, 0).y;
    const target: number = anchor(anchors, 1).y;
    const stop: number = anchor(anchors, 2).y;
    const sign: number = long ? 1 : -1;
    const reward: number = (target - entry) * sign;
    const risk: number = (entry - stop) * sign;
    const riskAmount: number = p.accountSize * p.riskPercent / 100;
    const quantity: number = p.sizing === 'Risk' ? (risk > 0 ? Math.floor(riskAmount / risk) : 0) : Math.max(0, p.quantity);
    const base: number = entry !== 0 ? Math.abs(entry) : 1;
    return {
        entry, target, stop, reward, risk, ratio: risk > 0 ? reward / risk : 0, quantity,
        targetPercent: reward / base * 100, stopPercent: risk / base * 100, targetAmount: reward * quantity, stopAmount: risk * quantity
    };
}

/**
 * Evaluates whether the target or the stop was reached first by the bars after the entry.
 *
 * @param {boolean} long - Long position.
 * @param {StockChartDrawingPoint[]} anchors - Entry, target and stop anchors.
 * @param {DrawingBar[]} bars - Bars.
 * @returns {PositionOutcome} The outcome.
 */
export function positionOutcome(long: boolean, anchors: StockChartDrawingPoint[], bars: DrawingBar[]): PositionOutcome {
    const s: PositionStats = positionStats(long, anchors, { sizing: 'Quantity', quantity: 1, accountSize: 0, riskPercent: 0,
        currency: 'USD', showStats: false, compact: false });
    const start: number = anchor(anchors, 0).x;
    const end: number = anchor(anchors, 1).x;
    const after: DrawingBar[] = bars.filter((bar: DrawingBar): boolean => bar.x > start && bar.x <= end);
    if (!after.length) {
        return 'Pending';
    }
    for (const bar of after) {
        const hitTarget: boolean = long ? bar.high >= s.target : bar.low <= s.target;
        const hitStop: boolean = long ? bar.low <= s.stop : bar.high >= s.stop;
        if (hitStop) { return 'Stop'; }
        if (hitTarget) { return 'Target'; }
    }
    return 'Open';
}

/**
 * Builds long / short position primitives.
 *
 * @param {DrawingOf<'LongPosition' | 'ShortPosition'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildPosition(d: DrawingOf<'LongPosition' | 'ShortPosition'>, ctx: BuildContext): Primitive[] {
    const long: boolean = d.type === 'LongPosition';
    const e: PixelPoint = pt(ctx.points, 0);
    const right: number = pt(ctx.points, 1).x;
    const ty: number = pt(ctx.points, 1).y;
    const sy: number = pt(ctx.points, 2).y;
    const s: PositionStats = positionStats(long, d.anchors, d.params);
    const f: BuildContext['formatter'] = ctx.formatter;
    const box: (y1: number, y2: number, fill: DrawingFill) => Primitive = (y1: number, y2: number, fill: DrawingFill): Primitive =>
        area('zone', [{ x: e.x, y: y1 }, { x: right, y: y1 }, { x: right, y: y2 }, { x: e.x, y: y2 }], fill);
    const out: Primitive[] = [
        box(e.y, ty, d.style.profit), box(e.y, sy, d.style.loss),
        line('entry', { x: e.x, y: e.y }, { x: right, y: e.y }, d.style.entry),
        line('target', { x: e.x, y: ty }, { x: right, y: ty }, d.style.target),
        line('stop', { x: e.x, y: sy }, { x: right, y: sy }, d.style.stop)
    ];
    if (d.params.showStats) {
        const mid: number = (e.x + right) / 2;
        const compact: boolean = d.params.compact;
        const targetText: string = compact ? f.price(s.target) : 'Target: ' + f.price(s.target) + ' (' + f.percent(s.targetPercent) +
            ') ' + f.price(s.targetAmount);
        const stopText: string = compact ? f.price(s.stop) : 'Stop: ' + f.price(s.stop) + ' (' + f.percent(-s.stopPercent) + ') ' +
            f.price(s.stopAmount);
        const outcome: PositionOutcome = positionOutcome(long, d.anchors, ctx.bars);
        const centre: string = (compact ? '' : (long ? 'Long' : 'Short') + ' · Qty ' + s.quantity + ' · ' + outcome + '\n') +
            'Risk/Reward: ' + f.number(s.ratio, 2);
        out.push(text('targetLabel', { x: mid, y: ty + (ty < e.y ? -3 : 3) }, targetText, d.style.text, 'middle',
                      ty < e.y ? 'bottom' : 'top', { ...d.style.label, fill: { color: d.style.target.color, opacity: 1 } }),
                 text('stopLabel', { x: mid, y: sy + (sy > e.y ? 3 : -3) }, stopText, d.style.text, 'middle', sy > e.y ? 'top' : 'bottom',
                      { ...d.style.label, fill: { color: d.style.stop.color, opacity: 1 } }),
                 text('entryLabel', { x: mid, y: e.y }, centre, d.style.text, 'middle', 'middle', d.style.label));
    }
    return out;
}

/**
 * Completes a position created with one click: target and stop are placed 60 and 40 pixels away, 20 bars to the right.
 *
 * @param {StockChartDrawingPoint[]} anchors - Placed anchors.
 * @param {CompleteContext} ctx - Context.
 * @param {boolean} long - Long position.
 * @returns {StockChartDrawingPoint[]} Entry, target and stop anchors.
 */
function completePosition(anchors: StockChartDrawingPoint[], ctx: CompleteContext, long: boolean): StockChartDrawingPoint[] {
    if (anchors.length >= 3) {
        return anchors.slice(0, 3);
    }
    const entry: StockChartDrawingPoint = anchor(anchors, 0);
    const px: number = ctx.scale.toPixelX(entry.x);
    const py: number = ctx.scale.toPixelY(entry.y);
    const x: number = ctx.scale.toValueX(px + Math.min(160, ctx.scale.plot.width / 4));
    const sign: number = long ? 1 : -1;
    return [entry, { x, y: ctx.scale.toValueY(py - 60 * sign) }, { x, y: ctx.scale.toValueY(py + 40 * sign) }];
}

/**
 * Keeps the target and stop anchors on the same time.
 *
 * @param {StockChartDrawingPoint[]} anchors - Anchors after a move.
 * @param {number} index - Moved anchor.
 * @returns {StockChartDrawingPoint[]} Constrained anchors.
 */
export function constrainPosition(anchors: StockChartDrawingPoint[], index: number): StockChartDrawingPoint[] {
    const x: number = anchor(anchors, index === 2 ? 2 : 1).x;
    return anchors.map((p: StockChartDrawingPoint, i: number): StockChartDrawingPoint => (i === 0 ? p : { x, y: p.y }));
}

/**
 * Builds forecast and range measurement primitives.
 *
 * @param {DrawingOf<'Forecast' | 'DateRange' | 'PriceRange' | 'DatePriceRange'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildMeasure(d: DrawingOf<'Forecast' | 'DateRange' | 'PriceRange' | 'DatePriceRange'>, ctx: BuildContext): Primitive[] {
    const p: MeasureParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const da: StockChartDrawingPoint = anchor(d.anchors, 0);
    const db: StockChartDrawingPoint = anchor(d.anchors, 1);
    const up: boolean = db.y >= da.y;
    const color: string = up ? d.style.positiveColor : d.style.negativeColor;
    const f: BuildContext['formatter'] = ctx.formatter;
    const change: number = db.y - da.y;
    const percent: number = da.y !== 0 ? change / Math.abs(da.y) * 100 : 0;
    const bars: number = barsBetween(ctx.bars, da.x, db.x);
    const volume: number = barsInRange(ctx.bars, da.x, db.x).reduce((sum: number, bar: DrawingBar): number => sum + bar.volume, 0);
    const out: Primitive[] = [];
    const r: ReturnType<typeof rectFromPoints> = rectFromPoints(a, b);
    let lines: string[] = [];
    if (d.type === 'Forecast') {
        out.push({ ...line('line', a, b, { ...d.style.line, color }), arrowEnd: true });
        const actual: DrawingBar | undefined = ctx.bars.find((bar: DrawingBar): boolean => bar.x >= db.x);
        const hit: string = actual ? (up ? actual.close >= db.y : actual.close <= db.y) ? 'Success' : 'Failure' : 'Pending';
        lines = [f.price(change) + ' (' + f.percent(percent) + ')', bars + ' bars, ' + f.duration(db.x - da.x), hit];
    } else {
        const vertical: boolean = d.type !== 'DateRange';
        const horizontal: boolean = d.type !== 'PriceRange';
        const top: number = d.type === 'DateRange' ? ctx.plot.y : r.y;
        const bottom: number = d.type === 'DateRange' ? ctx.plot.y + ctx.plot.height : r.y + r.height;
        const left: number = d.type === 'PriceRange' ? ctx.plot.x : r.x;
        const right: number = d.type === 'PriceRange' ? ctx.plot.x + ctx.plot.width : r.x + r.width;
        if (p.showBackground) {
            out.push(area('background', [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }],
                          { ...d.style.fill, color }));
        }
        if (vertical) {
            out.push({ ...line('arrow', { x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, { ...d.style.line, color }),
                arrowEnd: true });
        }
        if (horizontal) {
            out.push({ ...line('arrow', { x: a.x, y: (a.y + b.y) / 2 }, { x: b.x, y: (a.y + b.y) / 2 }, { ...d.style.line, color }),
                arrowEnd: true });
        }
        if (vertical) { lines.push(f.price(change) + ' (' + f.percent(percent) + ')'); }
        if (horizontal) { lines.push(bars + ' bars, ' + f.duration(db.x - da.x)); }
        if (horizontal) { lines.push('Vol ' + f.volume(volume)); }
    }
    if (p.showStats) {
        out.push(text('label', { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 8 }, lines.join('\n'), d.style.text, 'middle', 'top',
                      { ...d.style.label, fill: { color, opacity: 1 } }));
    }
    return out;
}

/**
 * Default position parameters.
 *
 * @returns {PositionParams} The parameters.
 */
function positionParams(): PositionParams {
    return { sizing: 'Risk', quantity: 1, accountSize: 1000, riskPercent: 2, currency: 'USD', showStats: true, compact: false };
}

/**
 * Default measurement parameters.
 *
 * @returns {MeasureParams} The parameters.
 */
function measureParams(): MeasureParams {
    return { showStats: true, showBackground: true };
}

/** Position and range measurement tools. */
export const POSITION_TOOLS: RegisteredTool[] = [
    register({ type: 'LongPosition', group: 'Measurement', label: 'Long Position', icon: ICONS.long, anchors: 3, clicks: 1,
        mode: 'click', createParams: positionParams, createStyle: positionStyle, build: buildPosition,
        complete: (anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[] =>
            completePosition(anchors, ctx, true),
        constrain: constrainPosition }),
    register({ type: 'ShortPosition', group: 'Measurement', label: 'Short Position', icon: ICONS.short, anchors: 3, clicks: 1,
        mode: 'click', createParams: positionParams, createStyle: positionStyle, build: buildPosition,
        complete: (anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[] =>
            completePosition(anchors, ctx, false),
        constrain: constrainPosition }),
    register({ type: 'Forecast', group: 'Measurement', label: 'Forecast', icon: ICONS.line, anchors: 2, mode: 'drag',
        createParams: measureParams, createStyle: measureStyle, build: buildMeasure }),
    register({ type: 'DateRange', group: 'Measurement', label: 'Date Range', icon: ICONS.range, anchors: 2, mode: 'drag',
        createParams: measureParams, createStyle: measureStyle, build: buildMeasure }),
    register({ type: 'PriceRange', group: 'Measurement', label: 'Price Range', icon: ICONS.range, anchors: 2, mode: 'drag',
        createParams: measureParams, createStyle: measureStyle, build: buildMeasure }),
    register({ type: 'DatePriceRange', group: 'Measurement', label: 'Date and Price Range', icon: ICONS.range, anchors: 2,
        mode: 'drag', createParams: measureParams, createStyle: measureStyle, build: buildMeasure })
];
