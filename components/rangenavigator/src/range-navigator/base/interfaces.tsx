/**
 * Public contracts of the Pure React Range Navigator.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { DataManager, Query } from '@syncfusion/react-data';
import type {
    Alignment, AxisElementPosition, LabelAlignment,
    LabelPlacement, RangeIntervalType,
    RangeLabelIntersectAction, RangeNavigatorTheme,
    RangeNavigatorType, RangeValueType, SkeletonType,
    TextOverflow, ThumbType, ThumbTypeValue, TooltipDisplayMode
} from './enum';

/** Font settings.
 * @private
 */
export interface FontModel {
    fontStyle?: string | null;
    size?: string | null;
    fontWeight?: string | null;
    color?: string | null;
    textAlignment?: Alignment;
    fontFamily?: string | null;
    opacity?: number;
    textOverflow?: TextOverflow;
}

/** Border settings. */
/** @private */
export interface BorderModel {
    color?: string | null;
    width?: number | null;
    dashArray?: string;
}

/** Margin settings. */
/** @private */
export interface MarginModel {
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
}

/** Major grid line settings. */
/** @private */
export interface MajorGridLinesModel {
    width?: number;
    dashArray?: string;
    color?: string;
}

/** Major tick line settings. */
/** @private */
export interface MajorTickLinesModel {
    width?: number;
    height?: number;
    color?: string;
}

/** Series animation settings. */
/** @private */
export interface AnimationModel {
    enable?: boolean;
    duration?: number;
    delay?: number;
}

/**
 * Width and height measurements in pixels.
 * @public
 */
export interface Size {
    width: number;
    height: number;
}

/**
 * Defines a rectangle using its origin, width, and height.
 * @public
 */
export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Remote / deferred data contract. Any object exposing `executeQuery(query)` (for example an
 * `@syncfusion/ej2-data` DataManager) is accepted. Plain promises of arrays are accepted as well.
 * @private
 */
export interface DataManagerLike {
    executeQuery(query?: Query | string): PromiseLike<{ result?: object[]; count?: number } | object[]>;
}

/**
 * Data source accepted by the Range Navigator and its series.
 * The root `dataSource` defaults to `null`. When a series `dataSource` is omitted, it uses the root data source.
 *
 * @default []
 * @public
 */
export type RangeDataSource = object[] | DataManager | DataManagerLike | PromiseLike<object[]> | null;

/* ------------------------------------------------------------------ */
/* Child configuration                                                 */
/* ------------------------------------------------------------------ */

/**
 * Configures a data series for rendering in the Range Navigator.
 * Series can be added using the SeriesCollection and Series child components.
 *
 * @example
 * ```tsx
 * <SeriesCollection>
 *   <Series
 *     dataSource={data}
 *     type="Area"
 *     xName="date"
 *     yName="value"
 *     fill="blue"
 *     animation={{ enable: true, duration: 500 }}
 *   />
 * </SeriesCollection>
 * ```
 */
export interface RangeNavigatorSeriesProps {

    /**
     * Specifies the data source for the series.
     * Can be an array of JSON objects or an instance of `DataManager`.
     *
     * @default []
     */
    dataSource?: object | DataManager;

    /**
     * Specifies the field name that contains the X-axis values in the data source.
     *
     * @default ''
     */
    xName?: string;

    /**
     * Specifies the field name that contains the Y-axis values in the data source.
     *
     * @default ''
     */
    yName?: string;

    /**
     * Specifies the query used to filter or retrieve data for the series.
     *
     * @default undefined
     */
    query?: Query | string;

    /**
     * Specifies the type used to render the series.
     *
     * @default 'Line'
     */
    type?: RangeNavigatorType;

    /**
     * Specifies the animation settings for the series.
     *
     * @default { enable: true, duration: 1000, delay: 0 }
     */
    animation?: RangeNavigatorAnimationProps;

