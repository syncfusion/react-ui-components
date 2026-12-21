import type { DrawingRect } from '../base/interfaces';

/** A point in overlay pixels. */
export interface PixelPoint {
    x: number;
    y: number;
}

/** A segment in overlay pixels. */
export interface Segment {
    from: PixelPoint;
    to: PixelPoint;
}

/** Default hit tolerance in pixels. */
export const HIT_TOLERANCE: number = 6;

/**
 * Clamps a number to a range.
 *
 * @param {number} value - Value.
 * @param {number} min - Lower bound.
 * @param {number} max - Upper bound.
 * @returns {number} The clamped value.
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * Euclidean distance between two points.
 *
 * @param {PixelPoint} a - First point.
 * @param {PixelPoint} b - Second point.
 * @returns {number} The distance.
 */
export function distance(a: PixelPoint, b: PixelPoint): number {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Linear interpolation between two points.
 *
 * @param {PixelPoint} a - Start.
 * @param {PixelPoint} b - End.
 * @param {number} t - Ratio (0 = a, 1 = b).
 * @returns {PixelPoint} The interpolated point.
 */
export function lerp(a: PixelPoint, b: PixelPoint, t: number): PixelPoint {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Midpoint of two points.
 *
 * @param {PixelPoint} a - First point.
 * @param {PixelPoint} b - Second point.
 * @returns {PixelPoint} The midpoint.
 */
export function midpoint(a: PixelPoint, b: PixelPoint): PixelPoint {
    return lerp(a, b, 0.5);
}

/**
 * Adds an offset to a point.
 *
 * @param {PixelPoint} p - Point.
 * @param {number} dx - Horizontal offset.
 * @param {number} dy - Vertical offset.
 * @returns {PixelPoint} The moved point.
 */
export function offset(p: PixelPoint, dx: number, dy: number): PixelPoint {
    return { x: p.x + dx, y: p.y + dy };
}

/**
 * Distance from a point to a segment.
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint} a - Segment start.
 * @param {PixelPoint} b - Segment end.
 * @returns {number} The shortest distance.
 */
export function distanceToSegment(p: PixelPoint, a: PixelPoint, b: PixelPoint): number {
    const dx: number = b.x - a.x;
    const dy: number = b.y - a.y;
    const lengthSq: number = dx * dx + dy * dy;
    if (lengthSq === 0) {
        return distance(p, a);
    }
    const t: number = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq, 0, 1);
    return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/**
 * Angle of the vector a→b in degrees, counter-clockwise from the positive X axis (screen Y points down).
 *
 * @param {PixelPoint} a - Start.
 * @param {PixelPoint} b - End.
 * @returns {number} The angle in degrees in (-180, 180].
 */
export function angleDegrees(a: PixelPoint, b: PixelPoint): number {
    const value: number = Math.atan2(a.y - b.y, b.x - a.x) * 180 / Math.PI;
    return value === -180 ? 180 : value;
}

/**
 * Normalized rectangle spanned by two corners.
 *
 * @param {PixelPoint} a - First corner.
 * @param {PixelPoint} b - Opposite corner.
 * @returns {DrawingRect} The rectangle.
 */
export function rectFromPoints(a: PixelPoint, b: PixelPoint): DrawingRect {
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
}

/**
 * Tells whether a point lies inside a rectangle (inclusive).
 *
 * @param {PixelPoint} p - Point.
 * @param {DrawingRect} rect - Rectangle.
 * @param {number} [margin] - Extra margin around the rectangle.
 * @returns {boolean} `true` when inside.
 */
export function isInside(p: PixelPoint, rect: DrawingRect, margin: number = 0): boolean {
    return p.x >= rect.x - margin && p.x <= rect.x + rect.width + margin && p.y >= rect.y - margin && p.y <= rect.y + rect.height + margin;
}

/**
 * Tells whether two rectangles intersect.
 *
 * @param {DrawingRect} a - First rectangle.
 * @param {DrawingRect} b - Second rectangle.
 * @returns {boolean} `true` when they overlap.
 */
export function rectsIntersect(a: DrawingRect, b: DrawingRect): boolean {
    return a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;
}

/**
 * Tells whether a point lies inside a polygon (even-odd rule).
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint[]} polygon - Polygon vertices.
 * @returns {boolean} `true` when inside.
 */
export function pointInPolygon(p: PixelPoint, polygon: PixelPoint[]): boolean {
    let inside: boolean = false;
    let previous: PixelPoint | undefined = polygon[polygon.length - 1];
    for (const current of polygon) {
        if (previous && (current.y > p.y) !== (previous.y > p.y) &&
            p.x < (previous.x - current.x) * (p.y - current.y) / (previous.y - current.y) + current.x) {
            inside = !inside;
        }
        previous = current;
    }
    return inside;
}

/**
 * Parametric range of the infinite line through a→b inside a rectangle (Liang-Barsky clipping).
 *
 * @param {PixelPoint} a - First point of the line (t = 0).
 * @param {PixelPoint} b - Second point of the line (t = 1).
 * @param {DrawingRect} rect - Clip rectangle.
 * @returns {[number, number] | null} The entering and leaving parameters, or `null` when the line misses the rectangle.
 */
export function lineRange(a: PixelPoint, b: PixelPoint, rect: DrawingRect): [number, number] | null {
    const dx: number = b.x - a.x;
    const dy: number = b.y - a.y;
    let t0: number = Number.NEGATIVE_INFINITY;
    let t1: number = Number.POSITIVE_INFINITY;
    const checks: [number, number][] = [
        [-dx, a.x - rect.x], [dx, rect.x + rect.width - a.x], [-dy, a.y - rect.y], [dy, rect.y + rect.height - a.y]
    ];
    for (const [p, q] of checks) {
        if (p === 0) {
            if (q < 0) {
                return null;
            }
        } else {
            const r: number = q / p;
            if (p < 0) {
                t0 = Math.max(t0, r);
            } else {
                t1 = Math.min(t1, r);
            }
        }
    }
    return t0 <= t1 && isFinite(t0) && isFinite(t1) ? [t0, t1] : null;
}

/**
 * Segment of the line a→b, optionally extended beyond either anchor to the rectangle edges.
 *
 * @param {PixelPoint} a - First anchor.
 * @param {PixelPoint} b - Second anchor.
 * @param {DrawingRect} rect - Bounds the extension stops at.
 * @param {boolean} extendStart - Extends beyond `a`.
 * @param {boolean} extendEnd - Extends beyond `b`.
 * @returns {Segment} The rendered segment.
 */
export function extendSegment(a: PixelPoint, b: PixelPoint, rect: DrawingRect, extendStart: boolean, extendEnd: boolean): Segment {
    if (!extendStart && !extendEnd || distance(a, b) < 1e-9) {
        return { from: a, to: b };
    }
    const range: [number, number] | null = lineRange(a, b, rect);
    if (!range) {
        return { from: a, to: b };
    }
    const start: number = extendStart ? Math.min(range[0], 0) : 0;
    const end: number = extendEnd ? Math.max(range[1], 1) : 1;
    return { from: lerp(a, b, start), to: lerp(a, b, end) };
}

/**
 * Rotates a point around a center.
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint} center - Rotation center.
 * @param {number} degrees - Clockwise rotation in screen space.
 * @returns {PixelPoint} The rotated point.
 */
export function rotate(p: PixelPoint, center: PixelPoint, degrees: number): PixelPoint {
    const r: number = degrees * Math.PI / 180;
    const cos: number = Math.cos(r);
    const sin: number = Math.sin(r);
    const dx: number = p.x - center.x;
    const dy: number = p.y - center.y;
    return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

/**
 * Samples a quadratic Bezier curve.
 *
 * @param {PixelPoint} a - Start.
 * @param {PixelPoint} control - Control point.
 * @param {PixelPoint} b - End.
 * @param {number} [steps] - Number of segments.
 * @returns {PixelPoint[]} The sampled points.
 */
export function quadratic(a: PixelPoint, control: PixelPoint, b: PixelPoint, steps: number = 24): PixelPoint[] {
    const points: PixelPoint[] = [];
    for (let i: number = 0; i <= steps; i++) {
        const t: number = i / steps;
        const u: number = 1 - t;
        points.push({ x: u * u * a.x + 2 * u * t * control.x + t * t * b.x, y: u * u * a.y + 2 * u * t * control.y + t * t * b.y });
    }
    return points;
}

/**
 * Samples an ellipse or an elliptic arc.
 *
 * @param {PixelPoint} center - Center.
 * @param {number} rx - Horizontal radius.
 * @param {number} ry - Vertical radius.
 * @param {number} [start] - Start angle in radians.
 * @param {number} [end] - End angle in radians.
 * @param {number} [steps] - Number of segments.
 * @returns {PixelPoint[]} The sampled points.
 */
export function ellipsePoints(center: PixelPoint, rx: number, ry: number, start: number = 0, end: number = Math.PI * 2,
                              steps: number = 48): PixelPoint[] {
    const points: PixelPoint[] = [];
    for (let i: number = 0; i <= steps; i++) {
        const angle: number = start + (end - start) * i / steps;
        points.push({ x: center.x + rx * Math.cos(angle), y: center.y - ry * Math.sin(angle) });
    }
    return points;
}

/**
 * Center of the circle through three points (`null` when collinear).
 *
 * @param {PixelPoint} a - First point.
 * @param {PixelPoint} b - Second point.
 * @param {PixelPoint} c - Third point.
 * @returns {PixelPoint | null} The circumcenter.
 */
export function circumcenter(a: PixelPoint, b: PixelPoint, c: PixelPoint): PixelPoint | null {
    const d: number = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) {
        return null;
    }
    const a2: number = a.x * a.x + a.y * a.y;
    const b2: number = b.x * b.x + b.y * b.y;
    const c2: number = c.x * c.x + c.y * c.y;
    return {
        x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
        y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    };
}

/**
 * Samples the circular arc that starts at `a`, passes through `b` and ends at `c` (a straight polyline when collinear).
 *
 * @param {PixelPoint} a - Start.
 * @param {PixelPoint} b - Point on the arc.
 * @param {PixelPoint} c - End.
 * @returns {PixelPoint[]} The sampled points.
 */
export function arcThrough(a: PixelPoint, b: PixelPoint, c: PixelPoint): PixelPoint[] {
    const center: PixelPoint | null = circumcenter(a, b, c);
    if (!center) {
        return [a, b, c];
    }
    const radius: number = distance(center, a);
    const angleOf: (p: PixelPoint) => number = (p: PixelPoint): number => Math.atan2(center.y - p.y, p.x - center.x);
    const start: number = angleOf(a);
    let end: number = angleOf(c);
    let through: number = angleOf(b);
    const full: number = Math.PI * 2;
    while (end < start) { end += full; }
    while (through < start) { through += full; }
    if (through > end) {
        end -= full;
    }
    return ellipsePoints(center, radius, radius, start, end);
}

/**
 * Bounding rectangle of points.
 *
 * @param {PixelPoint[]} points - Points.
 * @returns {DrawingRect} The bounds (empty at the origin for no points).
 */
export function boundsOf(points: PixelPoint[]): DrawingRect {
    if (!points.length) {
        return { x: 0, y: 0, width: 0, height: 0 };
    }
    const xs: number[] = points.map((p: PixelPoint): number => p.x);
    const ys: number[] = points.map((p: PixelPoint): number => p.y);
    const x: number = Math.min(...xs);
    const y: number = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/**
 * Projects a point onto the infinite line a→b and returns the parameter.
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint} a - Line start.
 * @param {PixelPoint} b - Line end.
 * @returns {number} The parameter t (0 = a, 1 = b).
 */
export function projectParameter(p: PixelPoint, a: PixelPoint, b: PixelPoint): number {
    const dx: number = b.x - a.x;
    const dy: number = b.y - a.y;
    const lengthSq: number = dx * dx + dy * dy;
    return lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
}
