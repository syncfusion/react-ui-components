/**
 * Financial series types of the Stock Chart.
 * ```props
 * Line :- Renders the close price as a straight line.
 * Spline :- Renders the close price as a smooth curve.
 * Hilo :- Renders each bar as a high-low line.
 * HiloOpenClose :- Renders each bar as a high-low line with open and close ticks.
 * Candle :- Renders each bar as a solid candlestick.
 * ```
 */
export type StockChartSeriesType =
    'Line' |
    'Spline' |
    'Hilo' |
    'HiloOpenClose' |
    'Candle';

/**
 * Trendline types of the Stock Chart.
 * ```props
 * None :- Does not draw a trendline.
 * Linear :- Draws a straight-line trendline.
 * Exponential :- Draws an exponential trendline.
 * Logarithmic :- Draws a logarithmic trendline.
 * Polynomial :- Draws a polynomial trendline.
 * Power :- Draws a power trendline.
 * MovingAverage :- Draws a moving-average trendline.
 * ```
 */
export type StockChartTrendlineType =
    'None' |
    'Linear' |
    'Exponential' |
    'Logarithmic' |
    'Polynomial' |
    'Power' |
    'MovingAverage';

/**
 * Technical indicator types of the Stock Chart.
 * ```props
 * AccumulationDistribution :- Accumulation Distribution indicator.
 * Atr :- Average True Range indicator.
 * Ema :- Exponential Moving Average indicator.
 * Sma :- Simple Moving Average indicator.
 * Tma :- Triangular Moving Average indicator.
 * Momentum :- Momentum indicator.
 * Macd :- Moving Average Convergence Divergence indicator.
 * Rsi :- Relative Strength Index indicator.
 * Stochastic :- Stochastic oscillator.
 * BollingerBands :- Bollinger Bands indicator.
 * ```
 */
export type StockChartIndicatorType =
    'AccumulationDistribution' |
    'Atr' |
    'Ema' |
    'Sma' |
    'Tma' |
    'Momentum' |
    'Macd' |
    'Rsi' |
    'Stochastic' |
    'BollingerBands';

/**
 * Export formats of the Stock Chart.
 * ```props
 * PNG :- Exports a PNG image of the chart.
 * JPEG :- Exports a JPEG image of the chart.
 * JPG :- Alias of JPEG.
 * SVG :- Exports an SVG image of the chart.
 * PDF :- Exports a PDF document of the chart.
 * XLSX :- Exports the visible-range price data as an Excel workbook.
 * CSV :- Exports the visible-range price data as comma-separated values.
 * ```
 */
export type StockChartExportType =
    'PNG' |
    'JPEG' |
    'JPG' |
    'SVG' |
    'PDF' |
    'XLSX' |
    'CSV';

/**
 * Price scale modes of the Stock Chart.
 * ```props
 * Regular :- Plots prices on a linear scale.
 * Percentage :- Plots prices as a percentage change.
 * Logarithmic :- Plots prices on a logarithmic scale.
 * ```
 */
export type StockChartScaleMode =
    'Regular' |
    'Percentage' |
    'Logarithmic';

/**
 * Built-in themes of the Stock Chart.
 * ```props
 * Material :- Renders the Stock Chart using the Material theme.
 * MaterialDark :- Renders the Stock Chart using the Material dark theme.
 * Tailwind :- Renders the Stock Chart using the Tailwind theme.
 * TailwindDark :- Renders the Stock Chart using the Tailwind dark theme.
 * Bootstrap :- Renders the Stock Chart using the Bootstrap theme.
 * BootstrapDark :- Renders the Stock Chart using the Bootstrap dark theme.
 * ```
 */
export type StockChartTheme =
    'Material' |
    'MaterialDark' |
    'Tailwind' |
    'TailwindDark' |
    'Bootstrap' |
    'BootstrapDark';

/**
 * Origin of a committed visible-range change.
 * ```props
 * PeriodSelector :- The range was changed by a period button.
 * RangeNavigator :- The range was changed by the range navigator.
 * Chart :- The range was changed by zooming or panning the chart.
 * Programmatic :- The range was changed by a property or a method.
 * ```
 */