    /**
     * Specifies the border settings for area series.
     *
     * @default { color: 'transparent', width: 2, dashArray: '' }
     */
    border?: RangeNavigatorBorderProps;

    /**
     * Specifies the fill color of the series.
     * When set to an empty string, the theme-defined series color is used.
     *
     * @default ''
     */
    fill?: string;

    /**
     * Specifies the stroke color of the series.
     *
     * @default ''
     */
    stroke?: string;

    /**
     * Specifies the width of the series stroke in pixels.
     *
     * @default 1
     */
    strokeWidth?: number;

    /**
     * Specifies the width of the series element.
     *
     * @default 1
     * @private
     */
    width?: number;

    /**
     * Specifies the opacity of the series.
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Specifies the dash pattern of the series stroke.
     * Use a sequence of comma- or space-separated numbers to define alternating lengths of dashes and gaps.
     *
     * @default '0'
     */
    dashArray?: string;
}

/** Thumb settings (EJ2 `ThumbSettingsModel`). */
/** @private */
export interface ThumbSettingsProps {
    width?: number;
    height?: number;
    border?: RangeNavigatorBorderProps;
    fill?: string;
    type?: ThumbTypeValue;
}

/**
 * Navigator style settings.
 *
 * Configures the visual appearance of the Range Navigator selection region and thumb controls.
 *
 * @example
 * ```tsx
 * <NavigatorStyleSettings
 *   selectedRegionColor="rgba(0, 123, 255, 0.3)"
 *   unselectedRegionColor="rgba(100, 100, 100, 0.1)"
 * >
 *   <ThumbSettings width={15} height={20} fill="blue" type="Circle" />
 * </NavigatorStyleSettings>
 * ```
 * @private
 */
export interface NavigatorStyleSettingsProps {
    selectedRegionColor?: string | null;
    unselectedRegionColor?: string | null;
    selectedRegionOpacity?: number;
    unselectedRegionOpacity?: number;
    thumb?: ThumbSettingsProps;
    children?: ReactNode;
}

/**
 * Defines the tooltip settings for the Range Navigator.
 * Configures the appearance and behavior of tooltips displayed for the selected range.
 *
 */
export interface RangeNavigatorTooltipProps {

    /**
     * Enables or disables the tooltip.
     *
     * @default true
     */
    enable?: boolean;

    /**
     * Specifies the opacity of the tooltip, where `0` is fully transparent and `1` is fully opaque.
     *
     * @default 0.75
     */
    opacity?: number;

    /**
     * Specifies the fill color of the tooltip.
     * When set to an empty string, the theme-defined tooltip background color is used.
     *
     * @default ''
     */
    fill?: string;

    /**
     * Specifies the format used for displaying the selected range values.
     *
     * @default ''
     */
    format?: string;

    /**
     * Specifies the text style settings for the tooltip content.
     *
     * @default { fontFamily: '', size: '12px', fontStyle: 'Normal', fontWeight: '', color: '', textAlignment: 'Center', opacity: 1, textOverflow: 'Wrap' }
     */
    textStyle?: RangeNavigatorLabelStyleProps;

    /**
     * Specifies the border settings for the tooltip.
     *
     * @default { color: '', width: null, dashArray: '' }
     */
    border?: RangeNavigatorBorderProps;

    /**
     * Specifies when the tooltip should be displayed.
     *
     * @default 'OnDemand'
     */
    displayMode?: TooltipDisplayMode;
}

/** @private */
export interface IResizeRangeNavigatorEventArgs {
    name: string;
    previousSize: Size;
    currentSize: Size;
    rangeNavigator: RangeNavigatorRef | null;
}

/**
 * A data point included in the selected range.
 *
 * @public
 */
export interface RangeSelectedData {
    x: Date | number | string;
    y: number;
}

/**
 * `changed` event arguments.
 *
 * Fires when the user changes the selected range by interacting with the slider or thumb controls.
 * Provides detailed information about the new selection and zoom state.
 * @private
 */
