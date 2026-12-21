import type { CSSProperties } from 'react';
import type {
    BarsPatternMode, CalloutConnector, StockChartDrawingAction, DrawingGroup, DrawingLineDash, DrawingPriceFormatKind, DrawingSizing,
    DrawingTextAlign, DrawingTextPosition, DrawingToolType, DrawingType, ElliottDegree, MagnetMode, PositionSizing, SnapTarget,
    DrawingHorizontalSide, DrawingTextOrientation, DrawingDateFormat, RegressionPriceField, DrawingAnnotationTextPosition,
    DrawingTextAnchor, VolumeProfilePlacement, StockChartDrawingV1Type, DrawingDocumentFormat, StockChartDrawingEventName,
    DrawingToolbarOrientation
} from './enum';

/* ------------------------------------------------------------------ */
/* Shared value and style models                                       */
/* ------------------------------------------------------------------ */

/**
 * A point in data coordinates: `x` is the X value (epoch milliseconds for a DateTime axis), `y` is the value in source
 * data units (price), independent of the active scale mode. Screen-anchored tools store plot fractions (0..1) instead.
 */
export interface StockChartDrawingPoint {
    x: number;
    y: number;
}

/** Line style of a visual part. */
export interface DrawingStroke {
    color: string;
    width: number;
    dash: DrawingLineDash;
    opacity: number;
}

/** Fill of a visual part. */
export interface DrawingFill {
    color: string;
    opacity: number;
}

/** Typography of a visual part. */
export interface DrawingFont {
    color: string;
    size: number;
    family: string;
    bold: boolean;
    italic: boolean;
}

/** Box (label / body) style. */
export interface DrawingBox {
    fill: DrawingFill;
    border: DrawingStroke;
    radius: number;
    padding: number;
}

/** Hover, selection and handle appearance. */
export interface DrawingInteractionStyle {
    hoverColor: string;
    selectionColor: string;
    handleFill: string;
    handleSize: number;
}

/** Price label number format. `Percentage` shows the value relative to the formatter's percentage base. */
export interface DrawingPriceFormat {
    kind: DrawingPriceFormatKind;
    decimals: number;
    currency: string;
    /** Custom pattern; `{value}` is replaced with the formatted number. */
    pattern: string;
}

/** A configurable level of Fibonacci, Gann, pitchfork and projection tools. */
export interface DrawingLevel {
    value: number;
    color: string;
    visible: boolean;
}

/** A Gann fan angle expressed as price units per time unit of the base vector. */
export interface GannAngle {
    price: number;
    time: number;
    color: string;
    visible: boolean;
}

/* ------------------------------------------------------------------ */
/* Tool styles (independent visual parts per tool family)              */
/* ------------------------------------------------------------------ */

/** Common style members. */
export interface DrawingStyleBase {
    interaction: DrawingInteractionStyle;
}

/** Trend line family: line, text and measurement label. */
export interface LineToolStyle extends DrawingStyleBase {
    line: DrawingStroke;
    text: DrawingFont;
    label: DrawingBox;
    labelText: DrawingFont;
}

/** Horizontal line / ray: line, title, title background and connected price label. */
export interface HorizontalLineStyle extends DrawingStyleBase {
    line: DrawingStroke;
    title: DrawingFont;
    titleBackground: DrawingFill;
    priceLabel: DrawingBox;
    priceText: DrawingFont;
}

/** Vertical line / cross line: line, event text and axis label. */
export interface AxisLineStyle extends DrawingStyleBase {
    line: DrawingStroke;
    text: DrawingFont;
    axisLabel: DrawingBox;
    axisText: DrawingFont;
}

/** Channels: outer lines, middle line, background and label. */
export interface ChannelStyle extends DrawingStyleBase {
    line: DrawingStroke;
    middle: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
}

/** Level-based tools (Fibonacci, Gann, pitchforks, projection). */
export interface LevelsStyle extends DrawingStyleBase {
    trend: DrawingStroke;
    level: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
}

