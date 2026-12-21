import type { ChannelParams, DrawingBar, DrawingOf, RegressionTrendParams } from '../base/interfaces';
import { channelStyle } from '../common/defaults';
import { extendSegment, lerp, midpoint, type PixelPoint, type Segment } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { area, barsInRange, ICONS, line, pt, text } from './common';
import { textAlong } from './lines';

/** Result of a linear regression over bars. */
export interface RegressionResult {
    /** Value at the first bar of the range. */
    start: number;
    /** Value at the last bar of the range. */
    end: number;
    /** Time of the first bar. */
    startX: number;
    /** Time of the last bar. */
    endX: number;
    /** Standard deviation of the residuals. */
    deviation: number;
    /** Pearson correlation coefficient. */
    pearson: number;
    /** Number of bars. */
    count: number;
}

/**
 * Source value of a bar.
 *
 * @param {*} bar - Bar.
 * @param {*} source - Source.
 * @returns {*} The value.
 */
function sourceOf(bar: DrawingBar, source: RegressionTrendParams['source']): number {
    switch (source) {
    case 'Open': return bar.open;
    case 'High': return bar.high;
    case 'Low': return bar.low;
    case 'HL2': return (bar.high + bar.low) / 2;
    default: return bar.close;
    }
}

/**
 * Least squares regression of a bar source against the bar index.
 *
 * @param {*} bars - Bars of the pane.
 * @param {*} x1 - Range start time.
 * @param {*} x2 - Range end time.
 * @param {*} source - Price source.
 * @returns {*} The regression, or `null` with fewer than two bars.
 */
export function regression(bars: DrawingBar[], x1: number, x2: number, source: RegressionTrendParams['source']): RegressionResult | null {
    const range: DrawingBar[] = barsInRange(bars, x1, x2);
    const n: number = range.length;
    if (n < 2) {
        return null;
    }
    const ys: number[] = range.map((bar: DrawingBar): number => sourceOf(bar, source));
    const meanX: number = (n - 1) / 2;
    const meanY: number = ys.reduce((s: number, v: number): number => s + v, 0) / n;
    let sxy: number = 0;
    let sxx: number = 0;
    let syy: number = 0;
    ys.forEach((y: number, i: number): void => {
        sxy += (i - meanX) * (y - meanY);
        sxx += (i - meanX) * (i - meanX);
        syy += (y - meanY) * (y - meanY);
    });
    const slope: number = sxy / sxx;
    const intercept: number = meanY - slope * meanX;
    const residual: number = ys.reduce((s: number, y: number, i: number): number => s + Math.pow(y - (intercept + slope * i), 2), 0);
    return {
        start: intercept, end: intercept + slope * (n - 1), startX: (range[0] as DrawingBar).x,
        endX: (range[range.length - 1] as DrawingBar).x,
        deviation: Math.sqrt(residual / n), pearson: syy === 0 ? 1 : sxy / Math.sqrt(sxx * syy), count: n
    };
}

/**
 * Pushes the background, outer lines and optional middle line of a two-line channel.
 *
 * @param {Primitive[]} out - Output primitives.
 * @param {Segment} first - First line.
 * @param {Segment} second - Second line.
 * @param {DrawingOf<'ParallelChannel' | 'FlatTopBottom' | 'DisjointChannel'>} d - Drawing.
 * @returns {void}
 */
function pushChannel(out: Primitive[], first: Segment, second: Segment,
                     d: DrawingOf<'ParallelChannel' | 'FlatTopBottom' | 'DisjointChannel'>): void {
    const p: ChannelParams = d.params;
    if (p.showBackground) {
        out.push(area('background', [first.from, first.to, second.to, second.from], d.style.fill));
    }
    out.push(line('line', first.from, first.to, d.style.line), line('line', second.from, second.to, d.style.line));
    if (p.showMiddleLine) {
        out.push(line('middle', midpoint(first.from, second.from), midpoint(first.to, second.to), d.style.middle));
    }
    if (p.text) {
        out.push(textAlong(first, p.text, d.style.text, 'Center', 'Above'));
    }
}

