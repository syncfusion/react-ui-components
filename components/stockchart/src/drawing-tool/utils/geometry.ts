import type { DragTarget, DrawingSelectionType } from '../base/enum';
import type { StockChartDrawing, StockChartDrawingPoint, DrawingRect, DrawingScale } from '../base/interfaces';

/** A point in overlay pixels. */
export interface PixelPoint {
    x: number;
    y: number;
}

/** Pixel geometry of a drawing. */
export interface DrawingGeometry {
    /** Anchor 1 in pixels. */
    p1: PixelPoint;
    /** Anchor 2 in pixels. */
    p2: PixelPoint;
    /** Rendered line segment for line-like drawings (extended for rays, full width / height for H/V lines). */
    line: { from: PixelPoint; to: PixelPoint } | null;
    /** Normalized box for rectangles and ellipses. */
    box: DrawingRect | null;
}

/** Resize handle of a selected drawing. */
export interface DrawingHandle {
    target: DragTarget;
    x: number;
    y: number;
}

/** Hit tolerance in pixels. */
export const HIT_TOLERANCE: number = 6;

/**
 * Clamps a point to a rectangle.
 *
 * @param {PixelPoint} point - Point to clamp.
 * @param {DrawingRect} rect - Bounds.
 * @returns {PixelPoint} The clamped point.
 */
export function clampToRect(point: PixelPoint, rect: DrawingRect): PixelPoint {
    return {
        x: Math.min(Math.max(point.x, rect.x), rect.x + rect.width),
        y: Math.min(Math.max(point.y, rect.y), rect.y + rect.height)
    };
}

/**
 * Tells whether a point lies inside a rectangle.
 *
 * @param {PixelPoint} point - Point.
 * @param {DrawingRect} rect - Rectangle.
 * @returns {boolean} `true` when inside (inclusive).
 */
export function isInside(point: PixelPoint, rect: DrawingRect): boolean {
    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}

/**
 * Extends a ray that starts at `from` and passes through `through` to the edge of `rect`.
 *
 * @param {PixelPoint} from - Origin of the ray.
 * @param {PixelPoint} through - Second point that defines the direction.
 * @param {DrawingRect} rect - Bounds to extend to.
 * @returns {PixelPoint} The end of the ray on the bounds (or `through` for a zero-length ray).
 */
export function extendRay(from: PixelPoint, through: PixelPoint, rect: DrawingRect): PixelPoint {
    const dx: number = through.x - from.x;
    const dy: number = through.y - from.y;
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) {
        return through;
    }
    let t: number = Number.POSITIVE_INFINITY;
    if (dx > 0) { t = Math.min(t, (rect.x + rect.width - from.x) / dx); }
    if (dx < 0) { t = Math.min(t, (rect.x - from.x) / dx); }
    if (dy > 0) { t = Math.min(t, (rect.y + rect.height - from.y) / dy); }
    if (dy < 0) { t = Math.min(t, (rect.y - from.y) / dy); }
    if (!isFinite(t) || t < 1) {
        // Origin outside the plot or already past the edge: draw at least to the second anchor.
        t = Math.max(1, isFinite(t) ? t : 1);
    }
    return { x: from.x + dx * t, y: from.y + dy * t };
}

/**
 * Computes the pixel geometry of a drawing with the given scale.
 *
 * @param {StockChartDrawing} drawing - Drawing in data coordinates.
 * @param {DrawingScale} scale - Coordinate conversion.
 * @returns {DrawingGeometry} Pixel geometry.
 */
export function getGeometry(drawing: StockChartDrawing, scale: DrawingScale): DrawingGeometry {
    const plot: DrawingRect = scale.plot;
    const first: StockChartDrawingPoint = drawing.anchors[0] ?? { x: 0, y: 0 };
    const second: StockChartDrawingPoint = drawing.anchors[1] ?? first;
    const p1: PixelPoint = { x: scale.toPixelX(first.x), y: scale.toPixelY(first.y) };
    const p2: PixelPoint = { x: scale.toPixelX(second.x), y: scale.toPixelY(second.y) };
    switch (drawing.type) {
    case 'TrendLine':
        return { p1, p2, line: { from: p1, to: p2 }, box: null };
    case 'Ray':
        return { p1, p2, line: { from: p1, to: extendRay(p1, p2, plot) }, box: null };
    case 'HorizontalLine':
        return { p1, p2: p1, line: { from: { x: plot.x, y: p1.y }, to: { x: plot.x + plot.width, y: p1.y } }, box: null };
    case 'VerticalLine':
        return { p1, p2: p1, line: { from: { x: p1.x, y: plot.y }, to: { x: p1.x, y: plot.y + plot.height } }, box: null };
    case 'Rectangle':
    case 'Ellipse':
        return {
            p1, p2, line: null,
            box: { x: Math.min(p1.x, p2.x), y: Math.min(p1.y, p2.y), width: Math.abs(p2.x - p1.x), height: Math.abs(p2.y - p1.y) }
        };
    default:
        return { p1, p2: p1, line: null, box: null };
    }
}