export type StockChartRangeSource =
    'PeriodSelector' |
    'RangeNavigator' |
    'Chart' |
    'Programmatic';

/**
 * Overflow behavior of the period buttons.
 * ```props
 * Scrollable :- Places overflowing buttons in a scrollable row.
 * Popup :- Places overflowing buttons in a popup.
 * MultiRow :- Wraps overflowing buttons onto additional rows.
 * Extended :- Places overflowing buttons in an extended panel.
 * ```
 */
export type StockChartOverflowMode =
    'Scrollable' |
    'Popup' |
    'MultiRow' |
    'Extended';

/**
 * Sort directions used by the Stock Chart Data Table.
 * ```props
 * Ascending :- Sorts values from lowest to highest.
 * Descending :- Sorts values from highest to lowest.
 * ```
 */
export type StockChartSortDirection =
    'Ascending' |
    'Descending';

/**
 * Pane placement for a technical indicator.
 * ```props
 * Price :- Renders the indicator in the price pane.
 * Separate :- Renders the indicator in its own pane.
 * ```
 */
export type StockChartIndicatorPane =
    'Price' |
    'Separate';

/**
 * Placement behavior for labels at the edges of an axis.
 * ```props
 * Shift :- Moves edge labels inside the axis bounds.
 * Hide :- Hides labels that extend beyond the axis bounds.
 * None :- Leaves edge labels in their original positions.
 * ```
 */
export type StockChartEdgeLabelPlacement =
    'Shift' |
    'Hide' |
    'None';

/**
 * Position of axis labels relative to the axis line.
 * ```props
 * Inside :- Renders labels inside the axis line.
 * Outside :- Renders labels outside the axis line.
 * ```
 */
export type StockChartAxisLabelPosition =
    'Inside' |
    'Outside';

/**
 * Placement of category labels relative to axis ticks.
 * ```props
 * BetweenTicks :- Renders labels between the tick marks.
 * OnTicks :- Renders labels directly on the tick marks.
 * ```
 */
export type StockChartLabelPlacement =
    'BetweenTicks' |
    'OnTicks';

/**
 * Shapes available for data point markers.
 * ```props
 * Circle :- Displays a circle.
 * Rectangle :- Displays a rectangle.
 * Triangle :- Displays a triangle.
 * Diamond :- Displays a diamond.
 * Pentagon :- Displays a pentagon.
 * Star :- Displays a star.
 * Cross :- Displays a cross.
 * Plus :- Displays a plus sign.
 * InvertedTriangle :- Displays an inverted triangle.
 * HorizontalLine :- Displays a horizontal line.
 * VerticalLine :- Displays a vertical line.
 * Image :- Displays an image marker.
 * None :- Does not display a marker.
 * ```
 */
export type StockChartMarkerShape =
    'Circle' |
    'Rectangle' |
    'Triangle' |
    'Diamond' |
    'Pentagon' |
    'Star' |
    'Cross' |
    'Plus' |
    'InvertedTriangle' |
    'HorizontalLine' |
    'VerticalLine' |
    'Image' |
    'None';

/**
 * Shapes available for a trendline's legend marker.
 * ```props
 * Circle :- Displays a circle.
 * Rectangle :- Displays a rectangle.
 * Triangle :- Displays a triangle.
 * Diamond :- Displays a diamond.
 * Cross :- Displays a cross.
 * HorizontalLine :- Displays a horizontal line.
 * VerticalLine :- Displays a vertical line.
 * Pentagon :- Displays a pentagon.
 * InvertedTriangle :- Displays an inverted triangle.
 * SeriesType :- Uses a line marker regardless of the parent series type.
 * Image :- Displays an image marker.
 * ```
 */
export type StockChartTrendlineLegendShape =
    'Circle' |
    'Rectangle' |
    'Triangle' |
    'Diamond' |
    'Cross' |
    'HorizontalLine' |
    'VerticalLine' |
    'Pentagon' |
    'InvertedTriangle' |
    'SeriesType' |
    'Image';

