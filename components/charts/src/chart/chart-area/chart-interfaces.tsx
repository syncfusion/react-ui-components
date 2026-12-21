import { JSX, ReactElement } from 'react';
import { ChartBorderProps, ChartAreaProps, ChartComponentProps, ChartStackLabelsProps, ChartFontProps, ZoomEndEvent, MajorGridLines, MajorTickLines, ChartMarkerProps, MinorGridLines, MinorTickLines, TitleSettings, ChartTooltipProps, ChartSeriesProps, ChartZoomSettingsProps, ChartAxisProps, ChartStripLineProps, ChartTitleProps, ChartLegendProps, Column, Row, ChartDataLabelProps, ChartLocationProps, CornerRadius, ChartCrosshairProps, ChartCrosshairTooltipProps, ChartSelectionProps, ChartHighlightProps, ChartAnnotationProps, ChartErrorBarProps, ChartTrendlineProps, ChartParetoOptionsProps, ChartIndicatorProps, ChartScrollbarProps, ChartSeriesLabelProps, ChartLastValueLabelProps, ChartRangeColorProps, ChartMultiLevelLabelCategoryProps, ChartLinearGradientProps, ChartRadialGradientProps, ChartGradientColorStopProps } from '../base/interfaces';
import { ChartSeriesType, ChartMarkerShape, IntervalType, LegendShape, Orientation, StripLineSizeUnit, ZIndex, SeriesValueType, TrendlineTypes, LegendMode } from '../base/enum';
import { BaseLegend } from '../base/Legend-base';
import { Animation, TextAnchor, TextOverflow } from '../../common';
import { DataLabelRendererResults } from '../renderer/SeriesRenderer/DataLabelRender';
import { IThemeStyle } from '../utils/theme';
import { ChartAxisLabelProps, ChartAxisTitleProps } from '../chart-axis/base';
import AreaSeriesRenderer from '../renderer/SeriesRenderer/AreaSeriesRenderer';
import StackingColumnSeriesRenderer from '../renderer/SeriesRenderer/StackingColumnSeriesRenderer';
import StackingBarSeriesRenderer from '../renderer/SeriesRenderer/StackingBarSeriesRenderer';
import ScatterSeriesRenderer from '../renderer/SeriesRenderer/ScatterSeriesRenderer';
import BubbleSeriesRenderer from '../renderer/SeriesRenderer/BubbleSeriesRenderer';
import SplineAreaSeriesRenderer from '../renderer/SeriesRenderer/SplineAreaSeriesRenderer';
import BarSeries from '../renderer/SeriesRenderer/BarSeriesRenderer';
import SplineSeriesRenderer from '../renderer/SeriesRenderer/SplineSeriesRenderer';
import StepLineSeriesRenderer from '../renderer/SeriesRenderer/StepLineSeriesRenderer';
import ColumnSeries from '../renderer/SeriesRenderer/ColumnSeriesRenderer';
import LineSeriesRenderer from '../renderer/SeriesRenderer/lineSeriesRenderer';
import { useData } from '../common/data';
import { StackValuesType } from '../utils/helper';
import { TooltipRefHandle } from '@syncfusion/react-svg-tooltip';
import { VerticalAlignment, HorizontalAlignment } from '@syncfusion/react-base';
import CandleSeriesRenderer from '../renderer/SeriesRenderer/CandleSeriesRenderer';
import HiloSeriesRenderer from '../renderer/SeriesRenderer/HiloSeriesRenderer';
import HiloOpenCloseSeriesRenderer from '../renderer/SeriesRenderer/HiloOpenCloseRenderer';
import RangeAreaSeriesRenderer from '../renderer/SeriesRenderer/RangeAreaSeriesRenderer';
import RangeStepAreaSeriesRenderer from '../renderer/SeriesRenderer/RangeStepAreaSeriesRenderer';
import StepAreaSeriesRenderer from '../renderer/SeriesRenderer/StepAreaSeriesRenderer';
import StackingAreaSeriesRenderer from '../renderer/SeriesRenderer/StackingAreaSeriesRenderer';
import RangeColumnSeriesRenderer from '../renderer/SeriesRenderer/RangeColumnSeriesRenderer';
import SplineRangeAreaSeriesRenderer from '../renderer/SeriesRenderer/SplineRangeAreaSeriesRenderer';
import MultiColoredLineSeriesRenderer from '../renderer/SeriesRenderer/MultiColoredLineSeriesRenderer';
import ParetoSeriesRenderer from '../renderer/SeriesRenderer/ParetoSeriesRenderer';
import { Theme, TitlePosition } from '../../common';
import PolarLineSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarLineSeriesRenderer';
import RadarLineSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarLineSeriesRenderer';
import PolarColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarColumnSeriesRenderer';
import PolarAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarAreaSeriesRenderer';
import PolarStackingColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarStackingColumnSeriesRenderer';
import PolarStackingAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarStackingAreaSeriesRenderer';
import PolarRangeColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarRangeColumnSeriesRenderer';
import PolarScatterSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarScatterSeriesRenderer';
import PolarSplineSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarSplineSeriesRenderer';
import PolarSplineAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/PolarSplineAreaSeriesRenderer';
import RadarScatterSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarScatterSeriesRenderer';
import RadarSplineAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarSplineAreaSeriesRenderer';
import RadarSplineSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarSplineSeriesRenderer';
import RadarAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarAreaSeriesRenderer';
import RadarColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarColumnSeriesRenderer';
import RadarRangeColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarRangeColumnSeriesRenderer';
import RadarStackingAreaSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarStackingAreaSeriesRenderer';
import RadarStackingColumnSeriesRenderer from '../renderer/PolarAndRadarSeriesRender/RadarStackingColumnSeriesRenderer';
import MultiColoredAreaSeriesRenderer from '../renderer/SeriesRenderer/MultiColoredAreaSeriesRenderer';
import WaterfallSeriesRenderer from '../renderer/SeriesRenderer/WaterfallSeriesRenderer';
import HistogramSeriesRenderer from '../renderer/SeriesRenderer/HistogramSeriesRenderer';
import StackingLineSeriesRenderer from '../renderer/SeriesRenderer/StackingLineSeriesRenderer';
import BoxAndWhiskerSeriesRenderer from '../renderer/SeriesRenderer/BoxAndWhiskerSeriesRenderer';
import StackingStepAreaSeriesRenderer from '../renderer/SeriesRenderer/StackingStepAreaSeriesRenderer';

/**
 * Represents a two-dimensional size with width and height.
 *
 */
export interface ChartSizeProps {
    /**
     * Defines the height of the element in pixels.
     */
    width: number;

    /**
     * Defines the width of the element in pixels.
     */
    height: number;
}

/**
 * Represents an RGB color value.
 *
 * @private
 */
export interface ColorValue {
    /**
     * Red component value (0-255)
     */
    r: number,

    /**
     * Green component value (0-255)
     */
    g: number,

    /**
     * Blue component value (0-255)
     */
    b: number
}

/**
 * Represents a rectangle defined by its position and dimensions.
 *
 * @private
 */
export type Rect = {
    /**
     * The x-coordinate of the rectangle's top-left corner.
     */
    x: number;

    /**
     * The y-coordinate of the rectangle's top-left corner.
     */
    y: number;

    /**
     * The height of the rectangle.
     */
    height: number;

    /**
     * The width of the rectangle.
     */
    width: number;
}

/**
 * Defines the margin settings around the chart area.
 *
 * @private
 */
export interface MarginModel {

    /**
     * The left margin of the chart, specified in pixels.
     *
     * @default 10
     */
    left: number;

    /**
     * The right margin of the chart, specified in pixels.
     *
     * @default 10
     */
    right: number;

    /**
     * The top margin of the chart, specified in pixels.
     *
     * @default 10
     */
    top: number;

    /**
     * The bottom margin of the chart, specified in pixels.
     *
     * @default 10
     */
    bottom: number;
}

/**
 * Represents the main configuration for the chart.
 *
 * @private
 */
export interface Chart {
    /**
     * The initial clipping rectangle for the chart
     */
    initialClipRect: Rect;

    /**
     * Collection of rectangles for data labels
     */
    dataLabelCollections: Rect[];

    /**
     * Collection of rectangles for series labels
     */
    seriesLabelCollections: Rect[];

    /**
     * Collection of rectangles for markers
     */
    markerCollections: Rect[];

    /**
     * Internationalization object for the chart
     */
    intl: Object;

    /**
     * Animation settings for the chart
     */
    animated: Animation;

    /**
     * Determines whether tooltip tracking is disabled
     */
    disableTrackTooltip: boolean;

    /**
     * Indicates whether chart movement has started
     */
    startMove: boolean;

    /**
     * Indicates whether redraw operations should be delayed
     */
    delayRedraw: boolean;

    /**
     * Indicates whether the chart is being used on a touch device
     */
    isTouch: boolean;

    /**
     * Indicates whether a double tap has occurred
     */
    isDoubleTap: boolean;

    /**
     * Indicates whether panning has started
     */
    startPanning: boolean;

    /**
     * Indicates whether UI operations have been performed
     */
    performedUI: boolean;

    /**
     * Rectangle used for zooming operations
     */
    zoomingRect: Rect;

    /**
     * Indicates whether the chart is currently zoomed
     */
    isZoomed: boolean;

    /**
     * Indicates whether the chart is currently being zoomed via mouse wheel or pinch gesture
     */
    isGestureZooming: boolean;

    /**
     * Y-coordinate of mouse down event
     */
    mouseDownY: number;

    /**
     * X-coordinate of mouse down event
     */
    mouseDownX: number;

    /**
     * Indicates whether chart dragging is in progress
     */
    isChartDrag: boolean;

    /**
     * Indicates whether points have been removed
     */
    pointsRemoved: boolean;

    /**
     * Settings for zoom functionality
     */
    zoomSettings: ChartZoomSettingsProps;

    /**
     * Settings for legend functionality
     */
    legendSettings: BaseLegend;

    /**
     * Threshold value for various operations
     */
    threshold: number;

    /**
     * Previously recorded mouse move X-coordinate
     */
    previousMouseMoveX: number;

    /**
     * Previously recorded mouse move Y-coordinate
     */
    previousMouseMoveY: number;

    /**
     * Collections of rotated data label locations
     */
    rotatedDataLabelCollections: ChartLocationProps[][] | null;

    /**
     * A React state dispatcher to update the series rendering options.
     */
    setSeriesOptions?: React.Dispatch<React.SetStateAction<RenderOptions[][]>>;

    /**
     * Contains the visual representation options for each series in the chart.
     */
    seriesOptions?: RenderOptions[];

    /**
     * Contains the configuration for data point markers across different series.
     */
    markerOptions?: ChartMarkerProps[];

    /**
     * Contains formatting and positioning options for data labels displayed with series points.
     */
    dataLabelOptions?: DataLabelRendererResult[];

    /**
     * Contains rendering details for labels displaying cumulative values at the top of stacked series.
     */
    stackLabelsOptions: DataLabelRendererResults[];

    /**
     * Count of the mouse click
     */
    clickCount: number;

    /**
     * Reference to the chart instance used for zoom-based redraw operations.
     */
    zoomRedraw: boolean;

    /**
     * Animation duration for chart transitions, in milliseconds.
     */
    duration: number;

    /** Height of the chart. */
    height: number;

    /** Width of the chart. */
    width: number;

    /** The HTML element in which the chart is rendered. */
    element: HTMLElement;

    /** Margin around the chart. */
    margin: { top: number; right: number; bottom: number; left: number };

    /** Border settings for the chart. */
    border: { color: string; width: number; dashArray: string };

    /** Rectangle bounds of the chart area. */
    rect: { x: number; y: number; width: number; height: number };

    /** Background color of the chart. */
    background: string;

    /** Background image of the chart. */
    backgroundImage: string;

    /** Available size for rendering the chart. */
    availableSize: { height: number; width: number };

    /** Clipping rectangle for the chart area. */
    clipRect: Rect;

    /** Enables right-to-left rendering. */
    enableRtl: boolean;

    /** Locale used in the chart. */
    locale: string;

    /** Enable grouping separator for number formatting. */
    useGroupingSeparator?: boolean;

    /** Theme applied to the chart. */
    theme: Theme;

    /** Style settings based on the theme. */
    themeStyle: IThemeStyle;

    /** Indicates if the chart is transposed. */
    iSTransPosed: boolean;

    /** Indicates if an inverted axis is required. */
    requireInvertedAxis: boolean;

    /** Collection of all series in the chart. */
    series: ChartSeriesProps[];

    /** Enables series animation. */
    animateSeries: boolean;

    /** Indicates if RTL rendering is enabled. */
    isRtlEnabled: boolean;

    /** Indicates if the chart is redrawn. */
    redraw: boolean;

    /** Series that are currently visible. */
    visibleSeries: SeriesProperties[];

    /** Row configurations in the chart. */
    rows: RowProps[];

    /** Column configurations in the chart. */
    columns: ColumnProps[];

    /** Collection of horizontal axes. */
    horizontalAxes: AxisModel[];

