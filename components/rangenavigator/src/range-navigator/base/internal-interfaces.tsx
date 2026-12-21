/**
 * Internal-only contracts. Not exported from the public index.
 */
import type { Query } from '@syncfusion/react-data';
import type {
    AxisPositionValue, RangeNavigatorThemeValue, LabelAlignmentValue, NavigatorPlacementValue, RangeIntervalTypeValue,
    RangeLabelIntersectActionValue, RangeNavigatorTypeValue, RangeValueTypeValue, SkeletonTypeValue, ThumbTypeValue,
    TooltipDisplayModeValue
} from './enum';
import type {
    AnimationModel, BorderModel, FontModel, RangeNavigatorChangedEventArgs, RangeNavigatorResizedEventArgs,
    MajorGridLinesModel, MajorTickLinesModel, MarginModel, Rect, Size
} from './interfaces';

/**
 * Theme style (EJ2 `IRangeStyle`).
 *
 * @private
 */
export interface IRangeStyle {
    gridLineColor: string;
    axisLineColor: string;
    labelFontColor: string;
    unselectedRectColor: string;
    thumpLineColor: string;
    thumbBackground: string;
    thumbHoverColor: string;
    gripColor: string;
    selectedRegionColor: string;
    background: string;
    tooltipBackground: string;
    tooltipFontColor: string;
    thumbWidth: number;
    thumbHeight: number;
    axisLabelFont: FontModel;
    tooltipLabelFont: FontModel;
}

/**
 * Fully resolved root configuration.
 *
 * @private
 */
export interface ResolvedRootConfig {
    width: string;
    height: string;
    dataSource: object | null;
    xName: string | null;
    yName: string | null;
    query?: Query | string;
    minimum: number | Date | null;
    maximum: number | Date | null;
    interval: number | null;
    intervalType: RangeIntervalTypeValue;
    labelIntersectAction: RangeLabelIntersectActionValue;
    logBase: number;
    valueType: RangeValueTypeValue;
    labelPosition: AxisPositionValue;
    labelPlacement: NavigatorPlacementValue;
    animationDuration: number;
    enableGrouping: boolean;
    enableDeferredUpdate: boolean;
    allowSnapping: boolean;
    allowIntervalData: boolean;
    useGroupingSeparator: boolean;
    groupBy: RangeIntervalTypeValue | null;
    tickPosition: AxisPositionValue;
    labelStyle: FontModel;
    majorGridLines: Required<MajorGridLinesModel>;
    majorTickLines: Required<MajorTickLinesModel>;
    navigatorBorder: BorderModel;
    theme: RangeNavigatorThemeValue;
    value: (number | Date)[];
    background: string;
    labelFormat: string;
    skeleton: string;
    skeletonType: SkeletonTypeValue;
    secondaryLabelAlignment: LabelAlignmentValue;
    margin: Required<MarginModel>;
    locale: string;
    rtl: boolean;
}

/**
 * Resolved series.
 *
 * @private
 */
export interface ResolvedSeries {
    key: string;
    dataSource: object | null;
    xName: string;
    yName: string;
    query?: Query | string;
    type: RangeNavigatorTypeValue;
    animation: Required<AnimationModel>;
    border: BorderModel;
    fill: string;
    width: number;
    opacity: number;
    dashArray: string;
}

/**
 * Resolved tooltip settings.
 *
 * @private
 */
export interface ResolvedTooltip {
    enable: boolean;
    opacity: number;
    fill: string;
    format: string;
    textStyle: FontModel;
    border: BorderModel;
    displayMode: TooltipDisplayModeValue;
}

/**
 * Resolved navigator style settings.
 *
 * @private
 */
export interface ResolvedStyleSettings {
    selectedRegionColor: string | null;
    unselectedRegionColor: string | null;
    thumb: {
        width: number | null;
        height: number | null;
        border: BorderModel;
        fill: string | null;
        type: ThumbTypeValue;
    };
}

/**
 * Everything the render pipeline needs.
 *
 * @private
 */
export interface ResolvedConfig extends ResolvedRootConfig {
    series: ResolvedSeries[];
    tooltip: ResolvedTooltip;
    navigatorStyleSettings: ResolvedStyleSettings;
}

/**
 * Processed data point (EJ2 `DataPoint`).
 *
 * @private
 */
export interface DataPoint {
    x: Date | number | string;
    y: number;
    xValue: number;
    yValue: number;
    visible: boolean;
    index: number;
    /** Original record (never mutated). */
    record: object;
}

/**
 * Processed data of one series.
 *
 * @private
 */
export interface ProcessedSeries {
    config: ResolvedSeries;
    points: DataPoint[];
}

/**
 * Result of data processing.
 *
 * @private
 */
