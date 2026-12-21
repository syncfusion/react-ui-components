import type { DrawingOf, StockChartDrawingPoint, PolylineParams, RectangleParams, ShapeParams, ShapeStyle } from '../base/interfaces';
import { freehandStyle, shapeStyle } from '../common/defaults';
import {
    arcThrough, boundsOf, distance, midpoint, quadratic, rectFromPoints, type PixelPoint
} from '../common/geometry';
import type { Primitive, TextPrimitive } from '../common/primitives';
import { register, type BuildContext, type CompleteContext, type RegisteredTool } from '../common/tool';
import { alignFor, anchor, barsBetween, ellipse, ICONS, line, poly, pt, text, toData } from './common';

/**
 * Measurement label of a pixel region: price range, percentage and bars.
 *
 * @param {BuildContext} ctx - Build context.
 * @param {PixelPoint[]} points - Region points.
 * @param {ShapeStyle} style - Style.
 * @returns {TextPrimitive} The label below the region.
 */
function sizeLabel(ctx: BuildContext, points: PixelPoint[], style: ShapeStyle): TextPrimitive {
    const r: ReturnType<typeof boundsOf> = boundsOf(points);
    const top: StockChartDrawingPoint = toData(ctx, { x: r.x, y: r.y });
    const bottom: StockChartDrawingPoint = toData(ctx, { x: r.x + r.width, y: r.y + r.height });
    const range: number = Math.abs(top.y - bottom.y);
    const percent: number = Math.min(top.y, bottom.y) !== 0 ? range / Math.abs(Math.min(top.y, bottom.y)) * 100 : 0;
    const label: string = ctx.formatter.price(range) + ' (' + ctx.formatter.percent(percent) + '), ' +
        Math.abs(barsBetween(ctx.bars, top.x, bottom.x)) + ' bars';
    return text('label', { x: r.x + r.width / 2, y: r.y + r.height + 6 }, label, style.text, 'middle', 'top', style.label);
}

/**
 * Builds rectangle primitives.
 *
 * @param {DrawingOf<'Rectangle'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildRectangle(d: DrawingOf<'Rectangle'>, ctx: BuildContext): Primitive[] {
    const p: RectangleParams = d.params;
    const r: ReturnType<typeof rectFromPoints> = rectFromPoints(pt(ctx.points, 0), pt(ctx.points, 1));
    const left: number = p.extendLeft ? ctx.plot.x : r.x;
    const right: number = p.extendRight ? ctx.plot.x + ctx.plot.width : r.x + r.width;
    const bottom: number = r.y + r.height;
    const corners: PixelPoint[] = [{ x: left, y: r.y }, { x: right, y: r.y }, { x: right, y: bottom }, { x: left, y: bottom }];
    const out: Primitive[] = [poly('body', corners, d.style.border, d.style.fill)];
    if (p.showMidline) {
        out.push(line('midline', { x: left, y: r.y + r.height / 2 }, { x: right, y: r.y + r.height / 2 }, { ...d.style.border,
            dash: 'Dashed', width: 1 }));
    }
    if (p.showQuarterLevels) {
        for (const q of [0.25, 0.75]) {
            out.push(line('quarter', { x: left, y: r.y + r.height * q }, { x: right, y: r.y + r.height * q }, { ...d.style.border,
                dash: 'Dotted', width: 1 }));
        }
    }
    if (p.text) {
        const x: number = p.textAlign === 'Start' ? left + 4 : p.textAlign === 'End' ? right - 4 : (left + right) / 2;
        const y: number = p.textPosition === 'Above' ? r.y - 4 : p.textPosition === 'Below' ? bottom + 4 : r.y + r.height / 2;
        const label: TextPrimitive = text('text', { x, y }, p.text, d.style.text, alignFor(p.textAlign),
                                          p.textPosition === 'Above' ? 'bottom' : p.textPosition === 'Below' ? 'top' : 'middle');
        label.wrapWidth = p.textPosition === 'Inside' ? Math.max(0, right - left - 8) : 0;
        out.push(label);
    }
    if (p.showPriceRange || p.showPercentChange) {
        const a: StockChartDrawingPoint = anchor(d.anchors, 0);
        const b: StockChartDrawingPoint = anchor(d.anchors, 1);
        const parts: string[] = [];
        if (p.showPriceRange) { parts.push(ctx.formatter.price(Math.abs(b.y - a.y))); }
        if (p.showPercentChange) { parts.push(ctx.formatter.percent(a.y !== 0 ? (b.y - a.y) / Math.abs(a.y) * 100 : 0)); }
        out.push(text('label', { x: (left + right) / 2, y: bottom + 6 }, parts.join(' '), d.style.text, 'middle', 'top', d.style.label));
    }
    return out;
}

/**
 * Corners of a rotated rectangle: side A→B and width given by the distance of C from that side.
 *
 * @param {PixelPoint} a - First corner.
 * @param {PixelPoint} b - Second corner.
 * @param {PixelPoint} c - Point that defines the width.
 * @returns {PixelPoint[]} The four corners.
 */
