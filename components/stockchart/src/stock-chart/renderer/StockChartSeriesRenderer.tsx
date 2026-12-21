import type { JSX } from 'react';
import {
    ChartDataLabel, ChartGradientColorStop, ChartLastValueLabel, ChartLinearGradient, ChartMarker, ChartRadialGradient,
    ChartSeries, ChartSeriesLabel, ChartStripLine, ChartTrendline, ChartTrendlineCollection, type ChartLinearGradientProps,
    type ChartRadialGradientProps, type ChartSeriesType
} from '@syncfusion/react-charts';
import type {
    StockChartChartAreaVerticalAlignment, StockChartHorizontalAlignment, StockChartIndicatorType, StockChartSeriesType,
    StockChartTrendlineType
} from '../base/enum';
import type { ResolvedGradient, ResolvedWithGradient } from '../base/internal-interfaces';
import type {
    StockChartAnimationProps, StockChartDataLabelProps, StockChartGradientColorStopProps, StockChartLastValueLabelProps,
    StockChartStripLineProps, StockChartTrendlineProps
} from '../base/interfaces';
import { clean } from '../hooks/state';
import { powerFit, powerValue, type PowerFit } from '../components/stock-chart-indicators/StockChartIndicatorMath';
import { PANE_INDICATORS, valueAt } from '../utils/helper';
import type { StockChartThemeStyle } from '../utils/theme';
import type { ChartAreaSeries, StockChartChartAreaProps } from './StockChartChartArea';

const EMPTY_DATA: object[] = [];

export const NO_ANIMATION: { enable: boolean; duration: number; delay: number } = { enable: false, duration: 0, delay: 0 };

/**
 * Forwards only the series animation explicitly configured through the Stock Chart API.
 *
 * @param {StockChartAnimationProps | undefined} animation - Configured animation.
 * @param {boolean} navigatorInteracting - Whether the navigator is changing the range.
 * @returns {StockChartAnimationProps | undefined} The configured animation.
 * @private
 */
export function resolveSeriesAnimation(animation: StockChartAnimationProps | undefined,
                                       navigatorInteracting: boolean): StockChartAnimationProps | undefined {
    void navigatorInteracting;
    return animation;
}

/**
 * Accessible name of the trendline.
 *
 * @param {StockChartTrendlineType} type - Trendline type.
 * @returns {string} The name.
 */
function trendlineLabel(type: StockChartTrendlineType): string {
    if (type === 'None') { return 'Trendline'; }
    return type === 'MovingAverage' ? 'Moving Average' : type + ' trendline';
}

/**
 * Packaged series type of a Stock Chart series type.
 *
 * @param {StockChartSeriesType} type - Series type.
 * @returns {ChartSeriesType} The packaged type.
 */
function packagedType(type: StockChartSeriesType): ChartSeriesType {
    return type;
}

/**
 * Packaged gradient element for a resolved gradient.
 *
 * @param {ResolvedGradient | null} gradient - Resolved gradient.
 * @returns {JSX.Element | null} The gradient element.
 * @private
 */
export function renderGradient(gradient: ResolvedGradient | null): JSX.Element | null {
    if (!gradient) { return null; }
    const stops: JSX.Element[] = gradient.stops.map((stop: StockChartGradientColorStopProps, index: number): JSX.Element =>
        <ChartGradientColorStop key={index} offset={stop.offset} color={stop.color}
            {...clean({ opacity: stop.opacity })} />);
    return gradient.kind === 'linear' ?
        <ChartLinearGradient {...clean(gradient.props as ChartLinearGradientProps)}>
            {stops}
        </ChartLinearGradient> :
        <ChartRadialGradient {...clean(gradient.props as ChartRadialGradientProps)}>
            {stops}
        </ChartRadialGradient>;
}

/**
 * Packaged trendline for a resolved trendline.
 *
 * @param {ResolvedWithGradient<StockChartTrendlineProps>} trendline - Resolved trendline.
 * @param {string} key - Element key.
 * @returns {JSX.Element} The trendline element.
 */
