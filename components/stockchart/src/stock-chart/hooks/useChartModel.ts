/**
 * Data derived from the committed state for the packaged Chart: X mapping and zoom, pane layout, price transform and
 * range, chart series, session breaks and technical indicator values and pane ranges.
 */
import { useMemo, useRef, type MutableRefObject } from 'react';
import type {
    StockChartIndicatorType, StockChartScaleMode, StockChartSeriesType, StockChartTimeField, StockChartTimeScaleMode
} from '../base/enum';
import type { AxisRange, FinancialRow, NumericRange, PaneLayout } from '../base/internal-interfaces';
import type { StockChartAxisType } from '../base/interfaces';
import { computeIndicators } from '../components/stock-chart-legend/StockChartLegendModel';
import {
    indicatorRange, parameterSignature, resolveIndicatorParameters, type IndicatorParameters, type IndicatorResult
} from '../components/stock-chart-indicators/StockChartIndicatorMath';
import type { ChartAreaSeries } from '../renderer/StockChartChartArea';
import { useLiveAnimation } from './useLiveAnimation';
import { aggregateRows, aggregationBucket, drawnWindow, type AggregatedRows, type DrawnWindow } from '../utils/aggregate';

/** Drawn (merged) series carry no source records: tooltips and events read the source series. */
const NO_RAW_RECORDS: Map<number, object> = new Map<number, object>();
/** No declared indicator parameters. */
const NO_PARAMETERS: Map<StockChartIndicatorType, IndicatorParameters> = new Map<StockChartIndicatorType, IndicatorParameters>();
/**
 * Name of the hidden price series the pane indicators are bound to in the Percentage scale.
 *
 * @private
 */
export const INDICATOR_SOURCE_KEY: string = '__indicatorSource';
import {
    allPositive, candleSlotPadding, computeYRange, createPriceTransform, createXMapping, dataSpacing, getPaneLayout, getSessionBoundaries,
    getZoom, niceStep, visibleIndexes, type PriceTransform, type XMapping
} from '../utils/helper';
import type { ChartState } from './useChartState';
import type { ResolvedSeries } from './useStockChartConfig';

/**
 * Derived chart data.
 *
 * @private
 */
export interface ChartModel {
    xMapping: XMapping | null;
    zoom: { zoomFactor: number; zoomPosition: number };
    paneLayout: PaneLayout;
    spacing: number;
    logarithmicAllowed: boolean;
    scaleMode: StockChartScaleMode;
    transform: PriceTransform;
    yRange: AxisRange | null;
    chartSeries: ChartAreaSeries[];
    xField: StockChartTimeField;
    sessionTimes: (Date | number)[];
    /** First and last visible index of the primary series. */
    visibleIndex: [number, number];
    /** Hidden price-unit copy of the primary series that pane indicators are bound to (Percentage scale), or `null`. */
    indicatorSource: ChartAreaSeries | null;
    /** Bars handed to the Chart for the primary series (`null`: every source bar), used to map point indexes back. */
    drawn: DrawnWindow | null;
    indicatorResults: Map<StockChartIndicatorType, IndicatorResult>;
    paneRanges: Map<StockChartIndicatorType, AxisRange>;
}

/**
 * Value range of an indicator pane over the visible bars, padded and aligned to a nice interval (bounded oscillators
 * use 0..100).
 *
 * @param {IndicatorResult} result - Indicator result.
 * @param {[number, number]} visible - Visible index range.
 * @returns {AxisRange | null} The range.
 * @private
 */
export function paneRange(result: IndicatorResult, visible: [number, number]): AxisRange | null {
    if (result.type === 'Rsi' || result.type === 'Stochastic') {
        return { minimum: 0, maximum: 100, interval: 25 };
    }
    const range: { minimum: number; maximum: number } | null = indicatorRange(result, visible[0], visible[1]);
    if (!range) {
        return null;
    }
    const span: number = range.maximum - range.minimum || Math.abs(range.maximum) * 0.1 || 1;
    const interval: number = niceStep(span * 1.1, 2);
    return { minimum: Math.floor((range.minimum - span * 0.05) / interval) * interval,
        maximum: Math.ceil((range.maximum + span * 0.05) / interval) * interval, interval };
}

/**
 * Whether the chart data points contain the same values.
 *
 * @param {Object[]} previous - Previous points.
 * @param {Object[]} current - Current points.
 * @returns {boolean} Whether the point values match.
 */
