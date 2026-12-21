/**
 * Composition of the Stock Chart state: configuration, visible range, committed chart state, derived chart data, plot
 * area, drawings, interaction state, export / print and the ref API.
 */
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref, type RefObject } from 'react';
import type { ChartMouseEvent, IChart, PointClickEvent } from '@syncfusion/react-charts';
import { TooltipStore } from '../components/stock-chart-tooltip/StockChartTooltipStore';
import { resolveTooltip, type TooltipContext } from '../components/stock-chart-tooltip/StockChartTooltipModel';
import type { IRangeNavigator } from '@syncfusion/react-rangenavigator';
import type { DrawingFormatter, DrawingPane, DrawingToolRef } from '../../drawing-tool';
import type { StockChartProps } from '../base/interfaces';
import type {
    StockChartIndicatorType, StockChartTrendlineType
} from '../base/enum';
import type { IStockChart } from '../StockChart';
import type { ChartCustomization, FinancialRow, ResolvedSeriesChildren, StockChartRegistration, StockChartRegistry } from '../base/internal-interfaces';
import { useStockChartRegistry } from '../layout/StockChartProvider';
import { HoverTimeStore } from '../utils/hover-store';
import { formatInZone, pointFormat, visibleIndexes, type XMapping } from '../utils/helper';
import { sourceIndex, type DrawnWindow } from '../utils/aggregate';
import { resolvedIndicatorColors } from '../utils/theme';
import { createDrawingPanes } from './drawing-panes';
import { dataTableRecords, type DataTableRecord } from '../data-table/StockChartDataTableModel';
import { useLatest } from './state';
import { useChartModel, type ChartModel } from './useChartModel';
import {
    resolveIndicatorParameters, type IndicatorLine, type IndicatorParameters, type IndicatorResult
} from '../components/stock-chart-indicators/StockChartIndicatorMath';
import { useChartState, type ChartState } from './useChartState';
import { useDrawingController, type DrawingController } from './useDrawingController';
import { useExportPrint, type CompositionRefs, type ExportPrint } from './useExportPrint';
import type { DataExportSeries } from '../utils/data-export';
import { useFormatters, type ChartFormatters } from './useFormatters';
import { useInteractionState, type InteractionState } from './useInteractionState';
import { usePlotArea, type PlotArea } from './usePlotArea';
import { useStockChartConfig, type StockChartConfig } from './useStockChartConfig';
import { useVisibleRange, type VisibleRangeModel } from './useVisibleRange';

/**
 * Everything the Stock Chart renders.
 *
 * @private
 */
export interface StockChartModel {
    id: string;
    chartId: string;
    props: StockChartProps;
    registration: StockChartRegistration;
    config: StockChartConfig;
    tooltipStore: TooltipStore;
    tooltipContext: TooltipContext;
    range: VisibleRangeModel;
    state: ChartState;
    chart: ChartModel;
    plot: PlotArea;
    formatters: ChartFormatters;
    drawing: DrawingController;
    panes: DrawingPane[];
    interaction: InteractionState;
    output: ExportPrint;
    refs: CompositionRefs;
    chartRef: RefObject<IChart | null>;
    hoverStore: HoverTimeStore;
    rows: FinancialRow[];
    hasData: boolean;
    onChartMouseClick: (args: ChartMouseEvent) => void;
    onChartMouseMove: (args: ChartMouseEvent) => void;
    onChartMouseLeave: () => void;
    onPointClick: (args: PointClickEvent) => void;
    /** Records of the Data Table (stable while the data and the visible range are unchanged). */
    records: DataTableRecord[];
    /** Date formatting of drawing labels in the display time zone. */
    drawingFormatter: Partial<DrawingFormatter>;
}

/** Hover tracking: the store of the hovered bar time and the pointer handlers. */
interface HoverModel {
    hoverStore: HoverTimeStore;
    onMove: (args: ChartMouseEvent) => void;
    onLeave: () => void;
    /** Resolves the hover and tooltip again at the last pointer position (after a data or layout change). */
    refresh: () => void;
}