export interface IChangedEventArgs {
    name: string;
    cancel: boolean;
    start: number | Date;
    end: number | Date;
    selectedData: RangeSelectedData[];
    zoomPosition: number;
    zoomFactor: number;
    selectedPeriod: string;
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

/**
 * Range Navigator root properties.
 *
 * Configures the behavior, appearance, and data display of the Range Navigator component.
 * Supports declarative child configuration through Margin, Border, LabelStyle, GridLines, TickLines,
 * SeriesCollection, Tooltip, and NavigatorStyleSettings with nested ThumbSettings.
 *
 * @example
 * ```tsx
 * <RangeNavigator valueType="DateTime" minimum={new Date(2020, 0, 1)} maximum={new Date(2024, 0, 1)}>
 *   <Margin left={10} right={10} top={10} bottom={10} />
 *   <Border color="#cccccc" width={1} />
 *   <LabelStyle fontFamily="Arial" size="12px" color="#333333" />
 *   <MajorGridLines color="#eeeeee" width={1} />
 *   <MajorTickLines color="#666666" width={1} height={5} />
 *   <SeriesCollection>
 *     <Series dataSource={data} xName="x" yName="y" type="Area" fill="blue" />
 *   </SeriesCollection>
 *   <Tooltip enable />
 *   <NavigatorStyleSettings selectedRegionColor="#4285f4">
 *     <ThumbSettings width={20} height={20} type="Circle" />
 *   </NavigatorStyleSettings>
 * </RangeNavigator>
 * ```
 * @private
 */
export interface RangeNavigatorProps {
    /**
     * Specifies the unique identifier of the Range Navigator container element.
     * A unique id is automatically generated if omitted.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies child elements to be rendered within the Range Navigator.
     * Includes layout, axis-style, series, tooltip, and navigator-style child components.
     *
     * @private
     */
    children?: ReactNode;

    /**
     * Specifies the width of the Range Navigator container.
     * Width of the complete component. Accepts CSS width values such as '100%', '800px', or '80vw'.
     *
     * @default '600px'
     */
    width?: string;

    /**
     * Specifies the height of the Range Navigator container.
     * Height of the complete component. Accepts CSS height values such as '400px' or '50vh'.
     *
     * @default '120px'
     */
    height?: string;

    /**
     * Specifies the minimum value for the axis.
     * For numeric axes, accepts a number; for DateTime axes, accepts a Date object or null for auto-calculation.
     * Defaults to the minimum data value when null.
     *
     * @default null
     */
    minimum?: number | Date | null;

    /**
     * Specifies the maximum value for the axis.
     * For numeric axes, accepts a number; for DateTime axes, accepts a Date object or null for auto-calculation.
     * Defaults to the maximum data value when null.
     *
     * @default null
     */
    maximum?: number | Date | null;

    /**
     * Specifies the interval between major axis ticks and grid lines.
     * The actual interval is calculated based on the axis range when null.
     * For DateTime axes, the interval count is combined with intervalType to define the step.
     *
     * @default null
     */
    interval?: number | null;

    /**
     * Specifies the interval type for DateTime and DateTimeCategory value types.
     * Determines the grouping unit (e.g., Years, Months, Days, Hours, Minutes, Seconds).
     * Ignored for Double and Logarithmic value types.
     *
     * @default 'Auto'
     */
    intervalType?: RangeIntervalType;

    /**
     * Specifies the action to take when axis labels overlap.
     * 'Hide' removes overlapping labels; 'None' displays all labels regardless of overlap.
     *
     * @default 'Hide'
     */
    labelIntersectAction?: RangeLabelIntersectAction;

    /**
     * Specifies the logarithmic base for Logarithmic value type axes.
     * Common values are 10 (common log) and 2 (binary log).
     * Ignored for Double, DateTime, and DateTimeCategory value types.
     *
     * @default 10
     */
    logBase?: number;

