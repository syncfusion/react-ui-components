import type {
    StockChartDataTableSettingsProps, StockChartDrawingToolSettingsProps,
    StockChartLegendSettingsProps, StockChartPeriodProps, StockChartRangeNavigatorSettingsProps, StockChartSeriesProps,
    StockChartToolbarSettingsProps, StockChartTooltipSettingsProps, StockChartAxisLabelProps, StockChartMajorGridLinesProps,
    StockChartMajorTickLinesProps, StockChartMarkerProps, StockChartCrosshairProps, StockChartCrosshairTooltipProps,
    StockChartZoomSettingsProps, StockChartStripLineProps, StockChartAxisType,
    StockChartTitleProps, StockChartAreaProps, StockChartAxisTitleProps, StockChartMinorGridLinesProps,
    StockChartMinorTickLinesProps, StockChartDataLabelProps, StockChartSeriesLabelProps, StockChartLastValueLabelProps,
    StockChartTrendlineProps, StockChartIndicatorProps, StockChartAnnotationProps, StockChartLinearGradientProps,
    StockChartRadialGradientProps, StockChartGradientColorStopProps, StockChartHighlightProps, StockChartTooltipProps
} from './interfaces';
import type { StockChartIndicatorType, StockChartRangeSource } from './enum';

/**
 * PDF header or footer arguments used by Stock Chart export.
 *
 * @private
 */
export interface IPdfTextArgs {
    content: string;
    fontSize?: number;
    x?: number;
    y?: number;
}

/**
 * Collection types supported by declarative Stock Chart children.
 *
 * @private
 */
export type StockChartCollectionKind =
    'series' |
    'periods';

/**
 * Gradient types supported by Stock Chart customizations.
 *
 * @private
 */
export type StockChartGradientKind =
    'linear' |
    'radial';

/**
 * A normalized bar of a series (time in epoch milliseconds).
 *
 * @private
 */