function renderTrendline(trendline: ResolvedWithGradient<StockChartTrendlineProps>, key: string): JSX.Element {
    const props: StockChartTrendlineProps = trendline.props;
    const type: StockChartTrendlineType | undefined = props.type;
    // A Power trendline is drawn by the Stock Chart (renderPowerTrendline): the packaged fit over epoch-millisecond x values
    // overflows on intraday data and yields NaN paths.
    const visible: boolean | undefined = type === 'Power' ? false : props.visible ?? (type === 'None' ? false : undefined);
    return (
        // Keep unset members off the component props so its own defaults remain in effect.
        <ChartTrendline key={key} {...clean({
            name: props.name, type: type === 'None' ? 'Linear' : type, visible, period: props.period,
            polynomialOrder: props.polynomialOrder, stroke: props.stroke, width: props.width,
            animation: props.animation, legendShape: props.legendShape, accessibility: props.accessibility,
            enableTooltip: props.enableTooltip, backwardForecast: props.backwardForecast,
            forwardForecast: props.forwardForecast, intercept: props.intercept, dashArray: props.dashArray,
            opacity: props.opacity
        })}>
            {renderGradient(trendline.gradient)}
        </ChartTrendline>
    );
}

/**
 * Packaged strip line for a declarative strip line.
 *
 * @param {StockChartStripLineProps} line - Strip-line properties.
 * @param {string} key - Element key.
 * @returns {JSX.Element} The strip-line element.
 * @private
 */
export function renderStockChartStripLine(line: StockChartStripLineProps, key: string): JSX.Element {
    const horizontal: StockChartHorizontalAlignment | undefined =
        line.horizontalAlignment === 'Left' ? 'Left' : line.horizontalAlignment === 'Right' ? 'Right' :
            line.horizontalAlignment === 'Center' ? 'Center' : undefined;
    const vertical: StockChartChartAreaVerticalAlignment | undefined =
        line.verticalAlignment === 'Top' ? 'Top' : line.verticalAlignment === 'Bottom' ? 'Bottom' :
            line.verticalAlignment === 'Middle' ? 'Center' : undefined;
    const border: object | undefined = line.borderColor !== undefined || line.borderWidth !== undefined ?
        clean({ color: line.borderColor, width: line.borderWidth }) : undefined;
    const style: object | undefined = line.style ?? clean({
        color: line.color, opacity: line.opacity, dashArray: line.dashArray, border
    });
    const text: object | undefined = line.text ? clean({
        content: line.text, font: line.textStyle, rotation: line.rotation, hAlign: horizontal, vAlign: vertical
    }) : undefined;
    return <ChartStripLine key={key} {...clean({
        visible: line.visible,
        range: line.range ?? (line.startValue !== undefined ? { start: line.startValue, end: line.endValue } : undefined),
        style: style && Object.keys(style).length ? style : undefined,
        text
    })} />;
}

/**
 * Packaged data label for declarative data-label properties.
 *
 * @param {StockChartDataLabelProps} props - Data-label properties.
 * @returns {JSX.Element} The data-label element.
 */
function renderDataLabel(props: StockChartDataLabelProps): JSX.Element {
    return <ChartDataLabel {...clean({
        visible: props.visible, showZero: props.showZero, labelField: props.labelField, format: props.format,
        fill: props.fill, opacity: props.opacity, rotationAngle: props.rotationAngle, enableRotation: props.enableRotation,
        position: props.position, borderRadius: props.borderRadius, textAlign: props.textAlign, border: props.border,
        margin: props.margin, font: props.font, intersectMode: props.intersectMode, formatter: props.formatter,
        template: props.template
    })} />;
}

/**
 * Name of the axis of a pane indicator.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @returns {string} The axis name.
 * @private
 */
export function indicatorAxisName(type: StockChartIndicatorType): string {
    return 'indicator_' + type;
}

/**
 * Packaged trendline type of the toolbar trendline. `None` and `Power` keep a hidden packaged trendline so that the packaged
 * series children never change.
 *
 * @param {StockChartTrendlineType} type - Trendline type.
 * @returns {Exclude<StockChartTrendlineType, 'None' | 'Power'>} The packaged type.
 */
function packagedTrendlineType(type: StockChartTrendlineType): Exclude<StockChartTrendlineType, 'None' | 'Power'> {
    return type === 'None' || type === 'Power' ? 'Linear' : type;
}

/**
 * Whether the packaged toolbar trendline is shown.
 *
 * @param {StockChartTrendlineType} type - Trendline type.
 * @returns {boolean} `true` for the types drawn by the packaged trendline.
 */
function packagedTrendlineVisible(type: StockChartTrendlineType): boolean {
    return type !== 'None' && type !== 'Power';
}

