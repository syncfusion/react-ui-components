/**
 * Coordinate contract between the Stock Chart and the Drawing Tool: the price pane and the indicator panes with their
 * plot rectangles, scales, bars and indicator values.
 */
import type { DrawingBar, DrawingIndicatorValues, DrawingPane, DrawingRect, DrawingScale } from '../../drawing-tool';
import type { StockChartIndicatorType, StockChartScaleMode } from '../base/enum';
import type { AxisRange, FinancialRow, PaneLayout } from '../base/internal-interfaces';
import type { IndicatorOutput, IndicatorResult } from '../components/stock-chart-indicators/StockChartIndicatorMath';
import { getVisibleAxisRange, indicatorName, type PriceTransform, type XMapping } from '../utils/helper';

/**
 * Inputs of the pane geometry.
 *
 * @private
 */
export interface PaneInputs {
    plotRect: DrawingRect | null;
    paneLayout: PaneLayout;
    xMapping: XMapping | null;
    zoom: { zoomFactor: number; zoomPosition: number };
    yRange: AxisRange | null;
    scaleMode: StockChartScaleMode;
    transform: PriceTransform;
    inverted: boolean;
    rtl: boolean;
    rows: FinancialRow[];
    indicatorResults: Map<StockChartIndicatorType, IndicatorResult>;
    paneRanges: Map<StockChartIndicatorType, AxisRange>;
}

/**
 * Id of the drawing pane of an indicator.
 *
 * @private
 */
export const INDICATOR_PANE_PREFIX: string = 'indicator_';

/**
 * Plot rectangles of the price pane and of the indicator panes (top to bottom).
 *
 * @param {*} plot - Plot area of all rows.
 * @param {*} layout - Pane layout.
 * @returns {*}[] }} The rectangles.
 * @private
 */
export function paneRects(plot: DrawingRect, layout: PaneLayout): { main: DrawingRect; panes: { type: StockChartIndicatorType;
    rect: DrawingRect }[] } {
    const main: DrawingRect = { x: plot.x, y: plot.y, width: plot.width, height: plot.height * layout.mainFraction };
    let top: number = main.y + main.height;
    const panes: { type: StockChartIndicatorType; rect: DrawingRect }[] = layout.paneIndicators.map((type: string):
    { type: StockChartIndicatorType; rect: DrawingRect } => {
        const height: number = plot.height * layout.indicatorHeight / 100;
        const rect: DrawingRect = { x: plot.x, y: top, width: plot.width, height };
        top += height;
        return { type: type as StockChartIndicatorType, rect };
    });
    return { main, panes };
}

/**
 * Horizontal conversions of a pane.
 *
 * @param {DrawingRect} pane - Pane rectangle.
 * @param {PaneInputs} p - Inputs.
 * @param {XMapping} mapping - X mapping.
 * @returns {Pick<DrawingScale, 'toPixelX' | 'toValueX'>} The conversions.
 */
function xScale(pane: DrawingRect, p: PaneInputs, mapping: XMapping): Pick<DrawingScale, 'toPixelX' | 'toValueX'> {
    const visible: { min: number; max: number } = getVisibleAxisRange(mapping, p.zoom.zoomFactor, p.zoom.zoomPosition);
    const span: number = visible.max - visible.min || 1;
    return {
        toPixelX: (time: number): number => {
            const f: number = (mapping.toAxis(time) - visible.min) / span;
            return pane.x + (p.rtl ? 1 - f : f) * pane.width;
        },
        toValueX: (px: number): number => {
            const f: number = (px - pane.x) / pane.width;
            return mapping.toTime(visible.min + (p.rtl ? 1 - f : f) * span);
        }
    };
}

/**
 * Linear vertical conversions between `min` and `max` axis values.
 *
 * @param {*} pane - Pane rectangle.
 * @param {*} min - Axis minimum.
 * @param {*} max - Axis maximum.
 * @param {*} inverted - Inverted axis.
 * @param {*} toAxis - Value to axis units.
 * @param {*} fromAxis - Axis units to value.
 * @returns {*} The conversions.
 */
