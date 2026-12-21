/**
 * Pure React Stock Chart. The root is the single owner of the committed application state (visible range, series
 * type, trendline, indicators, scale, display options, drawings, selection and legend state) and coordinates the
 * packaged Cartesian Chart, the local Period Selector, the packaged Range Navigator and Grid, the Drawing Tool, the
 * legend and the toolbars.
 */
import { JSX, useMemo, type KeyboardEvent } from 'react';
import { RangeNavigator, RangeNavigatorSeries, RangeNavigatorSeriesCollection, type RangeNavigatorSeriesProps } from '@syncfusion/react-rangenavigator';
import {
    DrawingTool, DrawingToolbar, ALL_DRAWING_TOOLS, type StockChartDrawing, type StockChartDrawingEvent,
    type DrawingRect, type DrawingToolType
} from '../../drawing-tool';
import { ROOT_DEFAULTS } from '../base/default-properties';
import { filterDrawingTools, filterTopToolbarTools, formatInZone, pointFormat, valueAt } from '../utils/helper';
import type { StockChartProps } from '../base/interfaces';
import type { StockChartExportType } from '../base/enum';
import type { FinancialRow } from '../base/internal-interfaces';
import { StockChartDataTable } from '../data-table/StockChartDataTable';
import { paneRects } from '../hooks/drawing-panes';
import { yLabelFormat } from '../hooks/useFormatters';
import type { StockChartModel } from '../hooks/useStockChart';
import type { ResolvedSeries } from '../hooks/useStockChartConfig';
import type { LegendInputs } from '../components/stock-chart-legend/StockChartLegendModel';
import { StockChartLegend, type LegendPane } from '../components/stock-chart-legend/StockChartLegend';
import { RegistrationContext } from '../layout/StockChartProvider';
import { StockChartLayout } from '../layout/StockChartLayout';
import { StockChartChartArea } from '../renderer/StockChartChartArea';
import { StockChartEventMarkers } from '../renderer/StockChartEventMarkers';
import { StockChartTooltipRenderer } from '../components/stock-chart-tooltip/StockChartTooltip';
import { StockChartTopToolbar } from '../toolbar/StockChartTopToolbar';
import { chartZoomPosition } from '../hooks/useVisibleRange';
import { resolvedIndicatorColors, INDICATOR_COLORS } from '../utils/theme';
import { clean } from '../hooks/state';

/**
 * Top toolbar.
 *
 * @param {StockChartModel} m - Model.
 * @returns {JSX.Element | null} The toolbar.
 */
function renderTopToolbar(m: StockChartModel): JSX.Element | null {
    const t: StockChartModel['config']['toolbar'] = m.config.toolbar;
    if (!t.enable) { return null; }
    const full: { start: number; end: number } | null = m.range.fullRange;
    const visible: { start: number; end: number } | null = m.range.visibleRange;
    const configuredTools: string[] | undefined = filterTopToolbarTools(
        t.tools as string[] | undefined,
        ['DataTable', 'PeriodSelector', 'DateRangePicker', 'SeriesType', 'Trendline', 'Indicators', 'Export', 'Print']);
    const renderedTools: Set<string> = new Set(configuredTools ??
        ['DataTable', 'PeriodSelector', 'DateRangePicker', 'SeriesType', 'Trendline', 'Indicators', 'Export', 'Print']);
    return (
        <StockChartTopToolbar id={m.id} enableRtl={m.config.enableRtl} locale={m.config.locale}
            showDataTable={renderedTools.has('DataTable') && m.config.dataTable.enable} dataTableOpen={m.interaction.dataTableOpen}
            onDataTable={(): void => { if (m.interaction.dataTableOpen) { m.interaction.closeDataTable(); } else {
                m.interaction.openDataTable(); } }}
            showPeriodSelector={renderedTools.has('PeriodSelector') && t.enablePeriodSelector} showDateRangePicker={renderedTools.has('DateRangePicker') && t.enableDateRangePicker} dateFormat={t.dateFormat}
            overflowMode={t.overflowMode} minimum={full ? full.start : null} maximum={full ? full.end : null}
            start={visible ? visible.start : null} end={visible ? visible.end : null} periods={m.range.selectorPeriods}
            onPeriodChange={m.range.onPeriodChange} showSeriesType={renderedTools.has('SeriesType') && t.enableSeriesTypeSelector} seriesTypes={t.seriesTypes}
            seriesType={m.state.seriesType} onSeriesTypeChange={m.state.changeSeriesType} showTrendline={renderedTools.has('Trendline') && t.enableTrendlineSelector}
            trendlineTypes={t.trendlineTypes} trendlineType={m.state.trendlineType} onTrendlineChange={m.state.changeTrendline}
            showIndicators={renderedTools.has('Indicators') && t.enableIndicatorSelector} indicatorTypes={t.indicatorTypes} indicators={m.state.indicators}
            onIndicatorToggle={m.state.toggleIndicator} onClearIndicators={m.state.clearIndicators} showExport={renderedTools.has('Export') && t.enableExport}
            exportTypes={t.exportTypes} onExport={(type: StockChartExportType): void =>
                m.output.exportComposition(type, 'StockChart')} showPrint={renderedTools.has('Print') && t.enablePrint} onPrint={m.output.printComposition}
            hasData={m.hasData} />
    );
}