/** Shapes: border, fill, text and measurement label. */
export interface ShapeStyle extends DrawingStyleBase {
    border: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
    label: DrawingBox;
}

/** Freehand strokes. */
export interface FreehandStyle extends DrawingStyleBase {
    stroke: DrawingStroke;
}

/** Text annotations. */
export interface TextToolStyle extends DrawingStyleBase {
    text: DrawingFont;
    box: DrawingBox;
    connector: DrawingStroke;
}

/** Notes and comments: icon, text and bubble. */
export interface NoteStyle extends DrawingStyleBase {
    icon: DrawingFill;
    text: DrawingFont;
    box: DrawingBox;
}

/** Callout: text, body, connector and tip. */
export interface CalloutStyle extends DrawingStyleBase {
    text: DrawingFont;
    body: DrawingBox;
    connector: DrawingStroke;
    tip: DrawingFill;
    tipSize: number;
}

/** Price labels and price notes. */
export interface PriceLabelStyle extends DrawingStyleBase {
    text: DrawingFont;
    box: DrawingBox;
    connector: DrawingStroke;
}

/** Arrows and flags. */
export interface MarkStyle extends DrawingStyleBase {
    glyph: DrawingFill;
    outline: DrawingStroke;
    text: DrawingFont;
}

/** Patterns and waves. */
export interface PatternStyle extends DrawingStyleBase {
    line: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
    label: DrawingBox;
}

/** Cycles and sine line. */
export interface CycleStyle extends DrawingStyleBase {
    line: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
}

/** Long / short positions. */
export interface PositionStyle extends DrawingStyleBase {
    profit: DrawingFill;
    loss: DrawingFill;
    entry: DrawingStroke;
    target: DrawingStroke;
    stop: DrawingStroke;
    text: DrawingFont;
    label: DrawingBox;
}

/** Forecast and range measurements. */
export interface MeasureStyle extends DrawingStyleBase {
    line: DrawingStroke;
    fill: DrawingFill;
    text: DrawingFont;
    label: DrawingBox;
    positiveColor: string;
    negativeColor: string;
}

/** Bars pattern and ghost feed candles. */
export interface BarsStyle extends DrawingStyleBase {
    up: DrawingFill;
    down: DrawingFill;
    wick: DrawingStroke;
}

/** Fixed range volume profile. */
export interface VolumeProfileStyle extends DrawingStyleBase {
    up: DrawingFill;
    down: DrawingFill;
    valueArea: DrawingFill;
    poc: DrawingStroke;
    boundary: DrawingStroke;
    text: DrawingFont;
}

/** Icons, stickers and emojis. */
export interface MarkerStyle extends DrawingStyleBase {
    glyph: DrawingFont;
    background: DrawingFill;
}

/* ------------------------------------------------------------------ */
/* Tool parameters (specialized per tool)                              */
/* ------------------------------------------------------------------ */

/** Trend line, extended line and info line. */
export interface TrendLineParams {
    text: string;
    textAlign: DrawingTextAlign;
    textPosition: DrawingTextPosition;
    extendLeft: boolean;
    extendRight: boolean;
    showMidpoint: boolean;
    showPriceChange: boolean;
    showPercentChange: boolean;
    showBarsRange: boolean;
    showDateRange: boolean;
    showAngle: boolean;
    showEndpointLabels: boolean;
}

/** Ray. */
export interface RayParams {
    text: string;
    textAlign: DrawingTextAlign;
    reverse: boolean;
    showOriginMarker: boolean;
    showAngle: boolean;
    showChange: boolean;
}

/** Trend angle. */
export interface TrendAngleParams {
    text: string;
    showAngle: boolean;
    showChange: boolean;
    arcRadius: number;
}

/** Horizontal line. */
export interface HorizontalLineParams {
    text: string;
    textAlign: DrawingTextAlign;
    textPosition: DrawingTextPosition;
    showTitle: boolean;
    showPriceLabel: boolean;
    labelSide: DrawingHorizontalSide;
    format: DrawingPriceFormat;
}

