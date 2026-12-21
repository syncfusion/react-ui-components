/**
 * Defines the series type used to render the data in the range navigator.
 *
 * ```props
 * Line :- Renders the data as a line series connecting the data points.
 * Area :- Renders the data as an area series filled below the line.
 * StepLine :- Renders the data as a step line series with horizontal and vertical segments.
 * Spline :- Renders the data as a smooth curve passing through the data points.
 * SplineArea :- Renders the data as a smooth curve with the area below it filled.
 * Column :- Renders the data as vertical columns.
 * ```
 *
 * @default 'Line'
 * @public
 */
export type RangeNavigatorType =
    'Line' |
    'Area' |
    'StepLine' |
    'Spline' |
    'SplineArea' |
    'Column';

/**
 * @private
 * Provides the value type for the range navigator series type.
 */
export type RangeNavigatorTypeValue = RangeNavigatorType;

/**
 * Defines the shape of the slider thumb.
 * ```props
 * Circle :- Renders the thumb as a circle.
 * Rectangle :- Renders the thumb as a rectangle.
 * ```
 *
 * @default 'Circle'
 */
export type ThumbType =
    'Circle' |
    'Rectangle';

/**
 * @private
 * Provides the value type for the thumb shape.
 */
export type ThumbTypeValue = ThumbType;

/**
 * Defines when the tooltip is displayed.
 * ```props
 * Always :- Keeps the tooltip visible at all times.
 * OnDemand :- Displays the tooltip only while the thumb is hovered or dragged.
 * ```
 *
 * @default 'OnDemand'
 */
export type TooltipDisplayMode =
    'Always' |
    'OnDemand';

/**
 * @private
 * Provides the value type for the tooltip display mode.
 */
export type TooltipDisplayModeValue = TooltipDisplayMode;

/**
 * Represents the data type used for axis values.
 * ```props
 * Double :- Represents a numeric axis. Suitable for continuous numerical data.
 * DateTime :- Represents a DateTime axis. Used for time-based data.
 * Logarithmic :- Represents a logarithmic axis. Useful for data with exponential scale.
 * DateTimeCategory :- Represents a date-based category axis that displays each date as a distinct category while preserving date-time label formatting.
 * ```
 *
 * @default 'Double'
 */
export type RangeValueType =
    'Double' |
    'DateTime' |
    'Logarithmic' |
    'DateTimeCategory';

/**
 * @private
 * Provides the value type for the range navigator axis value type.
 */
export type RangeValueTypeValue = RangeValueType;

/**
 * Defines the alignment of secondary labels.
 * ```props
 * Near :- Aligns labels to the near side of the axis.
 * Middle :- Aligns labels to the middle of the axis.
 * Far :- Aligns labels to the far side of the axis.
 * ```
 *
 * @default 'Middle'
 */
export type LabelAlignment =
    'Near' |
    'Middle' |
    'Far';

/**
 * @private
 * Provides the value type for secondary label alignment.
 */
export type LabelAlignmentValue = LabelAlignment;

/**
 * Defines the action to take when axis labels intersect.
 * ```props
 * None :- Displays all labels without any modification.
 * Hide :- Hides the label when it intersects.
 * ```
 *
 * @default 'Hide'
 */
export type RangeLabelIntersectAction =
    'None' |
    'Hide';

/**
 * @private
 * Provides the value type for the label intersection action.
 */
export type RangeLabelIntersectActionValue = RangeLabelIntersectAction;

/**
 * Defines how axis labels are positioned relative to the tick marks.
 * ```props
 * BetweenTicks :- Render the label between the tick marks.
 * OnTicks :- Render the label directly on the tick marks.
 * Auto :- Automatically determines the label placement based on the axis type.
 * ```
 *
 * @default 'Auto'
 */
export type LabelPlacement =
    'BetweenTicks' |
    'OnTicks' |
    'Auto';

/**
 * @private
 * Provides the backward-compatible type for navigator label placement.
 */
export type NavigatorPlacement =
    'BetweenTicks' |
    'OnTicks' |
    'Auto';

/**
 * @private
 * Provides the value type for navigator label placement.
 */
export type NavigatorPlacementValue = NavigatorPlacement;

/**
 * Specifies the interval type for a datetime axis.
 * ```props
 * Auto :- Automatically determines the interval based on the data.
 * Years :- Sets the interval in years.
 * Quarter :- Sets the interval in quarters.
 * Months :- Sets the interval in months.
 * Weeks :- Sets the interval in weeks.
 * Days :- Sets the interval in days.
 * Hours :- Sets the interval in hours.
 * Minutes :- Sets the interval in minutes.
 * Seconds :- Sets the interval in seconds.
 * ```
 *
 * @default 'Auto'
 */
export type RangeIntervalType =
    'Auto' |
    'Years' |
    'Quarter' |
    'Months' |
    'Weeks' |
    'Days' |
    'Hours' |
    'Minutes' |
    'Seconds';

/**
 * @private
 * Provides the value type for the range navigator interval.
 */
export type RangeIntervalTypeValue = RangeIntervalType;