/**
 * Chart area (or the empty state).
 *
 * @param {StockChartModel} m - Model.
 * @returns {JSX.Element} The chart.
 */
function renderChart(m: StockChartModel): JSX.Element {
    const size: { width: number; height: number } | null = m.plot.chartSize;
    const mapping: StockChartModel['chart']['xMapping'] = m.chart.xMapping;
    if (!m.hasData || !size || size.width <= 0 || size.height <= 0 || !mapping) {
        return <div className="sf-stock-chart-empty" role="status">{m.hasData ? '' : 'No data to display'}</div>;
    }
    const zoom: { zoomFactor: number; zoomPosition: number } = m.chart.zoom;
    const zoomPosition: number = m.config.enableRtl ? chartZoomPosition(zoom.zoomFactor, zoom.zoomPosition) : zoom.zoomPosition;
    const axisSpan: number = mapping.axisMax - mapping.axisMin;
    const xMinimum: number = mapping.axisMin + zoom.zoomPosition * axisSpan;
    const xMaximum: number = xMinimum + zoom.zoomFactor * axisSpan;
    const yOpposed: boolean = m.config.primaryYAxis.opposedPosition ?? true;
    return (
        <StockChartChartArea chartInstance={m.chartRef} id={m.chartId} width={size.width} height={size.height}
            theme={m.props.theme} themeStyle={m.config.themeStyle}
            background={m.props.background}
            backgroundImage={m.props.backgroundImage} border={m.props.border} margin={m.props.margin}
            accessibility={m.props.accessibility} focusOutline={m.props.focusOutline} xMode={mapping.mode}
            xMinimum={xMinimum} xMaximum={xMaximum} xAxisMinimum={mapping.axisMin} xAxisMaximum={mapping.axisMax}
            xZoomFactor={zoom.zoomFactor} xZoomPosition={zoomPosition}
            xLabelSignature={m.state.display.timeZone + '|' + m.config.locale} xLabelFormatter={m.formatters.xLabelFormatter}
            crosshairFormatter={m.formatters.crosshairFormatter}  yRange={m.chart.yRange}
            yLogarithmic={m.chart.scaleMode === 'Logarithmic'} yInverted={m.state.scale.invertScale}
            yLabelFormat={yLabelFormat(m.chart.scaleMode)}
            yLabelFormatter={m.formatters.yLabelFormatter}
            yOpposed={yOpposed} primaryXAxis={m.config.primaryXAxis}
            primaryYAxis={{ ...m.config.primaryYAxis, opposedPosition: yOpposed }} customization={m.config.customization}
            series={m.chart.chartSeries} indicatorSource={m.chart.indicatorSource} xField={m.chart.xField}
            navigatorInteracting={m.range.navigatorInteracting}
            trendlineType={m.state.trendlineType} indicators={m.state.indicators} hiddenIndicators={m.interaction.hiddenIndicators}
            paneRanges={m.chart.paneRanges} paneLayout={m.chart.paneLayout} sessionTimes={m.chart.sessionTimes}
            onZoomStart={m.props.zooming} onZoomEnd={m.range.onZoomEnd} onMouseMove={m.onChartMouseMove} onClick={m.onChartMouseClick}
            onMouseLeave={m.onChartMouseLeave} onPointClick={m.onPointClick} />
    );
}

/**
 * Legend inputs.
 *
 * @param {StockChartModel} m - Model.
 * @returns {LegendInputs} The inputs.
 */