/** Horizontal ray. */
export interface HorizontalRayParams extends HorizontalLineParams {
    direction: DrawingHorizontalSide;
}

/** Cross line. */
export interface CrossLineParams {
    showPriceLabel: boolean;
    showTimeLabel: boolean;
    format: DrawingPriceFormat;
}

/** Vertical line. */
export interface VerticalLineParams {
    text: string;
    textOrientation: DrawingTextOrientation;
    showTimeLabel: boolean;
    extendAllPanes: boolean;
    dateFormat: DrawingDateFormat;
}

/** Parallel, flat top/bottom and disjoint channels. */
export interface ChannelParams {
    text: string;
    extendLeft: boolean;
    extendRight: boolean;
    showMiddleLine: boolean;
    showBackground: boolean;
}

/** Regression trend. */
export interface RegressionTrendParams {
    deviation: number;
    source: RegressionPriceField;
    showUpper: boolean;
    showLower: boolean;
    showPearson: boolean;
    extendRight: boolean;
    showBackground: boolean;
}

/** Fibonacci retracement / extension / channel. */
export interface FibLevelsParams {
    levels: DrawingLevel[];
    reverse: boolean;
    showPrices: boolean;
    showLevels: boolean;
    extendLeft: boolean;
    extendRight: boolean;
    labelSide: DrawingHorizontalSide;
    showBackground: boolean;
    showTrendLine: boolean;
}

/** Pitchforks and pitchfan. */
export interface PitchforkParams {
    levels: DrawingLevel[];
    showBackground: boolean;
    extendLines: boolean;
}

/** Fibonacci time zones and trend-based Fibonacci time. */
export interface FibTimeParams {
    levels: DrawingLevel[];
    showLabels: boolean;
}

/** Gann box. */
export interface GannBoxParams {
    priceLevels: DrawingLevel[];
    timeLevels: DrawingLevel[];
    showAngles: boolean;
    showBackground: boolean;
    showLabels: boolean;
}

/** Gann square and fixed Gann square. */
export interface GannSquareParams {
    levels: DrawingLevel[];
    showArcs: boolean;
    showFan: boolean;
    showBackground: boolean;
    /** Fixed square only: side length in bars. */
    bars: number;
    /** Fixed square only: price units per bar. */
    pricePerBar: number;
}

/** Gann fan. */
export interface GannFanParams {
    angles: GannAngle[];
    showLabels: boolean;
    showBackground: boolean;
}

/** Fibonacci speed resistance fan. */
export interface FibSpeedFanParams {
    priceLevels: DrawingLevel[];
    timeLevels: DrawingLevel[];
    showGrid: boolean;
    showBackground: boolean;
    showLabels: boolean;
    reverse: boolean;
}

/** Fibonacci circles, speed resistance arcs and wedge. */
export interface FibArcParams {
    levels: DrawingLevel[];
    showLabels: boolean;
    showBackground: boolean;
    fullCircles: boolean;
}

/** Fibonacci spiral. */
export interface FibSpiralParams {
    clockwise: boolean;
    turns: number;
}

/** Rectangle. */
export interface RectangleParams {
    text: string;
    textAlign: DrawingTextAlign;
    textPosition: DrawingAnnotationTextPosition;
    showPriceRange: boolean;
    showPercentChange: boolean;
    showMidline: boolean;
    showQuarterLevels: boolean;
    extendLeft: boolean;
    extendRight: boolean;
}

/** Rotated rectangle, triangle, circle, curves and arcs. */
export interface ShapeParams {
    text: string;
    showMeasurements: boolean;
}

/** Ellipse. */
export interface EllipseParams {
    text: string;
    rotation: number;
    showMeasurements: boolean;
}

/** Polyline and path. */
export interface PolylineParams {
    text: string;
    closed: boolean;
    arrowStart: boolean;
    arrowEnd: boolean;
}

