import type { DrawingTextAlign, DrawingTextPosition } from '../base/enum';
import type { DrawingBox, DrawingOf, HorizontalLineParams, TrendLineParams } from '../base/interfaces';
import { axisLineStyle, fill, horizontalStyle, lineStyle, priceFormat, stroke } from '../common/defaults';
import { angleDegrees, distance, ellipsePoints, extendSegment, midpoint, type PixelPoint, type Segment } from '../common/geometry';
import type { Primitive, TextPrimitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import {
    alignFor, anchor, baselineFor, ellipse, formatPrice, ICONS, line, poly, pt, spanStats, statsLabel, text
} from './common';

/**
 * Default trend line parameters.
 *
 * @param {boolean} info - Shows the measurement label.
 * @param {boolean} extended - Extends in both directions.
 * @returns {TrendLineParams} The parameters.
 */
function trendParams(info: boolean, extended: boolean): TrendLineParams {
    return {
        text: '', textAlign: 'Center', textPosition: 'Above', extendLeft: extended, extendRight: extended, showMidpoint: false,
        showPriceChange: info, showPercentChange: info, showBarsRange: info, showDateRange: info, showAngle: info,
        showEndpointLabels: false
    };
}

/**
 * Default horizontal line parameters.
 *
 * @returns {HorizontalLineParams} The parameters.
 */
function horizontalParams(): HorizontalLineParams {
    return { text: '', textAlign: 'End', textPosition: 'Above', showTitle: true, showPriceLabel: true, labelSide: 'Right',
        format: priceFormat() };
}

/**
 * Text placed along a segment, rotated with the segment and kept upright.
 *
 * @param {*} seg - Segment.
 * @param {*} value - Text.
 * @param {*} font - Font.
 * @param {*} align - Alignment along the segment.
 * @param {*} position - Placement relative to the segment.
 * @returns {*} The text primitive.
 */
export function textAlong(seg: Segment, value: string, font: TextPrimitive['font'], align: DrawingTextAlign,
                          position: DrawingTextPosition): TextPrimitive {
    let from: PixelPoint = seg.from;
    let to: PixelPoint = seg.to;
    if (to.x < from.x) {
        [from, to] = [to, from];
    }
    const at: PixelPoint = align === 'Start' ? from : align === 'End' ? to : midpoint(from, to);
    const result: TextPrimitive = text('text', at, value, font, alignFor(align), baselineFor(position));
    result.rotation = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
    return result;
}

/**
 * Builds trend line, info line and extended line primitives.
 *
 * @param {DrawingOf<'TrendLine' | 'InfoLine' | 'ExtendedLine'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildTrend(d: DrawingOf<'TrendLine' | 'InfoLine' | 'ExtendedLine'>, ctx: BuildContext): Primitive[] {
    const p: TrendLineParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const seg: Segment = extendSegment(a, b, ctx.plot, p.extendLeft, p.extendRight);
    const out: Primitive[] = [line('line', seg.from, seg.to, d.style.line)];
    if (p.text) {
        out.push(textAlong({ from: a, to: b }, p.text, d.style.text, p.textAlign, p.textPosition));
    }
    if (p.showMidpoint) {
        out.push(ellipse('midpoint', midpoint(a, b), 3, 3, d.style.line, fill(d.style.line.color, 1)));
    }
    if (p.showEndpointLabels) {
        out.push(text('endpoint', a, ctx.formatter.price(anchor(d.anchors, 0).y), d.style.labelText, 'end', 'middle', d.style.label));
        out.push(text('endpoint', b, ctx.formatter.price(anchor(d.anchors, 1).y), d.style.labelText, 'start', 'middle', d.style.label));
    }
    const label: string = statsLabel(spanStats(anchor(d.anchors, 0), anchor(d.anchors, 1), ctx.bars, a, b), ctx.formatter, {
        price: p.showPriceChange, percent: p.showPercentChange, bars: p.showBarsRange, date: p.showDateRange, angle: p.showAngle
    });
    if (label) {
        out.push(text('label', { x: b.x + 8, y: b.y + 8 }, label, d.style.labelText, 'start', 'top', d.style.label));
    }
    return out;
}

/**
 * Builds ray primitives.
 *
 * @param {DrawingOf<'Ray'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildRay(d: DrawingOf<'Ray'>, ctx: BuildContext): Primitive[] {
    const origin: PixelPoint = pt(ctx.points, d.params.reverse ? 1 : 0);
    const through: PixelPoint = pt(ctx.points, d.params.reverse ? 0 : 1);
    const seg: Segment = extendSegment(origin, through, ctx.plot, false, true);
    const out: Primitive[] = [line('line', seg.from, seg.to, d.style.line)];
    if (d.params.showOriginMarker) {
        out.push(ellipse('origin', origin, 3.5, 3.5, d.style.line, fill(d.style.line.color, 1)));
    }
    if (d.params.text) {
        out.push(textAlong({ from: origin, to: through }, d.params.text, d.style.text, d.params.textAlign, 'Above'));
    }
    const label: string = statsLabel(spanStats(anchor(d.anchors, 0), anchor(d.anchors, 1), ctx.bars, pt(ctx.points, 0),
                                               pt(ctx.points, 1)), ctx.formatter, {
        price: d.params.showChange, percent: d.params.showChange, bars: false, date: false, angle: d.params.showAngle
    });
    if (label) {
        out.push(text('label', { x: through.x + 8, y: through.y + 8 }, label, d.style.labelText, 'start', 'top', d.style.label));
    }
    return out;
}

/**
 * Builds trend angle primitives.
 *
 * @param {DrawingOf<'TrendAngle'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildTrendAngle(d: DrawingOf<'TrendAngle'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const radius: number = Math.max(10, Math.min(d.params.arcRadius, distance(a, b) || d.params.arcRadius));
    const angle: number = angleDegrees(a, b);
    const out: Primitive[] = [
        line('line', a, b, d.style.line),
        line('reference', a, { x: a.x + radius * 1.4, y: a.y }, { ...d.style.line, width: 1, dash: 'Dashed' }),
        poly('arc', ellipsePoints(a, radius, radius, 0, angle * Math.PI / 180, 24), { ...d.style.line, width: 1 })
    ];
    if (d.params.showAngle) {
        out.push(text('angle', { x: a.x + radius + 6, y: a.y - (angle >= 0 ? 4 : -4) }, ctx.formatter.number(angle, 1) + '°',
                      d.style.labelText, 'start', angle >= 0 ? 'bottom' : 'top'));
    }
    if (d.params.showChange) {
        const stats: string = statsLabel(spanStats(anchor(d.anchors, 0), anchor(d.anchors, 1), ctx.bars, a, b), ctx.formatter,
                                         { price: true, percent: true, bars: false, date: false, angle: false });
        out.push(text('label', { x: b.x + 8, y: b.y }, stats, d.style.labelText, 'start', 'middle', d.style.label));
    }
    if (d.params.text) {
        out.push(textAlong({ from: a, to: b }, d.params.text, d.style.text, 'Center', 'Above'));
    }
    return out;
}

/**
 * Builds horizontal line and horizontal ray primitives.
 *
 * @param {DrawingOf<'HorizontalLine' | 'HorizontalRay'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildHorizontal(d: DrawingOf<'HorizontalLine' | 'HorizontalRay'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const left: number = ctx.plot.x;
    const right: number = ctx.plot.x + ctx.plot.width;
    let from: number = left;
    let to: number = right;
    if (d.type === 'HorizontalRay') {
        const toLeft: boolean = 'direction' in d.params && d.params.direction === 'Left';
        from = toLeft ? left : a.x;
        to = toLeft ? a.x : right;
    }
    const p: HorizontalLineParams = d.params;
    const out: Primitive[] = [line('line', { x: from, y: a.y }, { x: to, y: a.y }, d.style.line)];
    if (d.type === 'HorizontalRay') {
        out.push(ellipse('origin', a, 3, 3, d.style.line, fill(d.style.line.color, 1)));
    }
    if (p.showTitle && p.text) {
        const x: number = p.textAlign === 'Start' ? from + 4 : p.textAlign === 'End' ? to - 4 : (from + to) / 2;
        const background: DrawingBox | null = d.style.titleBackground.opacity > 0 ?
            { fill: d.style.titleBackground, border: stroke('transparent', 0), radius: 2, padding: 2 } : null;
        const y: number = a.y + (p.textPosition === 'Above' ? -3 : p.textPosition === 'Below' ? 3 : 0);
        out.push(text('title', { x, y }, p.text, d.style.title, alignFor(p.textAlign), baselineFor(p.textPosition), background));
    }
    if (p.showPriceLabel) {
        const value: string = formatPrice(ctx.formatter, anchor(d.anchors, 0).y, p.format);
        const atRight: boolean = p.labelSide === 'Right';
        out.push(text('priceLabel', { x: atRight ? right : left, y: a.y }, value, d.style.priceText, atRight ? 'end' : 'start', 'middle',
                      d.style.priceLabel));
    }
    return out;
}

/**
 * Builds cross line primitives.
 *
 * @param {DrawingOf<'CrossLine'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildCross(d: DrawingOf<'CrossLine'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const bottom: number = ctx.plot.y + ctx.plot.height;
    const out: Primitive[] = [
        line('line', { x: ctx.plot.x, y: a.y }, { x: ctx.plot.x + ctx.plot.width, y: a.y }, d.style.line),
        line('line', { x: a.x, y: ctx.plot.y }, { x: a.x, y: bottom }, d.style.line)
    ];
    if (d.params.showPriceLabel) {
        out.push(text('priceLabel', { x: ctx.plot.x + ctx.plot.width, y: a.y }, formatPrice(ctx.formatter, anchor(d.anchors, 0).y,
                                                                                            d.params.format), d.style.axisText, 'end', 'middle', d.style.axisLabel));
    }
    if (d.params.showTimeLabel) {
        out.push(text('timeLabel', { x: a.x, y: bottom }, ctx.formatter.date(anchor(d.anchors, 0).x), d.style.axisText, 'middle',
                      'bottom', d.style.axisLabel));
    }
    return out;
}

/**
 * Builds vertical line primitives.
 *
 * @param {DrawingOf<'VerticalLine'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildVertical(d: DrawingOf<'VerticalLine'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const bottom: number = ctx.plot.y + ctx.plot.height;
    const out: Primitive[] = [line('line', { x: a.x, y: ctx.plot.y }, { x: a.x, y: bottom }, d.style.line)];
    if (d.params.text) {
        const label: TextPrimitive = text('text', { x: a.x + 4, y: ctx.plot.y + 6 }, d.params.text, d.style.text, 'start', 'top');
        if (d.params.textOrientation === 'Vertical') {
            label.rotation = 90;
        }
        out.push(label);
    }
    if (d.params.showTimeLabel) {
        const x: number = anchor(d.anchors, 0).x;
        const value: string = d.params.dateFormat === 'Time' ? ctx.formatter.time(x) : d.params.dateFormat === 'DateTime' ?
            ctx.formatter.dateTime(x) : ctx.formatter.date(x);
        out.push(text('timeLabel', { x: a.x, y: bottom }, value, d.style.axisText, 'middle', 'bottom', d.style.axisLabel));
    }
    return out;
}

/** Line tools. */
export const LINE_TOOLS: RegisteredTool[] = [
    register({ type: 'TrendLine', group: 'Lines', label: 'Trend Line', icon: ICONS.line, anchors: 2, mode: 'drag',
        createParams: (): TrendLineParams => trendParams(false, false), createStyle: lineStyle, build: buildTrend }),
    register({ type: 'Ray', group: 'Lines', label: 'Ray', icon: ICONS.ray, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'Ray'>['params'] => ({ text: '', textAlign: 'Center', reverse: false, showOriginMarker: true,
            showAngle: false, showChange: false }), createStyle: lineStyle, build: buildRay }),
    register({ type: 'InfoLine', group: 'Lines', label: 'Info Line', icon: ICONS.line, anchors: 2, mode: 'drag',
        createParams: (): TrendLineParams => trendParams(true, false), createStyle: lineStyle, build: buildTrend }),
    register({ type: 'ExtendedLine', group: 'Lines', label: 'Extended Line', icon: ICONS.line, anchors: 2, mode: 'drag',
        createParams: (): TrendLineParams => trendParams(false, true), createStyle: lineStyle, build: buildTrend }),
    register({ type: 'TrendAngle', group: 'Lines', label: 'Trend Angle', icon: ICONS.line, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'TrendAngle'>['params'] => ({ text: '', showAngle: true, showChange: false, arcRadius: 40 }),
        createStyle: lineStyle, build: buildTrendAngle }),
    register({ type: 'HorizontalLine', group: 'Lines', label: 'Horizontal Line', icon: ICONS.horizontal, anchors: 1, mode: 'click',
        createParams: horizontalParams, createStyle: horizontalStyle, build: buildHorizontal }),
    register({ type: 'HorizontalRay', group: 'Lines', label: 'Horizontal Ray', icon: ICONS.horizontal, anchors: 1, mode: 'click',
        createParams: (): DrawingOf<'HorizontalRay'>['params'] => ({ ...horizontalParams(), direction: 'Right' }),
        createStyle: horizontalStyle, build: buildHorizontal }),
    register({ type: 'CrossLine', group: 'Lines', label: 'Cross Line', icon: ICONS.cross, anchors: 1, mode: 'click',
        createParams: (): DrawingOf<'CrossLine'>['params'] => ({ showPriceLabel: true, showTimeLabel: true, format: priceFormat() }),
        createStyle: axisLineStyle, build: buildCross }),
    register({ type: 'VerticalLine', group: 'Lines', label: 'Vertical Line', icon: ICONS.vertical, anchors: 1, mode: 'click',
        createParams: (): DrawingOf<'VerticalLine'>['params'] => ({ text: '', textOrientation: 'Horizontal', showTimeLabel: true,
            extendAllPanes: false, dateFormat: 'Date' }), createStyle: axisLineStyle, build: buildVertical })
];