function legendInputs(m: StockChartModel): LegendInputs {
    return {
        rows: m.rows, indicators: m.state.indicators, results: m.chart.indicatorResults,
        colors: resolvedIndicatorColors(m.state.indicators, m.config.customization.indicators),
        hiddenIndicators: m.interaction.hiddenIndicators, visibleStart: m.range.visibleRange ? m.range.visibleRange.start : 0,
        lastVisibleIndex: m.chart.visibleIndex[1],
        comparisons: m.config.series.slice(1).map((s: ResolvedSeries, i: number): LegendInputs['comparisons'][number] => ({
            name: s.name, color: s.props.fill || INDICATOR_COLORS[(i + 5) % INDICATOR_COLORS.length] as string, rows: s.rows,
            hidden: m.interaction.hiddenSeries.indexOf(s.name) > -1 }))
    };
}

/**
 * Drawing overlay, legend and selected bar marker.
 *
 * @param {StockChartModel} m - Model.
 * @returns {JSX.Element} The overlay.
 */
function renderOverlay(m: StockChartModel): JSX.Element {
    const d: StockChartModel['drawing'] = m.drawing;
    const s: StockChartModel['config']['drawing'] = m.config.drawing;
    const plotRect: DrawingRect | null = m.plot.plotRect;
    const rects: { main: DrawingRect; panes: LegendPane[] } | null = plotRect ? paneRects(plotRect, m.chart.paneLayout) :
        null;
    const selected: FinancialRow | undefined = m.interaction.selectedIndex === null ? undefined : m.rows[m.interaction.selectedIndex];
    const main: StockChartModel['panes'][number] | undefined = m.panes[0];
    const marker: number | null = selected && main ? main.scale.toPixelX(selected.x) : null;
    const forward: (args: StockChartDrawingEvent) => void = d.handleEvent;
    return (
        <>
            {plotRect && rects && marker !== null && marker >= rects.main.x && marker <= rects.main.x + rects.main.width ? (
                <div className="sf-stock-chart-selection-marker" aria-hidden="true" style={{ left: marker, top: rects.main.y,
                    height: plotRect.height }} />
            ) : null}
            {rects && m.hasData ? <StockChartLegend id={m.id + '_legend'} settings={m.config.legend} inputs={legendInputs(m)}
                hoverStore={m.hoverStore} pinnedTime={m.interaction.pinnedTime} selectedTime={selected ? selected.x : null}
                seriesName={(m.props.symbol ? m.props.symbol + ' · ' : '') + (m.config.series[0] as ResolvedSeries).name}
                mainPane={rects.main} panes={rects.panes} locale={m.config.locale} timeZone={m.state.display.timeZone}
                dateFormat={m.config.legend.dateFormat ?? pointFormat(m.chart.spacing)} announcement={m.interaction.announcement}
                onToggleIndicator={m.interaction.toggleIndicator} onToggleComparison={m.interaction.toggleSeries}
                onPin={(time: number | null): void => { m.interaction.pinLegend(time); }} /> : null}
            {s.enable ? (
                <DrawingTool ref={m.refs.drawing} id={m.id + '_drawing'} drawings={d.drawings} activeTool={d.activeTool}
                    selectedIds={d.selectedIds} panes={m.hasData ? m.panes : []} colors={m.config.themeStyle.drawing}
                    snap={{ magnet: d.magnet, target: s.snapTarget, toIndicators: s.snapToIndicators, toTime: s.snapToTime,
                        threshold: s.snapThreshold }} stayInDrawingMode={d.stayInDrawingMode} templates={d.templates}
                    allowSelection={s.allowSelection} allowEditing={s.allowEditing} allowDelete={s.allowDelete}
                    enableRtl={m.config.enableRtl} locale={m.config.locale} canUndo={d.canUndo} canRedo={d.canRedo}
                    managerOpen={d.managerOpen} formatter={m.drawingFormatter} onDrawingStart={forward} onDrawingChange={forward}
                    onDrawingComplete={forward} onDrawingSelect={forward} onDrawingRemove={forward} onActiveToolChange={d.setActiveTool}
                    onTemplatesChange={d.setTemplates} onUndo={d.undo} onRedo={d.redo} onManagerOpenChange={d.setManagerOpen}
                    onPan={(delta: number): void => panBy(m, delta)} />
            ) : null}
            {m.props.stockEvents?.length ? <StockChartEventMarkers events={m.props.stockEvents}
                series={m.config.series.map((series: typeof m.config.series[number]):
                { rows: FinancialRow[]; visible: boolean } => ({
                    rows: series.rows,
                    visible: series.props.visible !== false && !m.interaction.hiddenSeries.includes(series.name)
                }))} panes={m.panes} textColor={m.config.themeStyle.onSurface}
                fontFamily={m.config.themeStyle.fontFamily} /> : null}
            {m.config.tooltip.enable && m.plot.plotRect && m.plot.chartSize ? (
                <StockChartTooltipRenderer id={m.id + '_tooltip'} store={m.tooltipStore} settings={m.config.tooltip}
                    themeStyle={m.config.themeStyle} theme={m.config.theme} enableRtl={m.config.enableRtl}
                    plot={{ x: m.plot.plotRect.x, y: m.plot.plotRect.y, width: m.plot.plotRect.width, height: m.plot.plotRect.height }}
                    size={{ width: m.plot.chartSize.width, height: m.plot.chartSize.height }}
                    container={m.refs.container.current} suspended={false} />
            ) : null}
        </>
    );
}