/** Brush and highlighter. */
export interface FreehandParams {
    smoothing: number;
}

/** Text and anchored text. */
export interface TextParams {
    text: string;
    align: DrawingTextAlign;
    wrap: boolean;
    sizing: DrawingSizing;
    width: number;
    rotation: number;
    anchor: DrawingTextAnchor;
}

/** Note, anchored note and comment. */
export interface NoteParams {
    title: string;
    text: string;
    expanded: boolean;
}

/** Callout. */
export interface CalloutParams {
    text: string;
    connector: CalloutConnector;
    sizing: DrawingSizing;
    width: number;
    height: number;
    minWidth: number;
    maxWidth: number;
    align: DrawingTextAlign;
    wrap: boolean;
    /** Optional connector control point, in pixels relative to the straight connector midpoint. */
    control: { dx: number; dy: number } | null;
}

/** Price label and price note. */
export interface PriceLabelParams {
    text: string;
    format: DrawingPriceFormat;
}

/** Arrow marker, arrow marks and flag mark. */
export interface MarkParams {
    text: string;
    size: number;
}

/** Harmonic patterns (XABCD, Cypher, ABCD, Three Drives). */
export interface HarmonicParams {
    showRatios: boolean;
    showBackground: boolean;
}

/** Triangle pattern and head and shoulders. */
export interface ChartPatternParams {
    showBackground: boolean;
    extendLines: boolean;
    showLabels: boolean;
}

/** Elliott waves. */
export interface ElliottParams {
    degree: ElliottDegree;
    showLabels: boolean;
    showLines: boolean;
}

/** Cyclic lines, time cycles and sine line. */
export interface CycleParams {
    showLabels: boolean;
    maxCycles: number;
}

/** Long and short positions. */
export interface PositionParams {
    sizing: PositionSizing;
    quantity: number;
    accountSize: number;
    riskPercent: number;
    currency: string;
    showStats: boolean;
    compact: boolean;
}

/** Forecast, date range, price range and date and price range. */
export interface MeasureParams {
    showStats: boolean;
    showBackground: boolean;
}

/** Bars pattern. */
export interface BarsPatternParams {
    mode: BarsPatternMode;
    mirrored: boolean;
    flipped: boolean;
}

/** Ghost feed. */
export interface GhostFeedParams {
    barsPerSegment: number;
    volatility: number;
}

/** Projection. */
export interface ProjectionParams {
    levels: DrawingLevel[];
    showLabels: boolean;
}

/** Fixed range volume profile. */
export interface VolumeProfileParams {
    rows: number;
    valueAreaPercent: number;
    showPoc: boolean;
    showValueArea: boolean;
    placement: VolumeProfilePlacement;
    widthPercent: number;
}

/** Icons, stickers and emojis. */
export interface MarkerParams {
    glyph: string;
    size: number;
    rotation: number;
    text: string;
}

/* ------------------------------------------------------------------ */
/* Type maps                                                           */
/* ------------------------------------------------------------------ */