    /** Collection of vertical axes. */
    verticalAxes: AxisModel[];

    /** All axes used in the chart. */
    axisCollection: AxisModel[];

    /** Rectangle for the chart area. */
    chartAreaRect: Rect;

    /** Title settings for the chart. */
    titleSettings: TitleOptions;

    /** Subtitle settings for the chart. */
    subTitleSettings: TitleOptions;

    /** Layout values for axis calculations. */
    chartAxislayout: ChartAxisLayout;

    /** Configuration for the chart area. */
    chartArea: ChartAreaProps;

    /** Options for rendering pane lines. */
    paneLineOptions: PathOptions[];

    /** Mouse X value of the chart. */
    mouseX: number;

    /** Mouse Y value of the chart. */
    mouseY: number;

    /**
     * Configuration options for the secondary axis in the chart.
     */
    axes: AxisModel[];

    /**
     * Properties and configuration options passed to the chart component.
     * These include data, appearance settings, and behavior customizations.
     */
    chartProps: ChartComponentProps;

    /**
     * This property controls whether columns for different series appear next to each other in a column chart.
     *
     */
    enableSideBySidePlacement?: boolean;

    /**
     * Configuration options for stack labels in the chart.
     * Stack labels display the total value for stacked series, including customization options.
     * for appearance and positioning, and other visual elements to enhance chart readability.
     * This property allows users to modify how stack labels are rendered in a stacked chart.
     */
    stackLabels?: ChartStackLabelsProps;

    /**
     * Index of the currently selected legend item.
     */
    currentLegendIndex: number;

    /**
     * ID of the previously interacted chart element.
     */
    previousTargetId: string;

    /**
     * Index of the currently selected series in the chart.
     */
    currentSeriesIndex: number;

    /**
     * Index of the currently selected data point in the chart.
     */
    currentPointIndex: number;

    /**
     * Indicates whether a legend item was clicked.
     */
    isLegendClicked: boolean;

    /**
     * Target width or dimension to which the chart should resize.
     */
    resizeTo: number;

    /**
     * Triggers a re-measurement and re-rendering of the chart
     */
    triggerRemeasure?: () => void;

    /**
     * Reference to the tooltip component for managing tooltip functionality.
     */
    tooltipRef: React.RefObject<TooltipRefHandle | null>;

    /**
     * Reference to the tooltip component for managing tooltip functionality.
     */
    trackballRef: React.RefObject<SVGGElement | null>

    /**
     * Reference to the clip rect container for panning functionality in scrollbar.
     */
    isScrollbarThumbDrag?: boolean;

    /**
     * Module that handles tooltip creation and management.
     */
    tooltipModule: ChartTooltipProps;

    /**
     * Configuration options for the stripline behind in the chart.
     */
    striplineBehind: StriplineOptions[];

    /**
     * Configuration options for the stripline over in the chart.
     */
    striplineOver: StriplineOptions[];

    /**
     * Triggers the rendering of chart axes.
     */
    axisRender: (isLegendClicked?: boolean) => void;

    /**
     * Defines a set of colors used for rendering chart series.
     * Each color in the array is applied sequentially to the series.
     *
     * @default []
     */
    palettes?: string[];


    /**
     * Configuration options for chart selection behavior,
     * including highlighting and interaction settings.
     */
    chartSelection: ChartSelectionProps;

    /**
     * Configuration options for chart highlighting behavior,
     * such as hover effects and active state styling.
     */
    chartHighlight: ChartHighlightProps;

    /** Stores stacked negative Y-values for each X-category. */
    negativeStackedValues: Map<string | number, number[]>;

    /** Stores stacked positive Y-values for each X-category. */
    positiveStackedValues: Map<string | number, number[]>;

    /**
     * The Y-coordinate of the center point used for rendering Polar and Radar charts.
     */
    polarCenterY: number;

    /**
     * The X-coordinate of the center point used for rendering Polar and Radar charts.
     */
    polarCenterX: number;

    /**
     * Specifies the chart area rendering mode.
     *
     * - `Cartesian`: Renders the chart using X and Y axes.
     * - `PolarRadar`: Renders the chart using polar or radar coordinates.
     */
    chartAreaType: 'Cartesian' | 'PolarRadar';

    /**
     * Represents the computed radius used for rendering circular chart types,
     * such as Polar and Radar charts.
     */
    radius: number;

    /** Index of the series currently displayed in the tooltip. */
    toolTipSeriesIndex?: number;

    /** Index of the point currently displayed in the tooltip. Used for consistent highlight/selection when tooltip is shown. */
    toolTipPointIndex: number;

    /** Axes used specifically for rendering the Pareto line in the chart. */
    paretoAxes: AxisModel[];

    /**
     * Collection of technical indicator configurations applied to the chart.
     *
     * Each indicator defines calculated series such as SMA, EMA, RSI, etc.
     */
    indicators: ChartIndicatorSettings[];

    /**
     * Collection of range color mapping configurations used to apply
     * conditional coloring to chart series based on value ranges.
     */
    rangeColorModule: ChartRangeColorProps[];

    /**
     * Defines the legend rendering mode.
     *
     * Determines whether legend items are generated based on series,
     * points, ranges, or gradients.
     */
    legendMode: LegendMode;

    /**
     * Indicates whether a gesture-based interaction is pending completion.
     */
    pendingGestureEnd: boolean;
}


/**
 * Represents the layout measurements and clipping rectangles for chart axes and series.
 *
 * @private
 */
export interface ChartAxisLayout {
    /**
     * The initial clipping rectangle that defines the drawable chart area before axis adjustments.
     */
    initialClipRect: Rect;

    /**
     * The size occupied by the left axis area (in pixels).
     */
    leftSize: number;

    /**
     * The size occupied by the right axis area (in pixels).
     */
    rightSize: number;

    /**
     * The size occupied by the top axis area (in pixels).
     */
    topSize: number;

    /**
     * The size occupied by the bottom axis area (in pixels).
     */
    bottomSize: number;

    /**
     * The clipping rectangle applied to the series area, adjusted for axes layout.
     */
    seriesClipRect: Rect;
}

/**
 * Represents the layout state of the chart, including elements like title, subtitle, legend, and visible series.
 *
 * @private
 */
export interface LayoutState {
    /**
     * The root DOM element where the chart is rendered.
     */
    element: Element;

    /**
     * Indicates whether the chart series should be animated during rendering.
     */
    animateSeries: boolean;

    /**
     * The chart instance containing configuration and state.
     */
    chart?: Chart;

    /**
     * Configuration for the chart's main title, including text, style, size, and rendering options.
     */
    chartTitle?: {
        /**
         * The text content of the chart title.
         */
        title: string;

        /**
         * The style settings applied to the chart title.
         */
        titleStyle: TitleSettings;

        /**
         * The size of the chart title element.
         */
        titleSize: ChartSizeProps;

        /**
         * Additional rendering options for the chart title.
         */
        titleOptions: TitleOptions;
    };

    /**
     * Configuration for the chart's subtitle, including text, style, and size.
     */
    chartSubTitle?: {
        /**
         * The text content of the chart subtitle.
         */
        title: string;

        /**
         * The style settings applied to the chart subtitle.
         */
        titleStyle: TitleSettings;

        /**
         * The size of the chart subtitle element.
         */
        titleSize: ChartSizeProps;
    };

    /**
     * The legend configuration and rendering logic for the chart.
     */
    ChartLegend?: BaseLegend;

    /**
     * The list of series that are currently visible in the chart.
     */
    visibleSeries?: SeriesProperties[];
}

/**
 * Represents the base configuration for zoom functionality.
 *
 * @private
 * @extends ZoomSettings
 */
export interface BaseZoom extends ChartZoomSettingsProps {
    /**
     * The rectangle area where zooming is performed.
     */
    zoomingRect?: Rect;

    /**
     * Indicates whether the chart is currently zoomed.
     */
    isZoomed?: boolean;

    /**
     * Indicates whether panning is in progress.
     */
    isPanning?: boolean;

    /**
     * Indicates whether UI operations have been performed.
     */
    performedUI?: boolean;

    /**
     * Indicates whether panning has started.
     */
    startPanning?: boolean;

    /**
     * Array of zoom axis ranges.
     */
    zoomAxes?: IZoomAxisRange[];

    /**
     * List of touch points at the start of interaction.
     */
    touchStartList?: ITouches[] | TouchList;

    /**
     * Collection of zoom complete event arguments.
     */
    zoomCompleteEvtCollection: ZoomEndEvent[];

    /**
     * List of touch points during movement.
     */
    touchMoveList?: ITouches[] | TouchList;

    /**
     * Element that is the target of pinch actions.
     */
    pinchTarget?: Element;

    /**
     * Rectangle defining the offset for zoom operations.
     */
    offset?: Rect;
}

/**
 * Represents touch interaction data.
 *
 * @private
 */
export interface ITouches {
    /**
     * X coordinate of the touch point relative to the page.
     */
    pageX?: number;

    /**
     * Y coordinate of the touch point relative to the page.
     */
    pageY?: number;

    /**
     * Unique identifier for the touch point.
     */
    pointerId?: number;
}

/**
 * Represents the range values for zoom axis.
 *
 * @private
 */
export interface IZoomAxisRange {
    /**
     * Actual minimum value of the axis.
     */
    actualMin?: number;

    /**
     * Actual delta value of the axis.
     */
    actualDelta?: number;

    /**
     * Minimum value of the axis.
     */
    min?: number;

    /**
     * Delta value of the axis.
     */
    delta?: number;
}

/**
 * Represents a numerical range with additional computed properties.
 *
 * @private
 */
export interface DoubleRangeType {
    /**
     * The starting value of the range.
     */
    start: number;

    /**
     * The ending value of the range.
     */
    end: number;

    /**
     * The difference between the end and start values.
     */
    delta: number;

    /**
     * The midpoint value of the range.
     */
    median: number;
}

/**
 * Represents a label that is visible on an axis, including its text, style, size, and position.
 *
 * @private
 */
export interface VisibleLabel {
    /**
     * The displayed text of the label. It can be a single string or multiple lines as an array of strings.
     */
    text: string | string[];

    /**
     * The numeric value associated with the label on the axis.
     */
    value: number;

    /**
     * The font styling applied to the label text.
     */
    labelStyle: ChartFontProps;

    /**
     * The rendered size (width and height) of the label text.
     */
    size: ChartSizeProps;

    /**
     * The size of the label when it is broken into multiple lines (wrapped).
     */
    breakLabelSize: ChartSizeProps;

    /**
     * The index position of the label in the labels collection.
     */
    index: number;

    /**
     * The original, unmodified text of the label before any formatting or truncation.
     */
    originalText: string;

    /**
     * Sanitized HTML generated by a formatter that returns an HTMLElement.
     */
    templateHtml?: string;

    /**
     * Resolved text content for an HTML-based axis label template.
     */
    templateText?: string;

    /**
     * Measured size of the HTML-based axis label template.
     */
    templateSize?: ChartSizeProps;

    /**
     * Indicates whether the label uses HTML template rendering.
     */
    isAxisLabelTemplate?: boolean;

    /**
     * Specifies the HTML-based axis label template content, including
     * the rendered HTML, resolved text, and measured template size.
     */
    template?: {
        html: string;
        text: string;
        size: ChartSizeProps;
    };
}


/**
 * Extends the base Axis interface with additional properties for internal calculations,
 * rendering, and configuration specific to chart axes.
 *
 * @private
 */
/**
 * Represents a normalized numeric range used internally by a lazy-loading scrollbar.
 * DateTime values are stored as timestamps and converted to Date objects for public events.
 *
 * @private
 */
export interface LazyLoadRange {
    /** The minimum value of the range. */
    minimum: number;

    /** The maximum value of the range. */
    maximum: number;

    /** The difference between the maximum and minimum values. */
    delta: number;
}

/**
 * Stores the resolved runtime state for an axis using scrollbar lazy loading.
 *
 * @private
 */
export interface LazyLoadScrollbarState {
    /** The complete virtual range represented by the scrollbar track. */
    totalRange: LazyLoadRange;

    /** The range represented by the scrollbar before the current interaction. */
    previousRange: LazyLoadRange;

    /** The range currently requested by the scrollbar thumb. */
    currentRange: LazyLoadRange;

    /** The thumb size as a normalized value between 0 and 1. */
    zoomFactor: number;

    /** The thumb start position as a normalized value between 0 and 1. */
    zoomPosition: number;
}

export interface AxisModel extends ChartAxisProps {
    /**
     * The orientation of the axis (e.g., 'Horizontal' or 'Vertical').
     */
    orientation?: Orientation;

    /**
     * The collection of series associated with this axis.
     */
    series: SeriesProperties[];

    /**
     * The array of label strings displayed on the axis.
     */
    labels: string[];

    /**
     * Object representing index labels (optional).
     */
    indexLabels?: {};

    /**
     * Specifies whether Right-To-Left (RTL) layout is enabled for this axis.
     */
    isRTLEnabled?: boolean;