/**
 * Rendering modes for the MACD indicator.
 * ```props
 * Line :- Displays the MACD and signal lines.
 * Histogram :- Displays only the MACD histogram bars.
 * Both :- Displays the MACD lines and histogram bars.
 * ```
 */
export type StockChartMacdType =
    'Line' |
    'Histogram' |
    'Both';

/**
 * Lines displayed by the crosshair.
 * ```props
 * Vertical :- Displays a vertical line.
 * Horizontal :- Displays a horizontal line.
 * Both :- Displays vertical and horizontal lines.
 * ```
 */
export type StockChartCrosshairLineType =
    'Vertical' |
    'Horizontal' |
    'Both';

/**
 * Axes affected by chart zooming.
 * ```props
 * XY :- Zooms both horizontal and vertical axes.
 * X :- Zooms the horizontal axis.
 * Y :- Zooms the vertical axis.
 * ```
 */
export type StockChartZoomMode =
    'XY' |
    'X' |
    'Y';

/**
 * Units used to calculate the size of a strip line.
 * ```props
 * Auto :- Calculates the size automatically.
 * Pixel :- Measures the size in pixels.
 * Years :- Measures the size in years.
 * Months :- Measures the size in months.
 * Days :- Measures the size in days.
 * Hours :- Measures the size in hours.
 * Minutes :- Measures the size in minutes.
 * Seconds :- Measures the size in seconds.
 * ```
 */
export type StockChartStripLineSizeType =
    'Auto' |
    'Pixel' |
    'Years' |
    'Months' |
    'Days' |
    'Hours' |
    'Minutes' |
    'Seconds';

/**
 * Layer used to render a chart element.
 * ```props
 * Behind :- Renders the element behind the chart series.
 * Over :- Renders the element over the chart series.
 * ```
 */
export type StockChartZIndex =
    'Behind' |
    'Over';

/**
 * Vertical alignment options.
 * ```props
 * Top :- Aligns to the top.
 * Middle :- Aligns to the middle.
 * Bottom :- Aligns to the bottom.
 * ```
 */
export type StockChartVerticalAlignment =
    'Top' |
    'Middle' |
    'Bottom';

/**
 * Vertical alignment options for chart-level toolbars.
 * ```props
 * Top :- Aligns to the top.
 * Center :- Aligns to the center.
 * Bottom :- Aligns to the bottom.
 * ```
 */
export type StockChartToolbarVerticalAlignment =
    'Top' |
    'Center' |
    'Bottom';

/**
 * Horizontal alignment options.
 * ```props
 * Left :- Aligns to the left.
 * Center :- Aligns to the center.
 * Right :- Aligns to the right.
 * ```
 */
export type StockChartHorizontalAlignment =
    'Left' |
    'Center' |
    'Right';

/**
 * Value scales supported by Stock Chart axes.
 * ```props
 * Double :- Uses a numeric scale.
 * DateTime :- Uses a date/time scale.
 * Category :- Uses a categorical scale.
 * Logarithmic :- Uses a logarithmic numeric scale.
 * ```
 */
export type StockChartAxisValueType =
    'Double' |
    'DateTime' |
    'Category' |
    'Logarithmic';

/**
 * Time units available for axis intervals.
 * ```props
 * Auto :- Calculates the interval automatically.
 * Years :- Uses yearly intervals.
 * Months :- Uses monthly intervals.
 * Days :- Uses daily intervals.
 * Hours :- Uses hourly intervals.
 * Minutes :- Uses minute intervals.
 * Seconds :- Uses second intervals.
 * ```
 */
export type StockChartAxisIntervalType =
    'Auto' |
    'Years' |
    'Months' |
    'Days' |
    'Hours' |
    'Minutes' |
    'Seconds';

/**
 * Date/time skeleton format categories.
 * ```props
 * Date :- Formats date values.
 * DateTime :- Formats both date and time values.
 * Time :- Formats time values.
 * ```
 */
export type StockChartAxisSkeletonType =
    'Date' |
    'DateTime' |
    'Time';