    /**
     * Specifies the data type of the axis values.
     * - 'Double': Numeric axis.
     * - 'DateTime': Date-time axis.
     * - 'Logarithmic': Logarithmic axis (for data spanning multiple orders of magnitude).
     * - 'DateTimeCategory': Date-time category axis (for categorical date-time data).
     *
     * @default 'Double'
     */
    valueType?: RangeValueType;

    /**
     * Specifies the data source for the Range Navigator.
     * Can be an array of JSON objects or an instance of `DataManager`.
     *
     * @default null
     */
    dataSource?: object | DataManager;

    /**
     * Specifies the field name that contains X-axis values in the data source.
     *
     * @default null
     */
    xName?: string | null;

    /**
     * Specifies the field name that contains Y-axis values in the data source.
     *
     * @default null
     */
    yName?: string | null;

    /**
     * Specifies a Query to filter or retrieve data from the data source.
     *
     * @default undefined
     */
    query?: Query | string;

    /**
     * Specifies the position of the axis labels relative to the axis.
     * 'Outside' places labels above the axis; 'Inside' places labels within the plot area.
     *
     * @default 'Outside'
     */
    labelPosition?: AxisElementPosition;

    /**
     * Specifies the placement of labels relative to ticks on the axis.
     * 'OnTicks' places labels aligned with ticks; 'BetweenTicks' places labels between ticks; 'Auto' chooses automatically.
     *
     * @default 'Auto'
     */
    labelPlacement?: LabelPlacement;

    /**
     * Enables grouping of axis labels by the specified interval type.
     * When enabled, labels are grouped by the unit specified in the groupBy property (e.g., by Year or Month).
     *
     * @default false
     */
    enableGrouping?: boolean;

    /**
     * Enables deferred update mode, deferring the changed event and data updates until user interaction is complete.
     * When enabled, the Range Navigator does not fire the changed event during drag operations, only at the end.
     *
     * @default false
     */
    enableDeferredUpdate?: boolean;

    /**
     * Allows the data source to include interval data (data points at interval boundaries).
     * When enabled, interval data is included in the range selection.
     *
     * @default false
     */
    /**
     * Enables snapping the selected range to the nearest data points.
     * @default false
     */
    allowSnapping?: boolean;

    allowIntervalData?: boolean;

    /**
     * Enables the use of thousands separators (commas or locale-specific delimiters) in numeric axis labels.
     * When enabled, numbers like 1000 are displayed as '1,000'.
     *
     * @default false
     */
    useGroupingSeparator?: boolean;

    /**
     * Specifies the interval type to use for grouping axis labels when enableGrouping is true.
     * Only applies when enableGrouping is enabled.
     * Typical values for DateTime axes: 'Years', 'Months', 'Days'.
     *
     * @default null
     */
    groupBy?: RangeIntervalType | null;

    /**
     * Specifies the position of the major tick marks relative to the axis.
     * 'Outside' places ticks outside the plot area; 'Inside' places ticks inside.
     *
     * @default 'Outside'
     */
    tickPosition?: AxisElementPosition;

    /**
     * Specifies the visual theme applied to the Range Navigator.
     * Predefined themes include 'Material', 'MaterialDark', 'Material3', 'Material3Dark', 'Tailwind', 'TailwindDark', 'Bootstrap', and 'BootstrapDark'.
     *
     * @default 'Material'
     */
    theme?: RangeNavigatorTheme;

    /**
     * Specifies the currently selected range as an array [start, end].
     * Both values must be within the minimum and maximum bounds.
     * For DateTime axes, accepts Date objects; for numeric axes, accepts numbers.
     * Updates trigger the changed event.
     *
     * @default []
     */
    value?: (number | Date)[];