    /**
     * Specifies whether the axis is positioned on the opposed side of the chart.
     */
    isAxisOpposedPosition: boolean;

    /**
     * Indicates whether the axis direction is inverted.
     */
    isAxisInverse: boolean;

    /**
     * Internal flag indicating the visibility of the axis.
     */
    internalVisibility: boolean;

    /**
     * Optional React element module related to the axis (used in React implementations).
     */
    baseModule?: ReactElement;

    /**
     * Numerical range information including start, end, delta, and median values.
     */
    doubleRange: DoubleRangeType;

    /**
     * The actual visible range of the axis, including min, max, interval, and delta.
     */
    actualRange: VisibleRangeProps;

    /**
     * Array of interval divisions used for axis calculations.
     */
    intervalDivs: number[];

    /**
     * The currently visible range on the axis.
     */
    visibleRange: VisibleRangeProps;

    /**
     * Collection of visible labels on the axis.
     */
    visibleLabels: VisibleLabel[];

    /**
     * A function to format axis label values.
     */
    format: Function;

    /**
     * The first label on the axis.
     */
    startLabel: string;

    /**
     * The last label on the axis.
     */
    endLabel: string;

    /**
     * The maximum rendered size of the axis labels.
     */
    maxLabelSize: ChartSizeProps;

    /**
     * The rectangular area representing the axis layout.
     */
    rect: Rect;

    /**
     * The updated rectangular area after layout adjustments.
     */
    updatedRect: Rect;

    /**
     * Configuration options for the axis line rendering.
     */
    axisLineOptions: PathOptions;

    /**
     * Configuration options for axis labels as SVG text elements.
     */
    axislabelOptions: TextOption[];

    /**
     * Major grid line settings.
     */
    majorGridLines: MajorGridLines;

    /**
     * Minor grid line settings.
     */
    minorGridLines: MinorGridLines;

    /**
     * Minor tick line settings.
     */
    minorTickLines: MinorTickLines;

    /**
     * Major tick line settings.
     */
    majorTickLines: MajorTickLines;

    /**
     * Collection of path options for rendering major grid lines.
     */
    axisMajorGridLineOptions: PathOptions[];

    /**
     * Collection of path options for rendering minor grid lines.
     */
    axisMinorGridLineOptions: PathOptions[];

    /**
     * Collection of path options for rendering major tick lines.
     */
    axisMajorTickLineOptions: PathOptions[];

    /**
     * Collection of path options for rendering minor tick lines.
     */
    axisMinorTickLineOptions: PathOptions[];

    /**
     * Collection of text options for axis titles.
     */
    axisTitleOptions: TextOption[];

    /**
     * The padding interval applied to the axis.
     */
    paddingInterval: number;

    /**
     * The maximum length of points on the axis.
     */
    maxPointLength: number;

    /**
     * Indicates whether the axis is used in a 100% stacked chart.
     */
    isStack100: boolean;

    /**
     * Collection of title strings for the axis.
     */
    titleCollection: string[];

    /**
     * The rendered size of the axis title.
     */
    titleSize: ChartSizeProps;

    /**
     * Specifies the type of interval for the axis (e.g., years, months, days).
     */
    actualIntervalType: IntervalType;

    /**
     * Indicates if the interval is intended to be in decimal format.
     */
    isIntervalInDecimal: boolean;

    /**
     * Defines the interval value for the datetime axis.
     */
    dateTimeInterval: number;

    /**
     * Collection of path options for axis label borders.
     */
    axisLabelBorderOptions: PathOptions[];

    /**
     * The rotation angle applied to axis labels.
     */
    angle: number;

    /**
     * The rotated label text.
     */
    rotatedLabel: string;

    /**
     * Reference to the parent chart instance.
     */
    chart: Chart;

    /**
     * Options for customizing the appearance of the axis title, including font family, size, style, weight, and color.
     */
    titleStyle: ChartAxisTitleProps;

    /**
     * This property allows defining various font settings to control how the labels are displayed on the axis.
     */
    labelStyle: ChartAxisLabelProps;

    /**
     * The JSX element representing the label of the axis
     */
    labelElement: JSX.Element;

    /**
     * The JSX element representing the major tick lines on the axis.
     */
    majorTickLineElement: JSX.Element;

    /**
     * The JSX element representing the line element on the axis.
     */
    lineElement: JSX.Element;

    /**
     * The JSX element representing the minor tick lines on the axis
     */
    minorTickLineElement: JSX.Element;

    /**
     * The JSX element representing the border or outline of the axis.
     */
    borderElement: JSX.Element;

    /**
     * Specifies the collection of strip lines for the axis, which are visual elements used to mark or highlight specific ranges.
     */
    stripLines?: ChartStripLineProps[];

    /**
     * Optional reference to the axis with which this axis crosses.
     */
    crossInAxis?: AxisModel;

    /**
     * The value at which this axis crosses another axis.
     */
    axisCrossesAt?: number;

    /**
     * Options to customize the appearance and behavior of the crosshair tooltip that appears when hovering over the chart.
     */
    crosshairTooltip?: ChartCrosshairTooltipProps;

    /**
     * Determines the space / thickness supposed to be occupied by scrollbar as axis element.
     */
    scrollbarThickness?: number;

    /**
     * Configures the scrollbar behavior and appearance for the associated axis.
     *
     * @default null;
     */
    scrollbarSettings?: ChartScrollbarProps;
    /**
     * Indicates whether this axis uses scrollbar lazy loading.
     * This value is derived from valid `pointsLength` or `range` configuration.
     */
    isLazyLoad?: boolean;
    /**
     * Stores the normalized virtual and requested ranges for lazy-loading interactions.
     */
    lazyLoadScrollbarState?: LazyLoadScrollbarState;

    /**
     * Specifies the collection of multi-level label configurations for the axis.
     */
    multiLevelLabels?: ChartMultiLevelLabelsProps[];

    /**
     * Specifies the total height occupied by the axis multi-level labels.
     *
     * @default 0
     */
    multiLevelLabelHeight?: number;
}

/**
 * Defines the configuration options for a single level of multi-level axis labels.
 *
 * @private
 */
export interface ChartMultiLevelLabelsProps {
    /**
     * Defines the position of the multi-level labels.
     */
    alignment?: HorizontalAlignment;

    /**
     * Defines the text overflow behavior for multi-level labels.
     */
    overflow?: TextOverflow;

    /**
     * Options to customize the text styling for multi-level labels.
     * Includes font family, size, weight, color, and opacity settings.
     */
    textStyle?: ChartFontProps;

    /**
     * The `border` property allows customization of the border for multi-level labels.
     * It includes options to set the color, width, and dash pattern of the border.
     */
    border?: ChartBorderProps;

    /**
     * Configures multi-level categories for multi-level labels.
     * Each category defines a range within the axis with a start and end value.
     */
    categories?: ChartMultiLevelLabelCategoryProps[];

    /**
     * Stores the cumulative height offset of previous multi-level label rows for the X-axis.
     */
    xAxisPrevHeight?: number[];

    /**
     * Stores the computed height for each multi-level label level on the X-axis.
     */
    xAxisMultiLabelHeight?: number[];

    /**
     * Stores the cumulative height offset of previous multi-level label rows for the Y-axis.
     */
    yAxisPrevHeight?: number[];

    /**
     * Stores the computed height for each multi-level label level on the Y-axis.
     */
    yAxisMultiLabelHeight?: number[];
}

/**
 * Defines the properties for the StripLine component, used to wrap and render StripLine elements.
 *
 * @private
 */
export interface StripLineProps {
    /**
     * Specifies the child elements (StripLine components) to be rendered inside the StripLine container.
     */
    children?: React.ReactNode;
}

/**
 * Interface for a class StriplineOptions.
 *
 * @private
 */
export interface StriplineOptions {

    /**
     * Toggles the visibility of the strip line.
     */
    visible?: boolean;

    /**
     * Defines the starting and ending range of the strip line on the axis.
     */
    range?: StripLineRangeProps;

    /**
     * Configures the visual appearance and styling of the strip line.
     */
    style?: StripLineStyleProps;

    /**
     * Customizes the text displayed within the strip line.
     */
    text?: StripLineTextProps;

    /**
     * Configures repeating strip lines to render across a regular interval.
     */
    repeat?: StripLineRepeatProps;

    /**
     * Defines a segmented strip line in the axis.
     */
    segment?: StripLineSegmentProps;

    /**
     * The rectangular area for the stripline.
     */
    rect?: Rect;

    /**
     * The stripline settings model.
     */
    stripLine?: ChartStripLineProps;

    /**
     * Unique identifier for the stripline element.
     */
    id?: string;

    /**
     * The axis associated with the stripline.
     */
    axis?: AxisModel;

    /**
     * The index of the axis in the collection.
     */
    axisIndex?: number;

    /**
     * Reference to the chart instance.
     */
    chart?: Chart;

    /**
     * The position of the stripline.
     */
    position?: ZIndex;

}

/**
 * Defines the axis range for a strip line.
 */
export interface StripLineRangeProps {

    /**
     * Specifies the starting value of the strip line on the axis.
     */
    start?: Object | number | Date;

    /**
     * Specifies the ending value of the strip line on the axis.
     */
    end?: Object | number | Date;

    /**
     * Determines the width or height of the strip line, calculated from the `start` value.
     */
    size?: number;

    /**
     * Specifies how the `size` property is interpreted (e.g., as pixels or axis units).
     */
    sizeType?: StripLineSizeUnit;

    /**
     * Determines whether the strip line should originate from the axis origin (zero).
     */
    shouldStartFromAxis?: boolean;
}

/**
 * Configures the visual styling of the strip line.
 */
export interface StripLineStyleProps {

    /**
     * Sets the background color of the strip line.
     */
    color?: string;

    /**
     * Sets the opacity of the strip line, ranging from 0 (transparent) to 1 (opaque).
     */
    opacity?: number;

    /**
     * Defines a dash pattern for the strip line's border (e.g., "10,5").
     */
    dashArray?: string;

    /**
     * Specifies a URL for a background image to be displayed within the strip line.
     */
    imageUrl?: string;

    /**
     * Configures the border properties of the strip line, such as color and width.
     */
    border?: ChartBorderProps;

    /**
     * Controls the rendering order of the strip line relative to the chart series.
     * Use 'Behind' to draw it behind the series or 'Over' to draw it in front.
     */
    zIndex?: ZIndex;
}

/**
 * Configures the text displayed inside a strip line.
 */
export interface StripLineTextProps {

    /**
     * Specifies the text content to be displayed within the strip line.
     */
    content?: string;

    /**
     * Defines the font and color styling for the strip line text.
     */
    style?: ChartFontProps;

    /**
     * Sets the rotation angle of the text in degrees.
     */
    rotation?: number;

    /**
     * Controls the horizontal alignment of the text.
     */
    hAlign?: HorizontalAlignment;

    /**
     * Controls the vertical alignment of the text.
     */
    vAlign?: VerticalAlignment;
}

/**
 * Configures the properties for creating repeating strip lines.
 */
export interface StripLineRepeatProps {

    /**
     * Enables or disables the repeating strip line feature.
     */
    isEnabled?: boolean;

    /**
     * Defines the interval at which the strip line should repeat.
     */
    every?: Object | number | Date;

    /**
     * Specifies the maximum axis value at which the repetitions should stop.
     */
    until?: Object | number | Date;
}

/**
 * Configures a segmented strip line that is rendered only within the specified range
 */
export interface StripLineSegmentProps {

    /**
     * Enables or disables the segmented strip line feature.
     */
    isEnabled?: boolean;

    /**
     * Specifies the name of the axis that will define the visible range of the strip line.
     */
    axisName?: string;

    /**
     * Defines the starting value for the segment on the axis specified by `axisName`.
     */
    start?: Object | number | Date;

    /**
     * Defines the ending value for the segment on the axis specified by `axisName`.
     */
    end?: Object | number | Date;
}

/**
 * Represents a row in the chart layout containing axis information and computed size metrics.
 *
 * @private
 */
export interface RowProps {
    /**
     * The collection of axis models associated with this row.
     */
    axes: AxisModel[];

    /**
     * Sizes of elements positioned far from the chart center in this row.
     */
    farSizes: number[];

    /**
     * Sizes of elements positioned near the chart center in this row.
     */
    nearSizes: number[];

    /**
     * Sizes of elements positioned inside far side of the chart in this row.
     */
    insideFarSizes: number[];

    /**
     * Sizes of elements positioned inside near side of the chart in this row.
     */
    insideNearSizes: number[];

    /**
     * The computed height of the row in pixels.
     */
    computedHeight: number;

    /**
     * The computed top offset position of the row relative to the chart container.
     */
    computedTop: number;

    /**
     * The height of the row as a string accepts input both as '100px' and '100%'.
     * If specified as '100%', the row renders to the full height of its chart.
     *
     * @default '100%'
     */
    height: string;

    /**
     * Options to customize the border of the rows.
     */
    border: ChartBorderProps;
}

