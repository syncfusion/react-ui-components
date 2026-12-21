import type { JSX } from 'react';
import {
    ChartAxis, ChartAxisLabel, ChartAxisTitle, ChartCrosshairTooltip, ChartMajorGridLines, ChartMajorTickLines,
    ChartMinorGridLines, ChartMinorTickLines, ChartRow
} from '@syncfusion/react-charts';
import type { StockChartIndicatorType } from '../base/enum';
import type { AxisRange, ChartCustomization } from '../base/internal-interfaces';
import type { StockChartAxisType, StockChartStripLineProps } from '../base/interfaces';
import { clean } from '../hooks/state';
import { PANE_INDICATORS } from '../utils/helper';
import type { StockChartChartAreaProps } from './StockChartChartArea';
import { indicatorAxisName, renderStockChartStripLine } from './StockChartSeriesRenderer';

/**
 * Empty axis label (hidden axes).
 *
 * @returns {string} An empty label.
 */
function emptyLabel(): string {
    return '';
}

/**
 * Row index of every pane indicator axis. Packaged rows are indexed bottom-up: slot rows 0..n-1, price pane last.
 * Active panes take the slots right below the price pane (first indicator on top); inactive axes use the remaining
 * 0% slots.
 *
 * @param {StockChartIndicatorType[]} paneIndicators - Active pane indicators in order.
 * @returns {Map<StockChartIndicatorType, number>} Row per indicator axis.
 * @private
 */
export function paneRows(paneIndicators: StockChartIndicatorType[]): Map<StockChartIndicatorType, number> {
    const rows: Map<StockChartIndicatorType, number> = new Map<StockChartIndicatorType, number>();
    paneIndicators.forEach((type: StockChartIndicatorType, index: number): void => {
        rows.set(type, PANE_INDICATORS.length - 1 - index);
    });
    let free: number = 0;
    for (const type of PANE_INDICATORS) {
        if (!rows.has(type)) { rows.set(type, free++); }
    }
    return rows;
}

/**
 * Pane rows of the chart.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @param {string} gridColor - Grid line color.
 * @returns {JSX.Element[]} The rows.
 * @private
 */
export function renderRows(props: StockChartChartAreaProps, gridColor: string): JSX.Element[] {
    const active: Set<number> = new Set<number>(props.paneLayout.paneIndicators.map((_: string, index: number): number =>
        PANE_INDICATORS.length - 1 - index));
    return [
        ...PANE_INDICATORS.map((_: StockChartIndicatorType, row: number): JSX.Element => {
            const height: number = active.has(row) ? props.paneLayout.indicatorHeight : 0;
            return <ChartRow key={'slot' + row} height={height + '%'} border={{ width: height ? 1 : 0, color: gridColor }} />;
        }),
        <ChartRow key="main" height={Math.round(props.paneLayout.mainFraction * 100) + '%'} />
    ];
}

/**
 * Indicator pane axes. Inactive axes stay in a 0% row with empty labels: the packaged axis renderer fails when an axis
 * becomes visible after an incremental (zoom) redraw.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element[]} The axes.
 * @private
 */
export function renderPaneAxes(props: StockChartChartAreaProps): JSX.Element[] {
    const rows: Map<StockChartIndicatorType, number> = paneRows(props.paneLayout.paneIndicators);
    return PANE_INDICATORS.map((type: StockChartIndicatorType): JSX.Element => {
        const active: boolean = props.paneLayout.paneIndicators.indexOf(type) > -1;
        const range: AxisRange | undefined = active ? props.paneRanges.get(type) : undefined;
        return (
            <ChartAxis key={type} name={indicatorAxisName(type)} rowIndex={rows.get(type)}
                {...clean({
                    opposedPosition: props.yOpposed, rangePadding: range ? 'None' : undefined,
                    desiredIntervals: 2, lineStyle: { width: 0 },
                    minimum: range?.minimum, maximum: range?.maximum, interval: range?.interval
                })}>
                <ChartAxisLabel {...clean({
                    format: 'n2', edgeLabelPlacement: 'Hide', color: active ? undefined : 'transparent',
                    fontSize: active ? undefined : '0px', formatter: active ? undefined : emptyLabel
                })} />
            </ChartAxis>
        );
    });
}

/**
 * Secondary axes declared through chart children.
 *
 * @param {Object[]} axes - Resolved secondary axes.
 * @param {number} mainRowIndex - Row of the price pane (the default row of an additional axis).
 * @returns {JSX.Element[]} The axes.
 * @private
 */
export function renderConfiguredAxes(axes: ChartCustomization['axes'], mainRowIndex: number): JSX.Element[] {
    return axes.map((axis: import('../base/internal-interfaces').ResolvedAxis<StockChartAxisType>,
                     index: number): JSX.Element => {
        const settings: StockChartAxisType = axis.props;
        // Unset members are omitted (an explicit `undefined` row index made the packaged layout read a missing row and
        // crash). An additional value axis sits in the price pane unless a row is given.
        return (
            <ChartAxis key={settings.name || 'axis_' + index}
                {...clean({ name: settings.name, rowIndex: settings.rowIndex ?? mainRowIndex,
                    valueType: settings.valueType, intervalType: settings.intervalType, skeleton: settings.skeleton,
                    skeletonType: settings.skeletonType, minimum: settings.minimum ?? undefined,
                    maximum: settings.maximum ?? undefined,
                    interval: settings.interval, desiredIntervals: settings.desiredIntervals,
                    columnIndex: settings.columnIndex, span: settings.span, opposedPosition: settings.opposedPosition,
                    inverted: settings.inverted, visible: settings.visible })}>
                {axis.majorGridLines && <ChartMajorGridLines {...clean(axis.majorGridLines)} />}
                {axis.minorGridLines && <ChartMinorGridLines {...clean(axis.minorGridLines)} />}
                {axis.majorTickLines && <ChartMajorTickLines {...clean(axis.majorTickLines)} />}
                {axis.minorTickLines && <ChartMinorTickLines {...clean(axis.minorTickLines)} />}
                {axis.label ? <ChartAxisLabel {...clean(axis.label)} /> :
                    <ChartAxisLabel {...clean({ format: settings.labelFormat })} />}
                {axis.title && axis.title.visible !== false && <ChartAxisTitle {...clean(axis.title)} />}
                {axis.crosshairTooltip && <ChartCrosshairTooltip {...clean(axis.crosshairTooltip)} />}
                {axis.stripLines.map((line: StockChartStripLineProps, lineIndex: number): JSX.Element =>
                    renderStockChartStripLine(line, 'strip_' + lineIndex))}
            </ChartAxis>
        );
    });
}

/**
 * Whole-bar label interval of the index-based X axis: about one label per 120 pixels, rounded up to whole bars, so
 * every label sits on a bar instead of between bars.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {number} The interval in bars.
 * @private
 */
export function indexInterval(props: StockChartChartAreaProps): number {
    const span: number = props.xMaximum - props.xMinimum;
    const labels: number = Math.max(3, Math.round(props.width / 120));
    return isFinite(span) && span > 0 ? Math.max(1, Math.ceil(span / labels)) : 1;
}