/**
 * Pans the visible range by a pixel offset (Pan tool).
 *
 * @param {StockChartModel} m - Model.
 * @param {number} deltaPixels - Horizontal offset in pixels.
 * @returns {void}
 */
function panBy(m: StockChartModel, deltaPixels: number): void {
    const pane: StockChartModel['panes'][number] | undefined = m.panes[0];
    const range: { start: number; end: number } | null = m.range.visibleRange;
    if (!pane || !range || !deltaPixels) { return; }
    const shift: number = pane.scale.toValueX(pane.scale.plot.x) - pane.scale.toValueX(pane.scale.plot.x + deltaPixels);
    m.range.commitRange({ start: range.start + shift, end: range.end + shift }, 'Chart', undefined, true);
}

/**
 * Drawing palette.
 *
 * @param {StockChartModel} m - Model.
 * @returns {JSX.Element | null} The palette.
 */
function renderDrawingToolbar(m: StockChartModel): JSX.Element | null {
    const d: StockChartModel['drawing'] = m.drawing;
    if (!m.config.drawing.enable) { return null; }
    const ids: string[] = d.selectedIds;
    const configuredTools: string[] | undefined = filterDrawingTools(
        m.config.drawing.tools as string[] | undefined, ALL_DRAWING_TOOLS as string[]);
    const tools: DrawingToolType[] = (configuredTools ?? ALL_DRAWING_TOOLS) as DrawingToolType[];
    return (
        <DrawingToolbar id={m.id + '_drawingtoolbar'} tools={tools} activeTool={d.activeTool} hasSelection={ids.length > 0}
            hasDrawings={d.drawings.length > 0} allowDelete={m.config.drawing.allowDelete} magnet={d.magnet}
            stayInDrawingMode={d.stayInDrawingMode}
            allLocked={d.drawings.length > 0 && d.drawings.every((x: StockChartDrawing): boolean => x.locked)}
            allHidden={d.drawings.length > 0 && d.drawings.every((x: StockChartDrawing): boolean => !x.visible)} managerOpen={d.managerOpen}
            enableRtl={m.config.enableRtl} onToolChange={(tool: DrawingToolType): void => d.setActiveTool(tool)}
            onMagnetChange={d.setMagnet} onStayInDrawingModeChange={d.setStayInDrawingMode} onManagerToggle={d.setManagerOpen}
            onLockAll={(locked: boolean): void => {
                d.propose('drawingChange', 'Lock', d.drawings.map((x: StockChartDrawing): StockChartDrawing => ({ ...x, locked })), d.drawings);
            }}
            onHideAll={(hidden: boolean): void => {
                d.propose('drawingChange', 'Visibility', d.drawings.map((x: StockChartDrawing): StockChartDrawing => ({ ...x, visible: !hidden })), d.drawings);
            }}
            canUndo={d.canUndo} canRedo={d.canRedo} onUndo={d.undo} onRedo={d.redo}
            onClearAll={(): void => { d.propose('drawingRemove', 'Clear', [], d.drawings); }} />
    );
}

/** Most points handed to the Range Navigator overview (about two per pixel of a wide navigator). */
const NAVIGATOR_POINTS: number = 4096;