/**
 * Text overflow behavior.
 * ```props
 * Wrap :- Wraps overflowing text onto additional lines.
 * Trim :- Trims text that exceeds the available space.
 * None :- Does not apply overflow handling.
 * ```
 */
export type StockChartTextOverflow =
    'Wrap' |
    'Trim' |
    'None';

/**
 * Financial price fields used by a series.
 * ```props
 * Open :- Uses the opening price.
 * High :- Uses the highest price.
 * Low :- Uses the lowest price.
 * Close :- Uses the closing price.
 * ```
 */
export type StockChartFinancialField =
    'Open' |
    'High' |
    'Low' |
    'Close';

/**
 * Placement options for data labels.
 * ```props
 * Auto :- Selects a suitable position automatically.
 * Top :- Places the label above the data point.
 * Bottom :- Places the label below the data point.
 * Middle :- Places the label at the middle of the data point.
 * ```
 */
export type StockChartDataLabelPosition =
    'Outer' |
    'Auto' |
    'Top' |
    'Bottom' |
    'Middle';

/**
 * Actions available for overlapping data labels.
 * ```props
 * None :- Displays all labels without modification.
 * Hide :- Hides labels that intersect.
 * Rotate90 :- Rotates intersecting labels by 90 degrees.
 * ```
 */
export type StockChartDataLabelIntersectMode =
    'None' |
    'Hide' |
    'Rotate90';

/**
 * Highlight scope for chart interaction.
 * ```props
 * Point :- Highlights the active data point.
 * Series :- Highlights the active series.
 * Cluster :- Highlights the related points at the active category.
 * ```
 */
export type StockChartHighlightMode =
    'Point' |
    'Series' |
    'Cluster';

/**
 * Units used for annotation coordinates.
 * ```props
 * Pixel :- Measures coordinates in pixels.
 * Point :- Measures coordinates in chart data values.
 * ```
 */
export type StockChartAnnotationCoordinateUnit =
    'Pixel' |
    'Point';

/**
 * Shapes and symbols available for event markers.
 * ```props
 * Circle :- Displays a circle.
 * Square :- Displays a square.
 * Flag :- Displays a flag.
 * Text :- Displays a text marker.
 * Sign :- Displays a sign marker.
 * Triangle :- Displays a triangle.
 * InvertedTriangle :- Displays an inverted triangle.
 * ArrowUp :- Displays an upward arrow.
 * ArrowDown :- Displays a downward arrow.
 * ArrowLeft :- Displays a left arrow.
 * ArrowRight :- Displays a right arrow.
 * Pin :- Displays a pin.
 * ```
 */
export type StockChartEventMarkerType =
    'Circle' |
    'Square' |
    'Flag' |
    'Text' |
    'Sign' |
    'Triangle' |
    'InvertedTriangle' |
    'ArrowUp' |
    'ArrowDown' |
    'ArrowLeft' |
    'ArrowRight' |
    'Pin';

/**
 * Price field used to position an event marker.
 * ```props
 * open :- Positions the marker at the opening price.
 * high :- Positions the marker at the highest price.
 * low :- Positions the marker at the lowest price.
 * close :- Positions the marker at the closing price.
 * ```
 */
export type StockChartEventMarkerPriceField =
    'open' |
    'high' |
    'low' |
    'close';

/**
 * Action reported when a technical indicator changes.
 * ```props
 * Add :- Adds an indicator.
 * Remove :- Removes an indicator.
 * ```
 */
export type StockChartIndicatorChangeAction =
    'Add' |
    'Remove';

/**
 * Display behavior for the Range Navigator tooltip.
 * ```props
 * Always :- Keeps the tooltip visible.
 * OnDemand :- Shows the tooltip during interaction.
 * ```
 */
export type StockChartNavigatorTooltipDisplayMode =
    'Always' |
    'OnDemand';

/**
 * Data types recognized by the Data Table.
 * ```props
 * number :- Formats values as numbers.
 * datetime :- Formats values as date/time values.
 * ```
 */