/**
 * Resize handles of a drawing (none for single-point drawings, which are only moved).
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {DrawingGeometry} geometry - Its pixel geometry.
 * @returns {DrawingHandle[]} Handles.
 */
export function getHandles(drawing: StockChartDrawing, geometry: DrawingGeometry): DrawingHandle[] {
    const { p1, p2 } = geometry;
    switch (drawing.type) {
    case 'TrendLine':
    case 'Ray':
        return [{ target: 'start', x: p1.x, y: p1.y }, { target: 'end', x: p2.x, y: p2.y }];
    case 'Rectangle':
    case 'Ellipse':
        return [
            { target: 'start', x: p1.x, y: p1.y },
            { target: 'end', x: p2.x, y: p2.y },
            { target: 'startX-endY', x: p1.x, y: p2.y },
            { target: 'endX-startY', x: p2.x, y: p1.y }
        ];
    default:
        return [];
    }
}

/**
 * Distance from a point to a segment.
 *
 * @param {PixelPoint} p - Point.
 * @param {PixelPoint} a - Segment start.
 * @param {PixelPoint} b - Segment end.
 * @returns {number} Distance in pixels.
 */
export function distanceToSegment(p: PixelPoint, a: PixelPoint, b: PixelPoint): number {
    const dx: number = b.x - a.x;
    const dy: number = b.y - a.y;
    const lengthSq: number = dx * dx + dy * dy;
    let t: number = lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    const cx: number = a.x + t * dx;
    const cy: number = a.y + t * dy;
    return Math.hypot(p.x - cx, p.y - cy);
}

/**
 * Moves a drawing by a pixel offset. The offset is applied in pixel space and converted back to data values,
 * so movement is visually exact on logarithmic and percentage scales.
 *
 * @param {StockChartDrawing} origin - Drawing at the start of the drag.
 * @param {DragTarget} target - Dragged part.
 * @param {number} dx - Horizontal pixel offset.
 * @param {number} dy - Vertical pixel offset.
 * @param {DrawingScale} scale - Coordinate conversion.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function applyDrag(origin: StockChartDrawing, target: DragTarget, dx: number, dy: number, scale: DrawingScale): StockChartDrawing {
    const moveX: (value: number) => number = (value: number): number => scale.toValueX(scale.toPixelX(value) + dx);
    const moveY: (value: number) => number = (value: number): number => scale.toValueY(scale.toPixelY(value) + dy);
    const anchors: StockChartDrawingPoint[] = origin.anchors.map((point: StockChartDrawingPoint, index: number): StockChartDrawingPoint => {
        const movePoint: boolean = target === 'body' || (target === 'start' && index === 0) || (target === 'end' && index === 1);
        const moveXOnly: boolean = (target === 'startX-endY' && index === 0) || (target === 'endX-startY' && index === 1);
        const moveYOnly: boolean = (target === 'startX-endY' && index === 1) || (target === 'endX-startY' && index === 0);
        return {
            x: movePoint || moveXOnly ? moveX(point.x) : point.x,
            y: movePoint || moveYOnly ? moveY(point.y) : point.y
        };
    });
    return { ...origin, anchors };
}

/**
 * Tells whether a drawing has valid, finite geometry.
 *
 * @param {StockChartDrawing} drawing - Drawing to check.
 * @returns {boolean} `true` when all anchors are finite numbers.
 */
export function isValidDrawing(drawing: StockChartDrawing): boolean {
    return drawing.anchors.length > 0 &&
        drawing.anchors.every((anchor: StockChartDrawingPoint): boolean => isFinite(anchor.x) && isFinite(anchor.y));
}

/**
 * Human readable name of a drawing type.
 *
 * @param {DrawingType} type - Drawing type.
 * @returns {string} Display name.
 */
export function drawingTypeName(type: DrawingSelectionType): string {
    switch (type) {
    case 'TrendLine': return 'Trend line';
    case 'Ray': return 'Ray';
    case 'HorizontalLine': return 'Horizontal line';
    case 'VerticalLine': return 'Vertical line';
    case 'Rectangle': return 'Rectangle';
    case 'Ellipse': return 'Ellipse';
    case 'Text': return 'Text annotation';
    default: return 'Select';
    }
}