/**
 * Overview points of the Range Navigator. Up to NAVIGATOR_POINTS bars are passed as they are; larger data is reduced to the
 * close of every `step`-th bar plus the last bar, which keeps the overview shape at navigator resolution without handing
 * hundreds of thousands of points (and Date objects) to the navigator.
 *
 * @param {FinancialRow[]} rows - Source bars.
 * @returns {Array<{x: Date, y: number}>} The overview points.
 * @private
 */
export function navigatorPoints(rows: FinancialRow[]): { x: Date; y: number }[] {
    const step: number = Math.max(1, Math.ceil(rows.length / NAVIGATOR_POINTS));
    const points: { x: Date; y: number }[] = [];
    for (let i: number = 0; i < rows.length; i += step) {
        const row: FinancialRow = valueAt(rows, i);
        points.push({ x: new Date(row.x), y: row.close });
    }
    const last: FinancialRow | undefined = rows[rows.length - 1];
    if (last && (rows.length - 1) % step !== 0) { points.push({ x: new Date(last.x), y: last.close }); }
    return points;
}

/**
 * Range Navigator options set through `StockChartRangeNavigatorSettings` (snapping, range selector, tooltip and style).
 * Only the options that are set are passed, so the navigator keeps its own defaults for the others.
 *
 * @param {object} n - Navigator settings.
 * @returns {object} Properties for the Range Navigator.
 * @private
 */
export function navigatorOptions(n: StockChartModel['config']['navigator']): object {
    const style: StockChartModel['config']['navigator']['navigatorStyleSettings'] = n.navigatorStyleSettings;
    const thumb: object = style ? clean({ fill: style.thumbColor, width: style.thumbWidth, border: style.thumbBorder }) : {};
    return clean({
        allowSnapping: n.allowSnapping,
        disableRangeSelector: n.disableRangeSelector,
        tooltip: n.tooltip ? { ...n.tooltip } : undefined,
        navigatorStyleSettings: style ? clean({
            selectedRegionColor: style.selectedRegionColor, unselectedRegionColor: style.unselectedRegionColor,
            thumb: Object.keys(thumb).length ? thumb : undefined
        }) : undefined
    });
}

/**
 * Range Navigator.
 *
 * @param {StockChartModel} m - Model.
 * @param {RangeNavigatorSeriesProps[]} series - Navigator series.
 * @returns {JSX.Element | null} The navigator.
 */
function renderNavigator(m: StockChartModel, series: RangeNavigatorSeriesProps[]): JSX.Element | null {
    const n: StockChartModel['config']['navigator'] = m.config.navigator;
    const full: { start: number; end: number } | null = m.range.fullRange;
    const visible: { start: number; end: number } | null = m.range.visibleRange;
    if (!n.enable || !m.hasData || !full) { return null; }
    const value: (Date | number)[] | undefined = visible ? (m.range.navigatorResync ? [visible.start, visible.end] :
        [new Date(visible.start), new Date(visible.end)]) : undefined;
    return (
        <RangeNavigator ref={m.refs.navigator} id={m.id + '_rangenavigator'} width="100%" height={(parseFloat(n.height) || 90) + 'px'}
            valueType="DateTime" minimum={new Date(full.start)} maximum={new Date(full.end)} value={value}
            changed={m.range.onNavigatorChanged} theme={m.config.theme} locale={m.config.locale}
            background={m.config.background} enableDeferredUpdate={n.enableDeferredUpdate} {...navigatorOptions(n)}>
            <RangeNavigatorSeriesCollection>
                {series.map((s: RangeNavigatorSeriesProps, i: number): JSX.Element => (
                    <RangeNavigatorSeries key={i} {...s} />
                ))}
            </RangeNavigatorSeriesCollection>
        </RangeNavigator>
    );
}



/**
 * Data Table dialog.
 *
 * @param {StockChartModel} m - Model.
 * @returns {JSX.Element | null} The dialog.
 */