/**
 * Represents a column in the chart layout containing axis information and computed size metrics.
 *
 * @private
 */
export interface ColumnProps {
    /**
     * The collection of axis models associated with this column.
     */
    axes: AxisModel[];

    /**
     * Sizes of elements positioned far from the chart center in this column.
     */
    farSizes: number[];

    /**
     * Sizes of elements positioned near the chart center in this column.
     */
    nearSizes: number[];

    /**
     * Sizes of elements positioned inside far side of the chart in this column.
     */
    insideFarSizes: number[];

    /**
     * Sizes of elements positioned inside near side of the chart in this column.
     */
    insideNearSizes: number[];

    /**
     * The computed width of the column in pixels.
     */
    computedWidth: number;

    /**
     * The computed left offset position of the column relative to the chart container.
     */
    computedLeft: number;

    /**
     * The height of the row as a string accepts input both as '100px' and '100%'.
     * If specified as '100%', the row renders to the full height of its chart.
     *
     * @default '100%'
     */
    width: string;

    /**
     * Options to customize the border of the rows.
     */
    border: ChartBorderProps;
}

/**
 * Defines the thickness or margin values for all four sides of an element.
 *
 * @private
 */
export interface Thickness {
    /**
     * The thickness or margin on the left side, in pixels.
     */
    left: number;

    /**
     * The thickness or margin on the right side, in pixels.
     */
    right: number;

    /**
     * The thickness or margin on the top side, in pixels.
     */
    top: number;

    /**
     * The thickness or margin on the bottom side, in pixels.
     */
    bottom: number;
}


/**
 * Defines the properties used to render a path or line element in SVG, typically for gridlines or custom paths in charts.
 *
 * @private
 */
export interface PathOptions {
    /**
     * Specifies the dash pattern for the path, used to create dashed lines.
     */
    dashArray?: string | number | undefined;

    /**
     * The unique identifier for the SVG path element.
     */
    id?: string;

    /**
     * The SVG path data (`d` attribute) that defines the shape of the path.
     */
    d?: string;

    /**
     * The stroke color of the path.
     */
    stroke?: string;

    /**
     * The width of the stroke used to draw the path, in pixels.
     */
    strokeWidth: number;

    /**
     * Specifies the pattern of dashes and gaps used to stroke the path.
     */
    strokeDasharray?: string;

    /**
     * The fill color of the path.
     */
    fill?: string;

    /**
     * The starting X coordinate for line-based paths.
     */
    x1?: number;

    /**
     * The ending X coordinate for line-based paths.
     */
    x2?: number;

    /**
     * The starting Y coordinate for line-based paths.
     */
    y1?: number;

    /**
     * The ending Y coordinate for line-based paths.
     */
    y2?: number;

    /**
     * The opacity for line-based paths.
     */
    opacity?: number;

    /**
     * The X coordinate of the center for elliptical or circular paths.
     */
    cx?: number;

    /**
     * The Y coordinate of the center for elliptical or circular paths.
     */
    cy?: number;

    /**
     * The radius on X-axis for elliptical paths.
     */
    rx?: number;

    /**
     * The radius on Y-axis for elliptical paths.
     */
    ry?: number;
}


/**
 * Defines the properties used to render a text element in SVG, typically for axis labels, titles, or data labels in charts.
 *
 * @private
 */
export interface TextOption {
    /**
     * Unique identifier for the text element.
     */
    id?: string;

    /**
     * Specifies the text anchor alignment. Common values include 'start', 'middle', and 'end'.
     */
    anchor?: string;

    /**
     * The text content to be rendered. Can be a string or an array of strings (for multi-line text).
     */
    text: string | string[];

    /**
     * The transform attribute used to apply SVG transformations like rotation or translation.
     */
    transform?: string;

    /**
     * The X-coordinate for the text position.
     */
    x: number;

    /**
     * The Y-coordinate for the text position.
     */
    y: number;

    /**
     * The rotation angle of the text label in degrees.
     */
    labelRotation?: number;

    /**
     * Specifies the font family to be used for the text.
     */
    fontFamily?: string;

    /**
     * Specifies the weight (thickness) of the font.
     */
    fontWeight?: string;

    /**
     * Specifies the font size (e.g., '12px', '1em').
     */
    fontSize?: string;

    /**
     * Specifies the font style (e.g., 'normal', 'italic').
     */
    fontStyle?: string;

    /**
     * The opacity level of the text, ranging from 0 (transparent) to 1 (opaque).
     */
    opacity?: number;

    /**
     * The fill color of the text.
     */
    fill?: string;

    /**
     * Specifies the baseline alignment for the text (e.g., 'alphabetic', 'middle', 'hanging').
     */
    baseLine?: string;

    /**
     * The length of the interval associated with this text label (used in axis rendering).
     */
    intervalLength?: number;

    /**
     * The width allocated for X position placement, often used in alignment calculations.
     */
    XPositionWidth?: number;

    /**
     * Indicates whether the text is part of a broken axis label.
     */
    isAxisBreakLabel?: boolean;
    /**
     * Specifies the sanitized HTML content generated by the axis label formatter
     * when it returns an HTMLElement.
     */
    templateHtml?: string;

    /**
     * Specifies the measured size of the HTML-based axis label template.
     */
    templateSize?: ChartSizeProps;

    /**
     * Indicates whether the axis label is rendered using HTML template content.
     */
    isAxisLabelTemplate?: boolean;
}

/**
 * Describes the geometric hit-test region for a single Polar Column point.
 * Used exclusively for interaction logic such as tooltip and selection.
 *
 * @private
 */
export interface PolarColumnHitRegion {
    /**
     * The data point associated with this polar column segment.
     */
    point: Points;

    /**
     * Start angle of the column arc in radians (SVG coordinate system).
     */
    startAngle: number;

    /**
     * End angle of the column arc in radians (SVG coordinate system).
     */
    endAngle: number;

    /**
     * Inner radius of the column arc in pixels.
     */
    innerRadius: number;

    /**
     * Outer radius of the column arc in pixels.
     */
    outerRadius: number;

    /**
     * X-coordinate of the polar chart center in plot-area coordinates.
     */
    centerX: number;

    /**
     * Y-coordinate of the polar chart center in plot-area coordinates.
     */
    centerY: number;
}

/**
 * Represents the base configuration for Series.
 *
 * @private
 *
 * @extends Series
 */
export interface SeriesProperties extends ChartSeriesProps {

    isPointRemoved: boolean;
    /**
     * Indicates whether a data point gets updated in the series.
     *
     * @default false
     */
    pointUpdated: boolean;
    /**
     * Indicates whether a new data point has been added to the series.
     *
     * @default false
     */
    isPointAdded: boolean;

    /**
     * Controls whether marker animations should be skipped.
     *
     * @default false
     */
    skipMarkerAnimation: boolean;

    /**
     * Tolerance value for Y-axis calculations to handle minor variations in position.
     */
    yTolerance: number;

    /**
     * Tolerance value for X-axis calculations to handle minor variations in position.
     */
    xTolerance: number;

    /**
     * Indicates whether the series properties have changed and require re-rendering.
     * Used internally to optimize performance by avoiding unnecessary redraws.
     */
    propsChange: boolean;

    /**
     * Reference to the chart component properties passed from parent component.
     * Contains configuration options that affect series rendering and behavior.
     */
    chartProps: ChartComponentProps;

    /**
     * Indicates whether this series' legend item has been clicked by the user.
     * Used to track legend interaction state for visibility toggling.
     */
    isLegendClicked: boolean;

    /**
     * Specifies the visual representation type for this series.
     */
    drawType: ChartSeriesType;

    /**
     * Indicates whether data fetch has been requested for this series.
     */
    dataFetchRequested?: boolean;

    /**
     * Specifies the position index of the series in the chart.
     */
    position?: number;

    /**
     * Indicates the number of rectangles used to render the series.
     * Relevant for column, bar, and other rectangle-based series types.
     */
    rectCount?: number;

    /**
     * Determines whether this series is rendered using rectangles.
     * Used to apply specific rendering optimizations for rectangle-based series.
     */
    isRectSeries: boolean;

    /**
     * Contains the calculated stacked values for this series.
     * Used in stacked charts to determine the proper positioning of each data point.
     */
    stackedValues: StackValuesType;

    /**
     * Maximum size value for series points.
     * Used to normalize point sizes in bubble and scatter charts.
     */
    sizeMax: number;

    /**
     * Stores the previous Y-coordinate value during animations or updates.
     * Used to calculate transitions between different data states.
     */
    previousY: number;

    /**
     * Stores the previous X-coordinate value during animations or updates.
     * Used to calculate transitions between different data states.
     */
    previousX: number;

    /**
     * URL path to the image used in legend for this series.
     */
    legendImageUrl: string;

    /**
     * Defines the visual category of this series (e.g., 'Line', 'Column', 'Area').
     */
    seriesType: string;

    /**
     * Defines series type of chart (e.g., 'XY', 'HighLow', 'highLowOpenClose').
     */
    seriesValueType: SeriesValueType;

    /**
     * Stores the index of a data point that has been removed from the series.
     * Used for tracking animations and preserving continuity during data updates.
     */
    removedPointIndex: number;

    /**
     * Reference to the horizontal axis associated with this series.
     */
    xAxis: AxisModel;

    /**
     * Reference to the vertical axis associated with this series.
     * Controls how y-values are mapped to screen coordinates.
     */
    yAxis: AxisModel;

    /**
     * Defines the rectangular region where the series should be rendered.
     */
    clipRect?: Rect;

    /**
     * Contains the data processing logic and state for this series.
     * Handles data fetching, transformation and preparation for rendering.
     */
    dataModule?: ReturnType<typeof useData> | null;

    /**
     * Contains the currently rendered subset of data in the viewable chart area.
     * Helps optimize performance by only processing visible data points.
     */
    currentViewData: Object | null;

    /**
     * Collection of all data points in this series with their calculated positions.
     */
    points: Points[];

    /**
     * Grouping identifier for the series when using multiple series types.
     */
    category?: string;

    /**
     * The position of this series in the chart's series collection.
     */
    index: number;

    /** Index of the source series for this trendline */
    sourceIndex: number;

    /** Index of the trendline within the source series */
    trendIndex: number;

    /**
     * Primary color used for filling the series visualization elements..
     */
    interior: string;

    /**
     * Optional secondary fill color used for gradient or specialized rendering effects.
     */
    fill?: string | null;

    /**
     * The smallest y-value present in the series data.
     */
    yMin: number;

    /**
     * The smallest x-value present in the series data.
     */
    xMin: number;

    /**
     * The largest x-value present in the series data.
     */
    xMax: number;

    /**
     * Array containing all x-coordinate values in the series.
     */
    xData: number[];

    /**
     * Array containing all y-coordinate values in the series.
     * Allows for direct access to y-values for calculations and rendering.
     */
    yData: number[];

    /**
     * The largest y-value present in the series data.
     * Used for axis scaling and determining the visible range.
     */
    yMax: number;

    /**
     * Reference to the parent chart instance containing this series.
     */
    chart: Chart;

    /**
     * Visibility of series in chart.
     */
    visible: boolean;

    /**
     * DOM/SVG element representing the data point markers for this series.
     */
    symbolElement?: Element | null;

    /**
     * Collection of data points that are currently in the visible chart area.
     */
    visiblePoints?: Points[];

    /**
     * Total number of data records in the series.
     */
    recordsCount: number;

    /**
     * Defines the visual shape displayed in the chart legend for this series.
     */
    legendShape?: LegendShape;

    /**
     * Collection of control points used for drawing curves in line-based series.
     */
    drawPoints?: ControlPoints[];

    /**
     * The primary SVG element container for this series visualization.
     * Acts as the parent element for all visual components of the series.
     */
    seriesElement: Element;

    /**
     * The SVG path element that defines the actual shape of the series.
     * Contains the path data for lines, areas, or other series visualizations.
     */
    pathElement: Element;

    /**
     * Controls the rendering order of this series relative to other series.
     * Higher values cause the series to be rendered on top of series with lower values.
     */
    zOrder?: number;

    /**
     * Gradient raw props extracted from the series' JSX children. When set,
     * the renderer substitutes `fill` (and `stroke` for stroke-only targets)
     * with `url(#<id>)` referencing a `<defs>` block emitted alongside the
     * series group.
     */
    gradientProps?: ChartLinearGradientProps | ChartRadialGradientProps | null;

    /**
     * Parsed, validated stops for the gradient. `null` when fewer than two
     * valid stops remain — the renderer then falls back to the solid
     * `interior` color.
     */
    gradientStops?: ChartGradientColorStopProps[] | null;

    /**
     * Discriminator so the renderer can produce `<linearGradient>` vs
     * `<radialGradient>` SVG nodes.
     */
    gradientKind?: 'linear' | 'radial' | null;

    /**
     * Cached `url(#…)` paint reference for the series-owned gradient defs.
     * Populated by the series renderer when a gradient is applied and
     * reused by the tooltip marker, legend swatch, trackball marker, and
     * per-point marker to avoid recomputing the id on every read.
     */
    gradientFill?: string | null;