/**
 * Builds parallel channel primitives.
 *
 * @param {DrawingOf<'ParallelChannel'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildParallel(d: DrawingOf<'ParallelChannel'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = ctx.points.length > 2 ? pt(ctx.points, 2) : b;
    const t: number = b.x === a.x ? 0 : (c.x - a.x) / (b.x - a.x);
    const dy: number = c.y - lerp(a, b, t).y;
    const first: Segment = extendSegment(a, b, ctx.plot, d.params.extendLeft, d.params.extendRight);
    const second: Segment = { from: { x: first.from.x, y: first.from.y + dy }, to: { x: first.to.x, y: first.to.y + dy } };
    const out: Primitive[] = [];
    pushChannel(out, first, second, d);
    return out;
}

/**
 * Builds flat top / bottom primitives.
 *
 * @param {DrawingOf<'FlatTopBottom'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildFlat(d: DrawingOf<'FlatTopBottom'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const level: number = ctx.points.length > 2 ? pt(ctx.points, 2).y : b.y;
    const first: Segment = extendSegment(a, b, ctx.plot, d.params.extendLeft, d.params.extendRight);
    const second: Segment = { from: { x: first.from.x, y: level }, to: { x: first.to.x, y: level } };
    const out: Primitive[] = [];
    pushChannel(out, first, second, d);
    return out;
}

/**
 * Builds disjoint channel primitives: the second line mirrors the slope of the first.
 *
 * @param {DrawingOf<'DisjointChannel'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildDisjoint(d: DrawingOf<'DisjointChannel'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = ctx.points.length > 2 ? pt(ctx.points, 2) : a;
    const first: Segment = { from: a, to: b };
    const second: Segment = { from: { x: a.x, y: c.y }, to: { x: b.x, y: c.y - (b.y - a.y) } };
    const out: Primitive[] = [];
    pushChannel(out, first, second, d);
    return out;
}

/**
 * Builds regression trend primitives.
 *
 * @param {DrawingOf<'RegressionTrend'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildRegression(d: DrawingOf<'RegressionTrend'>, ctx: BuildContext): Primitive[] {
    const p: RegressionTrendParams = d.params;
    const x1: number = (d.anchors[0] ?? { x: 0 }).x;
    const x2: number = (d.anchors[d.anchors.length - 1] ?? { x: 0 }).x;
    const fit: RegressionResult | null = regression(ctx.bars, x1, x2, p.source);
    if (!fit) {
        return [line('line', pt(ctx.points, 0), pt(ctx.points, 1), d.style.line)];
    }
    const s: number = ctx.scale.toPixelX(fit.startX);
    const e: number = ctx.scale.toPixelX(fit.endX);
    const at: (value: number) => number = (value: number): number => ctx.scale.toPixelY(value);
    const offsetValue: number = fit.deviation * p.deviation;
    const centre: Segment = extendSegment({ x: s, y: at(fit.start) }, { x: e, y: at(fit.end) }, ctx.plot, false, p.extendRight);
    const shift: (delta: number) => Segment = (delta: number): Segment => extendSegment({ x: s, y: at(fit.start + delta) },
                                                                                        { x: e, y: at(fit.end + delta) },
                                                                                        ctx.plot, false, p.extendRight);
    const upper: Segment = shift(offsetValue);
    const lower: Segment = shift(-offsetValue);
    const out: Primitive[] = [];
    if (p.showBackground) {
        out.push(area('background', [upper.from, upper.to, lower.to, lower.from], d.style.fill));
    }
    out.push(line('middle', centre.from, centre.to, d.style.middle));
    if (p.showUpper) { out.push(line('line', upper.from, upper.to, d.style.line)); }
    if (p.showLower) { out.push(line('line', lower.from, lower.to, d.style.line)); }
    if (p.showPearson) {
        out.push(text('pearson', { x: lower.from.x, y: Math.max(lower.from.y, upper.from.y) + 4 }, ctx.formatter.number(fit.pearson, 3),
                      d.style.text, 'start', 'top'));
    }
    return out;
}

/**
 * Default channel parameters.
 *
 * @returns {ChannelParams} The parameters.
 */
function channelParams(): ChannelParams {
    return { text: '', extendLeft: false, extendRight: false, showMiddleLine: true, showBackground: true };
}

/** Channel tools. */
export const CHANNEL_TOOLS: RegisteredTool[] = [
    register({ type: 'ParallelChannel', group: 'Lines', label: 'Parallel Channel', icon: ICONS.channel, anchors: 3, mode: 'click',
        createParams: channelParams, createStyle: channelStyle, build: buildParallel }),
    register({ type: 'RegressionTrend', group: 'Lines', label: 'Regression Trend', icon: ICONS.channel, anchors: 2, mode: 'drag',
        createParams: (): RegressionTrendParams => ({ deviation: 2, source: 'Close', showUpper: true, showLower: true, showPearson: true,
            extendRight: false, showBackground: true }), createStyle: channelStyle, build: buildRegression }),
    register({ type: 'FlatTopBottom', group: 'Lines', label: 'Flat Top/Bottom', icon: ICONS.channel, anchors: 3, mode: 'click',
        createParams: channelParams, createStyle: channelStyle, build: buildFlat }),
    register({ type: 'DisjointChannel', group: 'Lines', label: 'Disjoint Channel', icon: ICONS.channel, anchors: 3, mode: 'click',
        createParams: channelParams, createStyle: channelStyle, build: buildDisjoint })
];