export type StockChartDataTableValueType =
    'number' |
    'datetime';

/**
 * Text alignment options for Data Table cells.
 * ```props
 * Left :- Aligns text to the left.
 * Right :- Aligns text to the right.
 * ```
 */
export type StockChartDataTableTextAlign =
    'Left' |
    'Right';

/**
 * File formats supported by Data Table export.
 * ```props
 * XLSX :- Exports to an Excel workbook.
 * CSV :- Exports comma-separated values.
 * ```
 */
export type StockChartDataTableExportType =
    'XLSX' |
    'CSV';

/**
 * Horizontal time-axis mapping modes.
 * ```props
 * time :- Positions data by elapsed time.
 * index :- Positions data by sequence index.
 * ```
 */
export type StockChartTimeScaleMode =
    'time' |
    'index';

/**
 * Data field selected for chart time coordinates.
 * ```props
 * x :- Uses the primary time coordinate.
 * xAlt :- Uses the alternate time coordinate.
 * ```
 */
export type StockChartTimeField =
    'x' |
    'xAlt';

/**
 * Time units used for date-range calculations.
 * ```props
 * day :- Uses days.
 * week :- Uses weeks.
 * month :- Uses months.
 * ```
 */
export type StockChartTimeUnit =
    'day' |
    'week' |
    'month';

/**
 * Visibility lifecycle states of the Stock Chart tooltip.
 * ```props
 * visible :- The tooltip is shown.
 * fading :- The tooltip is fading out.
 * hidden :- The tooltip is hidden.
 * ```
 */
export type StockChartTooltipPhase =
    'visible' |
    'fading' |
    'hidden';

/**
 * Interaction types supported by toolbar menu items.
 * ```props
 * radio :- Selects one item from a group.
 * checkbox :- Toggles an item on or off.
 * action :- Runs an action when selected.
 * ```
 */
export type StockChartMenuItemType =
    'radio' |
    'checkbox' |
    'action';

/**
 * Accessibility roles used by toolbar menu items.
 * ```props
 * menuitem :- Identifies a standard menu item.
 * menuitemcheckbox :- Identifies a checkable menu item.
 * menuitemradio :- Identifies a radio menu item.
 * ```
 */
export type StockChartMenuItemRole =
    'menuitem' |
    'menuitemcheckbox' |
    'menuitemradio';

/**
 * Initial focus targets for a toolbar menu.
 * ```props
 * first :- Focuses the first menu item.
 * last :- Focuses the last menu item.
 * checked :- Focuses the checked menu item.
 * ```
 */
export type StockChartMenuFocusTarget =
    'first' |
    'last' |
    'checked';

/**
 * Vertical alignment of the chart area within its available space.
 * ```props
 * Top :- Aligns the chart area to the top.
 * Center :- Centers the chart area vertically.
 * Bottom :- Aligns the chart area to the bottom.
 * ```
 */
export type StockChartChartAreaVerticalAlignment =
    'Top' |
    'Center' |
    'Bottom';