    /**
     * Display-only gradient URL kept alongside `gradientFill`. Stroke
     * targets emit a `${id}_display` clone (`objectBoundingBox`-bound)
     * that the tooltip marker consumes so the marker color matches the
     * visible stroke gradient even though the tooltip body lives in
     * chart-area coordinates. `null` for fill targets.
     */
    displayGradientFill?: string | null;

    /**
     * Array of data values that are currently selected or active.
     */
    currentData: Array<number | string>;

    /**
     * Indicates the progress of the marker animation.
     */
    markerAnimationProgress?: number;

    /**
     * Defines the clip path used for marker rendering.
     */
    markerClipPath?: string;

    /**
     * Defines the error bar settings for the series to visualize measurement variability and uncertainty.
     */
    errorBar: ChartErrorBarProps;

    /**
     * Stores calculated statistical values for Histogram series.
     * Used internally for bin calculation, tooltips, and normal distribution rendering.
     *
     * @private
     */
    histogramValues?: HistogramValues;

    /**
     * Configuration for the last value label displayed for this series.
     * The label appears on the axis edge for the last visible data point.
     *
     * @private
     */
    lastValueLabel?: ChartLastValueLabelProps;

    /**
     * Hit-test regions for Polar Column series used by tooltip and selection.
     */
    polarColumnHitRegions?: PolarColumnHitRegion[];
    /**
     * Options for customizing the Pareto line series, including its appearance and behavior in the chart.
     */
    paretoOptions: ChartParetoOptionsInternalProps;

    clipRectElement: Element;

    indicatorIndex: number;

    /**
     * Settings for showing series names near each series in plot area.
     *
     * @private
     */
    seriesLabel?: ChartSeriesLabelProps;
    rangeColorName: string | undefined;

    isAdvancedColor: boolean;
    rangeColorPoints: Record<string, Points[]>;
}

/**
 * Internal data structure that holds precomputed statistical values
 * required for Histogram series rendering.
 *
 * @private
 */
export interface HistogramValues {
    yValues: number[];
    binWidth: number;
    mean: number;
    standardDeviation: number;
    xMinimum: number;
    xMaximum: number

}

/**
 * Represents a collection of marker options for chart data points with array-like functionality.
 * Used to manage and iterate through multiple marker configurations in chart series.
 *
 * @private
 */
export interface MarkerOptionsList {
    /**
     * Array of marker options for rendering data point markers
     */
    [index: number]: MarkerOptions;
    /**
     * Length of the marker options array
     */
    length: number;
    /**
     * Map function for iterating through marker options
     */
    map: (callback: (option: MarkerOptions, index: number) => JSX.Element) => JSX.Element[];

}

/**
 * Defines properties for a rectangular marker or clipping area used in chart visualizations.
 * Controls both the dimensions and visual styling of rectangular elements in markers.
 *
 * @private
 */
export interface MarkerOptionsRect {
    /**
     * X-coordinate of the marker clipping rectangle
     */
    x?: number;
    /**
     * Y-coordinate of the marker clipping rectangle
     */
    y?: number;
    /**
     * Width of the marker clipping rectangle
     */
    width?: number;
    /**
     * Height of the marker clipping rectangle
     */
    height?: number;
    /**
     * Fill color of the rectangle
     */
    fill?: string;
    /**
     * Stroke color for the rectangle border
     */
    stroke?: string;
    /**
     * Stroke width for the rectangle border
     */
    strokeWidth?: number;
    /**
     * Opacity of the rectangle
     */
    opacity?: number;
    /**
     * Radius for x-axis rounded corners
     */
    rx?: number;
    /**
     * Radius for y-axis rounded corners
     */
    ry?: number;
    /**
     * SVG transform attribute value
     */
    transform?: string;
    /**
     * Unique ID for the rectangle element
     */
    id?: string;
}

/**
 * Represents a group of marker symbols within an SVG element.
 * Used for organizing and applying shared transformations to collections of related markers.
 *
 * @private
 */
export interface MarkerSymbolGroup {
    /**
     * Unique ID for the symbol group
     */
    id: string;
    /**
     * SVG transform attribute value for positioning the group
     */
    transform: string;
    /**
     * SVG clip-path reference
     */
    'clip-path'?: string;
}

/**
 * Represents options for configuring data point markers in charts.
 * Controls the visual appearance, position, shape, and animation of markers that highlight points on series.
 *
 * @private
 */
export interface MarkerOptions {
    /**
     * Unique identifier for the marker
     */
    id: string;

    /**
     * Fill color of the marker
     */
    fill: string;

    /**
     * Border properties of the marker
     */
    border: ChartBorderProps;

    /**
     * Opacity of the marker (0-1)
     */
    opacity: number;

    /**
     * Pattern of dashes for the marker outline
     */
    dashArray?: string;

    /**
     * SVG transform attribute value
     */
    transform?: string;

    /**
     * Allows for additional custom properties
     */
    [key: string]: unknown;

    /**
     * Shape of the marker
     */
    shape?: ChartMarkerShape;

    /**
     * X coordinate of the marker center
     */
    cx?: number;

    /**
     * Y coordinate of the marker center
     */
    cy?: number;

    /**
     * Previous X coordinate for animation
     */
    previousCx?: number;

    /**
     * Previous Y coordinate for animation
     */
    previousCy?: number;
}


/**
 * Represents an HTML element along with its available size dimensions.
 *
 * @private
 */
export interface ElementWithSize {
    /**
     * The HTML element reference.
     */
    element: HTMLElement;

    /**
     * The available size of the element, including width and height.
     */
    availableSize: ChartSizeProps;
}

/**
 * Interface representing the two control points used for Bezier curve calculations in the chart.
 *
 * @private
 */
export interface ControlPoints {
    /**
     * The first control point location for the curve.
     */
    controlPoint1: ChartLocationProps;

    /**
     * The second control point location for the curve.
     */
    controlPoint2: ChartLocationProps;
}


/**
 * Interface representing the collection of series modules used in the chart.
 *
 * @private
 */
export interface SeriesModules {
    /**
     * The module representing the line series type.
     */
    lineSeriesModule: typeof LineSeriesRenderer;

    /**
     * The module representing the multicolored line series type.
     */
    multiColoredLineSeriesModule: typeof MultiColoredLineSeriesRenderer;

    /**
     * The module representing the column series type.
     */
    columnSeriesModule: typeof ColumnSeries;

    /**
     * The module representing the bar series type.
     */
    barSeriesModule: typeof BarSeries;

    /**
     * The module representing the spline series type.
     */
    splineSeriesModule: typeof SplineSeriesRenderer;

    /**
     * The module representing the area series type.
     */
    stepLineSeriesModule: typeof StepLineSeriesRenderer;

    /**
     * The module representing the step area series type.
     */
    stepAreaSeriesModule: typeof StepAreaSeriesRenderer;

    /**
     * The module representing the area series type.
     */
    areaSeriesModule: typeof AreaSeriesRenderer;

    /**
     * The module representing the stacking column series type.
     */
    stackingColumnSeriesModule: typeof StackingColumnSeriesRenderer;

    /**
     * The module representing the stacking bar series type.
     */
    stackingBarSeriesModule: typeof StackingBarSeriesRenderer;

    /**
     * The module represents the scatter series type.
     */
    scatterSeriesModule: typeof ScatterSeriesRenderer

    /**
     * The module represents the bubble series type.
     */
    bubbleSeriesModule: typeof BubbleSeriesRenderer;

    /**
     * The module representing the spline area series type.
     */
    splineAreaSeriesModule: typeof SplineAreaSeriesRenderer;

    /**
     * The module representing the stacking area series type.
     */
    stackingAreaSeriesModule: typeof StackingAreaSeriesRenderer;

    /**
     * The module representing the stacking step area series type.
     */
    stackingStepAreaSeriesModule: typeof StackingStepAreaSeriesRenderer;

    /**
     * The module represents the candle series type.
     */
    candleSeriesModule: typeof CandleSeriesRenderer;

    /**
     * The module represents the hilo series type.
     */
    hiloSeriesModule: typeof HiloSeriesRenderer;

    /**
     * The module represents the hilo open close series type.
     */
    hiloOpenCloseSeriesModule: typeof HiloOpenCloseSeriesRenderer;

    /**
     * The module represents the range area series type.
     */
    rangeAreaSeriesModule: typeof RangeAreaSeriesRenderer;

    /**
     * The module represents the range step area series type.
     */
    rangeStepAreaSeriesModule: typeof RangeStepAreaSeriesRenderer;

    /**
     * The module represents the range column series type.
     */
    rangeColumnSeriesModule: typeof RangeColumnSeriesRenderer;

    /**
     * The module represents the spline range area series type.
     */
    splineRangeAreaSeriesModule: typeof SplineRangeAreaSeriesRenderer;

    /**
     * The module represents the waterfall series type.
     */
    waterfallSeriesModule: typeof WaterfallSeriesRenderer;

    /**
     * The module represents the multi colored area series type.
     */
    multiColoredAreaSeriesModule: typeof MultiColoredAreaSeriesRenderer;

    /**
     * The module represents the histogram series type.
     */
    histogramSeriesModule: typeof HistogramSeriesRenderer;

    /**
     * The module represents the polar line series type.
     */
    polarLineSeriesModule: typeof PolarLineSeriesRenderer;

    /**
     * The module represents the polar column series type.
     */
    polarColumnSeriesModule: typeof PolarColumnSeriesRenderer;

    /**
     * The module represents the polar area series type.
     */
    polarAreaSeriesModule: typeof PolarAreaSeriesRenderer;

    /**
     * The module represents the polar stacking column series type.
     */
    polarStackingColumnSeriesModule: typeof PolarStackingColumnSeriesRenderer;

    /**
     * The module represents the polar stacking area series type.
     */
    polarStackingAreaSeriesModule: typeof PolarStackingAreaSeriesRenderer;

    /**
     * The module represents the polar range column series type.
     */
    polarRangeColumnSeriesModule: typeof PolarRangeColumnSeriesRenderer;

    /**
     * The module represents the polar scatter series type.
     */
    polarScatterSeriesModule: typeof PolarScatterSeriesRenderer;

    /**
     * The module represents the polar spline series type.
     */
    polarSplineSeriesModule: typeof PolarSplineSeriesRenderer;

    /**
     * The module represents the polar spline area series type.
     */
    polarSplineAreaSeriesModule: typeof PolarSplineAreaSeriesRenderer;

    /**
     * The module represents the radar line series type.
     */
    radarLineSeriesModule: typeof RadarLineSeriesRenderer;

    /**
     * The module represents the radar column series type.
     */
    radarColumnSeriesModule: typeof RadarColumnSeriesRenderer;

    /**
     * The module represents the radar area series type.
     */
    radarAreaSeriesModule: typeof RadarAreaSeriesRenderer;

    /**
     * The module represents the radar stacking column series type.
     */
    radarStackingColumnSeriesModule: typeof RadarStackingColumnSeriesRenderer;

    /**
     * The module represents the radar stacking area series type.
     */
    radarStackingAreaSeriesModule: typeof RadarStackingAreaSeriesRenderer;

    /**
     * The module represents the radar range column series type.
     */
    radarRangeColumnSeriesModule: typeof RadarRangeColumnSeriesRenderer;

    /**
     * The module represents the radar scatter series type.
     */
    radarScatterSeriesModule: typeof RadarScatterSeriesRenderer;

    /**
     * The module represents the radar spline series type.
     */
    radarSplineSeriesModule: typeof RadarSplineSeriesRenderer;

    /**
     * The module represents the radar spline area series type.
     */
    radarSplineAreaSeriesModule: typeof RadarSplineAreaSeriesRenderer;

    /**
     * The module represents the pareto series type.
     */
    paretoSeriesModule: typeof ParetoSeriesRenderer;

    /**
     * The module represents the stackingLine series type.
     */
    stackingLineSeriesModule: typeof StackingLineSeriesRenderer;

    /**
     * The module represents the box and whisker series type.
     */
    boxAndWhiskerSeriesModule: typeof BoxAndWhiskerSeriesRenderer;
}

/**
 * Represents the options used to render an SVG path element.
 *
 * @private
 */
export interface RenderOptions {
    /**
     * Unique identifier for the SVG element.
     */
    id: string;

    /**
     * Fill color of the SVG element.
     */
    fill: string;

    /**
     * Width of the stroke applied to the SVG element.
     *
     * @default undefined
     */
    strokeWidth: number | undefined;

    /**
     * Stroke color of the SVG element.
     *
     * @default undefined
     */
    stroke: string | undefined;

    /**
     * Opacity level of the SVG element, where 1 is fully opaque and 0 is fully transparent.
     *
     * @default undefined
     */
    opacity: number | undefined;

    /**
     * Stroke dash pattern for the SVG element, defined as a string of comma-separated values (e.g., "5,3").
     *
     * @default undefined
     */
    dashArray: string | undefined;

    /**
     * The path data string that defines the shape to be rendered.
     */
    d: string;

