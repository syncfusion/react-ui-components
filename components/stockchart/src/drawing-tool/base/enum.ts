/**
 * Drawing catalog groups, in palette order.
 */
export type DrawingGroup = 'Cursor' | 'Lines' | 'GannFibonacci' | 'Shapes' | 'Annotations' | 'Patterns' | 'Measurement';

/** Trend line tools. */
export type LineDrawingType =
    'TrendLine' | 'Ray' | 'InfoLine' | 'ExtendedLine' | 'TrendAngle' | 'HorizontalLine' | 'HorizontalRay' | 'CrossLine' |
    'VerticalLine' | 'ParallelChannel' | 'RegressionTrend' | 'FlatTopBottom' | 'DisjointChannel';

/** Gann and Fibonacci tools. */
export type GannFibonacciDrawingType =
    'FibRetracement' | 'FibExtension' | 'Pitchfork' | 'SchiffPitchfork' | 'ModifiedSchiffPitchfork' | 'InsidePitchfork' |
    'FibChannel' | 'FibTimeZone' | 'GannBox' | 'GannSquare' | 'GannSquareFixed' | 'GannFan' | 'FibSpeedFan' | 'FibTrendTime' |
    'FibCircles' | 'Pitchfan' | 'FibSpiral' | 'FibSpeedArcs' | 'FibWedge';

/** Geometric shapes. */
export type ShapeDrawingType =
    'Rectangle' | 'RotatedRectangle' | 'Circle' | 'Ellipse' | 'Triangle' | 'Polyline' | 'Path' | 'Curve' | 'Arc' | 'DoubleCurve' |
    'Brush' | 'Highlighter';

/** Annotations. */
export type AnnotationDrawingType =
    'Text' | 'AnchoredText' | 'Note' | 'AnchoredNote' | 'Callout' | 'Comment' | 'PriceLabel' | 'PriceNote' | 'ArrowMarker' |
    'ArrowMarkLeft' | 'ArrowMarkRight' | 'ArrowMarkUp' | 'ArrowMarkDown' | 'FlagMark';

/** Chart patterns, waves and cycles. */
export type PatternDrawingType =
    'XABCDPattern' | 'CypherPattern' | 'ABCDPattern' | 'TrianglePattern' | 'ThreeDrives' | 'HeadAndShoulders' | 'ElliottImpulse' |
    'ElliottTriangle' | 'ElliottTripleCombo' | 'ElliottCorrection' | 'ElliottDoubleCombo' | 'CyclicLines' | 'TimeCycles' | 'SineLine';

/** Positions and measurement tools. */
export type MeasurementDrawingType =
    'LongPosition' | 'ShortPosition' | 'Forecast' | 'DateRange' | 'PriceRange' | 'DatePriceRange' | 'BarsPattern' | 'GhostFeed' |
    'Projection' | 'FixedRangeVolumeProfile';

/**
 * Every drawing type that creates an object on the chart.
 */
export type DrawingType =
    LineDrawingType | GannFibonacciDrawingType | ShapeDrawingType | AnnotationDrawingType | PatternDrawingType | MeasurementDrawingType;

/**
 * Tools of the drawing palette: `Select` selects and edits drawings, `Pan` pans the chart.
 */
export type DrawingToolType = 'Select' | 'Pan' | DrawingType;

/** Magnet modes used while placing and editing anchors. */
export type MagnetMode = 'None' | 'Weak' | 'Strong';

/** Price of a bar that anchors snap to. `OHLC` snaps to the nearest of the four prices. */
export type SnapTarget = 'OHLC' | 'Open' | 'High' | 'Low' | 'Close';

/** Line dash patterns. */
export type DrawingLineDash = 'Solid' | 'Dashed' | 'Dotted';

/** Horizontal text alignment. */
export type DrawingTextAlign = 'Start' | 'Center' | 'End';

/** Vertical placement of a line title. */
export type DrawingTextPosition = 'Above' | 'On' | 'Below';

/** Price label number format kinds. */
export type DrawingPriceFormatKind = 'Number' | 'Currency' | 'Percentage' | 'Custom';

/** Callout connector shapes. */
export type CalloutConnector = 'Straight' | 'Elbow' | 'Curved' | 'Arrow';

/** Box sizing of text bodies. */
export type DrawingSizing = 'Auto' | 'Fixed';

/** Bars pattern rendering modes. */
export type BarsPatternMode = 'HighLow' | 'OpenClose' | 'Line';

/** Elliott wave degree (label style). */
export type ElliottDegree = 'Primary' | 'Intermediate' | 'Minor' | 'Minute';

/** Position sizing modes. */
export type PositionSizing = 'Quantity' | 'Risk';

/** Persistence scope of drawings. */
export type DrawingPersistenceScope = 'SymbolInterval' | 'Symbol' | 'Global';

/**
 * Reason attached to drawing change notifications.
 */
export type StockChartDrawingAction =
    'Create' | 'Move' | 'Edit' | 'Style' | 'Text' | 'Remove' | 'Clone' | 'Layer' | 'Lock' | 'Visibility' | 'Group' | 'Import' |
    'Template' | 'Undo' | 'Redo' | 'Clear';

export type DrawingHorizontalSide =
    'Left' |
    'Right';

export type DrawingTextOrientation =
    'Horizontal' |
    'Vertical';

export type DrawingDateFormat =
    'Date' |
    'DateTime' |
    'Time';

export type RegressionPriceField =
    'Close' |
    'Open' |
    'High' |
    'Low' |
    'HL2';

export type DrawingAnnotationTextPosition =
    'Inside' |
    'Above' |
    'Below';

export type DrawingTextAnchor =
    'TopLeft' |
    'Center' |
    'BottomLeft';

export type VolumeProfilePlacement =
    'Left' |
    'Right';

export type StockChartDrawingV1Type =
    'TrendLine' |
    'Ray' |
    'HorizontalLine' |
    'VerticalLine' |
    'Rectangle' |
    'Ellipse' |
    'Text';

export type DrawingDocumentFormat =
    'syncfusion-stockchart-drawings';

export type StockChartDrawingEventName =
    'drawingStart' |
    'drawingChange' |
    'drawingComplete' |
    'drawingSelect' |
    'drawingRemove';

export type DrawingToolbarOrientation =
    'Vertical' |
    'Horizontal';

export type DrawingSelectionType =
    DrawingType |
    'Select';

export type DrawingEditAction =
    'Move' |
    'Edit';

export type DrawingValueRoot =
    'params' |
    'style';

export type DrawingInteractionKind =
    'move' |
    'anchor' |
    'marquee';

export type DrawingPrimitiveTextAlign =
    'start' |
    'middle' |
    'end';

export type DrawingPrimitiveTextBaseline =
    'top' |
    'middle' |
    'bottom';

export type DrawingPointerEvents =
    'none' |
    'stroke' |
    'all' |
    'visiblePainted';

export type DrawingAnnotationMarkRole =
    'positive' |
    'negative' |
    'stroke';

export type StockChartDrawingChangeEventName =
    'drawingChange' |
    'drawingRemove';

export type StockChartDrawingHistoryAction =
    'Undo' |
    'Redo';

/**
 * Identifies the part of a drawing that is being dragged: the whole drawing, an anchor or a tool-specific handle.
 */
export type DragTarget = 'body' | string;
