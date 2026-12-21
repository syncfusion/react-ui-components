/**
 * Values shown by the legend for a bar: OHLC, volume, change, indicator outputs and comparison series.
 */
import type { StockChartIndicatorType } from '../../base/enum';
import type { FinancialRow } from '../../base/internal-interfaces';
import type { StockChartLegendComparison, StockChartLegendData, StockChartLegendIndicator } from '../../base/interfaces';
import {
    computeIndicator, resolveIndicatorParameters, type IndicatorOutput, type IndicatorParameters, type IndicatorResult
} from '../stock-chart-indicators/StockChartIndicatorMath';
import { indicatorName } from '../../utils/helper';

/**
 * A comparison series of the legend.
 *
 * @private
 */
export interface LegendSeries {
    name: string;
    color: string;
    rows: FinancialRow[];
    hidden: boolean;
}

/**
 * Inputs of the legend model.
 *
 * @private
 */
export interface LegendInputs {
    rows: FinancialRow[];
    indicators: StockChartIndicatorType[];
    results: Map<StockChartIndicatorType, IndicatorResult>;
    colors: Map<StockChartIndicatorType, string>;
    hiddenIndicators: StockChartIndicatorType[];
    comparisons: LegendSeries[];
    /** First visible time (base of the comparison change). */
    visibleStart: number;
    /** Last visible bar index (fallback when no bar is hovered or pinned). */
    lastVisibleIndex: number;
}

/**
 * Index of the bar at or before a time.
 *
 * @param {FinancialRow[]} rows - Sorted bars.
 * @param {number} time - Time.
 * @returns {number} The index, or -1 when the time is before the first bar.
 * @private
 */
export function barIndexAt(rows: FinancialRow[], time: number): number {
    let lo: number = 0;
    let hi: number = rows.length - 1;
    let found: number = -1;
    while (lo <= hi) {
        const mid: number = (lo + hi) >> 1;
        if ((rows.slice(mid, mid + 1)[0] as FinancialRow).x <= time) {
            found = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return found;
}

/**
 * Indicator outputs over the source bars, with the declared parameters of each indicator.
 *
 * @param {StockChartIndicatorType[]} indicators - Active indicators.
 * @param {FinancialRow[]} rows - Source bars (prices).
 * @param {Map<StockChartIndicatorType, IndicatorParameters>} [parameters] - Parameters per indicator (defaults when missing).
 * @returns {Map<StockChartIndicatorType, IndicatorResult>} Result per indicator.
 * @private
 */
export function computeIndicators(indicators: StockChartIndicatorType[], rows: FinancialRow[],
                                  parameters?: Map<StockChartIndicatorType, IndicatorParameters>): IndicatorResults {
    const results: IndicatorResults = new Map<StockChartIndicatorType, IndicatorResult>();
    indicators.forEach((type: StockChartIndicatorType): void => {
        results.set(type, computeIndicator(type, rows, parameters?.get(type) ?? resolveIndicatorParameters(type)));
    });
    return results;
}

/** Indicator results by type. */
type IndicatorResults = Map<StockChartIndicatorType, IndicatorResult>;

/**
 * Legend entry of an indicator at a bar.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @param {LegendInputs} inputs - Inputs.
 * @param {number} index - Bar index.
 * @returns {StockChartLegendIndicator} The entry.
 */
function indicatorEntry(type: StockChartIndicatorType, inputs: LegendInputs, index: number): StockChartLegendIndicator {
    const result: IndicatorResult | undefined = inputs.results.get(type);
    return {
        type, name: indicatorName(type), parameters: result ? result.parameters : '',
        pane: type === 'Sma' || type === 'Ema' || type === 'Tma' || type === 'BollingerBands' ? 'Price' : 'Separate',
        color: inputs.colors.get(type) ?? '#888888', visible: inputs.hiddenIndicators.indexOf(type) < 0,
        values: (result ? result.outputs : []).map((out: IndicatorOutput): { name: string; value: number | null } =>
            ({ name: out.name, value: index >= 0 ? out.values.slice(index, index + 1)[0] ?? null : null }))
    };
}

/**
 * Legend entry of a comparison series at a time.
 *
 * @param {LegendSeries} series - Series.
 * @param {number} time - Bar time.
 * @param {number} visibleStart - First visible time.
 * @returns {StockChartLegendComparison} The entry.
 */
function comparisonEntry(series: LegendSeries, time: number, visibleStart: number): StockChartLegendComparison {
    const index: number = barIndexAt(series.rows, time);
    const baseIndex: number = Math.max(0, barIndexAt(series.rows, visibleStart));
    const close: number | null = index >= 0 ? (series.rows.slice(index, index + 1)[0] as FinancialRow).close : null;
    const base: FinancialRow | undefined = series.rows.slice(baseIndex, baseIndex + 1)[0];
    return {
        name: series.name, color: series.color, visible: !series.hidden, close,
        changePercent: close !== null && base && base.close ? (close - base.close) / Math.abs(base.close) * 100 : null
    };
}

/**
 * Builds the legend data for a bar.
 *
 * @param {LegendInputs} inputs - Inputs.
 * @param {number | null} time - Hovered, pinned or selected bar time (`null` = latest visible bar).
 * @param {boolean} hover - The time comes from the pointer.
 * @param {boolean} pinned - The legend is pinned.
 * @returns {StockChartLegendData} The data.
 * @private
 */
export function legendData(inputs: LegendInputs, time: number | null, hover: boolean, pinned: boolean): StockChartLegendData {
    const index: number = time === null ? Math.min(inputs.lastVisibleIndex, inputs.rows.length - 1) : barIndexAt(inputs.rows, time);
    const row: FinancialRow | undefined = index >= 0 ? inputs.rows.slice(index, index + 1)[0] : undefined;
    if (!row) {
        return { time: null, hover: false, pinned, open: NaN, high: NaN, low: NaN, close: NaN, volume: NaN, change: NaN,
            changePercent: NaN, indicators: [], comparisons: [] };
    }
    const previous: number = index > 0 ? (inputs.rows[index - 1] as FinancialRow).close : row.open;
    const change: number = row.close - previous;
    return {
        time: row.x, hover: hover && time !== null, pinned, open: row.open, high: row.high, low: row.low, close: row.close,
        volume: row.volume, change, changePercent: previous ? change / Math.abs(previous) * 100 : 0,
        indicators: inputs.indicators.map((type: StockChartIndicatorType): StockChartLegendIndicator =>
            indicatorEntry(type, inputs, index)),
        comparisons: inputs.comparisons.map((s: LegendSeries): StockChartLegendComparison => comparisonEntry(s, row.x, inputs.visibleStart))
    };
}

/**
 * Formats a number, never producing `NaN` or `undefined` text.
 *
 * @param {number | null | undefined} value - Value.
 * @param {Intl.NumberFormat} format - Number format.
 * @returns {string} The text (an em dash for missing values).
 * @private
 */
export function formatValue(value: number | null | undefined, format: Intl.NumberFormat): string {
    return value === null || value === undefined || !isFinite(value) ? '—' : format.format(value);
}
