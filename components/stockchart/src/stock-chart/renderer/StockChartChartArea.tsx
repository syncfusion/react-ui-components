/**
 * Composition of the packaged Cartesian Chart: axes, panes (rows), financial series, trendline, technical
 * indicators, tooltip, crosshair and zooming. Only public React Chart components and props are used.
 */
import { memo, useMemo, useRef, type JSX, type MutableRefObject, type NamedExoticComponent, type RefObject } from 'react';
import {
    Chart, ChartAnnotation, ChartAnnotationCollection, ChartArea, ChartAxes, ChartAxisLabel, ChartAxisTitle, ChartCrosshair,
    ChartCrosshairTooltip, ChartHighlight, ChartIndicatorCollection, ChartLegend, ChartMajorGridLines, ChartMajorTickLines,
    ChartMinorGridLines, ChartMinorTickLines, ChartPrimaryXAxis, ChartPrimaryYAxis, ChartRows, ChartSeriesCollection,
    ChartStripLine, ChartStripLines, ChartSubtitle, ChartTitle, ChartTooltip, ChartZoomSettings, type ChartMouseEvent,
    type IChart, type PointClickEvent, type ZoomEndEvent, type ZoomStartEvent
} from '@syncfusion/react-charts';
import type {
    StockChartIndicatorType, StockChartSeriesType, StockChartTheme, StockChartTimeField, StockChartTimeScaleMode,
    StockChartTrendlineType
} from '../base/enum';
import type { AxisRange, ChartCustomization, ChartRow as ChartDataRow, PaneLayout } from '../base/internal-interfaces';
import type {
    StockChartAccessibilityProps, StockChartAnimationProps, StockChartAxisLabelProps, StockChartAxisType,
    StockChartBorderProps, StockChartCrosshairTooltipProps, StockChartFocusOutlineProps, StockChartMarginProps,
    StockChartStripLineProps,
    StockChartZoomSettingsProps
} from '../base/interfaces';
import type { StockChartThemeStyle } from '../utils/theme';
import { clean } from '../hooks/state';
import { deepEqual } from '../layout/StockChartProvider';
import { useChartEventGuard } from '../hooks/useChartEventGuard';
import { renderSeries, renderStockChartStripLine } from './StockChartSeriesRenderer';
import { indexInterval, renderConfiguredAxes, renderPaneAxes, renderRows } from './StockChartAxisRenderer';
import { renderIndicators } from './StockChartIndicatorRenderer';

export { indicatorAxisName, powerTrendlinePoints, resolveSeriesAnimation } from './StockChartSeriesRenderer';
export { paneRows } from './StockChartAxisRenderer';

const EMPTY_CONFIGURED_AXES: ChartCustomization['axes'] = [];
const EMPTY_CHART_CHILDREN: JSX.Element[] = [];
const hideAxisLabel: (value: number, text: string) => false = (_value: number, _text: string): false => false;

/**
 * A series ready for the packaged Chart.
 *
 * @private
 */
export interface ChartAreaSeries {
    key: string;
    name: string;
    type: StockChartSeriesType;
    data: (Omit<ChartDataRow, 'x'> & { x: Date | number; xAlt: Date | number })[];
    fill?: string | null;
    bearFill?: string | null;
    width?: number;
    opacity?: number;
    border?: import('../base/interfaces').StockChartBorderProps;
    dashArray?: string;
    zOrder?: number;
    visible?: boolean;
    enableTooltip?: boolean;
    xAxisName?: string | null;
    yAxisName?: string | null;
    animation?: StockChartAnimationProps;
    /** Hidden from the legend: drawn fully transparent. */
    hidden?: boolean;
}