    /**
     * Opacity that explicitly set for fill area of candle bodies.
     */
    fillOpacity?: number | undefined;

    /**
     * Opacity that follows the border of candle bodies.
     */
    strokeOpacity?: number | undefined;

    /**
     * Zero-based point index in the parent series.
     * Used when a single point produces multiple SVG paths
     * (for example, BoxAndWhisker box/whisker/median/mean paths).
     *
     * @default undefined
     */
    pointIndex?: number;

    /**
     * Identifies which BoxAndWhisker visual part this render option represents.
     * Used only for BoxAndWhisker multi-path rendering.
     *
     * @default undefined
     */
    boxPart?: BoxAndWhiskerPart;

    /**
     * Optional ARIA role applied to the rendered SVG path element.
     *
     * @default undefined
     */
    ariaLabel?: string;


    /**
     * Optional accessible label applied to the rendered SVG path element.
     * Used for statistical series such as BoxAndWhisker to describe
     * the semantic meaning of each rendered path.
     *
     * @default undefined
     */
    role?: string;

    /**
     * Flag indicating this render option is a BoxAndWhisker point wrapper element.
     * Wrapper elements are not rendered as visible paths but serve as keyboard focus anchors
     * for the complete per-point collection of paths (box, whiskers, median, mean).
     *
     * @default undefined
     */
    isBoxAndWhiskerPointWrapper?: boolean;
}

/**
 * Represents the precise position where a data label should be placed in the chart.
 * Used for positioning textual information about data points.
 *
 * @private
 */
export interface LabelLocation {
    /**
     * The x-coordinate of the location.
     */
    x: number;

    /**
     * The y-coordinate of the location.
     */
    y: number;
}

/**
 * Interface representing the style settings for text elements in the chart.
 * Provides a consistent way to define appearance properties for all textual elements like labels and titles.
 *
 * @private
 */
export interface TextStyleModel {
    /**
     * The color of the text (e.g., '#000000' or 'red').
     */
    color: string;

    /**
     * The font size of the text (e.g., '12px', '1em').
     */
    fontSize: string;

    /**
     * The font style of the text (e.g., 'normal', 'italic', 'oblique').
     */
    fontStyle: string;

    /**
     * The font family of the text (e.g., 'Arial', 'Verdana').
     */
    fontFamily: string;

    /**
     * The weight of the font (e.g., 'normal', 'bold', 'lighter', or numeric values).
     */
    fontWeight: string;

    /**
     * Sets the opacity level of the text. A value of 1 means fully opaque, while 0 means fully transparent.
     */
    opacity?: number;
}

/**
 * Options for positioning and styling the container of a data label.
 * Controls the rectangular area in which a data label is rendered and its visual appearance.
 *
 * @private
 */
export interface DataLabelOptions {
    /**
     * The x-coordinate of the label.
     */
    x: number;

    /**
     * The y-coordinate of the label.
     */
    y: number;

    /**
     * Optional SVG transform string to apply transformations like rotate, scale, etc.
     */
    transform?: string;

    /**
     * Optional width of the label.
     */
    width?: number;

    /**
     * Optional height of the label.
     */
    height?: number;

    /**
     * Optional x-axis radius for rounded corners.
     */
    rx?: number;

    /**
     * Optional y-axis radius for rounded corners.
     */
    ry?: number;
}

/**
 * Options for defining a marker's position and shape in chart visualizations.
 * Used to configure the visual representation of data points on series.
 *
 * @private
 */
export interface MarkerShapeOptions {
    /**
     * The x-coordinate (center) of the marker.
     */
    cx: number;

    /**
     * The y-coordinate (center) of the marker.
     */
    cy: number;

    /**
     * Optional SVG path data string to define a custom shape.
     */
    d?: string;

    /**
     * Optional predefined shape name (e.g., 'circle', 'square', 'triangle').
     */
    pathShape?: string;
}

/**
 * Represents data for an axis during zoom operations in interactive charts.
 * Stores zoom state, factors, and visible range information for axis manipulation.
 *
 */
export interface AxisDataProps {
    /**
     * The zoom factor applied to the axis.
     * A value between 0 and 1 indicating the scale level of the zoom.
     */
    zoomFactor: number;

    /**
     * The zoom position of the axis.
     * Represents the starting position of the zoomed view as a normalized value.
     */
    zoomPosition: number;

    /**
     * The visible range of the axis after zooming.
     * Includes minimum, maximum, interval, and delta values.
     */
    axisRange: VisibleRangeProps;

    /**
     * The name of the axis being zoomed.
     */
    axisName: string;
}

/**
 * Represents configuration options for a chart title's position, style, and layout.
 *
 * @private
 */
export interface TitleOptions {
    /**
     * The x-coordinate position of the title.
     */
    x: number;

    /**
     * The y-coordinate position of the title.
     */
    y: number;

    /**
     * The rotation applied to the title text (e.g., '0', '45', '90').
     */
    rotation: string;

    /**
     * The SVG text-anchor alignment for the title (e.g., 'start', 'middle', 'end').
     */
    textAnchor: TextAnchor;

    /**
     * The text style settings applied to the title.
     */
    textStyle: TextStyleModel;

    /**
     * The lines of text that make up the title.
     */
    title: string[];

    /**
     * The rectangle defining the border area around the title.
     */
    titleBorder: Rect;

    /**
     * The position of the title relative to the chart (e.g., 'Top', 'Bottom', 'Left', 'Right').
     */
    position: TitlePosition;

    /**
     * The width of the title border.
     */
    borderWidth: number;

    /**
     * The size of the rendered title.
     */
    titleSize: ChartSizeProps;
}

/**
 * Represents the visible range configuration of a chart axis.
 *
 */
export interface VisibleRangeProps {
    /**
     * The minimum value visible on the axis.
     */
    minimum: number;

    /**
     * The maximum value visible on the axis.
     */
    maximum: number;

    /**
     * The interval between axis ticks or labels.
     */
    interval: number;

    /**
     * The difference between the maximum and minimum values.
     * Typically used for scaling and layout calculations.
     */
    delta: number;
}

/**
 * Represents the rendering result for a data label in a chart series.
 * Contains properties for both the background shape and text content.
 *
 * @private
 */
export interface DataLabelRendererResult {
    /**
     * Indicates whether the data label is rendered using a predefined template.
     */
    template: boolean;
    /**
     * Optional configuration for the background shape of the data label.
     * When provided, a shape will be rendered behind the text.
     */
    shapeRect?: {
        /** Unique identifier for the shape element */
        id: string;
        /** Background fill color of the shape */
        fill: string;
        /** Border configuration for the shape */
        border: {
            /** Optional width of the border in pixels */
            width?: number;
            /** Optional color of the border */
            color?: string
        };
        /** Opacity value for the shape (0-1) */
        opacity: number;
        /** Position and dimension of the rectangle */
        rect: Rect;
        /** Horizontal corner radius for rounded rectangles */
        rx: number;
        /** Vertical corner radius for rounded rectangles */
        ry: number;
        /** SVG transform string for positioning the shape */
        transform: string;
        /** Optional stroke color for the outline */
        stroke?: string;
    };
    /**
     * Configuration for the text content of the data label.
     * This is always required as data labels must display text.
     */
    textOption: {
        /**
         * Text content to display in the data label.
         * Can be a single string or an array of strings for multi-line labels.
         */
        text: string | string[];
        /**
         * Rendering options for the text element
         */
        renderOptions: {
            /** Unique identifier for the text element */
            id: string;
            /** X-coordinate position of the text */
            x: number;
            /** Y-coordinate position of the text */
            y: number;
            /** Text color */
            fill: string;
            /** Font size with unit (e.g., '12px') */
            'font-size': string;
            /** Font family name */
            'font-family': string;
            /** Font weight (e.g., 'normal', 'bold') */
            'font-weight': string;
            /** Font style (e.g., 'normal', 'italic') */
            'font-style': string;
            /** Text anchor position (e.g., 'start', 'middle', 'end') */
            'text-anchor': string;
            /** SVG transform string for positioning the text */
            transform: string;
        };
    };
}

/**
 * Represents the type definition of bubble series module.
 *
 * @private
 */
export interface BubbleSeriesType {
    render: (series: SeriesProperties, isInverted: boolean) =>
    { options: RenderOptions[]; marker: ChartMarkerProps };
    doAnimation: Function;
}

/**
 * Represents the type definition of scatter series module.
 *
 * @private
 */
export interface ScatterSeriesType {
    render: (series: SeriesProperties, isInverted: boolean) =>
    { options: RenderOptions[]; marker: ChartMarkerProps };
    renderPoint: (
        point: Points,
        series: SeriesProperties,
        markerShape: ChartMarkerShape,
        scatterBorder: { width: number; color: string; dashArray: string },
        isInverted: boolean
    ) => MarkerOptions | null;
    doPointAnimation: Function;
    doAnimation: Function;
}

/**
 * Represents the type definition and contains the parameters required for step line series module.
 *
 * @private
 */
export interface StepLineSeriesType {
    previousX: number;
    previousY: number;
    render: (series: SeriesProperties, isInverted: boolean) =>
    RenderOptions[] | { options: RenderOptions[]; marker: ChartMarkerProps };
    doAnimation: (
        pathOptions: RenderOptions,
        index: number,
        animationState: {
            previousPathLengthRef: React.RefObject<number[]>;
            isInitialRenderRef: React.RefObject<boolean[]>;
            renderedPathDRef: React.RefObject<string[]>;
            animationProgress: number;
            isFirstRenderRef: React.RefObject<boolean>;
            previousSeriesOptionsRef: React.RefObject<RenderOptions[][]>;
        },
        enableAnimation: boolean,
        _currentSeries: SeriesProperties,
        _currentPoint: Points | undefined,
        _pointIndex: number,
        visibleSeries?: SeriesProperties[]
    ) => {
        strokeDasharray: string | number; strokeDashoffset: number; interpolatedD?: string;
        animatedDirection?: string; animatedTransform?: string;
    };
}

/**
 * Represents the base configuration for DataLabel.
 *
 * @private
 *
 * @extends DataLabel
 */
export interface DataLabelProperties extends ChartDataLabelProps {
    /**
     * Indicates whether the data labels should be inverted.
     */
    inverted?: boolean;
    /**
     * A common identifier used for data label elements.
     *
     * @default undefined
     */
    commonId?: string;
    /**
     * Background color of the chart, used for positioning data labels.
     *
     * @default undefined
     */
    chartBackground?: string;
    /**
     * X-coordinate position of the data label.
     *
     * @default undefined
     */
    locationX?: number;
    /**
     * Reference to the parent chart instance.
     *
     * @default undefined
     */
    chart?: Chart;
    /**
     * Height of the marker associated with the data label.
     *
     * @default undefined
     */
    markerHeight?: number;
    /**
     * Width of the border around the data label.
     *
     * @default undefined
     */
    borderWidth?: number;
    /**
     * Indicates whether the data label is rendered as a shape.
     *
     * @default undefined
     */
    isShape?: boolean;
    /**
     * Background color of the font used in the data label.
     *
     * @default undefined
     */
    fontBackground?: string;

}
/**
 * Defines a single data point in a chart series.
 *
 * @private
 */
export interface DataPoint {
    /**
     * The x-value of the data point.
     * Can be a number (for a numeric axis) or a string (for a category or date axis).
     */
    x: number | string;
    /**
     * The y-value of the data point.
     * Represents the quantitative value plotted along the y-axis.
     */
    y: number;
    /**
     * The close value of data point, especially used for candle live updates.
     * Tracks the changes in 'close' value for dynamic updates.
     */
    close?: number;
    /**
     * The high value of data point, especially used for Range-type series live updates.
     * Tracks the changes in 'high' value for dynamic updates.
     */
    high?: number;
    /**
     * The close value of data point, especially used for Range-type series live updates.
     * Tracks the changes in 'low' value for dynamic updates.
     */
    low?: number;
}
/**
 * Interface representing the marker element data for animation.
 * Used when animating individual marker properties.
 *
 * @private
 */
export interface MarkerElementData {
    /** The x-radius for elliptical shapes */
    rx?: number;
    /** The y-radius for elliptical shapes */
    ry?: number;
    /** The radius for circular shapes */
    r?: number;
    /** The opacity of the marker element */
    opacity?: number;
    /** Additional data for tracking animation */
    _animationData?: {
        /** Original x position */
        originalX?: number;
        /** Original y position */
        originalY?: number;
        /** Target x position */
        targetX?: number;
        /** Target y position */
        targetY?: number;
    };
}
/**
 * Represents the position and appearance data for a chart marker.
 * Used to track marker positions across animations for smooth transitions.
 *
 * @private
 */
export type MarkerPosition = {
    /** X-coordinate of the marker center */
    cx: number;
    /** Y-coordinate of the marker center */
    cy: number;
    /** SVG path data for complex marker shapes */
    d?: string;
    /** The shape identifier of the marker */
    pathShape?: string;
};
/**
 * Represents the base configuration for Marker.
 *
 * @private
 *
 * @extends Marker
 */