export interface FinancialRow {
    x: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

/**
 * A bar as handed to the packaged Chart.
 *
 * @private
 */
export interface ChartRow {
    x: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

/**
 * A time range in epoch milliseconds.
 *
 * @private
 */
export interface NumericRange {
    start: number;
    end: number;
}

/**
 * The committed visible range and how it was produced.
 *
 * @private
 */
export interface CommittedRange extends NumericRange {
    source: StockChartRangeSource;
    periodIndex: number;
}

/**
 * A registered declarative child.
 *
 * @private
 */
export interface RegisteredChild<T> {
    order: number;
    props: T;
}

/**
 * Kinds of declarative chart customization children.
 *
 * @private
 */
export type ChartChildKind = 'title' | 'subtitle' | 'chartArea' | 'primaryXAxis' | 'primaryYAxis' | 'axes' | 'axis' |
'axisLabel' | 'axisTitle' | 'majorGridLines' | 'minorGridLines' | 'majorTickLines' | 'minorTickLines' | 'stripLines' |
'stripLine' | 'crosshairTooltip' | 'marker' | 'dataLabel' | 'seriesLabel' | 'lastValueLabel' | 'trendlines' | 'trendline' |
'indicators' | 'indicator' | 'tooltip' | 'crosshair' | 'zoomSettings' | 'highlight' | 'annotations' | 'annotation' |
'linearGradient' | 'radialGradient' | 'gradientColorStop';

/**
 * Parent kinds of chart customization children.
 *
 * @private
 */
export type ChartParentKind = ChartChildKind | 'series' | 'seriesCollection' | 'periods';

/**
 * Parent of one registered chart customization child.
 *
 * @private
 */
export interface ChartChildParent {
    key: string;
    kind: ChartParentKind;
}

/**
 * Registered chart customization child.
 *
 * @private
 */
export interface RegisteredChartChild {
    kind: ChartChildKind;
    parent: ChartChildParent | null;
    order: number;
    props: object;
}

/**
 * Kinds of settings children.
 *
 * @private
 */
export type SettingsKind = 'toolbar' | 'rangeNavigator' | 'drawingTool' | 'dataTable' | 'legend' | 'tooltip';

/**
 * Properties registered by the declarative children.
 *
 * @private
 */
export interface StockChartRegistry {
    series: Map<string, RegisteredChild<StockChartSeriesProps>>;
    periods: Map<string, RegisteredChild<StockChartPeriodProps>>;
    hasSeriesCollection: boolean;
    hasPeriods: boolean;
    toolbar: StockChartToolbarSettingsProps | null;
    rangeNavigator: StockChartRangeNavigatorSettingsProps | null;
    drawingTool: StockChartDrawingToolSettingsProps | null;
    dataTable: StockChartDataTableSettingsProps | null;
    legend: StockChartLegendSettingsProps | null;
    tooltip: StockChartTooltipSettingsProps | null;
    chartChildren: Map<string, RegisteredChartChild>;
}

/**
 * Registration API of the declarative children.
 *
 * @private
 */
export interface StockChartRegistration {
    setSeries(key: string, order: number, props: StockChartSeriesProps | null): void;
    setPeriod(key: string, order: number, props: StockChartPeriodProps | null): void;
    setCollection(kind: StockChartCollectionKind, active: boolean): void;
    setSettings(kind: SettingsKind, props: object | null): void;
    setChartChild(key: string, child: RegisteredChartChild | null): void;
}

/**
 * Resolved gradient configuration.
 *
 * @private
 */
export interface ResolvedGradient {
    kind: StockChartGradientKind;
    props: StockChartLinearGradientProps | StockChartRadialGradientProps;
    stops: StockChartGradientColorStopProps[];
}

/**
 * Resolved axis with its nested children.
 *
 * @private
 */
export interface ResolvedAxis<T> {
    props: T;
    label: StockChartAxisLabelProps | null;
    title: StockChartAxisTitleProps | null;
    majorGridLines: StockChartMajorGridLinesProps | null;
    minorGridLines: StockChartMinorGridLinesProps | null;
    majorTickLines: StockChartMajorTickLinesProps | null;
    minorTickLines: StockChartMinorTickLinesProps | null;
    crosshairTooltip: StockChartCrosshairTooltipProps | null;
    stripLines: StockChartStripLineProps[];
}

/**
 * Resolved marker with labels and gradient.
 *
 * @private
 */
export interface ResolvedMarker {
    props: StockChartMarkerProps;
    dataLabel: StockChartDataLabelProps | null;
    gradient: ResolvedGradient | null;
}

/**
 * Resolved children of one financial series.
 *
 * @private
 */
export interface ResolvedSeriesChildren {
    marker: ResolvedMarker | null;
    seriesLabel: StockChartSeriesLabelProps | null;
    lastValueLabel: StockChartLastValueLabelProps | null;
    gradient: ResolvedGradient | null;
    trendlines: ResolvedWithGradient<StockChartTrendlineProps>[];
}

/**
 * Resolved child that can contain a gradient.
 *
 * @private
 */
export interface ResolvedWithGradient<T> {
    props: T;
    gradient: ResolvedGradient | null;
}

/**
 * Resolved Stock Chart chart-level customization.
 *
 * @private
 */
export interface ChartCustomization {
    title: StockChartTitleProps | null;
    subtitle: StockChartTitleProps | null;
    chartArea: StockChartAreaProps | null;
    primaryXAxis: ResolvedAxis<StockChartAxisType<Date | number>> | null;
    primaryYAxis: ResolvedAxis<StockChartAxisType> | null;
    axes: ResolvedAxis<StockChartAxisType>[];
    series: Map<string, ResolvedSeriesChildren>;
    indicators: Map<StockChartIndicatorType, ResolvedWithGradient<StockChartIndicatorProps>>;
    /** A `StockChartIndicators` group is declared (even an empty one): the active indicators are then controlled by it. */
    indicatorsDeclared?: boolean;
    tooltip: ResolvedWithGradient<StockChartTooltipProps> | null;
    crosshair: StockChartCrosshairProps | null;
    crosshairTooltip: StockChartCrosshairTooltipProps | null;
    zoomSettings: StockChartZoomSettingsProps | null;
    highlight: StockChartHighlightProps | null;
    annotations: StockChartAnnotationProps[];
}

/**
 * Pane arrangement of the packaged Chart rows.
 *
 * @private
 */
export interface PaneLayout {
    paneIndicators: StockChartIndicatorType[];
    indicatorHeight: number;
    mainRowIndex: number;
    mainFraction: number;
}

/**
 * A numeric axis range.
 *
 * @private
 */
export interface AxisRange {
    minimum: number;
    maximum: number;
    interval: number;
}