/** Parameters of every drawing type. */
export interface DrawingParamsMap {
    TrendLine: TrendLineParams;
    Ray: RayParams;
    InfoLine: TrendLineParams;
    ExtendedLine: TrendLineParams;
    TrendAngle: TrendAngleParams;
    HorizontalLine: HorizontalLineParams;
    HorizontalRay: HorizontalRayParams;
    CrossLine: CrossLineParams;
    VerticalLine: VerticalLineParams;
    ParallelChannel: ChannelParams;
    RegressionTrend: RegressionTrendParams;
    FlatTopBottom: ChannelParams;
    DisjointChannel: ChannelParams;
    FibRetracement: FibLevelsParams;
    FibExtension: FibLevelsParams;
    Pitchfork: PitchforkParams;
    SchiffPitchfork: PitchforkParams;
    ModifiedSchiffPitchfork: PitchforkParams;
    InsidePitchfork: PitchforkParams;
    FibChannel: FibLevelsParams;
    FibTimeZone: FibTimeParams;
    GannBox: GannBoxParams;
    GannSquare: GannSquareParams;
    GannSquareFixed: GannSquareParams;
    GannFan: GannFanParams;
    FibSpeedFan: FibSpeedFanParams;
    FibTrendTime: FibTimeParams;
    FibCircles: FibArcParams;
    Pitchfan: PitchforkParams;
    FibSpiral: FibSpiralParams;
    FibSpeedArcs: FibArcParams;
    FibWedge: FibArcParams;
    Rectangle: RectangleParams;
    RotatedRectangle: ShapeParams;
    Circle: ShapeParams;
    Ellipse: EllipseParams;
    Triangle: ShapeParams;
    Polyline: PolylineParams;
    Path: PolylineParams;
    Curve: ShapeParams;
    Arc: ShapeParams;
    DoubleCurve: ShapeParams;
    Brush: FreehandParams;
    Highlighter: FreehandParams;
    Text: TextParams;
    AnchoredText: TextParams;
    Note: NoteParams;
    AnchoredNote: NoteParams;
    Callout: CalloutParams;
    Comment: NoteParams;
    PriceLabel: PriceLabelParams;
    PriceNote: PriceLabelParams;
    ArrowMarker: MarkParams;
    ArrowMarkLeft: MarkParams;
    ArrowMarkRight: MarkParams;
    ArrowMarkUp: MarkParams;
    ArrowMarkDown: MarkParams;
    FlagMark: MarkParams;
    XABCDPattern: HarmonicParams;
    CypherPattern: HarmonicParams;
    ABCDPattern: HarmonicParams;
    TrianglePattern: ChartPatternParams;
    ThreeDrives: HarmonicParams;
    HeadAndShoulders: ChartPatternParams;
    ElliottImpulse: ElliottParams;
    ElliottTriangle: ElliottParams;
    ElliottTripleCombo: ElliottParams;
    ElliottCorrection: ElliottParams;
    ElliottDoubleCombo: ElliottParams;
    CyclicLines: CycleParams;
    TimeCycles: CycleParams;
    SineLine: CycleParams;
    LongPosition: PositionParams;
    ShortPosition: PositionParams;
    Forecast: MeasureParams;
    DateRange: MeasureParams;
    PriceRange: MeasureParams;
    DatePriceRange: MeasureParams;
    BarsPattern: BarsPatternParams;
    GhostFeed: GhostFeedParams;
    Projection: ProjectionParams;
    FixedRangeVolumeProfile: VolumeProfileParams;
    Icon: MarkerParams;
    Sticker: MarkerParams;
    Emoji: MarkerParams;
}