function yScale(pane: DrawingRect, min: number, max: number, inverted: boolean, toAxis: (value: number) => number,
                fromAxis: (axis: number) => number): Pick<DrawingScale, 'toPixelY' | 'toValueY'> {
    const span: number = max - min || 1;
    return {
        toPixelY: (value: number): number => {
            const f: number = (toAxis(value) - min) / span;
            return inverted ? pane.y + f * pane.height : pane.y + (1 - f) * pane.height;
        },
        toValueY: (px: number): number => fromAxis(min + (inverted ? (px - pane.y) / pane.height : 1 - (px - pane.y) / pane.height) * span)
    };
}

/**
 * Indicator outputs keyed by bar time.
 *
 * @param {*} result - Indicator result.
 * @param {*} rows - Bars.
 * @param {*} convert - Converts output values (axis units of the price pane to prices).
 * @returns {*} The values.
 */
function indicatorValues(result: IndicatorResult, rows: FinancialRow[], convert: (value: number) => number): DrawingIndicatorValues[] {
    return result.outputs.map((out: IndicatorOutput): DrawingIndicatorValues => {
        const values: Map<number, number> = new Map<number, number>();
        out.values.forEach((v: number | null, i: number): void => {
            const row: FinancialRow | undefined = rows.slice(i, i + 1)[0];
            if (v !== null && row) { values.set(row.x, convert(v)); }
        });
        return { name: indicatorName(result.type) + (result.outputs.length > 1 ? ' ' + out.name : ''), values };
    });
}

/**
 * Drawing panes of the chart: the price pane (`main`) and one pane per indicator pane (`indicator_<Type>`).
 *
 * @param {PaneInputs} p - Inputs.
 * @returns {DrawingPane[]} The panes (empty until the chart is measured).
 * @private
 */
export function createDrawingPanes(p: PaneInputs): DrawingPane[] {
    const mapping: XMapping | null = p.xMapping;
    if (!p.plotRect || !mapping || !p.yRange || p.plotRect.width <= 0 || p.plotRect.height <= 0) {
        return [];
    }
    const rects: { main: DrawingRect; panes: { type: StockChartIndicatorType; rect: DrawingRect }[] } = paneRects(p.plotRect, p.paneLayout);
    const log: boolean = p.scaleMode === 'Logarithmic';
    const yMin: number = log ? Math.log10(p.yRange.minimum) : p.yRange.minimum;
    const yMax: number = log ? Math.log10(p.yRange.maximum) : p.yRange.maximum;
    const toAxis: (price: number) => number = (price: number): number => (log ? Math.log10(price) : p.transform.toAxis(price));
    const fromAxis: (value: number) => number = (value: number): number => (log ? Math.pow(10, value) : p.transform.toPrice(value));
    // Source rows are read-only here: no per-render copy of every bar (1M bars would allocate ~200 MB per layout).
    const bars: DrawingBar[] = p.rows;
    const overlays: DrawingIndicatorValues[] = Array.from(p.indicatorResults.values()).filter((r: IndicatorResult): boolean =>
        r.type === 'Sma' || r.type === 'Ema' || r.type === 'Tma' || r.type === 'BollingerBands')
        .flatMap((r: IndicatorResult): DrawingIndicatorValues[] =>
            indicatorValues(r, p.rows, (v: number): number => p.transform.toPrice(v)));
    const main: DrawingPane = { id: 'main', bars, indicators: overlays, scale: { plot: rects.main, ...xScale(rects.main, p, mapping),
        ...yScale(rects.main, yMin, yMax, p.inverted, toAxis, fromAxis) } };
    const identity: (v: number) => number = (v: number): number => v;
    return [main, ...rects.panes.flatMap((pane: { type: StockChartIndicatorType; rect: DrawingRect }): DrawingPane[] => {
        const range: AxisRange | undefined = p.paneRanges.get(pane.type);
        const result: IndicatorResult | undefined = p.indicatorResults.get(pane.type);
        if (!range || !result || pane.rect.height <= 0) { return []; }
        return [{ id: INDICATOR_PANE_PREFIX + pane.type, bars: [], indicators: indicatorValues(result, p.rows, identity),
            scale: { plot: pane.rect, ...xScale(pane.rect, p, mapping), ...yScale(pane.rect, range.minimum, range.maximum, false,
                                                                                  identity, identity) } }];
    })];
}