/**
 * Hover tracking of the chart: the time of the bar under the pointer.
 *
 * @param {*} xMappingRef - Latest X mapping.
 * @param {*} data - Latest bars and spacing.
 * @param {TooltipStore} tooltipStore - Tooltip state store.
 * @param {RefObject<TooltipContext | null>} tooltipContextRef - Latest tooltip context.
 * @param {RefObject<HTMLDivElement | null>} containerRef - Chart container (the coordinate space of the plot area).
 * @returns {*} The hover store and handlers.
 */
function useHover(xMappingRef: RefObject<XMapping | null>, data: RefObject<{ rows: FinancialRow[]; spacing: number }>,
                  tooltipStore: TooltipStore, tooltipContextRef: RefObject<TooltipContext | null>,
                  containerRef: RefObject<HTMLDivElement | null>): HoverModel {
    const hoverStore: HoverTimeStore = useMemo((): HoverTimeStore => new HoverTimeStore(), []);
    // Last pointer position over the chart (container coordinates), so the hover can be resolved again when the data or the
    // layout changes under a pointer that does not move (live updates).
    const pointer: RefObject<{ x: number; y: number; type: string } | null> = useRef<{ x: number; y: number; type: string } | null>(null);
    const resolveAt: (px: number, py: number, pointerType: string, axisValue: number | undefined) => void = useCallback(
        (px: number, py: number, pointerType: string, axisValue: number | undefined): void => {
            const mapping: XMapping | null = xMappingRef.current;
            const context: TooltipContext | null = tooltipContextRef.current;
            const time: number = context && context.toTimeX ? context.toTimeX(px) :
                mapping && axisValue !== undefined ? mapping.toTime(axisValue) : NaN;
            if (!mapping || !isFinite(time)) { hoverStore.set(null); tooltipStore.clear(); return; }
            const { rows, spacing } = data.current;
            const [index] = visibleIndexes(rows, { start: time - spacing / 2, end: time + spacing / 2 });
            hoverStore.set(rows.slice(index, index + 1)[0]?.x ?? null);
            if (!context) { tooltipStore.clear(); return; }
            const model: ReturnType<typeof resolveTooltip> = resolveTooltip(context, px, py, axisValue ?? mapping.toAxis(time));
            tooltipStore.set({ model, x: px, y: py, pointerType });
        }, [hoverStore, tooltipStore, tooltipContextRef, xMappingRef, data]);
    const onMove: (args: ChartMouseEvent) => void = useCallback((args: ChartMouseEvent): void => {
        // The packaged Chart reports the pointer in viewport coordinates (clientX / clientY); the plot area and the tooltip
        // live in the coordinate space of the chart container.
        const origin: DOMRect | undefined = containerRef.current?.getBoundingClientRect();
        const px: number = (typeof args.x === 'number' ? args.x : 0) - (origin ? origin.left : 0);
        const py: number = (typeof args.y === 'number' ? args.y : 0) - (origin ? origin.top : 0);
        const pointerType: string = typeof (args as { pointerType?: string }).pointerType === 'string' ?
            (args as { pointerType?: string }).pointerType as string : 'mouse';
        const value: number | undefined = args.axisData ? args.axisData.primaryXAxis : undefined;
        pointer.current = { x: px, y: py, type: pointerType };
        // While the packaged Chart re-measures after a data update it reports no axis values; the Stock Chart's own pixel
        // scale still resolves the bar, so the tooltip does not disappear.
        resolveAt(px, py, pointerType, value !== undefined && isFinite(value) ? value : undefined);
    }, [containerRef, resolveAt]);
    const onLeave: () => void = useCallback((): void => {
        pointer.current = null;
        hoverStore.set(null);
        tooltipStore.clear();
    }, [hoverStore, tooltipStore]);
    const refresh: () => void = useCallback((): void => {
        const at: { x: number; y: number; type: string } | null = pointer.current;
        if (at) { resolveAt(at.x, at.y, at.type, undefined); }
    }, [resolveAt]);
    return { hoverStore, onMove, onLeave, refresh };
}

