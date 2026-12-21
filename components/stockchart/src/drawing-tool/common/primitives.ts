import type { DrawingPrimitiveTextAlign, DrawingPrimitiveTextBaseline } from '../base/enum';
import type { DrawingBox, DrawingFill, DrawingFont, DrawingRect, DrawingStroke } from '../base/interfaces';
import { boundsOf, distance, distanceToSegment, isInside, pointInPolygon, rotate, type PixelPoint } from './geometry';

/**
 * Visual primitives produced by the tool definitions. A tool describes its geometry as primitives; rendering, hit
 * testing, bounds and export are implemented once for all tools on top of them.
 */
export type Primitive = LinePrimitive | PolyPrimitive | EllipsePrimitive | TextPrimitive;

/** Members shared by all primitives. */
export interface PrimitiveBase {
    /** Visual part name, used as a CSS class suffix (for example `level`, `body`, `tip`). */
    part: string;
    /** `false` excludes the primitive from hit testing. */
    hit?: boolean;
}

/** A straight segment. */
export interface LinePrimitive extends PrimitiveBase {
    kind: 'line';
    from: PixelPoint;
    to: PixelPoint;
    stroke: DrawingStroke;
    arrowStart?: boolean;
    arrowEnd?: boolean;
}

/** A polyline or polygon. */
export interface PolyPrimitive extends PrimitiveBase {
    kind: 'poly';
    points: PixelPoint[];
    closed: boolean;
    stroke: DrawingStroke | null;
    fill: DrawingFill | null;
    arrowStart?: boolean;
    arrowEnd?: boolean;
}

/** An ellipse (or circle). */
export interface EllipsePrimitive extends PrimitiveBase {
    kind: 'ellipse';
    center: PixelPoint;
    rx: number;
    ry: number;
    rotation: number;
    stroke: DrawingStroke | null;
    fill: DrawingFill | null;
}

/** A text block with an optional background box. */
export interface TextPrimitive extends PrimitiveBase {
    kind: 'text';
    at: PixelPoint;
    text: string;
    font: DrawingFont;
    align: DrawingPrimitiveTextAlign;
    baseline: DrawingPrimitiveTextBaseline;
    box: DrawingBox | null;
    rotation: number;
    /** Wrapping width in pixels (0 = no wrapping). */
    wrapWidth: number;
}

/** Line height factor of text blocks. */
export const LINE_HEIGHT: number = 1.3;

/**
 * Estimated width of a text line in pixels (average glyph width model, independent of font loading).
 *
 * @param {string} text - Text.
 * @param {DrawingFont} font - Font.
 * @returns {number} The width.
 */
export function measureText(text: string, font: DrawingFont): number {
    let units: number = 0;
    for (const ch of text) {
        units += ch.codePointAt(0) as number > 0x2e80 ? 1 : /[ilj.,:;'!|]/.test(ch) ? 0.3 : /[mwMW]/.test(ch) ? 0.85 : 0.58;
    }
    return units * font.size * (font.bold ? 1.06 : 1);
}

/**
 * Splits text into display lines, wrapping words to a width.
 *
 * @param {string} text - Text (may contain line breaks).
 * @param {DrawingFont} font - Font.
 * @param {number} wrapWidth - Maximum width (0 = only explicit breaks).
 * @returns {string[]} The lines.
 */
export function wrapText(text: string, font: DrawingFont, wrapWidth: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
        if (wrapWidth <= 0) {
            lines.push(paragraph);
            continue;
        }
        let line: string = '';
        for (const word of paragraph.split(' ')) {
            const candidate: string = line ? line + ' ' + word : word;
            if (line && measureText(candidate, font) > wrapWidth) {
                lines.push(line);
                line = word;
            } else {
                line = candidate;
            }
        }
        lines.push(line);
    }
    return lines;
}

/**
 * Rectangle occupied by a text primitive including its box padding (before rotation).
 *
 * @param {TextPrimitive} text - Text primitive.
 * @returns {DrawingRect} The rectangle.
 */
export function textRect(text: TextPrimitive): DrawingRect {
    const lines: string[] = wrapText(text.text, text.font, text.wrapWidth);
    const contentWidth: number = text.wrapWidth > 0 ? text.wrapWidth :
        Math.max(0, ...lines.map((line: string): number => measureText(line, text.font)));
    const pad: number = text.box ? text.box.padding : 0;
    const width: number = contentWidth + pad * 2;
    const height: number = lines.length * text.font.size * LINE_HEIGHT + pad * 2;
    const x: number = text.align === 'start' ? text.at.x : text.align === 'middle' ? text.at.x - width / 2 : text.at.x - width;
    const y: number = text.baseline === 'top' ? text.at.y : text.baseline === 'middle' ? text.at.y - height / 2 : text.at.y - height;
    return { x, y, width, height };
}