export function rotatedCorners(a: PixelPoint, b: PixelPoint, c: PixelPoint): PixelPoint[] {
    const length: number = distance(a, b) || 1;
    const nx: number = -(b.y - a.y) / length;
    const ny: number = (b.x - a.x) / length;
    const w: number = (c.x - b.x) * nx + (c.y - b.y) * ny;
    return [a, b, { x: b.x + nx * w, y: b.y + ny * w }, { x: a.x + nx * w, y: a.y + ny * w }];
}

/**
 * Builds the outline of the generic shapes.
 *
 * @param {DrawingOf<'RotatedRectangle' | 'Circle' | 'Triangle' | 'Curve' | 'Arc' | 'DoubleCurve'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildShape(d: DrawingOf<'RotatedRectangle' | 'Circle' | 'Triangle' | 'Curve' | 'Arc' | 'DoubleCurve'>,
                    ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = pt(ctx.points, 2);
    const s: ShapeStyle = d.style;
    const out: Primitive[] = [];
    let outline: PixelPoint[] = [a, b, c];
    switch (d.type) {
    case 'RotatedRectangle':
        outline = rotatedCorners(a, b, c);
        out.push(poly('body', outline, s.border, s.fill));
        break;
    case 'Circle': {
        const r: number = distance(a, b);
        outline = [{ x: a.x - r, y: a.y - r }, { x: a.x + r, y: a.y + r }];
        out.push(ellipse('body', a, r, r, s.border, s.fill));
        break;
    }
    case 'Triangle':
        out.push(poly('body', outline, s.border, s.fill));
        break;
    case 'Curve':
        outline = quadratic(a, c, b);
        out.push(poly('body', outline, s.border));
        break;
    case 'Arc':
        outline = arcThrough(a, c, b);
        out.push(poly('body', outline, s.border, s.fill.opacity > 0 ? s.fill : null));
        break;
    default: {
        const mid: PixelPoint = midpoint(a, b);
        const mirror: PixelPoint = { x: 2 * mid.x - c.x, y: 2 * mid.y - c.y };
        outline = [...quadratic(a, midpoint(a, c), mid, 16), ...quadratic(mid, midpoint(b, mirror), b, 16).slice(1)];
        out.push(poly('body', outline, s.border));
    }
    }
    const p: ShapeParams = d.params;
    if (p.text) {
        const r: ReturnType<typeof boundsOf> = boundsOf(outline);
        out.push(text('text', { x: r.x + r.width / 2, y: r.y + r.height / 2 }, p.text, s.text, 'middle', 'middle'));
    }
    if (p.showMeasurements) {
        out.push(sizeLabel(ctx, outline, s));
    }
    return out;
}

/**
 * Builds ellipse primitives.
 *
 * @param {DrawingOf<'Ellipse'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildEllipse(d: DrawingOf<'Ellipse'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const center: PixelPoint = midpoint(a, b);
    const out: Primitive[] = [ellipse('body', center, (b.x - a.x) / 2, (b.y - a.y) / 2, d.style.border, d.style.fill, d.params.rotation)];
    if (d.params.text) {
        out.push(text('text', center, d.params.text, d.style.text, 'middle', 'middle'));
    }
    if (d.params.showMeasurements) {
        out.push(sizeLabel(ctx, [a, b], d.style));
    }
    return out;
}

/**
 * Builds polyline and path primitives.
 *
 * @param {DrawingOf<'Polyline' | 'Path'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildPolyline(d: DrawingOf<'Polyline' | 'Path'>, ctx: BuildContext): Primitive[] {
    const p: PolylineParams = d.params;
    const body: Primitive = { kind: 'poly', part: 'body', points: ctx.points, closed: p.closed, stroke: d.style.border,
        fill: p.closed ? d.style.fill : null, arrowStart: p.arrowStart, arrowEnd: p.arrowEnd };
    const out: Primitive[] = [body];
    if (p.text) {
        out.push(text('text', pt(ctx.points, 0), p.text, d.style.text, 'start', 'bottom'));
    }
    return out;
}

/**
 * Moving-average smoothing of a stroke.
 *
 * @param {PixelPoint[]} points - Raw points.
 * @param {number} window - Window size (0 or 1 = none).
 * @returns {PixelPoint[]} The smoothed points.
 */
export function smooth(points: PixelPoint[], window: number): PixelPoint[] {
    const size: number = Math.max(0, Math.round(window));
    if (size < 2 || points.length < 3) {
        return points;
    }
    return points.map((p: PixelPoint, i: number): PixelPoint => {
        if (i === 0 || i === points.length - 1) {
            return p;
        }
        const slice: PixelPoint[] = points.slice(Math.max(0, i - size), Math.min(points.length, i + size + 1));
        return {
            x: slice.reduce((s: number, q: PixelPoint): number => s + q.x, 0) / slice.length,
            y: slice.reduce((s: number, q: PixelPoint): number => s + q.y, 0) / slice.length
        };
    });
}