/**
 * State of the Stock Chart.
 *
 * @param {StockChartProps} props - Properties.
 * @param {Ref<IStockChart>} ref - Forwarded ref.
 * @param {boolean} enableRtl - Whether the inherited provider direction is RTL.
 * @returns {StockChartModel} The model.
 * @private
 */
export function useStockChart(props: StockChartProps, ref: Ref<IStockChart>, enableRtl: boolean = false): StockChartModel {
    const generatedId: string = useState<string>((): string => 'stockchart_' + Math.floor(Math.random() * 1000000))[0];
    const id: string = props.id || generatedId;
    const chartId: string = id + '_chart';
    const propsRef: RefObject<StockChartProps> = useLatest(props);
    const [registry, registration]: [StockChartRegistry, StockChartRegistration] = useStockChartRegistry();
    // Parent layout effects run after the children registered theirs: from the second commit on, the registry is complete.
    const [ready, setReady] = useState<boolean>(false);
    useLayoutEffect((): void => { setReady(true); }, []);
    const config: StockChartConfig = useStockChartConfig(props, registry, enableRtl);
    const rows: FinancialRow[] = config.series[0]?.rows ?? [];
    const xMappingRef: RefObject<XMapping | null> = useRef<XMapping | null>(null);
    const range: VisibleRangeModel = useVisibleRange(propsRef, rows, config.periods, ready, xMappingRef,
                                                     config.primaryXAxis.minimum, config.primaryXAxis.maximum,
                                                     config.navigator.selectedRange, config.enableRtl);
    const declaredTrendline: StockChartTrendlineType | undefined =
        config.customization.series.get(config.series[0]?.key ?? '')?.trendlines[0]?.props.type;
    // Declared indicators are controlled: a declared StockChartIndicators group (also an empty one, after the host removed
    // its last indicator) defines the active indicators, and toolbar changes are reported through indicatorChange for the
    // host to apply. Without a group the toolbar manages the indicators internally.
    const indicatorsDeclared: boolean = config.customization.indicatorsDeclared ?? config.customization.indicators.size > 0;
    const declaredIndicators: StockChartIndicatorType[] | undefined = useMemo((): StockChartIndicatorType[] | undefined => {
        const indicators: StockChartIndicatorType[] = Array.from(config.customization.indicators.keys());
        return indicatorsDeclared ? indicators : undefined;
    }, [config.customization.indicators, indicatorsDeclared]);
    const state: ChartState = useChartState(propsRef, config.series[0]?.props.type, declaredTrendline, declaredIndicators,
                                            config.primaryYAxis, config.primaryXAxis);
    const plot: PlotArea = usePlotArea(propsRef, chartId);
    const interaction: InteractionState = useInteractionState(propsRef, rows);
    const plotHeight: number | null = plot.plotRect ? plot.plotRect.height : null;
    const fallbackHeight: number = plot.chartSize ? plot.chartSize.height * 0.7 : 400;
    // Bars may be drawn merged only while nothing derives values from the drawn points (indicators, trendlines, point
    // markers / data labels); see useChartModel.
    const allowAggregation: boolean = state.indicators.length === 0 && state.trendlineType === 'None' &&
        !Array.from(config.customization.series.values()).some((c: ResolvedSeriesChildren): boolean => c.trendlines.length > 0 ||
            c.marker !== null);
    // One parameter set per indicator (declared settings over the drawn defaults), shared by the chart, legend, tooltip, pane
    // axes and drawing snapping.
    const indicatorSettings: ChartCustomization['indicators'] = config.customization.indicators;
    const indicatorParameters: Map<StockChartIndicatorType, IndicatorParameters> = useMemo(
        (): Map<StockChartIndicatorType, IndicatorParameters> => new Map<StockChartIndicatorType, IndicatorParameters>(
            state.indicators.map((type: StockChartIndicatorType): [StockChartIndicatorType, IndicatorParameters] =>
                [type, resolveIndicatorParameters(type, indicatorSettings.get(type)?.props)])), [state.indicators, indicatorSettings]);
    const chart: ChartModel = useChartModel(config.series, state, range.fullRange, range.visibleRange, plotHeight,
                                            fallbackHeight, interaction.hiddenSeries, config.primaryYAxis,
                                            // Container width (known before the first chart render, unlike the plot area), so the
                                            // merged bars do not change once the plot area is measured.
                                            plot.chartSize ? plot.chartSize.width : null,
                                            allowAggregation, indicatorParameters);
    xMappingRef.current = chart.xMapping;
    const formatters: ChartFormatters = useFormatters({ timeZone: state.display.timeZone, locale: config.locale, xMapping: chart.xMapping,
        spacing: chart.spacing, span: range.visibleRange ? range.visibleRange.end - range.visibleRange.start : 0, series: config.series,
        transform: chart.transform, scaleMode: chart.scaleMode });
    const drawing: DrawingController = useDrawingController(props, propsRef, config.drawing, config.themeStyle.drawing);
    const panes: DrawingPane[] = useMemo((): DrawingPane[] => createDrawingPanes({
        plotRect: plot.plotRect, paneLayout: chart.paneLayout, xMapping: chart.xMapping, zoom: chart.zoom,
        yRange: chart.yRange, scaleMode: chart.scaleMode, transform: chart.transform, inverted: state.scale.invertScale,
        rtl: config.enableRtl, rows, indicatorResults: chart.indicatorResults, paneRanges: chart.paneRanges
    }), [plot.plotRect, chart, state.scale.invertScale, config.enableRtl, rows]);
    const navigatorRef: RefObject<IRangeNavigator | null> = useRef<IRangeNavigator | null>(null);
    const drawingRef: RefObject<DrawingToolRef | null> = useRef<DrawingToolRef | null>(null);
    const rootRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const refs: CompositionRefs = useMemo((): CompositionRefs => ({ root: rootRef, container: plot.containerRef, navigator: navigatorRef,
        drawing: drawingRef }), [plot.containerRef]);
    const exportSeries: DataExportSeries[] = config.series.map(
        (item: typeof config.series[number]): DataExportSeries => ({ name: item.name, rows: item.rows })
    );
    const output: ExportPrint = useExportPrint(refs, chartId, config.background, config.themeStyle.fontFamily,
                                               exportSeries, range.visibleRange, state.display.timeZone);
    const tooltipStore: TooltipStore = useMemo((): TooltipStore => new TooltipStore(), []);
    const tooltipContextRef: RefObject<TooltipContext | null> = useRef<TooltipContext | null>(null);
    const hover: HoverModel =
        useHover(xMappingRef, useLatest({ rows, spacing: chart.spacing }), tooltipStore, tooltipContextRef, plot.containerRef);
    const onChartMouseMove: (args: ChartMouseEvent) => void = useCallback((args: ChartMouseEvent): void => {
        propsRef.current.mouseMove?.(args);
        hover.onMove(args);
    }, [propsRef, hover.onMove]);
    const onChartMouseClick: (args: ChartMouseEvent) => void = useCallback((args: ChartMouseEvent): void => {
        propsRef.current.mouseClick?.(args);
    }, [propsRef]);
    const chartRef: RefObject<IChart | null> = useRef<IChart | null>(null);
    useImperativeHandle(ref, (): IStockChart => ({
        element: rootRef.current,
        export: output.exportComposition,
        print: output.printComposition
    }), [rootRef, output.exportComposition, output.printComposition]);
    const latestInteraction: RefObject<InteractionState> = useLatest(interaction);
    const latestDrawn: RefObject<DrawnWindow | null> = useLatest(chart.drawn);
    const onPointClick: (args: PointClickEvent) => void = useCallback((args: PointClickEvent): void => {
        propsRef.current.pointClick?.(args);
        // A merged (aggregated) point selects the first source bar it covers.
        if (args.seriesIndex === 0) { latestInteraction.current.selectPoint(sourceIndex(latestDrawn.current, args.pointIndex), 'Chart'); }
    }, [propsRef, latestInteraction, latestDrawn]);
    const zone: string = state.display.timeZone;
    const locale: string = config.locale;
    const spacing: number = chart.spacing;
    const drawingFormatter: Partial<DrawingFormatter> = useMemo((): Partial<DrawingFormatter> => ({
        date: (t: number): string => formatInZone(t, zone, locale, { year: 'numeric', month: 'short', day: 'numeric' }),
        dateTime: (t: number): string => formatInZone(t, zone, locale, pointFormat(spacing))
    }), [zone, locale, spacing]);
    const visibleRange: StockChartModel['range']['visibleRange'] = range.visibleRange;
    // The Data Table records are only built while the table is open (they cover every visible bar).
    const tableOpen: boolean = interaction.dataTableOpen;
    const records: DataTableRecord[] = useMemo((): DataTableRecord[] => (tableOpen ? dataTableRecords(rows, visibleRange) : []),
                                               [tableOpen, rows, visibleRange]);
    const tooltipContext: TooltipContext = useMemo<TooltipContext>(() => ({
        settings: config.tooltip,
        locale: config.locale,
        timeZone: state.display.timeZone,
        spacing: chart.spacing,
        scaleMode: chart.scaleMode,
        transform: chart.transform,
        seriesType: state.seriesType,
        xMapping: chart.xMapping,
        plot: plot.plotRect ? { x: plot.plotRect.x, y: plot.plotRect.y, width: plot.plotRect.width, height: plot.plotRect.height } : null,
        toPixelX: panes[0]?.scale.toPixelX ?? null,
        toPixelY: panes[0]?.scale.toPixelY ?? null,
        toTimeX: panes[0] ? (px: number): number => panes[0].scale.toValueX(px) : null,
        paneLayout: chart.paneLayout,
        series: config.series.map((s: typeof config.series[number]): { name: string; rows: FinancialRow[]; props: typeof s.props } => ({
            name: s.name, rows: s.rows, props: s.props
        })),
        indicators: state.indicators,
        indicatorLines: new Map<StockChartIndicatorType, IndicatorLine[]>(
            state.indicators.map((type: StockChartIndicatorType): [StockChartIndicatorType, IndicatorLine[]] => {
                const lines: IndicatorLine[] = [];
                chart.indicatorResults.forEach((item: IndicatorResult, itemType: StockChartIndicatorType): void => {
                    if (itemType !== type) { return; }
                    item.outputs.forEach((output: IndicatorResult['outputs'][number]): void => {
                        lines.push({ name: output.name, values: output.values });
                    });
                });
                return [type, lines];
            })
        ),
        raw: (seriesIndex: number, time: number): object | null => {
            const series: typeof config.series[number] | undefined = config.series.find(
                (_item: typeof config.series[number], index: number): boolean => index === seriesIndex);
            return series ? series.rawByTime.get(time) ?? null : null;
        },
        bull: config.themeStyle.bull,
        bear: config.themeStyle.bear,
        indicatorColors: resolvedIndicatorColors(state.indicators, indicatorSettings),
        priceFormat: config.legend.priceFormat,
        onTooltipRender: props.tooltipRender,
        onSharedTooltipRender: props.sharedTooltipRender
    }), [
        config.tooltip, config.locale, config.legend.priceFormat, config.series, config.themeStyle.bull, config.themeStyle.bear,
        state.display.timeZone,
        state.indicators, indicatorSettings, state.seriesType, chart.spacing, chart.scaleMode, chart.transform, chart.xMapping,
        chart.paneLayout, plot.plotRect, panes, props.tooltipRender, props.sharedTooltipRender
    ]);
    tooltipContextRef.current = tooltipContext;
    // Live data or layout changes under a resting pointer: keep the tooltip and the legend on the hovered bar, with its
    // current values.
    useEffect((): void => { hover.refresh(); }, [tooltipContext, hover.refresh]);
    const model: StockChartModel = {
        id, chartId, props, registration, config, tooltipStore, tooltipContext, range, state, chart, plot, formatters,
        drawing, panes,
        interaction, output, refs, chartRef, hoverStore: hover.hoverStore, rows, hasData: rows.length > 0,
        onChartMouseClick, onChartMouseMove, onChartMouseLeave: hover.onLeave, onPointClick, drawingFormatter, records
    };
    return model;
}