/**
 * Drawing types that create an object on the Stock Chart.
 * ```props
 * TrendLine :- Straight trend line between two anchors.
 * Ray :- Line that extends beyond the second anchor.
 * InfoLine :- Trend line with a statistics label.
 * ExtendedLine :- Line that extends beyond both anchors.
 * TrendAngle :- Trend line that reports its angle.
 * HorizontalLine :- Horizontal price line.
 * HorizontalRay :- Horizontal price ray.
 * CrossLine :- Horizontal and vertical cross line.
 * VerticalLine :- Vertical time line.
 * ParallelChannel :- Two parallel trend lines.
 * RegressionTrend :- Linear regression channel.
 * FlatTopBottom :- Channel with a flat top or bottom.
 * DisjointChannel :- Channel whose bounds are independent.
 * FibRetracement :- Fibonacci retracement levels.
 * FibExtension :- Fibonacci extension levels.
 * Pitchfork :- Standard pitchfork.
 * SchiffPitchfork :- Schiff pitchfork.
 * ModifiedSchiffPitchfork :- Modified Schiff pitchfork.
 * InsidePitchfork :- Inside pitchfork.
 * FibChannel :- Fibonacci channel.
 * FibTimeZone :- Fibonacci time zones.
 * GannBox :- Gann box.
 * GannSquare :- Gann square.
 * GannSquareFixed :- Fixed Gann square.
 * GannFan :- Gann fan.
 * FibSpeedFan :- Fibonacci speed fan.
 * FibTrendTime :- Fibonacci trend-time levels.
 * FibCircles :- Fibonacci circles.
 * Pitchfan :- Pitchfan.
 * FibSpiral :- Fibonacci spiral.
 * FibSpeedArcs :- Fibonacci speed arcs.
 * FibWedge :- Fibonacci wedge.
 * Rectangle :- Rectangle.
 * RotatedRectangle :- Rotated rectangle.
 * Circle :- Circle.
 * Ellipse :- Ellipse.
 * Triangle :- Triangle.
 * Polyline :- Open polyline.
 * Path :- Free path.
 * Curve :- Smooth curve.
 * Arc :- Arc.
 * DoubleCurve :- Double curve.
 * Brush :- Freehand brush stroke.
 * Highlighter :- Freehand highlighter stroke.
 * Text :- Text annotation.
 * AnchoredText :- Text anchored to a bar.
 * Note :- Note annotation.
 * AnchoredNote :- Note anchored to a bar.
 * Callout :- Callout annotation.
 * Comment :- Comment annotation.
 * PriceLabel :- Price label.
 * PriceNote :- Price note.
 * ArrowMarker :- Arrow marker.
 * ArrowMarkLeft :- Left arrow mark.
 * ArrowMarkRight :- Right arrow mark.
 * ArrowMarkUp :- Up arrow mark.
 * ArrowMarkDown :- Down arrow mark.
 * FlagMark :- Flag mark.
 * XABCDPattern :- XABCD pattern.
 * CypherPattern :- Cypher pattern.
 * ABCDPattern :- ABCD pattern.
 * TrianglePattern :- Triangle pattern.
 * ThreeDrives :- Three-drives pattern.
 * HeadAndShoulders :- Head and shoulders pattern.
 * ElliottImpulse :- Elliott impulse wave.
 * ElliottTriangle :- Elliott triangle wave.
 * ElliottTripleCombo :- Elliott triple combination.
 * ElliottCorrection :- Elliott correction wave.
 * ElliottDoubleCombo :- Elliott double combination.
 * CyclicLines :- Cyclic lines.
 * TimeCycles :- Time cycles.
 * SineLine :- Sine line.
 * LongPosition :- Long position.
 * ShortPosition :- Short position.
 * Forecast :- Forecast projection.
 * DateRange :- Date range measurement.
 * PriceRange :- Price range measurement.
 * DatePriceRange :- Date and price range measurement.
 * BarsPattern :- Bars pattern.
 * GhostFeed :- Ghost feed projection.
 * Projection :- Projection.
 * FixedRangeVolumeProfile :- Fixed-range volume profile.
 * ```
 *
 * @private
 */