/** Style of every drawing type. */
export interface DrawingStyleMap {
    TrendLine: LineToolStyle;
    Ray: LineToolStyle;
    InfoLine: LineToolStyle;
    ExtendedLine: LineToolStyle;
    TrendAngle: LineToolStyle;
    HorizontalLine: HorizontalLineStyle;
    HorizontalRay: HorizontalLineStyle;
    CrossLine: AxisLineStyle;
    VerticalLine: AxisLineStyle;
    ParallelChannel: ChannelStyle;
    RegressionTrend: ChannelStyle;
    FlatTopBottom: ChannelStyle;
    DisjointChannel: ChannelStyle;
    FibRetracement: LevelsStyle;
    FibExtension: LevelsStyle;
    Pitchfork: LevelsStyle;
    SchiffPitchfork: LevelsStyle;
    ModifiedSchiffPitchfork: LevelsStyle;
    InsidePitchfork: LevelsStyle;
    FibChannel: LevelsStyle;
    FibTimeZone: LevelsStyle;
    GannBox: LevelsStyle;
    GannSquare: LevelsStyle;
    GannSquareFixed: LevelsStyle;
    GannFan: LevelsStyle;
    FibSpeedFan: LevelsStyle;
    FibTrendTime: LevelsStyle;
    FibCircles: LevelsStyle;
    Pitchfan: LevelsStyle;
    FibSpiral: LevelsStyle;
    FibSpeedArcs: LevelsStyle;
    FibWedge: LevelsStyle;
    Rectangle: ShapeStyle;
    RotatedRectangle: ShapeStyle;
    Circle: ShapeStyle;
    Ellipse: ShapeStyle;
    Triangle: ShapeStyle;
    Polyline: ShapeStyle;
    Path: ShapeStyle;
    Curve: ShapeStyle;
    Arc: ShapeStyle;
    DoubleCurve: ShapeStyle;
    Brush: FreehandStyle;
    Highlighter: FreehandStyle;
    Text: TextToolStyle;
    AnchoredText: TextToolStyle;
    Note: NoteStyle;
    AnchoredNote: NoteStyle;
    Callout: CalloutStyle;
    Comment: NoteStyle;
    PriceLabel: PriceLabelStyle;
    PriceNote: PriceLabelStyle;
    ArrowMarker: MarkStyle;
    ArrowMarkLeft: MarkStyle;
    ArrowMarkRight: MarkStyle;
    ArrowMarkUp: MarkStyle;
    ArrowMarkDown: MarkStyle;
    FlagMark: MarkStyle;
    XABCDPattern: PatternStyle;
    CypherPattern: PatternStyle;
    ABCDPattern: PatternStyle;
    TrianglePattern: PatternStyle;
    ThreeDrives: PatternStyle;
    HeadAndShoulders: PatternStyle;
    ElliottImpulse: PatternStyle;
    ElliottTriangle: PatternStyle;
    ElliottTripleCombo: PatternStyle;
    ElliottCorrection: PatternStyle;
    ElliottDoubleCombo: PatternStyle;
    CyclicLines: CycleStyle;
    TimeCycles: CycleStyle;
    SineLine: CycleStyle;
    LongPosition: PositionStyle;
    ShortPosition: PositionStyle;
    Forecast: MeasureStyle;
    DateRange: MeasureStyle;
    PriceRange: MeasureStyle;
    DatePriceRange: MeasureStyle;
    BarsPattern: BarsStyle;
    GhostFeed: BarsStyle;
    Projection: LevelsStyle;
    FixedRangeVolumeProfile: VolumeProfileStyle;
    Icon: MarkerStyle;
    Sticker: MarkerStyle;
    Emoji: MarkerStyle;
}

/* ------------------------------------------------------------------ */
/* Drawing model                                                       */
/* ------------------------------------------------------------------ */

/** Current serialization version of drawings. */
export type DrawingVersion = 2;

/** Current serialization version value. */
export const DRAWING_VERSION: DrawingVersion = 2;

/**
 * A drawing of a given type. Geometry is an ordered anchor collection in data coordinates (never pixels), so drawings
 * stay attached to the data when the visible range, the size or the scale changes.
 */
export interface DrawingOf<T extends DrawingType> {
    /** Unique identifier. */
    id: string;
    /** Kind of drawing (discriminant). */
    type: T;
    /** Serialization version. */
    version: DrawingVersion;
    /** Pane that owns the drawing (`'main'` for the price pane). */
    paneId: string;
    /** Ordered anchors. */
    anchors: StockChartDrawingPoint[];
    /** Tool-specific parameters. */
    params: DrawingParamsMap[T];
    /** Independent styles of the tool's visual parts. */
    style: DrawingStyleMap[T];
    /** Locked drawings can be selected but not moved, resized or edited. */
    locked: boolean;
    /** Hidden drawings are kept but not rendered. */
    visible: boolean;
    /** Paint order; larger values are drawn on top. */
    zIndex: number;
    /** Group membership; grouped drawings are selected and moved together. */
    groupId: string | null;
    /** Display name used by the drawing manager. */
    name: string;
}

/** Any drawing (discriminated union on `type`). */
export type StockChartDrawing = { [K in DrawingType]: DrawingOf<K> }[DrawingType];