/**
 * Builds brush and highlighter primitives.
 *
 * @param {DrawingOf<'Brush' | 'Highlighter'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildFreehand(d: DrawingOf<'Brush' | 'Highlighter'>, ctx: BuildContext): Primitive[] {
    return [poly('stroke', smooth(ctx.points, d.params.smoothing), d.style.stroke)];
}

/**
 * Adds the default control point of curves (perpendicular offset of the midpoint).
 *
 * @param {StockChartDrawingPoint[]} anchors - Start and end anchors.
 * @param {CompleteContext} ctx - Context.
 * @returns {StockChartDrawingPoint[]} Start, end and control anchors.
 */
function completeCurve(anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[] {
    if (anchors.length >= 3) {
        return anchors.slice(0, 3);
    }
    const a: StockChartDrawingPoint = anchor(anchors, 0);
    const b: StockChartDrawingPoint = anchor(anchors, 1);
    const pa: PixelPoint = { x: ctx.scale.toPixelX(a.x), y: ctx.scale.toPixelY(a.y) };
    const pb: PixelPoint = { x: ctx.scale.toPixelX(b.x), y: ctx.scale.toPixelY(b.y) };
    const mid: PixelPoint = midpoint(pa, pb);
    const length: number = distance(pa, pb) || 1;
    const control: PixelPoint = { x: mid.x + (pb.y - pa.y) / length * length * 0.3, y: mid.y - (pb.x - pa.x) / length * length * 0.3 };
    return [a, b, { x: ctx.scale.toValueX(control.x), y: ctx.scale.toValueY(control.y) }];
}

/**
 * Default generic shape parameters.
 *
 * @returns {ShapeParams} The parameters.
 */
function shapeParams(): ShapeParams {
    return { text: '', showMeasurements: false };
}

/**
 * Default polyline parameters.
 *
 * @param {boolean} arrow - Shows an end arrow.
 * @returns {PolylineParams} The parameters.
 */
function polylineParams(arrow: boolean): PolylineParams {
    return { text: '', closed: false, arrowStart: false, arrowEnd: arrow };
}

/** Shape tools. */
export const SHAPE_TOOLS: RegisteredTool[] = [
    register({ type: 'Rectangle', group: 'Shapes', label: 'Rectangle', icon: ICONS.rect, anchors: 2, mode: 'drag',
        createParams: (): RectangleParams => ({ text: '', textAlign: 'Center', textPosition: 'Inside', showPriceRange: false,
            showPercentChange: false, showMidline: false, showQuarterLevels: false, extendLeft: false, extendRight: false }),
        createStyle: shapeStyle, build: buildRectangle }),
    register({ type: 'RotatedRectangle', group: 'Shapes', label: 'Rotated Rectangle', icon: ICONS.rect, anchors: 3, mode: 'click',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape }),
    register({ type: 'Circle', group: 'Shapes', label: 'Circle', icon: ICONS.circle, anchors: 2, mode: 'drag',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape }),
    register({ type: 'Ellipse', group: 'Shapes', label: 'Ellipse', icon: ICONS.circle, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'Ellipse'>['params'] => ({ text: '', rotation: 0, showMeasurements: false }),
        createStyle: shapeStyle, build: buildEllipse }),
    register({ type: 'Triangle', group: 'Shapes', label: 'Triangle', icon: ICONS.triangle, anchors: 3, mode: 'click',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape }),
    register({ type: 'Polyline', group: 'Shapes', label: 'Polyline', icon: ICONS.poly, anchors: 2, mode: 'multi',
        createParams: (): PolylineParams => polylineParams(false), createStyle: shapeStyle, build: buildPolyline }),
    register({ type: 'Path', group: 'Shapes', label: 'Path', icon: ICONS.poly, anchors: 2, mode: 'multi',
        createParams: (): PolylineParams => polylineParams(true), createStyle: shapeStyle, build: buildPolyline }),
    register({ type: 'Curve', group: 'Shapes', label: 'Curve', icon: ICONS.curve, anchors: 3, clicks: 2, mode: 'drag',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape, complete: completeCurve }),
    register({ type: 'Arc', group: 'Shapes', label: 'Arc', icon: ICONS.arc, anchors: 3, clicks: 2, mode: 'drag',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape, complete: completeCurve }),
    register({ type: 'DoubleCurve', group: 'Shapes', label: 'Double Curve', icon: ICONS.curve, anchors: 3, clicks: 2, mode: 'drag',
        createParams: shapeParams, createStyle: shapeStyle, build: buildShape, complete: completeCurve }),
    register({ type: 'Brush', group: 'Shapes', label: 'Brush', icon: ICONS.brush, anchors: 2, mode: 'freehand',
        createParams: (): DrawingOf<'Brush'>['params'] => ({ smoothing: 2 }),
        createStyle: (c: Parameters<typeof shapeStyle>[0]): DrawingOf<'Brush'>['style'] => freehandStyle(c, false), build: buildFreehand }),
    register({ type: 'Highlighter', group: 'Shapes', label: 'Highlighter', icon: ICONS.brush, anchors: 2, mode: 'freehand',
        createParams: (): DrawingOf<'Highlighter'>['params'] => ({ smoothing: 2 }),
        createStyle: (c: Parameters<typeof shapeStyle>[0]): DrawingOf<'Highlighter'>['style'] => freehandStyle(c, true),
        build: buildFreehand })
];