export interface ProcessedData {
    series: ProcessedSeries[];
    sliderPoints: DataPoint[];
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    /** DateTimeCategory labels (timestamps as strings). */
    labels: string[];
    indexLabels: Record<string, number>;
}

/**
 * Visible / actual range.
 *
 * @private
 */
export interface VisibleRangeModel {
    min: number;
    max: number;
    interval: number;
    delta: number;
}

/**
 * Visible label (EJ2 `VisibleLabels`).
 *
 * @private
 */
export interface VisibleLabel {
    text: string;
    value: number;
    labelStyle: FontModel;
    originalText: string;
    size: Size;
}

/**
 * Mutable axis model mirroring the EJ2 axis object used by the Range Navigator.
 *
 * @private
 */
export interface AxisModel {
    minimum: number | Date | null;
    maximum: number | Date | null;
    interval: number | null;
    valueType: RangeValueTypeValue | 'Double';
    isInversed: boolean;
    labelFormat: string;
    logBase: number;
    skeleton: string;
    skeletonType: SkeletonTypeValue;
    intervalType: RangeIntervalTypeValue;
    actualIntervalType: RangeIntervalTypeValue;
    maximumLabels: number;
    intervalDivs: number[];
    rect: Rect;
    visibleLabels: VisibleLabel[];
    orientation: 'Horizontal' | 'Vertical';
    labels: string[];
    indexLabels: Record<string, number>;
    actualRange: VisibleRangeModel;
    visibleRange: VisibleRangeModel;
    doubleRange: { start: number; end: number; delta: number };
    labelStyle: FontModel;
    isChart: boolean;
    isIntervalInDecimal?: boolean;
    isIndexed?: boolean;
    format?: (value: number | Date) => string;
}

/**
 * A rendered label.
 *
 * @private
 */
export interface LabelRenderModel {
    id: string;
    x: number;
    y: number;
    text: string;
    style: FontModel;
    color: string;
    cursor: string;
}

/**
 * A rendered series.
 *
 * @private
 */
export interface SeriesRenderModel {
    index: number;
    key: string;
    clipRect: Rect;
    type: RangeNavigatorTypeValue;
    path: string;
    fill: string;
    strokeWidth: number;
    stroke: string;
    opacity: number;
    dashArray: string;
    borderPath: string | null;
    borderWidth: number;
    borderColor: string;
    borderDashArray: string;
    animate: boolean;
    animationDuration: number;
    animationDelay: number;
}

/**
 * Axis render output.
 *
 * @private
 */
export interface AxisRenderModel {
    majorGrid: string;
    majorTick: string;
    gridColor: string;
    gridWidth: number;
    gridDashArray: string;
    tickColor: string;
    tickWidth: number;
    secondaryBorder: string | null;
    firstLevel: LabelRenderModel[];
    secondLevel: LabelRenderModel[];
    labelsCursor: string;
    /** First level labels (all, including hidden) used for label clicks and snapping. */
    firstLevelLabels: VisibleLabel[];
    secondLevelLabels: VisibleLabel[];
    lowerValues: number[];
}

/**
 * Complete render model produced by one EJ2-equivalent `renderChart` pass.
 *
 * @private
 */
export interface RenderModel {
    version: number;
    availableSize: Size;
    bounds: Rect;
    themeStyle: IRangeStyle;
    theme: RangeNavigatorThemeValue;
    background: string;
    xAxis: AxisModel;
    yAxis: AxisModel;
    series: SeriesRenderModel[];
    seriesBorderPath: string | null;
    seriesBorderColor: string;
    axis: AxisRenderModel;
    sliderPoints: DataPoint[];
    dtcLabels: string[];
    isLightWeight: boolean;
    resize: boolean;
    config: ResolvedConfig;
}

/**
 * Slider rectangles used by the tooltip (EJ2 `leftRect`/`rightRect`/`midRect`).
 *
 * @private
 */
export interface SliderGeometry {
    startX: number;
    endX: number;
    sliderY: number;
    currentStart: number;
    currentEnd: number;
    leftRect: Rect;
    rightRect: Rect;
    midRect: Rect;
}

/**
 * Positioned tooltip.
 *
 * @private
 */
export interface TooltipGeometry {
    side: 'left' | 'right';
    x: number;
    y: number;
    width: number;
    height: number;
    path: string;
    textX: number;
    textY: number;
    text: string[];
    textStyle: FontModel;
    fill: string;
    opacity: number;
    border: BorderModel;
}

/**
 * Latest-callback bag.
 *
 * @private
 */
export interface RangeNavigatorEvents {
    resized?: (args: RangeNavigatorResizedEventArgs) => void;
    changed?: (args: RangeNavigatorChangedEventArgs) => void;
}