/** @private */
export interface StockChartChartAreaProps {
    chartInstance: RefObject<IChart | null>;
    id: string;
    width: number;
    height: number;
    theme?: StockChartTheme;
    themeStyle: StockChartThemeStyle;
    background?: string | null;
    backgroundImage?: string;
    border?: StockChartBorderProps;
    margin?: StockChartMarginProps;
    accessibility?: StockChartAccessibilityProps;
    focusOutline?: StockChartFocusOutlineProps;
    xMode: StockChartTimeScaleMode;
    /** Visible bounds used to calculate index-axis label spacing. */
    xMinimum: number;
    xMaximum: number;
    /** Stable full-axis bounds paired with the controlled zoom factor and position. */
    xAxisMinimum: number;
    xAxisMaximum: number;
    xZoomFactor: number;
    xZoomPosition: number;
    /** Changes when label formatting inputs that the packaged axis cannot observe change. */
    xLabelSignature: string;
    xLabelFormatter: (value: number, text: string) => string | boolean;
    crosshairFormatter: (value: number, text: string) => string;
    yRange: AxisRange | null;
    yLogarithmic: boolean;
    yInverted: boolean;
    yLabelFormat: string;
    /** Formats the price-axis labels in the chart locale (used when no label format is configured). */
    yLabelFormatter?: (value: number, text: string) => string;
    yOpposed: boolean;
    primaryXAxis: StockChartAxisType<Date | number>;
    primaryYAxis: StockChartAxisType;
    customization: ChartCustomization;
    series: ChartAreaSeries[];
    /** Hidden price-unit copy of the primary series that pane indicators are bound to (Percentage scale), or `null`. */
    indicatorSource?: ChartAreaSeries | null;
    /** Column used as X (alternated to make the packaged Chart re-read changed values). */
    xField: StockChartTimeField;
    /** Disables series animations while the range navigator is actively changing the visible range. */
    navigatorInteracting: boolean;
    trendlineType: StockChartTrendlineType;
    indicators: StockChartIndicatorType[];
    /** Indicators hidden from the legend (drawn transparent). */
    hiddenIndicators: StockChartIndicatorType[];
    /** Explicit value ranges of the indicator pane axes. */
    paneRanges: Map<StockChartIndicatorType, AxisRange>;
    paneLayout: PaneLayout;
    sessionTimes: (Date | number)[];
    onZoomStart?: (args: ZoomStartEvent) => void;
    onZoomEnd: (args: ZoomEndEvent) => void;
    onClick: (args: ChartMouseEvent) => void;
    onMouseMove: (args: ChartMouseEvent) => void;
    onMouseLeave: () => void;
    onPointClick: (args: PointClickEvent) => void;
}

/**
 * The Cartesian Chart of the Stock Chart.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element} The chart.
 */
