import type { DrawingGroup, DrawingType } from '../base/enum';
import type {
    StockChartDrawing, DrawingBar, DrawingColors, DrawingFormatter, DrawingOf, DrawingParamsMap,
    StockChartDrawingPoint, DrawingRect, DrawingScale,
    DrawingStyleMap
} from '../base/interfaces';
import type { PixelPoint } from './geometry';
import type { Primitive } from './primitives';

/**
 * How a tool is created: `drag` (press, drag, release — or two clicks), `click` (one click per anchor), `freehand`
 * (press and draw) or `multi` (click anchors, finish with double click or Enter).
 */
export type CreationMode = 'drag' | 'click' | 'freehand' | 'multi';

/** Everything a tool needs to turn a drawing into primitives. */
export interface BuildContext {
    /** Anchors converted to overlay pixels. */
    points: PixelPoint[];
    /** Plot rectangle of the pane. */
    plot: DrawingRect;
    /** Coordinate conversions of the pane. */
    scale: DrawingScale;
    /** Bars of the pane (for measurements, regression and volume profile). */
    bars: DrawingBar[];
    /** Label formatting. */
    formatter: DrawingFormatter;
    /** Theme colors. */
    colors: DrawingColors;
}

/** Context used to complete the anchors of a tool created with fewer clicks than anchors. */
export interface CompleteContext {
    scale: DrawingScale;
    bars: DrawingBar[];
}

/**
 * Definition of a drawing tool, specialized for its type.
 */
export interface ToolDefinition<K extends DrawingType> {
    type: K;
    group: DrawingGroup;
    label: string;
    /** SVG path (24×24 view box) of the palette icon. */
    icon: string;
    /** Number of anchors (minimum for `multi` and `freehand`). */
    anchors: number;
    mode: CreationMode;
    /** Anchors are stored as plot fractions (0..1) and stay fixed on screen. */
    screen?: boolean;
    /** Number of clicks that create the drawing when it is smaller than `anchors`; `complete` adds the remaining anchors. */
    clicks?: number;
    createParams(): DrawingParamsMap[K];
    createStyle(colors: DrawingColors): DrawingStyleMap[K];
    build(drawing: DrawingOf<K>, ctx: BuildContext): Primitive[];
    complete?(anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[];
    /** Anchors moved when a part is dragged (`null` moves the whole drawing). */
    dragAnchors?(part: string): number[] | null;
    /** Adjusts anchors after anchor `index` was moved (keeps tool invariants). */
    constrain?(anchors: StockChartDrawingPoint[], index: number): StockChartDrawingPoint[];
}

/** A registered tool with its type erased. */
export interface RegisteredTool {
    type: DrawingType;
    group: DrawingGroup;
    label: string;
    icon: string;
    anchors: number;
    mode: CreationMode;
    screen: boolean;
    clicks: number;
    createParams(): DrawingParamsMap[DrawingType];
    createStyle(colors: DrawingColors): DrawingStyleMap[DrawingType];
    build(drawing: StockChartDrawing, ctx: BuildContext): Primitive[];
    complete(anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[];
    dragAnchors(part: string): number[] | null;
    constrain(anchors: StockChartDrawingPoint[], index: number): StockChartDrawingPoint[];
}

/**
 * Narrows a drawing to a given type.
 *
 * @template K
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {K} type - Expected type.
 * @returns {boolean} `true` when the drawing has the type.
 */
export function isDrawingOf<K extends DrawingType>(drawing: StockChartDrawing, type: K): drawing is StockChartDrawing & DrawingOf<K> {
    return drawing.type === type;
}

/**
 * Erases the type parameter of a tool definition.
 *
 * @template K
 * @param {ToolDefinition<K>} def - Typed definition.
 * @returns {RegisteredTool} The registered tool.
 */
export function register<K extends DrawingType>(def: ToolDefinition<K>): RegisteredTool {
    return {
        type: def.type,
        group: def.group,
        label: def.label,
        icon: def.icon,
        anchors: def.anchors,
        mode: def.mode,
        screen: !!def.screen,
        clicks: def.clicks ?? def.anchors,
        createParams: (): DrawingParamsMap[DrawingType] => def.createParams(),
        createStyle: (colors: DrawingColors): DrawingStyleMap[DrawingType] => def.createStyle(colors),
        build: (drawing: StockChartDrawing, ctx: BuildContext): Primitive[] =>
            (isDrawingOf(drawing, def.type) ? def.build(drawing, ctx) : []),
        complete: (anchors: StockChartDrawingPoint[], ctx: CompleteContext): StockChartDrawingPoint[] =>
            (def.complete ? def.complete(anchors, ctx) : anchors),
        dragAnchors: (part: string): number[] | null => (def.dragAnchors ? def.dragAnchors(part) : null),
        constrain: (anchors: StockChartDrawingPoint[], index: number): StockChartDrawingPoint[] =>
            (def.constrain ? def.constrain(anchors, index) : anchors)
    };
}