export interface MarkerProperties extends ChartMarkerProps {
    /**
     * A collection of marker rendering options used for visualizing data points.
     * Each option includes styling properties such as shape, size, color, and border.
     */
    markerOptionsList?: MarkerOptionsList;
    /**
     * Contains configuration settings for marker rendering, including visibility,
     * animation effects, and interaction behavior.
     */
    options?: MarkerOptionsRect;
    /**
     * Represents the SVG group element that contains all marker symbols rendered for the series.
     * Useful for batch operations such as animation, visibility toggling, or event handling.
     */
    symbolGroup?: MarkerSymbolGroup;
}

/**
 * Represents a data point in a chart series with its properties and state information.
 *
 * @private
 */
export interface Points {
    /** The text representation of the point's value. */
    textValue: string;
    /** The original y-value before any transformations or calculations. */
    originalY: number;
    /** Specifies the x-value of the point. */
    x: Object;
    /** Specifies the y-value of the point. */
    y: Object | number[];
    /** Indicates whether the point is visible. */
    visible: boolean;
    /** Specifies the text associated with the point. */
    text: string;
    /** Specifies the tooltip content for the point. */
    tooltip: string;
    /** Specifies the color of the point. */
    color: string;
    /** Specifies the locations of symbols associated with the point. */
    symbolLocations: ChartLocationProps[] | null;
    /** Specifies the x-value of the point. */
    xValue: number | null;
    /** Specifies the y-value of the point. */
    yValue: number | null;
    /** Specifies the index of the point in the series. */
    index: number;
    /** Specifies the regions associated with the point. */
    regions: Rect[] | null;
    /** Specifies the percentage value of the point. */
    percentage: number | null;
    /** Indicates whether the point is empty. */
    isEmpty: boolean;
    /** Specifies the region data of the point. */
    regionData: null;
    /** Specifies the minimum value of the point. */
    minimum: number;
    /** Specifies the maximum value of the point. */
    maximum: number;
    /** Specifies the interior color of the point. */
    interior: string;
    /** Specifies the series to which the point belongs. */
    series: Object;
    /**
     * Specifies whether the point is in the visible range.
     */
    isPointInRange: boolean;
    /**
     * Defines the marker settings for the data point.
     */
    marker: ChartMarkerProps;
    /** Specifies the size value of the point. */
    size: Object;
    /** Specifies the high value of the point. */
    high: Object;
    /** Specifies the low value of the point. */
    low: Object;
    /** Specifies the open value of the point. */
    open: Object;
    /** Specifies the close value of the point. */
    close: Object;
    /** Specifies the color of the error bar for the point. */
    errorBarColor?: string;
    /** Specifies the vertical error value for the point. */
    verticalError?: number | string;
    /** Specifies the horizontal error value for the point. */
    horizontalError?: number | string;
    /** Specifies the error value of the point. */
    error?: number | string;

    /**
     * Box & Whisker derived values (filled by the Box & Whisker renderer)
     */
    lowerQuartile?: number;   // Q1
    upperQuartile?: number;   // Q3
    median?: number;          // 50th percentile
    average?: number;         // mean used for the "showMean" cross
    outliers?: number[];      // values outside 1.5 * IQR
    /** Specifies the volume value of the point. */
    volume?: Object;
    /** Specifies the color mapping column for the point. */
    colorValue?: number;

}

/**
 * Interface defining the core functionality for line series rendering in charts.
 * Provides methods for calculating line directions, rendering series, and handling animations.
 *
 * @private
 */
export interface LineSeriesInterface {
    /**
     * Determines the direction of a line segment between two points.
     *
     * @param firstPoint - The starting point coordinates and data
     * @param secondPoint - The ending point coordinates and data
     * @param series - The series properties containing style and behavior settings
     * @param isInverted - Whether the chart axes are inverted
     * @param getPointLocation - Function to retrieve point location coordinates
     * @param startPoint - The starting point identifier
     * @returns The direction string used for path construction
     */
    getLineDirection: (
        firstPoint: Points,
        secondPoint: Points,
        series: SeriesProperties,
        isInverted: boolean,
        getPointLocation: Function,
        startPoint: string
    ) => string;

    /**
     * Renders a line series with optional markers.
     *
     * @param series - The series properties containing data and styling information
     * @param isInverted - Whether the chart axes are inverted
     * @returns Either an array of render options or an object containing both options and marker properties
     */
    render: (series: SeriesProperties, isInverted: boolean) =>
    RenderOptions[] | { options: RenderOptions[]; marker: ChartMarkerProps };

    /**
     * Handles animation for line series.
     *
     * @param pathOptions - The path rendering options and properties
     * @param index - The index of the series being animated
     * @param animationState - Animation state object containing refs and progress
     * @param enableAnimation - Flag indicating if animation is enabled
     * @param _currentSeries - The current series being processed (unused)
     * @param _currentPoint - The current point being processed (unused)
     * @param _pointIndex - The index of the current point (unused)
     * @param visibleSeries - Array of visible series for animation calculation
     * @returns Animation properties including dash patterns and transforms
     */
    doAnimation: (
        pathOptions: RenderOptions,
        index: number,
        animationState: {
            previousPathLengthRef: React.RefObject<number[]>;
            isInitialRenderRef: React.RefObject<boolean[]>;
            renderedPathDRef: React.RefObject<string[]>;
            animationProgress: number;
            isFirstRenderRef: React.RefObject<boolean>;
            previousSeriesOptionsRef: React.RefObject<RenderOptions[][]>;
        },
        enableAnimation: boolean,
        _currentSeries: SeriesProperties,
        _currentPoint: Points | undefined,
        _pointIndex: number,
        visibleSeries: SeriesProperties[]
    ) => {
        strokeDasharray: string | number; strokeDashoffset: number; interpolatedD?: string;
        animatedDirection?: string; animatedTransform?: string;
    };
}

/**
 * Defines the animation state structure for area series rendering.
 * This interface encapsulates all the necessary state and references required to manage
 * smooth animations during area series transitions, including initial rendering and data updates.
 *
 * @private
 */
export interface AreaSeriesAnimateState {
    /**
     * Reference to an array storing the previous path lengths for each series.
     */
    previousPathLengthRef: React.RefObject<number[]>;
    /**
     * Reference to an array tracking which series are in their initial render state.
     */
    isInitialRenderRef: React.RefObject<boolean[]>;
    /**
     * Reference to a record storing the previously rendered path data strings.
     */
    renderedPathDRef: React.RefObject<Record<string, string>>;
    /**
     * The current animation progress as a value between 0 and 1.
     */
    animationProgress: number;
    /**
     * Reference tracking if this is the very first render of the entire chart.
     */
    isFirstRenderRef: React.RefObject<boolean>;
    /**
     * Reference to the previous series rendering options for all series.
     */
    previousSeriesOptionsRef: React.RefObject<RenderOptions[][]>;
}
/**
 * Defines the contract for the Area Series Renderer module.
 *
 * @private
 */
export interface AreaSeriesRendererType {
    /**
     * Generates an SVG path command segment for a single data point in an area series.
     */
    getAreaPathDirection: Function;
    /**
     * Generates SVG path segments to handle empty (null/undefined) data points in area series.
     */
    getAreaEmptyDirection: Function;
    /**
     * Calculates and returns animation properties for area series paths.
     */
    doAnimation: Function;
    /**
     * The main rendering function that processes an entire area series and generates all required SVG paths.
     */
    render: Function;
}
/**
 * Defines the animation state structure for stacking area series rendering.
 * This interface encapsulates all the necessary state and references required to manage
 * smooth animations during stacking area series transitions, including initial rendering and data updates.
 * It mirrors the structure of AreaSeriesAnimateState but is tailored for stacking-specific path interpolations.
 *
 * @private
 */
export interface StackingAreaSeriesAnimateState {
    /**
     * Reference to an array storing the previous path lengths for each series.
     */
    previousPathLengthRef: React.RefObject<number[]>;
    /**
     * Reference to an array tracking which series are in their initial render state.
     */
    isInitialRenderRef: React.RefObject<boolean[]>;
    /**
     * Reference to a record storing the previously rendered path data strings.
     */
    renderedPathDRef: React.RefObject<Record<string, string>>;
    /**
     * The current animation progress as a value between 0 and 1.
     */
    animationProgress: number;
    /**
     * Reference tracking if this is the very first render of the entire chart.
     */
    isFirstRenderRef: React.RefObject<boolean>;
    /**
     * Reference to the previous series rendering options for all series.
     */
    previousSeriesOptionsRef: React.RefObject<RenderOptions[][]>;
}

/**
 * Defines the contract for the Stacking Area Series Renderer module.
 * This interface outlines the methods required for rendering stacked area series,
 * including stack-aware path generation, border handling, and animations.
 *
 * @private
 */
export interface StackingSeriesRendererType {
    /**
     * Calculates and returns animation properties for stacking area series paths.
     */
    doAnimation: Function;
    /**
     * The main rendering function that processes an entire stacking area series and generates all required SVG paths.
     */
    render: Function;
}
/**
 * Defines the contract for the Range Area Series Renderer module.
 *
 * @private
 */
export interface RangeAreaSeriesRendererType {
    /**
     * Calculates and returns animation properties for range area series paths.
     */
    doAnimation: Function;
    /**
     * The main rendering function that processes an entire range area series and generates all required SVG paths.
     */
    render: Function;
}
/**
 * Defines the contract for the Range Column Series Renderer module.
 *
 * @private
 */
export interface RangeColumnSeriesRendererType {
    /** Per-series cache of side-by-side ranges (start/end in data units or pixels). */
    sideBySideInfo: DoubleRangeType[];

    /**
     * Create all render options for the series (one rectangle per visible point).
     *
     * @param series Series configuration and data points.
     * @param isInverted Whether the chart uses transposed axes (bars horizontal).
     */
    render: Function;

    /**
     * Per-element animation handler (delegates to handleRectAnimation for rect bodies).
     */
    doAnimation: Function;

    /**
     * Produce a single rectangle for a point using low/high values.
     */
    renderPoint: Function;
}
/**
 * Defines the animation state structure for spline area series rendering.
 *
 * @private
 */
export interface SplineAreaSeriesAnimateState {
    /**
     * Reference to an array storing the previous path lengths for each series.
     */
    previousPathLengthRef: React.RefObject<number[]>;
    /**
     * Reference to boolean flags indicating whether each series is in its initial render state.
     */
    isInitialRenderRef: React.RefObject<boolean[]>;
    /**
     * Reference to a record storing the previously rendered SVG path data strings.
     */
    renderedPathDRef: React.RefObject<Record<string, string>>;
    /**
     * Current animation progress as a normalized value between 0 and 1.
     */
    animationProgress: number;
    /**
     * Reference to a boolean flag indicating if this is the very first render of the chart.
     */
    isFirstRenderRef: React.RefObject<boolean>;
    /**
     * Reference to the previous frame's series rendering options.
     */
    previousSeriesOptionsRef: React.RefObject<RenderOptions[][]>;
}
/**
 * Defines the contract for the Spline Area Series Renderer module.
 *
 * @private
 */
export interface SplineAreaSeriesInterface {
    /**
     * Computes natural spline coefficients using the natural boundary conditions.
     */
    naturalSplineCoefficients: Function;
    /**
     * Generates control points for cubic Bezier curves between two consecutive data points.
     */
    getControlPoints: Function;
    /**
     * Manages animation effects for spline area series during rendering transitions.
     */
    doAnimation: Function;
    /**
     * Main rendering function that generates SVG path elements for spline area series.
     */
    render: Function;
}
/**
 * Represents parsed SVG path command data with coordinate values and control points.
 *
 * @private
 */
export interface CommandValues {
    /**
     * The SVG path command type identifier.
     */
    type: string;
    /**
     * The target x-coordinate for the path command.
     */
    x: number;
    /**
     * The target y-coordinate for the path command.
     */
    y: number;
    /**
     * The x-coordinate of the first control point for cubic Bezier curves.
     */
    cx1?: number;
    /**
     * The y-coordinate of the first control point for cubic Bezier curves.
     */
    cy1?: number;
    /**
     * The x-coordinate of the second control point for cubic Bezier curves.
     */
    cx2?: number;
    /**
     * The y-coordinate of the second control point for cubic Bezier curves.
     */
    cy2?: number;
}

/**
 * Represents a single path command used in vector graphics or chart rendering.
 * Each command includes a type (e.g., 'M' for move, 'L' for line, 'C' for curve)
 * and a list of coordinates relevant to that command.
 *
 * @private
 */
export type PathCommand = {

    /**
     * The type of path command, such as 'M' (move), 'L' (line), 'C' (cubic Bézier curve), etc.
     * This determines how the coordinates should be interpreted.
     */
    type: string;

    /**
     * An array of numerical values representing the coordinates for the path command.
     * The number and meaning of these values depend on the command type.
     */
    coords: number[];
};


/**
 * Defines the properties passed to child components within the chart provider context.
 * These properties include chart configuration, data, rendering flags, and update methods.
 *
 * @private
 */