    /**
     * Specifies the background color of the Range Navigator plot area.
     * Accepts any valid CSS color string, including hexadecimal, rgba, and named colors.
     * An empty string uses the theme default background.
     *
     * @default ''
     */
    background?: string;

    /**
     * Specifies the format string for axis labels using ICU date format patterns or .NET numeric format strings.
     * Examples: 'y/MM/dd' for dates, 'n2' for numbers with 2 decimal places.
     * When empty, automatic formatting based on value type is applied.
     *
     * @default ''
     */
    labelFormat?: string;

    /**
     * Specifies the skeleton format pattern for date formatting.
     * The skeleton is used in conjunction with the locale to determine the date format.
     * Examples: 'yMd', 'yMMMd'.
     *
     * @default ''
     */
    skeleton?: string;

    /**
     * Specifies the type of skeleton pattern used for date formatting.
     * 'Date' applies date skeleton patterns; 'DateTime' applies date-time patterns; 'Time' applies time patterns.
     *
     * @default 'DateTime'
     */
    skeletonType?: SkeletonType;

    /**
     * Specifies the alignment of secondary labels (grouping labels when enableGrouping is true).
     * 'Near' aligns to the start; 'Middle' aligns to the center; 'Far' aligns to the end of the interval.
     *
     * @default 'Middle'
     */
    secondaryLabelAlignment?: LabelAlignment;

    /**
     * Specifies the locale identifier for date, time, and number formatting.
     * Accepts standard BCP 47 language tags (e.g., 'en-US', 'de-DE', 'fr-FR').
     *
     * @default 'en-US'
     */
    locale?: string;

    /**
     * Fires after the Range Navigator has been resized.
     * Provides information about the previous and current container sizes.
     *
     * @event resized
     */
    resized?: (args: RangeNavigatorResizedEventArgs) => void;

    /**
     * Fires when the user changes the selected range through interaction.
     * Provides detailed information about the new range (start, end, selected data) and zoom state.
     * Not fired during programmatic value updates unless the underlying data changes.
     *
     * @event changed
     */
    changed?: (args: RangeNavigatorChangedEventArgs) => void;

}

/**
 * Internal root model used by the rendering pipeline.
 *
 * Extends the public component contract with implementation-only compatibility fields. Consumer
 * code should use the documented component props and declarative children instead.
 *
 * @private
 */
export type RangeNavigatorModel = Omit<RangeNavigatorProps, 'dataSource'> & {
    /**
     * Data source used when no series-level data source is provided.
     *
     * @private
     */
    dataSource?: object | DataManager;

    /**
     * Field containing the X-axis values in the root data source.
     *
     * @private
     */
    xName?: string | null;

    /**
     * Field containing the Y-axis values in the root data source.
     *
     * @private
     */
    yName?: string | null;

    /**
     * CSS class name applied to the root element.
     *
     * @private
     */
    className?: string;

    /**
     * Inline styles applied to the root element.
     *
     * @private
     */
    style?: CSSProperties;

    /**
     * Query applied to the root data source.
     *
     * @private
     */
    query?: Query | string;

    /**
     * Series configurations used when no SeriesCollection child is registered.
     *
     * @private
     */
    series?: RangeNavigatorSeriesProps[];

    /**
     * Tooltip settings used when no Tooltip child is registered.
     *
     * @private
     */
    tooltip?: RangeNavigatorTooltipProps;

    /**
     * Duration of root-level animations, in milliseconds.
     *
     * @private
     */
    animationDuration?: number;


    /**
     * Axis label font settings used when no LabelStyle child is registered.
     *
     * @private
     */
    labelStyle?: FontModel;

    /**
     * Major grid line settings used when no GridLines child is registered.
     *
     * @private
     */
    majorGridLines?: MajorGridLinesModel;

    /**
     * Major tick line settings used when no TickLines child is registered.
     *
     * @private
     */
    majorTickLines?: MajorTickLinesModel;

    /**
     * Navigator style settings used when no NavigatorStyleSettings child is registered.
     *
     * @private
     */
    navigatorStyleSettings?: NavigatorStyleSettingsProps;

    /**
     * Navigator border settings used when no Border child is registered.
     *
     * @private
     */
    navigatorBorder?: BorderModel;

    /**
     * Layout margins used when no Margin child is registered.
     *
     * @private
     */
    margin?: MarginModel;
};

/**
 * Public ref of the Range Navigator.
 *
 * Provides the root element used by the standalone print and export functions.
 *
 * @example
 * ```tsx
 * import { print, export, RangeNavigator } from '@syncfusion/react-rangenavigator';
 *
 * const rangeRef = useRef<RangeNavigatorRef>(null);
 * return <>
 *   <RangeNavigator ref={rangeRef} {...props} />
 *   <button onClick={() => print(rangeRef.current?.element)}>Print</button>
 *   <button onClick={() => export(rangeRef.current?.element, 'PDF', 'chart.pdf')}>Export</button>
 * </>
 * ```
 * @private
 */
export interface RangeNavigatorRef {
    /** Root element of the Range Navigator. */
    element: HTMLDivElement | null;
}


/**
 * Internal configuration for the Range Navigator series collection.
 * Not part of the public API; use SeriesCollection component directly.
 *
 * @private
 */
export interface RangeNavigatorSeriesCollectionProps {
    /** Series components registered in the collection. */
    children?: ReactNode;
}

/**
 * Defines the appearance settings for the Range Navigator thumbs.
 */
export interface RangeNavigatorThumbSettingsProps {