/** Maximum number of points of the drawn Power trendline curve. */
const POWER_TRENDLINE_POINTS: number = 256;

/** Data of a chart series. */
type SeriesData = ChartAreaSeries['data'];

/** Power trendline points per primary series data (the data array is replaced on every data or scale change). */
const powerTrendlineCache: WeakMap<SeriesData, SeriesData> = new WeakMap<SeriesData, SeriesData>();

/**
 * Curve of the Power trendline of the primary series. The packaged power trendline regresses on epoch milliseconds and
 * evaluates `a * x ^ b` directly, which overflows to `0 * Infinity` (NaN path coordinates) when the data spans a short time
 * (intraday data); the Stock Chart fits against the bar ordinal and evaluates the curve in log space instead.
 *
 * @param {*} data - Primary series data in axis units.
 * @returns {*} The curve points (empty when the fit is not defined).
 * @private
 */
export function powerTrendlinePoints(data: ChartAreaSeries['data']): ChartAreaSeries['data'] {
    const cached: ChartAreaSeries['data'] | undefined = powerTrendlineCache.get(data);
    if (cached) { return cached; }
    const fit: PowerFit | null = powerFit(data.map((row: ChartAreaSeries['data'][number]): number => row.close));
    const points: ChartAreaSeries['data'] = [];
    if (fit) {
        const step: number = Math.max(1, (data.length - 1) / (POWER_TRENDLINE_POINTS - 1));
        for (let position: number = 0; position < data.length - 1 + step / 2; position += step) {
            const index: number = Math.min(Math.round(position), data.length - 1);
            const row: ChartAreaSeries['data'][number] = valueAt(data, index);
            const value: number = powerValue(fit, index + 1);
            points.push({ x: row.x, xAlt: row.xAlt, open: value, high: value, low: value, close: value, volume: 0 });
        }
    }
    powerTrendlineCache.set(data, points);
    return points;
}

/**
 * Series that draws the Power trendline of the primary series. It is always present (empty unless the toolbar trendline is
 * Power), so the packaged series collection does not change when the trendline type changes.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element} The series.
 */
function renderPowerTrendline(props: StockChartChartAreaProps): JSX.Element {
    const primary: ChartAreaSeries | undefined = props.series[0];
    const declared: ResolvedWithGradient<StockChartTrendlineProps>[] = primary ?
        props.customization.series.get(primary.key)?.trendlines ?? [] : [];
    const declaredPower: StockChartTrendlineProps | undefined = declared.map(
        (t: ResolvedWithGradient<StockChartTrendlineProps>): StockChartTrendlineProps => t.props).find(
        (t: StockChartTrendlineProps): boolean => t.type === 'Power' && t.visible !== false);
    const active: boolean = !!primary && (declaredPower ? true : props.trendlineType === 'Power' && !declared.length);
    return (
        <ChartSeries key="trendline_power" name={declaredPower?.name || trendlineLabel('Power')} type="Line"
            dataSource={active && primary ? powerTrendlinePoints(primary.data) : EMPTY_DATA} xField={props.xField} yField="close"
            fill={declaredPower?.stroke || props.themeStyle.trendline}
            {...clean({ width: declaredPower?.width })}
            enableTooltip={false} animation={NO_ANIMATION} />
    );
}

/**
 * Financial series (with the trendline on the primary series) and one empty series per indicator axis, which keeps
 * every pane axis in the packaged axis collection from the first render.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element[]} The series.
 * @private
 */
