import type {
    StockChartDrawing, DrawingColors, DrawingFormatter, DrawingPane, StockChartDrawingPoint, DrawingRect
} from '../base/interfaces';
import { rectsIntersect, type PixelPoint } from './geometry';
import { byZIndex } from './model';
import { hitPrimitive, primitivesBounds, type Primitive } from './primitives';
import { getTool } from './registry';
import type { RegisteredTool } from './tool';

/** A drawing resolved to pixels. */
export interface DrawingLayout {
    drawing: StockChartDrawing;
    tool: RegisteredTool;
    pane: DrawingPane;
    points: PixelPoint[];
    primitives: Primitive[];
    bounds: DrawingRect;
}

/** Result of a hit test. */
export interface DrawingHit {
    layout: DrawingLayout;
    part: string;
}

/**
 * Converts an anchor to overlay pixels.
 *
 * @param {StockChartDrawingPoint} p - Anchor.
 * @param {DrawingPane} pane - Pane.
 * @param {boolean} screen - The anchor stores plot fractions.
 * @returns {PixelPoint} The pixel point.
 */
export function anchorToPixel(p: StockChartDrawingPoint, pane: DrawingPane, screen: boolean): PixelPoint {
    const plot: DrawingRect = pane.scale.plot;
    return screen ? { x: plot.x + p.x * plot.width, y: plot.y + p.y * plot.height } :
        { x: pane.scale.toPixelX(p.x), y: pane.scale.toPixelY(p.y) };
}

/**
 * Converts overlay pixels to an anchor.
 *
 * @param {PixelPoint} p - Pixel point.
 * @param {DrawingPane} pane - Pane.
 * @param {boolean} screen - Store plot fractions.
 * @returns {StockChartDrawingPoint} The anchor.
 */
export function pixelToAnchor(p: PixelPoint, pane: DrawingPane, screen: boolean): StockChartDrawingPoint {
    const plot: DrawingRect = pane.scale.plot;
    return screen ? { x: plot.width ? (p.x - plot.x) / plot.width : 0, y: plot.height ? (p.y - plot.y) / plot.height : 0 } :
        { x: pane.scale.toValueX(p.x), y: pane.scale.toValueY(p.y) };
}

/**
 * Pane of a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {DrawingPane[]} panes - Panes.
 * @returns {DrawingPane | undefined} The pane, if available.
 */
export function paneOf(drawing: StockChartDrawing, panes: DrawingPane[]): DrawingPane | undefined {
    return panes.find((p: DrawingPane): boolean => p.id === drawing.paneId);
}

/**
 * Resolves a drawing to pixels and primitives.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {DrawingPane[]} panes - Panes.
 * @param {DrawingFormatter} formatter - Formatter.
 * @param {DrawingColors} colors - Theme colors.
 * @returns {DrawingLayout | null} The layout, or `null` when the pane is not available.
 */
export function layoutDrawing(drawing: StockChartDrawing, panes: DrawingPane[], formatter: DrawingFormatter, colors: DrawingColors):
DrawingLayout | null {
    const pane: DrawingPane | undefined = paneOf(drawing, panes);
    if (!pane || !drawing.anchors.length) {
        return null;
    }
    const tool: RegisteredTool = getTool(drawing.type);
    const points: PixelPoint[] = drawing.anchors.map((p: StockChartDrawingPoint): PixelPoint => anchorToPixel(p, pane, tool.screen));
    if (points.some((p: PixelPoint): boolean => !isFinite(p.x) || !isFinite(p.y))) {
        return null;
    }
    const primitives: Primitive[] = tool.build(drawing, { points, plot: pane.scale.plot, scale: pane.scale, bars: pane.bars, formatter,
        colors });
    return { drawing, tool, pane, points, primitives, bounds: primitivesBounds(primitives) };
}

/**
 * Lays out visible drawings in paint order.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {DrawingPane[]} panes - Panes.
 * @param {DrawingFormatter} formatter - Formatter.
 * @param {DrawingColors} colors - Theme colors.
 * @returns {DrawingLayout[]} Layouts (bottom first).
 */