type StockChartDrawingType =
    'TrendLine' | 'Ray' | 'InfoLine' | 'ExtendedLine' | 'TrendAngle' | 'HorizontalLine' | 'HorizontalRay' | 'CrossLine' |
    'VerticalLine' | 'ParallelChannel' | 'RegressionTrend' | 'FlatTopBottom' | 'DisjointChannel' |
    'FibRetracement' | 'FibExtension' | 'Pitchfork' | 'SchiffPitchfork' | 'ModifiedSchiffPitchfork' | 'InsidePitchfork' |
    'FibChannel' | 'FibTimeZone' | 'GannBox' | 'GannSquare' | 'GannSquareFixed' | 'GannFan' | 'FibSpeedFan' | 'FibTrendTime' |
    'FibCircles' | 'Pitchfan' | 'FibSpiral' | 'FibSpeedArcs' | 'FibWedge' |
    'Rectangle' | 'RotatedRectangle' | 'Circle' | 'Ellipse' | 'Triangle' | 'Polyline' | 'Path' | 'Curve' | 'Arc' | 'DoubleCurve' |
    'Brush' | 'Highlighter' |
    'Text' | 'AnchoredText' | 'Note' | 'AnchoredNote' | 'Callout' | 'Comment' | 'PriceLabel' | 'PriceNote' | 'ArrowMarker' |
    'ArrowMarkLeft' | 'ArrowMarkRight' | 'ArrowMarkUp' | 'ArrowMarkDown' | 'FlagMark' |
    'XABCDPattern' | 'CypherPattern' | 'ABCDPattern' | 'TrianglePattern' | 'ThreeDrives' | 'HeadAndShoulders' | 'ElliottImpulse' |
    'ElliottTriangle' | 'ElliottTripleCombo' | 'ElliottCorrection' | 'ElliottDoubleCombo' | 'CyclicLines' | 'TimeCycles' | 'SineLine' |
    'LongPosition' | 'ShortPosition' | 'Forecast' | 'DateRange' | 'PriceRange' | 'DatePriceRange' | 'BarsPattern' | 'GhostFeed' |
    'Projection' | 'FixedRangeVolumeProfile';

/**
 * Tools of the Stock Chart drawing palette.
 * ```props
 * Select :- Selects and edits drawings.
 * Pan :- Pans the chart.
 * StockChartDrawingType :- Creates a drawing.
 * ```
 */
export type StockChartDrawingToolType = 'Select' | 'Pan' | StockChartDrawingType;

/**
 * Range Navigator overview series types.
 * ```props
 * Line :- Renders the overview as a line.
 * Area :- Renders the overview as an area.
 * StepLine :- Renders the overview as a step line.
 * ```
 */
export type StockChartNavigatorSeriesType =
    'Line' |
    'Area' |
    'StepLine';

/**
 * Tooltip placement.
 * ```props
 * Fixed :- Pins the tooltip to the top-left corner of the plot area, or to `location`.
 * Nearest :- The tooltip follows the pointer.
 * ```
 */
export type StockChartTooltipPosition =
    'Fixed' |
    'Nearest';

/**
 * Tooltip hide behavior after interaction.
 * ```props
 * Click :- The tooltip stays until the next click or tap.
 * Move :- The tooltip fades out after the pointer stops or leaves.
 * ```
 */
export type StockChartFadeOutMode =
    'Click' |
    'Move';

/**
 * Kind of a series shown in the tooltip.
 * ```props
 * Series :- A price or comparison series.
 * Indicator :- A technical indicator.
 * ```
 */
export type StockChartTooltipSeriesCategory =
    'Series' |
    'Indicator';

/**
 * Columns of the Data Table.
 * ```props
 * Date :- Bar date.
 * Open :- Open price.
 * High :- High price.
 * Low :- Low price.
 * Close :- Close price.
 * Volume :- Volume.
 * Change :- Price change.
 * ChangePercent :- Percentage price change.
 * ```
 */
export type StockChartDataTableColumn =
    'Date' |
    'Open' |
    'High' |
    'Low' |
    'Close' |
    'Volume' |
    'Change' |
    'ChangePercent';

/**
 * Legend detail level.
 * ```props
 * Compact :- Shows the values only.
 * Detailed :- Adds labels, volume and change.
 * ```
 */
export type StockChartLegendMode =
    'Compact' |
    'Detailed';

/**
 * Corner of the price pane the legend is placed in.
 * ```props
 * TopLeft :- Top-left corner.
 * TopRight :- Top-right corner.
 * BottomLeft :- Bottom-left corner.
 * BottomRight :- Bottom-right corner.
 * ```
 */
export type StockChartLegendPosition =
    'TopLeft' |
    'TopRight' |
    'BottomLeft' |
    'BottomRight';

/**
 * Origin of a point selection.
 * ```props
 * Chart :- Selected from the chart.
 * DataTable :- Selected from the Data Table.
 * Keyboard :- Selected with the keyboard.
 * Programmatic :- Selected by a method.
 * ```
 */