/**
 * Defines the position of ticks or labels relative to the axis line.
 * ```props
 * Inside :- Positions ticks or labels inside the axis line.
 * Outside :- Positions ticks or labels outside the axis line.
 * ```
 *
 * @default 'Outside'
 */
export type AxisElementPosition =
    'Inside' |
    'Outside';

/**
 * @private
 * Provides the value type for the axis position.
 */
export type AxisPositionValue = AxisElementPosition;

/**
 * Specifies the types of skeleton formats available for date and time formatting.
 * ```props
 * Date :- Formats only the date.
 * DateTime :- Formats both date and time.
 * Time :- Formats only the time.
 * ```
 *
 * @default 'DateTime'
 */
export type SkeletonType =
    'Date' |
    'DateTime' |
    'Time';

/**
 * @private
 * Provides the value type for the skeleton type.
 */
export type SkeletonTypeValue = SkeletonType;

/**
 * Defines the built-in themes available for rendering the range navigator.
 * ```props
 * Material :- Renders the range navigator using the Material theme.
 * MaterialDark :- Renders the range navigator using the Material dark theme.
 * Tailwind :- Renders the range navigator using the Tailwind theme.
 * TailwindDark :- Renders the range navigator using the Tailwind dark theme.
 * Bootstrap :- Renders the range navigator using the Bootstrap theme.
 * BootstrapDark :- Renders the range navigator using the Bootstrap dark theme.
 * ```
 *
 * @default 'Material'
 */
export type Theme =
    'Material' |
    'MaterialDark' |
    'Tailwind' |
    'TailwindDark' |
    'Bootstrap' |
    'BootstrapDark';

/**
 * Defines the legacy theme values retained for backward compatibility.
 * ```props
 * Material :- Renders the range navigator using the Material theme.
 * MaterialDark :- Renders the range navigator using the Material dark theme.
 * Material3 :- Renders the range navigator using the Material 3 theme.
 * Material3Dark :- Renders the range navigator using the Material 3 dark theme.
 * Tailwind :- Renders the range navigator using the Tailwind theme.
 * TailwindDark :- Renders the range navigator using the Tailwind dark theme.
 * Bootstrap :- Renders the range navigator using the Bootstrap theme.
 * BootstrapDark :- Renders the range navigator using the Bootstrap dark theme.
 * ```
 *
 * @private
 */
export type RangeNavigatorTheme =
    'Material' |
    'MaterialDark' |
    'Material3' |
    'Material3Dark' |
    'Tailwind' |
    'TailwindDark' |
    'Bootstrap' |
    'BootstrapDark';

/**
 * @private
 * Provides the value type for the legacy range navigator theme.
 */
export type RangeNavigatorThemeValue = RangeNavigatorTheme;

/**
 * @private
 * Provides a backward-compatible alias for the range navigator theme.
 */
export type ChartTheme = RangeNavigatorTheme;

/**
 * @private
 * Provides the value type for the chart theme.
 */
export type ChartThemeValue = ChartTheme;

/**
 * Defines the supported export formats for range navigator export functionality.
 * ```props
 * PNG :- Exports the range navigator as a portable network graphics image.
 * JPEG :- Exports the range navigator as a JPEG image.
 * SVG :- Exports the range navigator as a scalable vector graphics file.
 * PDF :- Exports the range navigator as a PDF document.
 * ```
 */
export type ExportType =
    'PNG' |
    'JPEG' |
    'SVG' |
    'PDF';

/**
 * @private
 * Retains additional export formats for backward-compatible usage.
 */
export type ExportTypeValue =
    ExportType;

/**
 * PDF page orientation type imported from @syncfusion/pdf-export.
 * Use this type for PDF export orientation parameters.
 *
 * Possible values:
 * - `'Landscape'` - Uses landscape page orientation.
 * - `'Portrait'` - Uses portrait page orientation.
 *
 * @public
 */
export type PdfPageOrientation = 'Landscape' | 'Portrait';

/**
 * Defines the font style.
 * ```props
 * Normal :- Uses normal font styling.
 * Italic :- Uses italic font styling.
 * ```
 *
 * @private
 */
export type FontStyle =
    'Normal' |
    'Italic';

/**
 * @private
 * Provides the value type for font style.
 */
export type FontStyleValue = FontStyle;

/**
 * Defines the alignment of text within a container.
 * ```props
 * Near :- Aligns text to the start (left for horizontal, top for vertical).
 * Center :- Centers text within the container.
 * Far :- Aligns text to the end (right for horizontal, bottom for vertical).
 * ```
 *
 * @default 'Center'
 */
export type Alignment =
    'Near' |
    'Center' |
    'Far';

/**
 * @private
 * Provides the value type for text alignment.
 */
export type AlignmentValue = Alignment;

/**
 * Defines how range navigator text should behave when it exceeds the boundaries of its container.
 * ```props
 * None :- Displays the full text even if it overlaps with other elements.
 * Wrap :- Breaks the text into multiple lines to fit within the container.
 * Trim :- Cuts off the text and may append ellipsis if it exceeds the container width.
 * ```
 *
 * @default 'Wrap'
 */
export type TextOverflow =
    'None' |
    'Wrap' |
    'Trim';

/**
 * @private
 * Provides the value type for text overflow.
 */
export type TextOverflowValue = TextOverflow;
