import type { DrawingAnnotationMarkRole } from '../base/enum';
import type {
    CalloutParams, DrawingColors, DrawingOf, DrawingRect, MarkParams, NoteParams, PriceLabelParams, TextParams
} from '../base/interfaces';
import { box, calloutStyle, markStyle, noteStyle, priceFormat, priceLabelStyle, textStyle } from '../common/defaults';
import { clamp, distance, midpoint, quadratic, type PixelPoint } from '../common/geometry';
import { measureText, textRect, wrapText, type Primitive, type TextPrimitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { anchor, ellipse, formatPrice, ICONS, line, poly, pt, text } from './common';

/**
 * Builds text and anchored text primitives.
 *
 * @param {DrawingOf<'Text' | 'AnchoredText'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildText(d: DrawingOf<'Text' | 'AnchoredText'>, ctx: BuildContext): Primitive[] {
    const p: TextParams = d.params;
    const at: PixelPoint = pt(ctx.points, 0);
    const item: TextPrimitive = text('text', at, p.text || ' ', d.style.text, 'start', p.anchor === 'BottomLeft' ? 'bottom' : 'top',
                                     d.style.box);
    item.wrapWidth = p.wrap || p.sizing === 'Fixed' ? Math.max(20, p.width) : 0;
    if (p.anchor === 'Center') {
        item.align = 'middle';
        item.baseline = 'middle';
    }
    item.rotation = p.rotation;
    return [item];
}

/**
 * Builds note, anchored note and comment primitives.
 *
 * @param {DrawingOf<'Note' | 'AnchoredNote' | 'Comment'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildNote(d: DrawingOf<'Note' | 'AnchoredNote' | 'Comment'>, ctx: BuildContext): Primitive[] {
    const p: NoteParams = d.params;
    const at: PixelPoint = pt(ctx.points, 0);
    const content: string = [p.title, p.text].filter(Boolean).join('\n') || ' ';
    if (d.type === 'Comment') {
        const bubble: TextPrimitive = text('text', { x: at.x, y: at.y - 10 }, content, d.style.text, 'start', 'bottom', null);
        bubble.wrapWidth = 180;
        const r: ReturnType<typeof textRect> = textRect({ ...bubble, box: d.style.box });
        const pad: number = d.style.box.padding;
        const outline: PixelPoint[] = [{ x: at.x, y: at.y }, { x: at.x + 8, y: at.y - 10 }, { x: r.x + r.width + pad, y: at.y - 10 },
            { x: r.x + r.width + pad, y: r.y - pad }, { x: r.x - pad, y: r.y - pad }, { x: r.x - pad, y: at.y - 10 }];
        bubble.at = { x: at.x, y: at.y - 10 - pad };
        return [poly('body', outline, d.style.box.border, d.style.box.fill), bubble];
    }
    const out: Primitive[] = [ellipse('icon', at, 9, 9, null, d.style.icon), text('icon', at, 'i', { ...d.style.text, color: '#ffffff',
        bold: true }, 'middle', 'middle')];
    if (p.expanded) {
        const bubble: TextPrimitive = text('text', { x: at.x + 14, y: at.y - 9 }, content, d.style.text, 'start', 'top', d.style.box);
        bubble.wrapWidth = 200;
        out.push(bubble);
    }
    return out;
}

/**
 * Body rectangle of a callout in pixels.
 *
 * @param {*} p - Parameters.
 * @param {*} at - Body anchor (top-left corner).
 * @param {*} font - Text font.
 * @param {*} padding - Body padding.
 * @returns {*} The rectangle.
 */
export function calloutBody(p: CalloutParams, at: PixelPoint, font: TextPrimitive['font'], padding: number): DrawingRect {
    if (p.sizing === 'Fixed') {
        return { x: at.x, y: at.y, width: Math.max(p.width, 10), height: Math.max(p.height, 10) };
    }
    const natural: number = Math.max(0, ...p.text.split('\n').map((l: string): number => measureText(l, font)));
    const width: number = clamp(natural + padding * 2, Math.max(p.minWidth, 10), Math.max(p.maxWidth, p.minWidth, 10));
    const lines: string[] = wrapText(p.text || ' ', font, p.wrap ? width - padding * 2 : 0);
    return { x: at.x, y: at.y, width, height: lines.length * font.size * 1.3 + padding * 2 };
}

/**
 * Point of a rectangle edge closest to a target.
 *
 * @param {DrawingRect} r - Rectangle.
 * @param {PixelPoint} target - Target.
 * @returns {PixelPoint} The edge point.
 */
function edgePoint(r: DrawingRect, target: PixelPoint): PixelPoint {
    const cx: number = clamp(target.x, r.x, r.x + r.width);
    const cy: number = clamp(target.y, r.y, r.y + r.height);
    if (cx > r.x && cx < r.x + r.width && cy > r.y && cy < r.y + r.height) {
        return { x: r.x + r.width / 2, y: r.y + r.height };
    }
    return { x: cx, y: cy };
}

/**
 * Builds callout primitives: tip, connector and body.
 *
 * @param {DrawingOf<'Callout'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildCallout(d: DrawingOf<'Callout'>, ctx: BuildContext): Primitive[] {
    const p: CalloutParams = d.params;
    const tip: PixelPoint = pt(ctx.points, 0);
    const r: DrawingRect = calloutBody(p, pt(ctx.points, 1), d.style.text, d.style.body.padding);
    const start: PixelPoint = edgePoint(r, tip);
    const out: Primitive[] = [];
    if (p.connector === 'Elbow') {
        out.push(poly('connector', [start, { x: tip.x, y: start.y }, tip], d.style.connector));
    } else if (p.connector === 'Curved') {
        const mid: PixelPoint = midpoint(start, tip);
        const control: PixelPoint = p.control ? { x: mid.x + p.control.dx, y: mid.y + p.control.dy } :
            { x: mid.x + (tip.y - start.y) * 0.25, y: mid.y - (tip.x - start.x) * 0.25 };
        out.push(poly('connector', quadratic(start, control, tip, 20), d.style.connector));
    } else {
        out.push({ ...line('connector', start, tip, d.style.connector), arrowEnd: p.connector === 'Arrow' });
    }
    out.push(ellipse('tip', tip, d.style.tipSize / 2 + 1, d.style.tipSize / 2 + 1, null, d.style.tip));
    out.push(poly('body', [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y }, { x: r.x + r.width, y: r.y + r.height },
        { x: r.x, y: r.y + r.height }], d.style.body.border, d.style.body.fill));
    const pad: number = d.style.body.padding;
    const x: number = p.align === 'Start' ? r.x + pad : p.align === 'End' ? r.x + r.width - pad : r.x + r.width / 2;
    const label: TextPrimitive = text('text', { x, y: r.y + pad }, p.text, d.style.text, p.align === 'Start' ? 'start' :
        p.align === 'End' ? 'end' : 'middle', 'top');
    label.wrapWidth = p.wrap ? Math.max(0, r.width - pad * 2) : 0;
    out.push(label);
    return out;
}

/**
 * Builds price label and price note primitives.
 *
 * @param {DrawingOf<'PriceLabel' | 'PriceNote'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildPriceLabel(d: DrawingOf<'PriceLabel' | 'PriceNote'>, ctx: BuildContext): Primitive[] {
    const p: PriceLabelParams = d.params;
    const at: PixelPoint = pt(ctx.points, 0);
    const value: string = formatPrice(ctx.formatter, anchor(d.anchors, 0).y, p.format);
    const content: string = p.text ? value + '\n' + p.text : value;
    if (d.type === 'PriceNote') {
        const label: PixelPoint = ctx.points.length > 1 ? pt(ctx.points, 1) : { x: at.x + 40, y: at.y - 30 };
        return [line('connector', at, label, d.style.connector), ellipse('point', at, 3.5, 3.5, null, d.style.box.fill),
            text('text', label, content, d.style.text, 'start', 'middle', d.style.box)];
    }
    const label: TextPrimitive = text('text', { x: at.x + 10, y: at.y }, content, d.style.text, 'start', 'middle', null);
    const r: ReturnType<typeof textRect> = textRect({ ...label, box: d.style.box });
    const pad: number = d.style.box.padding;
    const outline: PixelPoint[] = [at, { x: at.x + 10, y: r.y - pad + pad }, { x: r.x + r.width, y: r.y }, { x: r.x + r.width,
        y: r.y + r.height }, { x: at.x + 10, y: r.y + r.height }];
    label.at = { x: at.x + 10 + pad, y: at.y };
    return [poly('body', outline, d.style.box.border, d.style.box.fill), label];
}

/**
 * Outline of an arrow from `tail` to `head`.
 *
 * @param {PixelPoint} tail - Tail.
 * @param {PixelPoint} head - Head.
 * @param {number} size - Head size.
 * @returns {PixelPoint[]} The polygon.
 */
export function arrowOutline(tail: PixelPoint, head: PixelPoint, size: number): PixelPoint[] {
    const length: number = distance(tail, head) || 1;
    const ux: number = (head.x - tail.x) / length;
    const uy: number = (head.y - tail.y) / length;
    const nx: number = -uy;
    const ny: number = ux;
    const neck: number = Math.max(length - size, 0);
    const shaft: number = size * 0.22;
    const wing: number = size * 0.55;
    const at: (along: number, across: number) => PixelPoint = (along: number, across: number): PixelPoint =>
        ({ x: tail.x + ux * along + nx * across, y: tail.y + uy * along + ny * across });
    return [at(0, shaft), at(neck, shaft), at(neck, wing), at(length, 0), at(neck, -wing), at(neck, -shaft), at(0, -shaft)];
}

/**
 * Builds arrow marker, arrow marks and flag mark primitives.
 *
 * @param {DrawingOf<'ArrowMarker' | 'ArrowMarkLeft' | 'ArrowMarkRight' | 'ArrowMarkUp' | 'ArrowMarkDown' | 'FlagMark'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildMark(d: DrawingOf<'ArrowMarker' | 'ArrowMarkLeft' | 'ArrowMarkRight' | 'ArrowMarkUp' | 'ArrowMarkDown' | 'FlagMark'>,
                   ctx: BuildContext): Primitive[] {
    const p: MarkParams = d.params;
    const head: PixelPoint = pt(ctx.points, d.type === 'ArrowMarker' ? 1 : 0);
    const s: number = Math.max(p.size, 6);
    let tail: PixelPoint = pt(ctx.points, 0);
    let textAt: PixelPoint = tail;
    let baseline: TextPrimitive['baseline'] = 'top';
    switch (d.type) {
    case 'ArrowMarkUp': tail = { x: head.x, y: head.y + s * 1.6 }; textAt = { x: tail.x, y: tail.y + 4 }; break;
    case 'ArrowMarkDown': tail = { x: head.x, y: head.y - s * 1.6 }; textAt = { x: tail.x, y: tail.y - 4 }; baseline = 'bottom'; break;
    case 'ArrowMarkLeft': tail = { x: head.x + s * 1.6, y: head.y }; textAt = { x: tail.x + 4, y: tail.y }; baseline = 'middle'; break;
    case 'ArrowMarkRight': tail = { x: head.x - s * 1.6, y: head.y }; textAt = { x: tail.x - 4, y: tail.y }; baseline = 'middle'; break;
    case 'FlagMark': {
        const top: PixelPoint = { x: head.x, y: head.y - s * 1.8 };
        const flag: PixelPoint[] = [top, { x: top.x + s * 1.2, y: top.y + s * 0.35 }, { x: top.x, y: top.y + s * 0.8 }];
        const out: Primitive[] = [line('pole', head, top, { ...d.style.outline, width: 2 }), poly('glyph', flag, d.style.outline,
                                                                                                  d.style.glyph)];
        if (p.text) {
            out.push(text('text', { x: top.x, y: top.y - 4 }, p.text, d.style.text, 'middle', 'bottom'));
        }
        return out;
    }
    default: textAt = tail; break;
    }
    const out: Primitive[] = [poly('glyph', arrowOutline(tail, head, d.type === 'ArrowMarker' ? Math.max(s, 12) : s), d.style.outline,
                                   d.style.glyph)];
    if (p.text) {
        const align: TextPrimitive['align'] = d.type === 'ArrowMarkLeft' ? 'start' : d.type === 'ArrowMarkRight' ? 'end' : 'middle';
        out.push(text('text', textAt, p.text, d.style.text, align, baseline));
    }
    return out;
}

/**
 * Default text parameters.
 *
 * @param {string} value - Initial text.
 * @returns {TextParams} The parameters.
 */
function textParams(value: string): TextParams {
    return { text: value, align: 'Start', wrap: false, sizing: 'Auto', width: 200, rotation: 0, anchor: 'TopLeft' };
}

/**
 * Default note parameters.
 *
 * @returns {NoteParams} The parameters.
 */
function noteParams(): NoteParams {
    return { title: '', text: 'Note', expanded: true };
}

/**
 * Mark style factory for a color role.
 *
 * @param {*} role - Color role.
 * @returns {*} The factory.
 */
function markFor(role: DrawingAnnotationMarkRole): (c: DrawingColors) => DrawingOf<'FlagMark'>['style'] {
    return (c: DrawingColors): DrawingOf<'FlagMark'>['style'] =>
        markStyle(c, role === 'positive' ? c.positive : role === 'negative' ? c.negative : c.stroke);
}

/**
 * Default mark parameters.
 *
 * @returns {MarkParams} The parameters.
 */
function markParams(): MarkParams {
    return { text: '', size: 14 };
}

/**
 * Drag behavior of callout parts: the body and the tip move independently, the connector moves the whole callout.
 *
 * @param {string} part - Hit part.
 * @returns {number[] | null} Anchor indexes to move, or `null` for the whole drawing.
 */
export function calloutDragAnchors(part: string): number[] | null {
    return part === 'body' || part === 'text' ? [1] : part === 'tip' ? [0] : null;
}

/** Annotation tools. */
export const ANNOTATION_TOOLS: RegisteredTool[] = [
    register({ type: 'Text', group: 'Annotations', label: 'Text', icon: ICONS.text, anchors: 1, mode: 'click',
        createParams: (): TextParams => textParams('Text'), createStyle: textStyle, build: buildText }),
    register({ type: 'AnchoredText', group: 'Annotations', label: 'Anchored Text', icon: ICONS.text, anchors: 1, mode: 'click',
        screen: true, createParams: (): TextParams => textParams('Text'), createStyle: textStyle, build: buildText }),
    register({ type: 'Note', group: 'Annotations', label: 'Note', icon: ICONS.note, anchors: 1, mode: 'click',
        createParams: noteParams, createStyle: noteStyle, build: buildNote }),
    register({ type: 'AnchoredNote', group: 'Annotations', label: 'Anchored Note', icon: ICONS.note, anchors: 1, mode: 'click',
        screen: true, createParams: noteParams, createStyle: noteStyle, build: buildNote }),
    register({ type: 'Callout', group: 'Annotations', label: 'Callout', icon: ICONS.callout, anchors: 2, mode: 'drag',
        createParams: (): CalloutParams => ({ text: 'Callout', connector: 'Straight', sizing: 'Auto', width: 160, height: 60,
            minWidth: 40, maxWidth: 240, align: 'Start', wrap: true, control: null }), createStyle: calloutStyle, build: buildCallout,
        dragAnchors: calloutDragAnchors }),
    register({ type: 'Comment', group: 'Annotations', label: 'Comment', icon: ICONS.note, anchors: 1, mode: 'click',
        createParams: (): NoteParams => ({ title: '', text: 'Comment', expanded: true }),
        createStyle: (c: DrawingColors): DrawingOf<'Comment'>['style'] => ({ ...noteStyle(c), box: box(c.surface, 0.95, c.stroke) }),
        build: buildNote }),
    register({ type: 'PriceLabel', group: 'Annotations', label: 'Price Label', icon: ICONS.price, anchors: 1, mode: 'click',
        createParams: (): PriceLabelParams => ({ text: '', format: priceFormat() }), createStyle: priceLabelStyle,
        build: buildPriceLabel }),
    register({ type: 'PriceNote', group: 'Annotations', label: 'Price Note', icon: ICONS.price, anchors: 2, mode: 'drag',
        createParams: (): PriceLabelParams => ({ text: '', format: priceFormat() }), createStyle: priceLabelStyle,
        build: buildPriceLabel }),
    register({ type: 'ArrowMarker', group: 'Annotations', label: 'Arrow Marker', icon: ICONS.arrow, anchors: 2, mode: 'drag',
        createParams: markParams, createStyle: markFor('stroke'), build: buildMark }),
    register({ type: 'ArrowMarkLeft', group: 'Annotations', label: 'Arrow Mark Left', icon: ICONS.arrow, anchors: 1, mode: 'click',
        createParams: markParams, createStyle: markFor('stroke'), build: buildMark }),
    register({ type: 'ArrowMarkRight', group: 'Annotations', label: 'Arrow Mark Right', icon: ICONS.arrow, anchors: 1, mode: 'click',
        createParams: markParams, createStyle: markFor('stroke'), build: buildMark }),
    register({ type: 'ArrowMarkUp', group: 'Annotations', label: 'Arrow Mark Up', icon: ICONS.arrow, anchors: 1, mode: 'click',
        createParams: markParams, createStyle: markFor('positive'), build: buildMark }),
    register({ type: 'ArrowMarkDown', group: 'Annotations', label: 'Arrow Mark Down', icon: ICONS.arrow, anchors: 1, mode: 'click',
        createParams: markParams, createStyle: markFor('negative'), build: buildMark }),
    register({ type: 'FlagMark', group: 'Annotations', label: 'Flag Mark', icon: ICONS.flag, anchors: 1, mode: 'click',
        createParams: markParams, createStyle: markFor('negative'), build: buildMark })
];