/**
 * Phase 1 (version 1) drawing format: two anchors stored as start / end values. Accepted on input and migrated.
 */
export interface StockChartDrawingV1 {
    id: string;
    type: StockChartDrawingV1Type;
    paneId: string;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    text?: string;
    style?: {
        stroke?: string;
        strokeWidth?: number;
        dashArray?: string;
        fill?: string;
        fillOpacity?: number;
        fontSize?: number;
        textColor?: string;
    };
    locked?: boolean;
    visible?: boolean;
}

/** Drawing accepted on input: current or Phase 1 format. */
export type StockChartDrawingInput = StockChartDrawing | StockChartDrawingV1;

/** A reusable style / parameter preset of a tool. */
export interface StockChartDrawingTemplate {
    id: string;
    name: string;
    type: DrawingType;
    params: DrawingParamsMap[DrawingType];
    style: DrawingStyleMap[DrawingType];
}

/** Serialized drawing document (import / export / persistence). */
export interface DrawingDocument {
    format: DrawingDocumentFormat;
    version: DrawingVersion;
    drawings: StockChartDrawing[];
    templates: StockChartDrawingTemplate[];
}

/* ------------------------------------------------------------------ */
/* Coordinate and data contract                                        */
/* ------------------------------------------------------------------ */

/** Rectangle in pixels relative to the drawing overlay. */
export interface DrawingRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Coordinate contract between the drawing tool and the host chart: the plot rectangle of a pane and the conversions
 * between data values and overlay pixels.
 */
export interface DrawingScale {
    plot: DrawingRect;
    toPixelX(value: number): number;
    toValueX(pixel: number): number;
    toPixelY(value: number): number;
    toValueY(pixel: number): number;
}