function sameSeriesData(previous: ChartAreaSeries['data'], current: ChartAreaSeries['data']): boolean {
    const currentPoints: Iterator<ChartAreaSeries['data'][number]> = current.values();
    return previous.length === current.length && previous.every((point: ChartAreaSeries['data'][number]): boolean => {
        const next: IteratorResult<ChartAreaSeries['data'][number]> = currentPoints.next();
        return !next.done && point.x === next.value.x && point.xAlt === next.value.xAlt && point.open === next.value.open &&
            point.high === next.value.high && point.low === next.value.low && point.close === next.value.close &&
            point.volume === next.value.volume;
    });
}

/** Transform of a series on its own value axis. */
const IDENTITY: PriceTransform = createPriceTransform('Regular', NaN);

/**
 * Whether a series is drawn on the primary price axis (no `yAxisName`, or the primary one).
 *
 * @param {ResolvedSeries} s - Series.
 * @returns {boolean} `true` for the price axis.
 * @private
 */
export function onPriceAxis(s: ResolvedSeries): boolean {
    return !s.props.yAxisName || s.props.yAxisName === 'primaryYAxis';
}

/**
 * Chart series data in axis units.
 *
 * @param {*} series - Series.
 * @param {*} xMapping - X mapping.
 * @param {*} transform - Price transform.
 * @param {*} seriesType - Series type.
 * @param {*} hiddenSeries - Names of the series hidden from the legend.
 * @returns {*} The series and the X field.
 */
function useChartSeries(series: ResolvedSeries[], xMapping: XMapping | null, transform: PriceTransform, seriesType: StockChartSeriesType,
                        hiddenSeries: string[]): { chartSeries: ChartAreaSeries[]; xField: StockChartTimeField } {
    const hiddenKey: string = hiddenSeries.join('|');
    const chartSeries: ChartAreaSeries[] = useMemo((): ChartAreaSeries[] => {
        if (!xMapping) { return []; }
        const hidden: string[] = hiddenKey ? hiddenKey.split('|') : [];
        return series.map((s: ResolvedSeries, index: number): ChartAreaSeries => {
            // The price transform (Percentage scale) belongs to the primary price axis; a series on its own value axis keeps its
            // values.
            const t: PriceTransform = onPriceAxis(s) ? transform : IDENTITY;
            return {
                key: s.key, name: s.name, type: index === 0 ? seriesType : s.props.type ?? seriesType,
                fill: s.props.fill, bearFill: s.props.bearFillColor, width: s.props.width,
                opacity: s.props.opacity, animation: s.props.animation, xAxisName: s.props.xAxisName, yAxisName: s.props.yAxisName,
                border: s.props.border, dashArray: s.props.dashArray, zOrder: s.props.zOrder, visible: s.props.visible ?? true,
                enableTooltip: s.props.enableTooltip, hidden: index > 0 && hidden.indexOf(s.name) > -1,
                data: s.rows.map((r: FinancialRow): ChartAreaSeries['data'][number] => {
                    // Primitive timestamps keep equal DateTime values comparable during incremental series updates.
                    const x: number = xMapping.mode === 'time' ? r.x : xMapping.toAxis(r.x);
                    return { x, xAlt: x, open: t.toAxis(r.open), high: t.toAxis(r.high), low: t.toAxis(r.low),
                        close: t.toAxis(r.close), volume: r.volume };
                })
            };
        });
    }, [series, xMapping, transform, seriesType, hiddenKey]);
    const version: MutableRefObject<{ data: ChartAreaSeries[]; value: number }> =
        useRef<{ data: ChartAreaSeries[]; value: number }>({ data: [], value: 0 });
    if (version.current.data !== chartSeries) {
        const previous: ChartAreaSeries[] = version.current.data;
        const previousItems: Iterator<ChartAreaSeries> = previous.values();
        const changed: boolean = previous.length !== chartSeries.length || chartSeries.some(
            (item: ChartAreaSeries): boolean => {
                const old: IteratorResult<ChartAreaSeries> = previousItems.next();
                return old.done || !sameSeriesData(old.value.data, item.data);
            });
        version.current = { data: chartSeries, value: version.current.value + (changed ? 1 : 0) };
    }
    return { chartSeries, xField: version.current.value % 2 === 0 ? 'x' : 'xAlt' };
}

/** Indicators drawn over the price pane (in price-axis units); all others are drawn in their own pane. */
const OVERLAY_INDICATORS: StockChartIndicatorType[] = ['Sma', 'Ema', 'Tma', 'BollingerBands'];