/**
 * Corner points of a primitive's outline, used for bounds and marquee selection.
 *
 * @param {Primitive} primitive - Primitive.
 * @returns {PixelPoint[]} Outline points.
 */
export function outlineOf(primitive: Primitive): PixelPoint[] {
    switch (primitive.kind) {
    case 'line':
        return [primitive.from, primitive.to];
    case 'poly':
        return primitive.points;
    case 'ellipse': {
        const r: number = Math.max(primitive.rx, primitive.ry);
        return [
            { x: primitive.center.x - r, y: primitive.center.y - r }, { x: primitive.center.x + r, y: primitive.center.y + r }
        ];
    }
    default: {
        const rect: DrawingRect = textRect(primitive);
        return [{ x: rect.x, y: rect.y }, { x: rect.x + rect.width, y: rect.y + rect.height }]
            .map((p: PixelPoint): PixelPoint => rotate(p, primitive.at, primitive.rotation));
    }
    }
}

/**
 * Bounding rectangle of primitives.
 *
 * @param {Primitive[]} primitives - Primitives.
 * @returns {DrawingRect} The bounds.
 */
export function primitivesBounds(primitives: Primitive[]): DrawingRect {
    return boundsOf(primitives.flatMap(outlineOf));
}

/**
 * Tests whether a point is within `tolerance` of a polyline.
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint[]} points - Polyline.
 * @param {boolean} closed - Includes the closing segment.
 * @param {number} tolerance - Distance tolerance.
 * @returns {boolean} `true` on a hit.
 */
function nearPolyline(p: PixelPoint, points: PixelPoint[], closed: boolean, tolerance: number): boolean {
    for (let i: number = 1; i < points.length; i++) {
        if (distanceToSegment(p, points[i - 1] as PixelPoint, points.slice(i, i + 1)[0] as PixelPoint) <= tolerance) {
            return true;
        }
    }
    const first: PixelPoint | undefined = points[0];
    const last: PixelPoint | undefined = points[points.length - 1];
    return closed && !!first && !!last && distanceToSegment(p, last, first) <= tolerance;
}

/**
 * Hit test of an ellipse primitive.
 *
 * @param {PixelPoint} p - Point.
 * @param {EllipsePrimitive} e - Ellipse.
 * @param {number} tolerance - Distance tolerance.
 * @returns {boolean} `true` on a hit.
 */
function hitEllipse(p: PixelPoint, e: EllipsePrimitive, tolerance: number): boolean {
    const local: PixelPoint = rotate(p, e.center, -e.rotation);
    const rx: number = Math.max(e.rx, 1e-6);
    const ry: number = Math.max(e.ry, 1e-6);
    const dx: number = (local.x - e.center.x) / rx;
    const dy: number = (local.y - e.center.y) / ry;
    const normalized: number = Math.sqrt(dx * dx + dy * dy);
    if (e.fill && e.fill.opacity > 0 && normalized <= 1) {
        return true;
    }
    return Math.abs(normalized - 1) * Math.min(rx, ry) <= tolerance || distance(local, e.center) <= tolerance && rx < tolerance;
}

/**
 * Tests whether a point hits a primitive.
 *
 * @param {PixelPoint} p - Point in overlay pixels.
 * @param {Primitive} primitive - Primitive.
 * @param {number} tolerance - Distance tolerance in pixels.
 * @returns {boolean} `true` on a hit.
 */
export function hitPrimitive(p: PixelPoint, primitive: Primitive, tolerance: number): boolean {
    if (primitive.hit === false) {
        return false;
    }
    switch (primitive.kind) {
    case 'line':
        return distanceToSegment(p, primitive.from, primitive.to) <= tolerance + primitive.stroke.width / 2;
    case 'poly': {
        const width: number = primitive.stroke ? primitive.stroke.width / 2 : 0;
        if (primitive.closed && primitive.fill && primitive.fill.opacity > 0 && pointInPolygon(p, primitive.points)) {
            return true;
        }
        return nearPolyline(p, primitive.points, primitive.closed, tolerance + width);
    }
    case 'ellipse':
        return hitEllipse(p, primitive, tolerance);
    default:
        return isInside(rotate(p, primitive.at, -primitive.rotation), textRect(primitive), 2);
    }
}

/**
 * Tests whether a point hits any primitive of a list.
 *
 * @param {PixelPoint} p - Point.
 * @param {Primitive[]} primitives - Primitives.
 * @param {number} tolerance - Distance tolerance.
 * @returns {boolean} `true` on a hit.
 */
export function hitPrimitives(p: PixelPoint, primitives: Primitive[], tolerance: number): boolean {
    return primitives.some((primitive: Primitive): boolean => hitPrimitive(p, primitive, tolerance));
}