/** A bar of the data the drawings refer to. */
export interface DrawingBar {
    x: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

/** Values of an indicator output, used for snapping. */
export interface DrawingIndicatorValues {
    name: string;
    /** Value per bar time. */
    values: Map<number, number>;
}

/** A pane drawings can be placed in. */
export interface DrawingPane {
    id: string;
    scale: DrawingScale;
    /** Bars of the pane's data (price pane), sorted by time. */
    bars: DrawingBar[];
    /** Indicator outputs drawn in the pane. */
    indicators: DrawingIndicatorValues[];
}

/** Formatting used by labels and measurements. */
export interface DrawingFormatter {
    price(value: number): string;
    percent(value: number): string;
    date(time: number): string;
    dateTime(time: number): string;
    time(time: number): string;
    duration(milliseconds: number): string;
    volume(value: number): string;
    number(value: number, decimals?: number): string;
    /** Base used by `Percentage` price formats. */
    percentBase: number;
}

/** Theme colors used by the drawing overlay. */
export interface DrawingColors {
    stroke: string;
    selection: string;
    handleFill: string;
    text: string;
    fill: string;
    positive: string;
    negative: string;
    surface: string;
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

/** Arguments of the drawing events. */
export interface StockChartDrawingEvent {
    /** Name of the event. */
    name: StockChartDrawingEventName;
    /** Set to `true` to reject the proposed change. */
    cancel: boolean;
    /** Reason of the change. */
    action: StockChartDrawingAction;
    /** The primary drawing the event is about; `null` on deselection or for whole-collection operations. */
    drawing: StockChartDrawing | null;
    /** Drawings affected by the change (removed, changed or created). */
    affected: StockChartDrawing[];
    /** The proposed drawing collection after the change. */
    drawings: StockChartDrawing[];
    /** Selected drawing ids after the change. */
    selectedIds: string[];
}

/* ------------------------------------------------------------------ */
/* Component properties                                                */
/* ------------------------------------------------------------------ */

/** Snapping configuration. */
export interface DrawingSnapSettings {
    magnet: MagnetMode;
    target: SnapTarget;
    toIndicators: boolean;
    toTime: boolean;
    /** Weak magnet capture distance in pixels. */
    threshold: number;
}

/**
 * Properties of the `DrawingTool` overlay. The component is controlled: the host owns the drawing collection, the
 * active tool, the selection and the templates, and commits the changes proposed through the events.
 */
export interface DrawingToolProps {
    /** Id prefix of the overlay elements. */
    id?: string;
    className?: string;
    style?: CSSProperties;
    /** Drawings to render. */
    drawings: StockChartDrawing[];
    /** Active tool. */
    activeTool: DrawingToolType;
    /** Ids of the selected drawings. */
    selectedIds: string[];
    /** Panes drawings can be placed in; the first pane is the default. Nothing is rendered without panes. */
    panes: DrawingPane[];
    /** Snapping configuration. */
    snap?: Partial<DrawingSnapSettings>;
    /** Keeps the active creation tool after a drawing is completed. */
    stayInDrawingMode?: boolean;
    /** Theme colors. */
    colors?: Partial<DrawingColors>;
    /** Label and measurement formatting. */
    formatter?: Partial<DrawingFormatter>;
    /** Saved templates. */
    templates?: StockChartDrawingTemplate[];
    /** Allows selecting drawings. */
    allowSelection?: boolean;
    /** Allows moving, resizing and editing drawings. */
    allowEditing?: boolean;
    /** Allows deleting drawings. */
    allowDelete?: boolean;
    /** Right-to-left layout. */
    enableRtl?: boolean;
    /** Locale of labels. */
    locale?: string;
    /** Undo / redo availability (the host owns the history). */
    canUndo?: boolean;
    canRedo?: boolean;
    /** Shows the drawing manager panel. */
    managerOpen?: boolean;
    onDrawingStart?: (args: StockChartDrawingEvent) => void;
    onDrawingChange?: (args: StockChartDrawingEvent) => void;
    onDrawingComplete?: (args: StockChartDrawingEvent) => void;
    onDrawingSelect?: (args: StockChartDrawingEvent) => void;
    onDrawingRemove?: (args: StockChartDrawingEvent) => void;
    onActiveToolChange?: (tool: DrawingToolType) => void;
    onTemplatesChange?: (templates: StockChartDrawingTemplate[]) => void;
    onUndo?: () => void;
    onRedo?: () => void;
    onManagerOpenChange?: (open: boolean) => void;
    /** Called while the Pan tool drags, with the horizontal pixel offset since the previous call. */
    onPan?: (deltaPixels: number) => void;
}

/** Members exposed through the `DrawingTool` ref. */
export interface DrawingToolRef {
    element: HTMLDivElement | null;
    getExportSource(): SVGSVGElement | null;
    cancel(): void;
}

/** Palette entry. */
export interface DrawingToolInfo {
    type: DrawingType;
    group: DrawingGroup;
    label: string;
}

/** Properties of the `DrawingToolbar` palette. */
export interface DrawingToolbarProps {
    id?: string;
    className?: string;
    style?: CSSProperties;
    /** Tools shown in the palette (grouped by catalog group). */
    tools: DrawingToolType[];
    activeTool: DrawingToolType;
    hasSelection: boolean;
    hasDrawings: boolean;
    allowDelete?: boolean;
    orientation?: DrawingToolbarOrientation;
    magnet: MagnetMode;
    stayInDrawingMode: boolean;
    allLocked: boolean;
    allHidden: boolean;
    managerOpen: boolean;
    enableRtl?: boolean;
    /** Undo/redo availability. */
    canUndo?: boolean;
    canRedo?: boolean;
    onToolChange: (tool: DrawingToolType) => void;
    onMagnetChange: (mode: MagnetMode) => void;
    onStayInDrawingModeChange: (value: boolean) => void;
    onLockAll: (locked: boolean) => void;
    onHideAll: (hidden: boolean) => void;
    onClearAll: () => void;
    onManagerToggle: (open: boolean) => void;
    /** Undo/redo callbacks. */
    onUndo?: () => void;
    onRedo?: () => void;
}