function renderDialogs(m: StockChartModel): JSX.Element | null {
    if (!m.interaction.dataTableOpen) { return null; }
    const intraday: boolean = m.chart.spacing < 86400000;
    const zone: string = m.state.display.timeZone;
    const close: () => void = (): void => {
        if (m.interaction.closeDataTable()) { document.getElementById(m.id + '_datatable')?.focus(); }
    };
    return (
        <StockChartDataTable id={m.id + '_datatable_dialog'} title={(m.props.symbol ? m.props.symbol + ' · ' : '') +
            m.config.dataTable.title} records={m.records} settings={m.config.dataTable}
        datePattern={intraday ? 'MMM d, y HH:mm' : 'MMM d, y'} selectedIndex={m.interaction.selectedIndex} locale={m.config.locale}
        enableRtl={m.config.enableRtl}
        formatDate={(t: number): string => formatInZone(t, zone, m.config.locale, pointFormat(m.chart.spacing))}
        onSelect={(index: number | null): void => { m.interaction.selectPoint(index, 'DataTable'); }} onClose={close} />
    );
}

/**
 * Keyboard bar selection on the chart: arrows move the selection, Home / End jump to the first / last visible bar,
 * `P` pins the legend and Escape clears the selection.
 *
 * @param {KeyboardEvent<HTMLDivElement>} e - Event.
 * @param {StockChartModel} m - Model.
 * @returns {void}
 */
function onChartKeyDown(e: KeyboardEvent<HTMLDivElement>, m: StockChartModel): void {
    const target: Element | null = e.target instanceof Element ? e.target : null;
    if (!target || !target.closest('.sf-stock-chart-chart-host') || e.altKey || e.ctrlKey || e.metaKey) { return; }
    const [first, last] = m.chart.visibleIndex;
    const current: number | null = m.interaction.selectedIndex;
    const steps: Map<string, number> = new Map<string, number>([['ArrowLeft', current === null ? last : current - 1],
        ['ArrowRight', current === null ? last : current + 1], ['Home', first], ['End', last]]);
    const next: number | undefined = steps.get(e.key);
    if (next !== undefined && last >= first) {
        e.preventDefault();
        const index: number = Math.min(Math.max(next, first), last);
        if (m.interaction.selectPoint(index, 'Keyboard')) {
            const row: FinancialRow = m.rows.slice(index, index + 1)[0] as FinancialRow;
            m.interaction.announce(formatInZone(row.x, m.state.display.timeZone, m.config.locale, pointFormat(m.chart.spacing)) +
                ': open ' + row.open + ', high ' + row.high + ', low ' + row.low + ', close ' + row.close);
        }
    } else if (e.key === 'Escape' && current !== null) {
        m.interaction.selectPoint(null, 'Keyboard');
    } else if ((e.key === 'p' || e.key === 'P') && current !== null) {
        m.interaction.pinLegend(m.interaction.pinnedTime === null ? (m.rows.slice(current, current + 1)[0] as FinancialRow).x : null);
    }
}

/**
 * Props for the internal Stock Chart view.
 *
 * @private
 */
interface StockChartViewProps {
    props: StockChartProps;
    model: StockChartModel;
}

/**
 * Renders the Stock Chart composition.
 *
 * @param {StockChartViewProps} props - View properties.
 * @returns {JSX.Element} The Stock Chart.
 * @private
 */
export function StockChartView({ props, model: m }: StockChartViewProps): JSX.Element {
    const n: StockChartModel['config']['navigator'] = m.config.navigator;
    const navigatorSeries: RangeNavigatorSeriesProps[] = useMemo((): RangeNavigatorSeriesProps[] => [{
        dataSource: navigatorPoints(m.rows), xName: 'x', yName: 'y', type: n.seriesType,
        animation: n.animation ?? { enable: true }
    }], [m.rows, n.animation, n.seriesType]);
    return (
        <RegistrationContext.Provider value={m.registration}>
            {props.children}
            <StockChartLayout ref={m.refs.root} id={m.id}
                width={props.width ?? ROOT_DEFAULTS.width} height={props.height ?? ROOT_DEFAULTS.height}
                background={m.config.background} themeStyle={m.config.themeStyle} enableRtl={m.config.enableRtl}
                locale={m.config.locale} topToolbar={renderTopToolbar(m)} drawingToolbar={renderDrawingToolbar(m)}
                chart={renderChart(m)} overlay={renderOverlay(m)} navigator={renderNavigator(m, navigatorSeries)}
                navigatorHeight={parseFloat(n.height) || 90} dialogs={renderDialogs(m)}
                onChartContainer={m.plot.setContainer} onChartContainerResize={m.plot.onContainerResize}
                onRootResize={m.plot.onRootResize} onChartKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => onChartKeyDown(e, m)} />
        </RegistrationContext.Provider>
    );
}