export function renderSeries(props: StockChartChartAreaProps): JSX.Element[] {
    const style: StockChartThemeStyle = props.themeStyle;
    return [
        ...props.series.map((s: ChartAreaSeries, index: number): JSX.Element => (
            <ChartSeries key={s.key} name={s.name} type={packagedType(s.type)} dataSource={s.data} xField={props.xField} yField="close"
                open="open" high="high" low="low" close="close" volume="volume" enableSolidCandles={true}
                {...clean({
                    xAxisName: s.xAxisName, yAxisName: s.yAxisName, bullFillColor: s.fill, bearFillColor: s.bearFill,
                    dashArray: s.dashArray, zOrder: s.zOrder, visible: s.visible,
                    fill: s.type === 'Line' || s.type === 'Spline' ? s.fill : undefined,
                    width: s.width, opacity: s.hidden ? 0 : s.opacity,
                    enableTooltip: s.hidden ? false : s.enableTooltip,
                    animation: resolveSeriesAnimation(s.animation, props.navigatorInteracting), border: s.border
                })}>
                {renderGradient(props.customization.series.get(s.key)?.gradient ?? null)}
                {props.customization.series.get(s.key)?.marker ? (() => {
                    const marker: import('../base/internal-interfaces').ResolvedSeriesChildren['marker'] | undefined =
                        props.customization.series.get(s.key)?.marker;
                    if (!marker) { return null; }
                    return <ChartMarker {...clean({
                        visible: marker.props.visible, height: marker.props.height, width: marker.props.width,
                        shape: marker.props.shape, fill: marker.props.fill,
                        filled: marker.props.filled ?? (marker.props.fill !== undefined ? true : undefined),
                        highlightable: marker.props.highlightable,
                        border: marker.props.border, opacity: marker.props.opacity,
                        offset: marker.props.offset ? {
                            x: marker.props.offset.x ?? 0, y: marker.props.offset.y ?? 0
                        } : undefined,
                        imageUrl: marker.props.imageUrl
                    })}>{marker.gradient && renderGradient(marker.gradient)}
                        {marker.dataLabel && renderDataLabel(marker.dataLabel)}</ChartMarker>;
                })() : null}
                {props.customization.series.get(s.key)?.seriesLabel &&
                    <ChartSeriesLabel {...clean(props.customization.series.get(s.key)?.seriesLabel)} />}
                {props.customization.series.get(s.key)?.lastValueLabel ? (() => {
                    const label: StockChartLastValueLabelProps | null | undefined =
                        props.customization.series.get(s.key)?.lastValueLabel;
                    return label ? <ChartLastValueLabel {...clean({
                        enable: label.enable, background: label.background, border: label.border, font: label.font,
                        lineStyle: label.lineStyle, rx: label.rx, ry: label.ry
                    })} /> : null;
                })() : null}
                {props.customization.series.get(s.key)?.trendlines.length ? (
                    <ChartTrendlineCollection>
                        {props.customization.series.get(s.key)?.trendlines.map((trendline: ResolvedWithGradient<StockChartTrendlineProps>,
                                                                                trendIndex: number): JSX.Element =>
                            renderTrendline(trendline, s.key + '_trendline_' + trendIndex))}
                    </ChartTrendlineCollection>
                ) : index === 0 ? (
                    // The Power trendline is drawn by the Stock Chart (see renderPowerTrendline); the packaged one stays hidden.
                    <ChartTrendlineCollection>
                        <ChartTrendline name={trendlineLabel(props.trendlineType)}
                            type={packagedTrendlineType(props.trendlineType)} visible={packagedTrendlineVisible(props.trendlineType)}
                            stroke={style.trendline} enableTooltip={packagedTrendlineVisible(props.trendlineType)}>
                            <ChartMarker visible={false} border={{ width: 0, color: 'transparent' }} />
                        </ChartTrendline>
                    </ChartTrendlineCollection>
                ) : null}
            </ChartSeries>
        )),
        renderPowerTrendline(props),
        ...PANE_INDICATORS.map((type: StockChartIndicatorType): JSX.Element => (
            <ChartSeries key={'axis_' + type} name={'__' + indicatorAxisName(type)} type="Line" dataSource={EMPTY_DATA}
                xField={props.xField} yField="close" yAxisName={indicatorAxisName(type)} enableTooltip={false} width={0}
                animation={NO_ANIMATION} />
        )),
        ...renderIndicatorSource(props)
    ];
}

/**
 * Hidden price-unit series the pane indicators are bound to while the price axis shows rebased values (Percentage scale).
 * It sits on the first indicator pane axis, whose range is set explicitly, and is drawn fully transparent.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element[]} The series (none when the drawn series already holds prices).
 */
function renderIndicatorSource(props: StockChartChartAreaProps): JSX.Element[] {
    const source: ChartAreaSeries | null | undefined = props.indicatorSource;
    const pane: StockChartIndicatorType | undefined = props.paneLayout.paneIndicators[0];
    if (!source || !pane) { return []; }
    return [
        <ChartSeries key={source.key} name={source.name} type="HiloOpenClose" dataSource={source.data} xField={props.xField}
            open="open" high="high" low="low" close="close" volume="volume" yAxisName={indicatorAxisName(pane)} fill="transparent"
            opacity={0} width={0} enableTooltip={false} animation={NO_ANIMATION} />
    ];
}