export function layoutDrawings(drawings: StockChartDrawing[], panes: DrawingPane[], formatter: DrawingFormatter, colors: DrawingColors):
DrawingLayout[] {
    return byZIndex(drawings).filter((d: StockChartDrawing): boolean => d.visible).map((d: StockChartDrawing): DrawingLayout | null =>
        layoutDrawing(d, panes, formatter, colors)).filter((l: DrawingLayout | null): l is DrawingLayout => !!l);
}

/**
 * Finds the topmost drawing under a point.
 *
 * @param {DrawingLayout[]} layouts - Layouts in paint order.
 * @param {PixelPoint} point - Point.
 * @param {number} tolerance - Tolerance in pixels.
 * @returns {DrawingHit | null} The hit.
 */
export function hitTest(layouts: DrawingLayout[], point: PixelPoint, tolerance: number): DrawingHit | null {
    for (let i: number = layouts.length - 1; i >= 0; i--) {
        const layout: DrawingLayout = layouts.slice(i, i + 1)[0] as DrawingLayout;
        for (let j: number = layout.primitives.length - 1; j >= 0; j--) {
            const primitive: Primitive = layout.primitives.slice(j, j + 1)[0] as Primitive;
            if (hitPrimitive(point, primitive, tolerance)) {
                return { layout, part: primitive.part };
            }
        }
    }
    return null;
}

/**
 * Drawings whose bounds intersect a rectangle.
 *
 * @param {DrawingLayout[]} layouts - Layouts.
 * @param {DrawingRect} rect - Selection rectangle.
 * @returns {string[]} Ids of the drawings.
 */
export function marqueeSelect(layouts: DrawingLayout[], rect: DrawingRect): string[] {
    return layouts.filter((l: DrawingLayout): boolean => rectsIntersect(l.bounds, rect)).map((l: DrawingLayout): string => l.drawing.id);
}

/**
 * Anchor handles shown for a selected drawing (freehand strokes are moved as a whole).
 *
 * @param {DrawingLayout} layout - Layout.
 * @returns {PixelPoint[]} Handle positions, by anchor index.
 */
export function handlesOf(layout: DrawingLayout): PixelPoint[] {
    return layout.tool.mode === 'freehand' ? [] : layout.points;
}

/**
 * Moves anchors of a drawing by a pixel offset (computed in pixels, so log scales and screen anchors move naturally).
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {DrawingPane} pane - Pane.
 * @param {number} dx - Horizontal offset.
 * @param {number} dy - Vertical offset.
 * @param {number[] | null} [indexes] - Anchors to move (all when `null`).
 * @returns {StockChartDrawing} The moved drawing.
 */
export function translateDrawing(
    drawing: StockChartDrawing,
    pane: DrawingPane,
    dx: number,
    dy: number,
    indexes: number[] | null = null
): StockChartDrawing {
    const screen: boolean = getTool(drawing.type).screen;
    const anchors: StockChartDrawingPoint[] = drawing.anchors.map((p: StockChartDrawingPoint, i: number): StockChartDrawingPoint => {
        if (indexes && indexes.indexOf(i) < 0) {
            return p;
        }
        const px: PixelPoint = anchorToPixel(p, pane, screen);
        return pixelToAnchor({ x: px.x + dx, y: px.y + dy }, pane, screen);
    });
    return { ...drawing, anchors };
}

/**
 * Moves one anchor of a drawing to a position and applies the tool constraints.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {number} index - Anchor index.
 * @param {StockChartDrawingPoint} value - New anchor value.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function moveAnchor(drawing: StockChartDrawing, index: number, value: StockChartDrawingPoint): StockChartDrawing {
    const tool: RegisteredTool = getTool(drawing.type);
    const anchors: StockChartDrawingPoint[] = drawing.anchors.map(
        (p: StockChartDrawingPoint, i: number): StockChartDrawingPoint => (i === index ? value : p));
    return { ...drawing, anchors: tool.constrain(anchors, index) };
}