    /**
     * Specifies the width of the thumb in pixels.
     *
     * @default 20
     */
    width?: number;

    /**
     * Specifies the height of the thumb in pixels.
     *
     * @default 20
     */
    height?: number;

    /**
     * Specifies the border settings for the thumb.
     *
     * @default { color: '', width: 1, dashArray: '' }
     */
    border?: RangeNavigatorBorderProps;

    /**
     * Specifies the fill color of the thumb.
     *
     * @default 'rgba(250, 250, 250, 1)'
     */
    fill?: string;

    /**
     * Specifies the shape of the thumb.
     *
     * @default 'Circle'
     */
    type?: ThumbType;
}

/**
 * Public navigator selection and unselected-region styling settings.
 */
export interface RangeNavigatorStyleProps {

    /**
     * Fill color of the selected region.
     * An empty string uses the theme selected-region color.
     *
     * @default ''
     */
    selectedRegionColor?: string;

    /**
     * Fill color of the unselected regions.
     * An empty string uses the theme unselected-region color.
     *
     * @default ''
     */
    unselectedRegionColor?: string;

    /**
     * Opacity applied to the selected region.
     *
     * @default 1
     */
    selectedRegionOpacity?: number;

    /**
     * Opacity applied to the unselected regions.
     *
     * @default 1
     */
    unselectedRegionOpacity?: number;

    /**
     * Thumb configuration nested in the style settings.
     *
     * @default { width: 20, height: 20, border: { color: '', width: 1, dashArray: '' }, fill: 'rgba(250, 250, 250, 1)', type: 'Circle' }
     */
    thumb?: RangeNavigatorThumbSettingsProps;

    /**
     * Nested thumb settings component.
     *
     * @private
     */
    children?: ReactNode;
}

/**
 * Defines the typography settings for Range Navigator labels.
 *
 */
export interface RangeNavigatorLabelStyleProps {

    /**
     * Specifies the font family for the labels.
     *
     * @default ''
     */
    fontFamily?: string;

    /**
     * Specifies the font size for the labels.
     *
     * @default ''
     */
    size?: string;

    /**
     * Specifies the font style for the labels.
     *
     * @default ''
     */
    fontStyle?: string;

    /**
     * Specifies the font weight for the labels.
     *
     * @default ''
     */
    fontWeight?: string;