export interface ChartProviderChildProps {
    /**
     * General properties for the chart component such as dimensions, theme, and rendering options.
     */
    chartProps: ChartComponentProps;

    /**
     * Configuration for the chart's main title including text, style, and alignment.
     */
    chartTitle: ChartTitleProps;

    /**
     * Configuration for the chart's subtitle including text, style, and alignment.
     */
    chartSubTitle: ChartTitleProps;

    /**
     * Defines the layout and background settings of the chart area.
     */
    chartArea: ChartAreaProps;

    /**
     * Configuration for the chart legend including position, visibility, and styling.
     */
    chartLegend: ChartLegendProps;

    /**
     * Indicates whether the chart should be rendered.
     */
    render: boolean;

    /**
     * Reference to the parent DOM element along with its size information.
     */
    parentElement: ElementWithSize;

    /**
     * Array of column definitions used for data binding in the chart.
     */
    columns: Column[];

    /**
     * Array of row data used for populating the chart.
     */
    rows: Row[];

    /**
     * Series configuration including type, data mapping, and styling.
     */
    chartSeries: ChartSeriesProps[];

    /**
     * Tooltip configuration for displaying data point information on hover.
     */
    chartTooltip: ChartTooltipProps;

    /**
     * Configuration for stack labels displayed on stacked chart series.
     */
    chartStackLabels: ChartStackLabelsProps;

    /**
     * Updates the selection configuration.
     */
    chartSelection: ChartSelectionProps;

    /**
     * Updates the highlight configuration.
     */
    chartHighlight: ChartHighlightProps;
    /**
     * Configuration for the chart crosshair.
     */
    chartCrosshair: ChartCrosshairProps;

    /**
     * Updates the chart crosshair configuration.
     */
    setChartCrosshair: (chartCrosshair: ChartCrosshairProps) => void;

    /**
     * Updates the stack labels configuration.
     */
    setChartStackLabels: (stackLabels: ChartStackLabelsProps) => void;

    /**
     * Updates the chart title configuration.
     */
    setChartTitle: (titleProps: ChartTitleProps) => void;

    /**
     * Updates the chart subtitle configuration.
     */
    setChartSubTitle: (subtitleProps: ChartTitleProps) => void;

    /**
     * Updates the chart area configuration.
     */
    setChartArea: (areaProps: ChartAreaProps) => void;

    /**
     * Updates the chart legend configuration.
     */
    setChartLegend: (legendProps: ChartLegendProps) => void;

    /**
     * Updates the chart columns.
     */
    setChartColumns: (columns: Column[]) => void;

    /**
     * Updates the chart rows.
     */
    setChartRows: (rows: Row[]) => void;

    /**
     * Updates the primary X-axis configuration.
     */
    setChartPrimaryXAxis: (xAxis: AxisModel) => void;

    /**
     * Updates the primary Y-axis configuration.
     */
    setChartPrimaryYAxis: (yAxis: AxisModel) => void;

    /**
     * Updates the chart series configuration.
     */
    setChartSeries: (series: ChartSeriesProps[]) => void;

    /**
     * Updates the collection of axes used in the chart.
     */
    setChartAxes: (axes: AxisModel[]) => void;

    /**
     * Configuration for zooming and panning behavior in the chart.
     */
    chartZoom: ChartZoomSettingsProps;

    /**
     * Updates the chart zoom settings.
     */
    setChartZoom: (zoom: ChartZoomSettingsProps) => void;

    /**
     * Collection of axis models used in the chart.
     */
    axisCollection: AxisModel[];

    /**
     * Updates the chart tooltip configuration.
     */
    setChartTooltip: (tooltip: ChartTooltipProps) => void;

    /**
     * Updates the chart selection configuration.
     */
    setChartSelection: (chartSelection: ChartSelectionProps) => void;

    /**
     * Updates the chart highlight configuration.
     */
    setChartHighlight: (chartHighlight: ChartHighlightProps) => void;

    /**
     * Configuration for annotation on chart.
     */
    chartAnnotation: ChartAnnotationProps[];

    /**
     * Updates the annotation configuration.
     */
    setChartAnnotation: (annotation: ChartAnnotationProps[]) => void;

    /**
     * Technical indicator settings used to compute and render indicator series.
     */
    chartIndicators: ChartIndicatorProps[];

    /**
     * Updates the chart indicator configuration.
     */
    setChartIndicator: (indicator: ChartIndicatorProps[]) => void;

    chartRangeColor: ChartRangeColorProps[];
    setChartRangeColor: (rangeColor: ChartRangeColorProps[]) => void;
}

/**
 * Represents the event arguments used during the rendering of a data point in the chart.
 *
 * @private
 */
export interface PointRenderingEvent {
    /**
     * The name of the series to which the point belongs
     */
    seriesName: string;

    /**
     * The data point being rendered.
     */
    point: Points;

    /**
     * The fill color applied to the point.
     */
    fill: string;

    /**
     * The border styling applied to the point.
     */
    border: ChartBorderProps;

    /**
     * The height of the marker representing the point, in pixels.
     */
    markerHeight?: number;

    /**
     * The width of the marker representing the point, in pixels
     */
    markerWidth?: number;

    /**
     * The shape used to render the point marker
     */
    markerShape?: ChartMarkerShape;

    /**
     * The corner radius configuration applied to the point marker.
     */
    cornerRadius?: CornerRadius;

    /**
     * Indicates whether the event should be canceled.
     * Set to `true` to prevent the default action.
     */
    cancel: boolean;
}

/**
 * Represents the event arguments triggered during the rendering of data labels in the chart.
 *
 * @private
 */
export interface DataLabelContentProps {
    /**
     * The name of the series to which the data label belongs.
     */
    seriesName: string
    /**
     * The data point associated with the label.
     */
    point: Points;
    /**
     * The text content of the label.
     */
    text: string;
    /**
     * The dimensions of the label text, including width and height.
     */
    textSize: ChartSizeProps;
    /**
     * The fill color applied to the label.
     */
    color: string;
    /**
     * The border styling applied to the label.
     */
    border: ChartBorderProps;
    /**
     * The font styling applied to the label text.
     */
    font: ChartFontProps;
    /**
     * Specifies whether the data label position can be adjusted.
     */
    location: LabelLocation;
}

/**
 * Internal computed result for a single trendline containing rendering data,
 * calculated points, visual properties, and metadata.
 *
 * @interface ChartTrendlineModel
 * @extends ChartTrendlineProps
 *
 * @private
 */
export interface ChartTrendlineModel extends ChartTrendlineProps {
    /** Calculated data points for the trendline including forecasted points */
    points?: Points[];

    /** Reference to the parent series for accessing original data */
    targetSeries?: SeriesProperties;

    /** Clipping rectangle defining the visible bounds for the trendline */
    clipRect?: Rect;

    /** Polynomial coefficients [a₀, a₁, ..., aₙ] for polynomial trendlines only */
    polynomialSlopes?: number[];

    /**
     * Customizes the appearance of markers on the trendline.
     */
    marker?: ChartMarkerProps;

    /**
     * Gradient raw props extracted from the trendline's JSX children.
     */
    gradientProps?: ChartLinearGradientProps | ChartRadialGradientProps | null;

    /**
     * Parsed, validated stops for the gradient (null when fewer than 2
     * valid stops remain).
     */
    gradientStops?: ChartGradientColorStopProps[] | null;

    /**
     * Whether the gradient is linear or radial.
     */
    gradientKind?: 'linear' | 'radial' | null;

    /**
     * Stable index of the trendline inside its parent series, used to
     * namespace the gradient ids.
     */
    gradientIndex?: number;
}

/**
 * Represents a single trendline's signature properties for change detection.
 *
 * @interface TrendlineSignatureItem
 *
 * @private
 */
export interface TrendlineSignatureItem {
    /** Index of the trendline within its parent series */
    index: number;
    /** Name of the trendline */
    name: string | undefined;
    /** Dash pattern for the trendline stroke */
    dashArray: string | undefined;
    /** Visibility state of the trendline */
    visible: boolean | undefined;
    /** Type of trendline algorithm */
    type: TrendlineTypes | undefined;
    /** Period for moving average trendlines */
    period: number | undefined;
    /** Order for polynomial trendlines (2-6) */
    polynomialOrder: number | undefined;
    /** Number of points to forecast backward */
    backwardForecast: number | undefined;
    /** Number of points to forecast forward */
    forwardForecast: number | undefined;
    /** Y-intercept value for certain trendline types */
    intercept: number | undefined;
    /** Fill color of the trendline */
    fill: string | undefined;
    /** Stroke width of the trendline */
    width: number | undefined;
    /** Shape to display in legend */
    legendShape: LegendShape | undefined;
    /** Whether to enable tooltip for the trendline */
    enableTooltip: boolean | undefined;
}

/**
 * Represents the complete signature of all trendlines for a single series.
 * Used for change detection and optimization.
 *
 * @interface TrendlineSeriesSignature
 *
 * @private
 */
export interface TrendlineSeriesSignature {
    /** Index of the parent series */
    seriesIndex: number;
    /** Total number of trendlines in the series */
    trendlineCount: number;
    /** Array of trendline signature items */
    trendlines: (TrendlineSignatureItem | null)[];
}

/**
 * Represents the slope and intercept values calculated for a trendline regression analysis.
 *
 * @interface SlopeInterceptProps
 *
 * @private
 */
export interface SlopeInterceptProps {
    /**
     * The slope value of the trendline regression equation.
     * Represents the rate of change (rise over run) in the linear relationship.
     *
     * @type {number}
     */
    slope: number;

    /**
     * The intercept value of the trendline regression equation.
     * Represents the y-value where the trendline crosses the y-axis.
     *
     * @type {number}
     */
    intercept: number;
}

/**
 * Represents the marker configuration for the pareto chart.
 *
 * @private
 */
export interface ChartParetoOptionsInternalProps extends ChartParetoOptionsProps {
    /**
     * Marker configuration applied to the Pareto (cumulative) line.
     */
    marker?: ChartMarkerProps;
}

/**
 * Represents the simplified, pre-processed Pareto options used inside the SeriesRenderer.
 *
 * @private
 */
export interface ProcessedParetoOptions {

    /**
     * Specifies the fill color applied to the Pareto line.
     */
    fill?: string;

    /**
     * Specifies the stroke width of the Pareto line.
     */
    width?: number;

    /**
     * Defines the dash pattern for the Pareto line stroke.
     */
    dashArray?: string;

    /**
     * Determines whether the dedicated secondary Pareto axis should be displayed.
     */
    showAxis?: boolean;

    /**
     * Marker configuration applied to the Pareto (cumulative) line.
     */
    marker?: ChartMarkerProps;
}


/**
 * Identifies which visual part of a BoxAndWhisker point a RenderOptions object represents.
 *
 * @private
 */
export type BoxAndWhiskerPart = 'box' | 'whisker' | 'median' | 'mean' | 'wrapper';

/**
 * Internal model for technical indicators including runtime/calculated properties.
 *
 * @private
 */
export interface ChartIndicatorSettings extends ChartIndicatorProps {
    /** Calculated data points for the indicator*/
    points?: Points[];
    clipRectElement: Element;
    /** Reference to the target (render) series or series collection */
    targetSeries?: SeriesProperties | SeriesProperties[];
    /** Reference to the source series providing input data */
    sourceSeries?: SeriesProperties;
    /** Root SVG/DOM element for indicator rendering */
    indicatorElement?: Element;
    /** Id used for defs/gradient linking */
    gradientId?: string;

    /**
     * Indicator-level raw gradient props extracted from the JSX children of
     * `<ChartIndicator>`.
     */
    gradientProps?: ChartLinearGradientProps | ChartRadialGradientProps | null;

    /**
     * Parsed, validated stops for the indicator gradient.
     */
    gradientStops?: ChartGradientColorStopProps[] | null;

    /**
     * Discriminator so the renderer can build linear vs radial SVG nodes.
     */
    gradientKind?: 'linear' | 'radial' | null;
    /**
     * The position of this series in the chart's series collection.
     */
    index: number;
    /**
     * Array containing all x-coordinate values in the series.
     */
    xData?: number[];

    /**
     * Array containing all y-coordinate values in the series.
     * Allows for direct access to y-values for calculations and rendering.
     */
    yData?: number[];
}

/**
 * Provides event data for rendering axis multi-level labels.
 *
 * @private
 */
export interface AxisMultiLabelRenderEventArgs {
    /**
     * Specifies the axis to which the multi-level label belongs.
     */
    axis: AxisModel;

    /**
     * Specifies the text content of the multi-level label.
     */
    text: string;

    /**
     * Specifies the font style applied to the multi-level label text.
     */
    textStyle: TextStyleModel;

    /**
     * Specifies the horizontal alignment of the multi-level label text.
     */
    alignment: HorizontalAlignment;

    /**
     * Specifies whether the rendering of the multi-level label should be cancelled.
     */
    cancel: boolean;

    /**
     * Specifies the name of the multi-level label render event.
     */
    name: string;
}