function ChartAreaContent(props: StockChartChartAreaProps): JSX.Element {
    const { themeStyle, paneLayout } = props;
    const zoomSettings: StockChartZoomSettingsProps | null = props.customization.zoomSettings;
    const zoomToolbar: StockChartZoomSettingsProps['toolbar'] | undefined = zoomSettings?.mode === 'Y' ?
        clean({ ...zoomSettings.toolbar, visible: false }) :
        zoomSettings?.toolbar ? clean(zoomSettings.toolbar) : undefined;
    // Series, indicator and trendline changes make the packaged Chart rebuild its layout: hold input meanwhile.
    useChartEventGuard(props.chartInstance, [props.series, props.indicators.join('|'), props.trendlineType, props.xField]);
    const gridColor: string = themeStyle.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
    const rows: JSX.Element[] = useMemo((): JSX.Element[] => renderRows(props, gridColor), [paneLayout, gridColor]);
    const paneRangeSignature: string = paneLayout.paneIndicators.map((type: StockChartIndicatorType): string => {
        const range: AxisRange | undefined = props.paneRanges.get(type);
        return range ? type + ':' + range.minimum + ':' + range.maximum + ':' + range.interval : type;
    }).join('|');
    const paneAxes: JSX.Element[] = useMemo((): JSX.Element[] => renderPaneAxes(props),
                                            [paneLayout, paneRangeSignature, props.yOpposed]);
    const configuredAxesRef: MutableRefObject<{ axes: ChartCustomization['axes']; elements: JSX.Element[] }> =
        useRef<{ axes: ChartCustomization['axes']; elements: JSX.Element[] }>({
            axes: EMPTY_CONFIGURED_AXES,
            elements: EMPTY_CHART_CHILDREN
        });
    if (!deepEqual(configuredAxesRef.current.axes, props.customization.axes)) {
        configuredAxesRef.current = {
            axes: props.customization.axes,
            elements: renderConfiguredAxes(props.customization.axes, paneLayout.mainRowIndex)
        };
    }
    const configuredAxes: JSX.Element[] = configuredAxesRef.current.elements;
    const axes: JSX.Element[] = useMemo((): JSX.Element[] => [...paneAxes, ...configuredAxes], [paneAxes, configuredAxes]);
    const indicators: JSX.Element[] = useMemo((): JSX.Element[] => props.indicators.length ?
        renderIndicators(props) : EMPTY_CHART_CHILDREN, [
        props.indicators, props.series, paneLayout, themeStyle, props.hiddenIndicators, props.customization.indicators
    ]);
    const xAxisLabel: StockChartAxisLabelProps | null | undefined = props.customization.primaryXAxis?.label;
    const yAxisLabel: StockChartAxisLabelProps | null | undefined = props.customization.primaryYAxis?.label;
    const xCrosshairTooltip: StockChartCrosshairTooltipProps | null | undefined =
        props.customization.primaryXAxis?.crosshairTooltip ?? props.customization.crosshairTooltip;
    const yCrosshairTooltip: StockChartCrosshairTooltipProps | null | undefined =
        props.customization.primaryYAxis?.crosshairTooltip ?? props.customization.crosshairTooltip;
    // Remount the Cartesian Chart when series membership changes to discard stale point geometry.
    return (
        <Chart key={props.series.map((series: ChartAreaSeries): string => series.key).join('|')} ref={props.chartInstance}
            id={props.id} width={props.width + 'px'} height={props.height + 'px'}
            {...clean({
                theme: props.theme, background: props.background as string | undefined, backgroundImage: props.backgroundImage,
                margin: props.margin, border: props.border, accessibility: props.accessibility,
                focusOutline: props.focusOutline
            })}
            onZoomStart={props.onZoomStart} onZoomEnd={props.onZoomEnd} onClick={props.onClick}
            onMouseMove={props.onMouseMove} onMouseLeave={props.onMouseLeave} onPointClick={props.onPointClick}>
            <ChartArea {...clean(props.customization.chartArea)} />
            {props.customization.title && <ChartTitle {...clean(props.customization.title)} />}
            {props.customization.subtitle && <ChartSubtitle {...clean(props.customization.subtitle)} />}
            <ChartPrimaryXAxis key={props.xLabelSignature} {...clean({
                valueType: props.xMode === 'time' ? 'DateTime' : 'Double',
                minimum: props.xAxisMinimum, maximum: props.xAxisMaximum, rangePadding: 'None',
                zoomFactor: props.xZoomFactor, zoomPosition: props.xZoomPosition, rowIndex: 0,
                visible: props.primaryXAxis.visible, opposedPosition: props.primaryXAxis.opposedPosition,
                interval: props.primaryXAxis.interval ?? (props.xMode === 'index' ? indexInterval(props) : undefined),
                desiredIntervals: props.xMode === 'index' ? Math.max(3, Math.round(props.width / 120)) : undefined
            })}>
                {props.customization.primaryXAxis?.majorGridLines &&
                    <ChartMajorGridLines {...clean(props.customization.primaryXAxis.majorGridLines)} />}
                {props.customization.primaryXAxis?.minorGridLines &&
                    <ChartMinorGridLines {...clean(props.customization.primaryXAxis.minorGridLines)} />}
                {props.customization.primaryXAxis?.majorTickLines &&
                    <ChartMajorTickLines {...clean(props.customization.primaryXAxis.majorTickLines)} />}
                {props.customization.primaryXAxis?.minorTickLines &&
                    <ChartMinorTickLines {...clean(props.customization.primaryXAxis.minorTickLines)} />}
                <ChartAxisLabel {...clean({
                    ...xAxisLabel, format: xAxisLabel?.format ?? props.primaryXAxis.labelFormat,
                    formatter: xAxisLabel?.visible === false ? hideAxisLabel : xAxisLabel?.formatter ?? props.xLabelFormatter
                })} />
                {props.customization.primaryXAxis?.title && props.customization.primaryXAxis.title.visible !== false &&
                    <ChartAxisTitle {...clean(props.customization.primaryXAxis.title)} />}
                <ChartCrosshairTooltip {...clean({
                    ...xCrosshairTooltip, formatter: xCrosshairTooltip?.formatter ?? props.crosshairFormatter
                })} />
                <ChartStripLines>
                    {props.sessionTimes.map((time: number | Date, index: number): JSX.Element => (
                        <ChartStripLine key={index} visible={true} range={{ start: time, end: time, size: 1, sizeType: 'Pixel' }}
                            style={{ color: themeStyle.session, dashArray: '4,3', zIndex: 'Behind' }} />
                    ))}
                    {props.customization.primaryXAxis?.stripLines.map((line: StockChartStripLineProps, index: number): JSX.Element =>
                        renderStockChartStripLine(line, 'custom_' + index))}
                </ChartStripLines>
            </ChartPrimaryXAxis>
            <ChartPrimaryYAxis {...clean({
                rowIndex: paneLayout.mainRowIndex, valueType: props.yLogarithmic ? 'Logarithmic' : 'Double',
                minimum: props.yRange?.minimum, maximum: props.yRange?.maximum,
                interval: props.primaryYAxis.interval ?? (props.yRange && !props.yLogarithmic ? props.yRange.interval : undefined),
                rangePadding: 'None', visible: props.primaryYAxis.visible, inverted: props.yInverted,
                opposedPosition: props.primaryYAxis.opposedPosition ?? props.yOpposed, lineStyle: { width: 0 }
            })}>
                {props.customization.primaryYAxis?.majorGridLines &&
                    <ChartMajorGridLines {...clean(props.customization.primaryYAxis.majorGridLines)} />}
                {props.customization.primaryYAxis?.minorGridLines &&
                    <ChartMinorGridLines {...clean(props.customization.primaryYAxis.minorGridLines)} />}
                {props.customization.primaryYAxis?.majorTickLines &&
                    <ChartMajorTickLines {...clean(props.customization.primaryYAxis.majorTickLines)} />}
                {props.customization.primaryYAxis?.minorTickLines &&
                    <ChartMinorTickLines {...clean(props.customization.primaryYAxis.minorTickLines)} />}
                <ChartAxisLabel {...clean({
                    ...yAxisLabel,
                    format: yAxisLabel?.format ?? props.primaryYAxis.labelFormat ?? props.yLabelFormat,
                    formatter: yAxisLabel?.visible === false ? hideAxisLabel :
                        yAxisLabel?.formatter ?? (yAxisLabel?.format !== undefined || props.primaryYAxis.labelFormat !== undefined ?
                            undefined : props.yLabelFormatter)
                })} />
                {props.customization.primaryYAxis?.title && props.customization.primaryYAxis.title.visible !== false &&
                    <ChartAxisTitle {...clean(props.customization.primaryYAxis.title)} />}
                <ChartCrosshairTooltip {...clean({
                    ...yCrosshairTooltip, formatter: yCrosshairTooltip?.formatter ?? props.crosshairFormatter
                })} />
                {props.customization.primaryYAxis?.stripLines.map((line: StockChartStripLineProps, index: number): JSX.Element =>
                    renderStockChartStripLine(line, 'custom_' + index))}
            </ChartPrimaryYAxis>
            <ChartRows>{rows}</ChartRows>
            <ChartAxes>{axes}</ChartAxes>
            <ChartSeriesCollection>{renderSeries(props)}</ChartSeriesCollection>
            <ChartIndicatorCollection>{indicators}</ChartIndicatorCollection>
            <ChartLegend visible={false} />
            {/* StockChartTooltipRenderer owns tooltip rendering. Disable the Cartesian tooltip to avoid duplicates. */}
            <ChartTooltip enable={false} shared={false} />
            {props.customization.annotations.length > 0 && <ChartAnnotationCollection>
                {props.customization.annotations.map((annotation: import('../base/interfaces').StockChartAnnotationProps,
                                                      index: number): JSX.Element =>
                    <ChartAnnotation key={index} {...clean(annotation)} />)}
            </ChartAnnotationCollection>}
            <ChartHighlight {...clean({
                mode: props.customization.highlight?.enable === false ? 'None' : props.customization.highlight?.mode,
                fill: props.customization.highlight?.fill
            })} />
            <ChartCrosshair {...clean(props.customization.crosshair)} />
            {/* Use the packaged Cartesian zoom controls; onZoomEnd synchronizes their range with StockChart state. */}
            <ChartZoomSettings {...clean({
                mouseWheelZoom: zoomSettings?.mouseWheelZoom,
                selectionZoom: zoomSettings?.selectionZoom, pan: zoomSettings?.pan,
                pinchZoom: zoomSettings?.pinchZoom, mode: zoomSettings?.mode, toolbar: zoomToolbar
            })} />
        </Chart>
    );
}

/**
 * The Cartesian Chart of the Stock Chart (memoized).
 *
 * @private
 */
export const StockChartChartArea: NamedExoticComponent<StockChartChartAreaProps> = memo(ChartAreaContent);