    /**
     * Specifies the color of the label text.
     *
     * @default ''
     */
    color?: string;

    /**
     * Specifies the opacity of the label text, where `0` is fully transparent and `1` is fully opaque.
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Specifies the horizontal alignment of the label text.
     *
     * @default 'Center'
     */
    textAlignment?: Alignment;
}

/**
 * Defines the border settings for the Range Navigator.
 * @public
 */
export interface RangeNavigatorBorderProps {

    /**
     * Specifies the color of the border.
     *
     * @default ''
     */
    color?: string;

    /**
     * Specifies the width of the border in pixels.
     *
     * @default 1
     */
    width?: number;

    /**
     * Specifies the dash pattern of the border stroke.
     *
     * @default ''
     */
    dashArray?: string;
}

/**
 * Defines the margin settings for the Range Navigator.
 */
export interface RangeNavigatorMarginProps {

    /**
     * Specifies the left margin of the Range Navigator in pixels.
     *
     * @default 5
     */
    left?: number;

    /**
     * Specifies the right margin of the Range Navigator in pixels.
     *
     * @default 5
     */
    right?: number;

    /**
     * Specifies the top margin of the Range Navigator in pixels.
     *
     * @default 5
     */
    top?: number;

    /**
     * Specifies the bottom margin of the Range Navigator in pixels.
     *
     * @default 5
     */
    bottom?: number;
}

/**
 * Defines the major grid line settings for the Range Navigator.
 */
export interface RangeNavigatorGridlineProps {

    /**
     * Specifies the color of the major grid lines.
     *
     * @default ''
     */
    color?: string;

    /**
     * Specifies the width of the major grid lines in pixels.
     *
     * @default 1
     */
    width?: number;

    /**
     * Specifies the dash pattern of the major grid lines.
     *
     * @default ''
     */
    dashArray?: string;
}

/**
 * Defines the major tick line settings for the Range Navigator.
 */
export interface RangeNavigatorTickLineProps {

    /**
     * Specifies the color of the major tick lines.
     * When set to an empty string, the theme-defined tick line color is used.
     *
     * @default ''
     */
    color?: string;

    /**
     * Specifies the width of the major tick lines in pixels.
     *
     * @default 1
     */
    width?: number;

    /**
     * Specifies the height of the major tick lines in pixels.
     *
     * @default 5
     */
    height?: number;
}

/**
 * Defines animation settings for the initial rendering of a Range Navigator.
 *
 */
export interface RangeNavigatorAnimationProps {

    /**
     * Enables or disables the initial rendering animation for the Range Navigator series.
     *
     * @default true
     */
    enable?: boolean;

    /**
     * Specifies the duration of the initial rendering animation in milliseconds.
     *
     * @default 1000
     */
    duration?: number;

    /**
     * Specifies the delay before the initial rendering animation begins, in milliseconds.
     *
     * @default 0
     */
    delay?: number;
}

/**
 * Event arguments supplied when the selected range changes.
 *
 * @public
 */
export interface RangeNavigatorChangedEventArgs {
    /** Start of the selected range. */
    start: number | Date;
    /** End of the selected range. */
    end: number | Date;
    /** Data points included in the selected range. */
    selectedData: RangeSelectedData[];
    /** Normalized start position of the selected range. */
    zoomPosition: number;
    /** Normalized size of the selected range. */
    zoomFactor: number;
    /** Name of the selected period, when a period selector is used. */
    selectedPeriod: string;
}

/**
 * Event arguments supplied after the Range Navigator is resized.
 *
 * @public
 */
export interface RangeNavigatorResizedEventArgs {
    /** Width before the resize, in pixels. */
    previousWidth: number;
    /** Height before the resize, in pixels. */
    previousHeight: number;
    /** Width after the resize, in pixels. */
    currentWidth: number;
    /** Height after the resize, in pixels. */
    currentHeight: number;
}