export type StockChartPointSelectSource =
    'Chart' |
    'DataTable' |
    'Keyboard' |
    'Programmatic';

/**
 * Top toolbar tools.
 * ```props
 * DataTable :- Opens the Data Table.
 * PeriodSelector :- Period buttons.
 * DateRangePicker :- Date range picker.
 * SeriesType :- Series type selector.
 * Trendline :- Trendline selector.
 * Indicators :- Indicator selector.
 * Export :- Export selector.
 * Print :- Print button.
 * ```
 */
export type StockChartTopToolbarToolType =
    'DataTable' |
    'PeriodSelector' |
    'DateRangePicker' |
    'SeriesType' |
    'Trendline' |
    'Indicators' |
    'Export' |
    'Print';

/**
 * PDF page orientation used by Stock Chart export.
 * ```props
 * Portrait :- Portrait page.
 * Landscape :- Landscape page.
 * ```
 */
export type StockChartPdfPageOrientation =
    'Portrait' |
    'Landscape';

/**
 * Unit used by a period button.
 * ```props
 * Years :- Selects the last interval years of the data.
 * Quarter :- Selects the last interval quarters of the data.
 * Months :- Selects the last interval months of the data.
 * Weeks :- Selects the last interval weeks of the data.
 * Days :- Selects the last interval days of the data.
 * Hours :- Selects the last interval hours of the data.
 * Minutes :- Selects the last interval minutes of the data.
 * Seconds :- Selects the last interval seconds of the data.
 * YTD :- Selects from the first day of the year of the last data point.
 * All :- Selects the complete data range.
 * ```
 */
export type StockChartPeriodIntervalType =
    'Years' |
    'Quarter' |
    'Months' |
    'Weeks' |
    'Days' |
    'Hours' |
    'Minutes' |
    'Seconds' |
    'YTD' |
    'All';

/**
 * Magnet modes used while placing and editing drawing anchors.
 * ```props
 * None :- Does not snap anchors.
 * Weak :- Snaps anchors within the snap threshold.
 * Strong :- Always snaps anchors to the nearest price.
 * ```
 */
export type StockChartMagnetMode =
    'None' |
    'Weak' |
    'Strong';

/**
 * Price of a bar that drawing anchors snap to.
 * ```props
 * OHLC :- Snaps to the nearest of open, high, low and close.
 * Open :- Snaps to the open price.
 * High :- Snaps to the high price.
 * Low :- Snaps to the low price.
 * Close :- Snaps to the close price.
 * ```
 */
export type StockChartSnapTarget =
    'OHLC' |
    'Open' |
    'High' |
    'Low' |
    'Close';

/**
 * Persistence scope of drawings.
 * ```props
 * SymbolInterval :- Stores drawings per symbol and interval.
 * Symbol :- Stores drawings per symbol.
 * Global :- Stores one set of drawings.
 * ```
 */
export type StockChartDrawingPersistenceScope =
    'SymbolInterval' |
    'Symbol' |
    'Global';

/**
 * Actions applied when axis labels intersect.
 * ```props
 * None :- Leaves all labels unchanged.
 * Hide :- Hides labels that intersect.
 * Wrap :- Wraps intersecting labels.
 * Trim :- Trims intersecting label text.
 * MultipleRows :- Places labels on multiple rows.
 * Rotate45 :- Rotates intersecting labels by 45 degrees.
 * Rotate90 :- Rotates intersecting labels by 90 degrees.
 * ```
 */
export type StockChartLabelIntersectMode =
    'None' |
    'Hide' |
    'Wrap' |
    'Trim' |
    'MultipleRows' |
    'Rotate45' |
    'Rotate90';

/**
 * Buttons of the Stock Chart zoom toolbar.
 * ```props
 * ZoomIn :- Narrows the visible range around its center.
 * ZoomOut :- Widens the visible range around its center.
 * Pan :- Moves the visible range.
 * Reset :- Shows the whole data range.
 * ```
 */
export type StockChartZoomToolbarItem =
    'ZoomIn' |
    'ZoomOut' |
    'Pan' |
    'Reset';