/**
 * Indicator values and pane ranges. Indicators are computed once from the source prices with their declared parameters;
 * only the price-pane overlays are mapped into the price-axis units (for example the Percentage scale), so panning in that
 * scale does not recompute them and ratio-based indicators such as Momentum never divide by a rebased zero.
 *
 * @param {StockChartIndicatorType[]} indicators - Active indicators.
 * @param {FinancialRow[]} rows - Primary source bars.
 * @param {Map<StockChartIndicatorType, IndicatorParameters>} parameters - Parameters per indicator.
 * @param {PriceTransform} transform - Price-axis transform.
 * @param {[number, number]} visibleIndex - Visible index range.
 * @returns {Pick<ChartModel, 'indicatorResults' | 'paneRanges'>} The values and ranges.
 */
function useIndicatorModel(indicators: StockChartIndicatorType[], rows: FinancialRow[],
                           parameters: Map<StockChartIndicatorType, IndicatorParameters>, transform: PriceTransform,
                           visibleIndex: [number, number]): Pick<ChartModel, 'indicatorResults' | 'paneRanges'> {
    const key: string = indicators.map((type: StockChartIndicatorType): string =>
        type + ':' + parameterSignature(parameters.get(type) ?? resolveIndicatorParameters(type))).join('|');
    const parametersRef: MutableRefObject<Map<StockChartIndicatorType, IndicatorParameters>> = useRef(parameters);
    parametersRef.current = parameters;
    const sourceResults: Map<StockChartIndicatorType, IndicatorResult> = useMemo((): Map<StockChartIndicatorType, IndicatorResult> =>
        computeIndicators(key ? key.split('|').map((entry: string): StockChartIndicatorType =>
            entry.split(':')[0] as StockChartIndicatorType) : [], rows, parametersRef.current), [key, rows]);
    const indicatorResults: Map<StockChartIndicatorType, IndicatorResult> = useMemo((): Map<StockChartIndicatorType, IndicatorResult> => {
        if (transform.identity) { return sourceResults; }
        const out: Map<StockChartIndicatorType, IndicatorResult> = new Map<StockChartIndicatorType, IndicatorResult>();
        sourceResults.forEach((result: IndicatorResult, type: StockChartIndicatorType): void => {
            out.set(type, OVERLAY_INDICATORS.indexOf(type) < 0 ? result : { ...result, outputs: result.outputs.map(
                (o: IndicatorResult['outputs'][number]): IndicatorResult['outputs'][number] => ({ ...o, values: o.values.map(
                    (v: number | null): number | null => (v === null ? null : transform.toAxis(v))) })) });
        });
        return out;
    }, [sourceResults, transform]);
    const [first, last] = visibleIndex;
    const paneRanges: Map<StockChartIndicatorType, AxisRange> = useMemo((): Map<StockChartIndicatorType, AxisRange> => {
        const out: Map<StockChartIndicatorType, AxisRange> = new Map<StockChartIndicatorType, AxisRange>();
        indicatorResults.forEach((result: IndicatorResult, type: StockChartIndicatorType): void => {
            const range: AxisRange | null = paneRange(result, [first, last]);
            if (range) { out.set(type, range); }
        });
        return out;
    }, [indicatorResults, first, last]);
    return { indicatorResults, paneRanges };
}

/**
 * Derives the chart data.
 *
 * @param {ResolvedSeries[]} series - Series.
 * @param {ChartState} state - Committed state.
 * @param {NumericRange | null} fullRange - Full range.
 * @param {NumericRange | null} visibleRange - Visible range.
 * @param {number | null} plotHeight - Height of the plot area in pixels (`null` before it is measured).
 * @param {number} fallbackHeight - Price pane height used before the plot area is measured.
 * @param {string[]} hiddenSeries - Comparison series hidden from the legend.
 * @param {StockChartAxisType | null} yAxis - Primary price-axis settings.
 * @param {number | null} plotWidth - Width available to the bars in pixels (`null` before it is measured).
 * @param {boolean} allowAggregation - Bars may be drawn merged / windowed (nothing derives values from the drawn points).
 * @param {Map<StockChartIndicatorType, IndicatorParameters>} indicatorParameters - Declared parameters per indicator.
 * @returns {ChartModel} The model.
 * @private
 */
export function useChartModel(series: ResolvedSeries[], state: ChartState, fullRange: NumericRange | null,
                              visibleRange: NumericRange | null, plotHeight: number | null, fallbackHeight: number,
                              hiddenSeries: string[], yAxis: StockChartAxisType | null, plotWidth: number | null = null,
                              allowAggregation: boolean = false,
                              indicatorParameters: Map<StockChartIndicatorType, IndicatorParameters> = NO_PARAMETERS): ChartModel {
    const rows: FinancialRow[] = (series[0] as ResolvedSeries).rows;
    const spacing: number = useMemo((): number => dataSpacing(rows), [rows]);
    const logarithmicAllowed: boolean = useMemo((): boolean => allPositive(rows), [rows]);
    const scaleMode: StockChartScaleMode = state.scale.scaleMode === 'Logarithmic' && !logarithmicAllowed ? 'Regular' :
        state.scale.scaleMode;
    const xMode: StockChartTimeScaleMode = state.display.showInactivityGaps ? 'time' : 'index';
    const candle: boolean = state.seriesType === 'Candle' || state.seriesType === 'HiloOpenClose';
    const visibleIndex: [number, number] = useMemo((): [number, number] => (visibleRange ? visibleIndexes(rows, visibleRange) : [0, -1]),
                                                   [rows, visibleRange]);
    // Display aggregation: when more bars are visible than fit at PIXELS_PER_DRAWN_BAR, consecutive bars are drawn merged
    // (exact OHLC of the merged span). The packaged Chart computes indicators and trendlines from the drawn series data, so
    // merging is only allowed while none is shown; tooltip, legend, data table and export keep using the source rows.
    // Under the same condition, bars far outside the view are left out (drawnWindow), so a zoomed-in view of a large data
    // set does not hand every bar to the Chart.
    const bucket: number = allowAggregation ? aggregationBucket(visibleIndex[1] - visibleIndex[0] + 1, plotWidth) : 1;
    const aggregated: AggregatedRows = aggregateRows(rows, bucket);
    const [windowStart, windowCount] = allowAggregation ?
        drawnWindow(aggregated.rows.length, Math.floor(visibleIndex[0] / bucket), Math.floor(visibleIndex[1] / bucket)) :
        [0, aggregated.rows.length];
    const reduced: boolean = bucket > 1 || windowCount < aggregated.rows.length;
    const drawnSeries: ResolvedSeries[] = useMemo((): ResolvedSeries[] => {
        if (!reduced) { return series; }
        const windowRows: FinancialRow[] = aggregated.rows.slice(windowStart, windowStart + windowCount);
        const from: number = windowRows.length ? (windowRows[0] as FinancialRow).x : -Infinity;
        const to: number = windowRows.length ? (windowRows[windowRows.length - 1] as FinancialRow).x + bucket * spacing : Infinity;
        return series.map((s: ResolvedSeries, index: number): ResolvedSeries => {
            const merged: FinancialRow[] = index === 0 ? windowRows : aggregateRows(s.rows, bucket).rows.filter(
                (r: FinancialRow): boolean => r.x >= from && r.x <= to);
            return { key: s.key, name: s.name, props: s.props, rows: merged, rawByTime: NO_RAW_RECORDS };
        });
    }, [reduced, series, aggregated, windowStart, windowCount, bucket, spacing]);
    const drawn: DrawnWindow | null = useMemo((): DrawnWindow | null => (reduced ? { aggregated, offset: windowStart, count: windowCount } :
        null), [reduced, aggregated, windowStart, windowCount]);
    // Mirrors the packaged DateTime axis, which pads the range by half a candle slot for Candle / HiloOpenClose series while no
    // indicator is bound to a series.
    const xPadding: number = useMemo((): number => (xMode === 'time' && candle && state.indicators.length === 0 ?
        candleSlotPadding(drawnSeries.map((s: ResolvedSeries): FinancialRow[] => s.rows)) : 0),
                                     [xMode, candle, state.indicators.length, drawnSeries]);
    const xMapping: XMapping | null = useMemo((): XMapping | null => (fullRange ? createXMapping(xMode, rows, fullRange, xPadding) : null),
                                              [xMode, xMode === 'index' ? rows : null, fullRange?.start, fullRange?.end, xPadding]);
    const zoom: { zoomFactor: number; zoomPosition: number } = useMemo((): { zoomFactor: number; zoomPosition: number } =>
        (visibleRange && xMapping ? getZoom(visibleRange, xMapping) : { zoomFactor: 1, zoomPosition: 0 }), [visibleRange, xMapping]);
    const indicatorKey: string = state.indicators.join('|');
    const paneLayout: PaneLayout = useMemo((): PaneLayout => getPaneLayout(indicatorKey ? indicatorKey.split('|') as
        StockChartIndicatorType[] : []), [indicatorKey]);
    const baseClose: number = rows[visibleIndex[0]]?.close ?? NaN;
    // Only the Percentage scale depends on the first visible close; keying the other modes on it would rebuild the series
    // data, the indicator inputs and the indicators on every pan or zoom step.
    const transformBase: number = scaleMode === 'Percentage' ? baseClose : NaN;
    const transform: PriceTransform = useMemo((): PriceTransform => createPriceTransform(scaleMode, transformBase),
                                              [scaleMode, transformBase]);
    const mainPaneHeight: number = plotHeight !== null ? plotHeight * paneLayout.mainFraction : fallbackHeight;
    const desiredTicks: number = Math.min(Math.max(Math.round(mainPaneHeight / 55), 3), 10);
    const autoScale: boolean = state.scale.autoScale;
    const yRange: AxisRange | null = useMemo((): AxisRange | null => {
        if (!visibleRange) { return null; }
        // Only the series on the price axis define its range; series on their own value axes are scaled by those axes.
        const all: FinancialRow[] = series.filter(onPriceAxis).flatMap((s: ResolvedSeries): FinancialRow[] => {
            if (!autoScale) { return s.rows; }
            const [a, b] = visibleIndexes(s.rows, visibleRange);
            return s.rows.slice(a, b + 1);
        });
        const range: AxisRange | null = computeYRange(all, state.seriesType, scaleMode, transform, desiredTicks);
        if (!range || !yAxis || (yAxis.minimum == null && yAxis.maximum == null)) { return range; }
        const minimum: number = yAxis.minimum == null ? range.minimum : transform.toAxis(yAxis.minimum);
        const maximum: number = yAxis.maximum == null ? range.maximum : transform.toAxis(yAxis.maximum);
        if (!isFinite(minimum) || !isFinite(maximum) || maximum <= minimum) { return range; }
        return { minimum, maximum, interval: niceStep(maximum - minimum, desiredTicks) };
    }, [series, visibleRange, autoScale, state.seriesType, scaleMode, transform, desiredTicks, yAxis]);
    const { chartSeries: finalSeries, xField } = useChartSeries(drawnSeries, xMapping, transform, state.seriesType, hiddenSeries);
    // Live updates of animated series are tweened here; the packaged series animation is only used for the initial reveal.
    const chartSeries: ChartAreaSeries[] = useLiveAnimation(finalSeries);
    const showSessions: boolean = state.display.showSessions;
    const timeZone: string = state.display.timeZone;
    const sessionTimes: (Date | number)[] = useMemo((): (Date | number)[] => {
        if (!showSessions || !visibleRange || !xMapping) { return []; }
        return getSessionBoundaries(rows, visibleRange, timeZone).times.map((time: number): Date | number =>
            (xMapping.mode === 'time' ? new Date(time) : xMapping.toAxis(time)));
    }, [showSessions, visibleRange, xMapping, rows, timeZone]);
    const indicatorModel: Pick<ChartModel, 'indicatorResults' | 'paneRanges'> =
        useIndicatorModel(state.indicators, rows, indicatorParameters, transform, visibleIndex);
    // The packaged pane indicators compute from the series they are bound to. In the Percentage scale the drawn series holds
    // rebased values (the first visible close is 0 %), on which ratio-based indicators such as Momentum divide by zero; the
    // pane indicators are then bound to a hidden copy of the series in prices instead.
    const paneIndicatorShown: boolean = paneLayout.paneIndicators.length > 0;
    const indicatorSource: ChartAreaSeries | null = useMemo((): ChartAreaSeries | null => {
        const primary: ChartAreaSeries | undefined = finalSeries[0];
        const source: ResolvedSeries | undefined = drawnSeries[0];
        if (transform.identity || !paneIndicatorShown || !primary || !source) { return null; }
        return { key: INDICATOR_SOURCE_KEY, name: INDICATOR_SOURCE_KEY, type: 'HiloOpenClose', enableTooltip: false, opacity: 0,
            fill: 'transparent', width: 0, animation: { enable: false, duration: 0, delay: 0 },
            data: primary.data.map((point: ChartAreaSeries['data'][number], i: number): ChartAreaSeries['data'][number] => {
                const row: FinancialRow | undefined = source.rows.slice(i, i + 1)[0];
                return row ? { ...point, open: row.open, high: row.high, low: row.low, close: row.close } : point;
            }) };
    }, [finalSeries, drawnSeries, transform, paneIndicatorShown]);
    return { xMapping, zoom, paneLayout, spacing, logarithmicAllowed, scaleMode, transform, yRange, chartSeries, xField, sessionTimes,
        visibleIndex, drawn, indicatorSource, ...indicatorModel };
}
