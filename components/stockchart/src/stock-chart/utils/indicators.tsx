import type { StockChartIndicatorType } from '../base/enum';
import type { FinancialRow } from '../base/internal-interfaces';
import { valueAt } from './helper';

/**
 * One value line of a technical indicator, aligned to the rows of the primary series
 * (`null` where the indicator has no value yet).
 *
 * @private
 */
export interface IndicatorLine {
    /** Line name shown in the tooltip (identical to the EJ2 indicator target-series names). */
    name: string;
    values: (number | null)[];
}

/**
 * Indicator parameters. Defaults are the EJ2 / packaged Chart defaults.
 *
 * @private
 */
export interface IndicatorParams {
    period: number;
    kPeriod: number;
    dPeriod: number;
    overBought: number;
    overSold: number;
    standardDeviation: number;
    fastPeriod: number;
    slowPeriod: number;
}

/** @private */
export const DEFAULT_INDICATOR_PARAMS: IndicatorParams = {
    period: 14, kPeriod: 14, dPeriod: 3, overBought: 80, overSold: 20, standardDeviation: 2, fastPeriod: 26, slowPeriod: 12
};

/**
 * Creates an empty indicator line aligned to the input rows.
 *
 * @param {number} n - Number of row-aligned values.
 * @returns {(number | null)[]} An empty line.
 * @private
 */
function blank(n: number): (number | null)[] {
    return new Array<number | null>(n).fill(null);
}

/**
 * Writes a value to an existing array slot.
 *
 * @param {Array} values - Target values.
 * @param {number} index - Slot index.
 * @param {*} value - Value to write.
 * @returns {void} No value is returned.
 */
function setValue<T>(values: T[], index: number, value: T): void {
    values.fill(value, index, index + 1);
}

/**
 * Calculates simple moving average values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Moving average period.
 * @returns {(number | null)[]} Row-aligned SMA values.
 * @private
 */
function smaValues(rows: FinancialRow[], p: number): (number | null)[] {
    const out: (number | null)[] = blank(rows.length);
    if (rows.length < p || p < 1) { return out; }
    let sum: number = 0;
    for (let i: number = 0; i < p; i++) { sum += valueAt(rows, i).close; }
    setValue(out, p - 1, sum / p);
    for (let i: number = p; i < rows.length; i++) {
        sum += valueAt(rows, i).close - valueAt(rows, i - p).close;
        setValue(out, i, sum / p);
    }
    return out;
}

/**
 * Calculates exponential moving average values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Moving average period.
 * @returns {(number | null)[]} Row-aligned EMA values.
 * @private
 */
function emaValues(rows: FinancialRow[], p: number): (number | null)[] {
    const out: (number | null)[] = blank(rows.length);
    if (rows.length < p || p < 1) { return out; }
    const k: number = 2 / (p + 1);
    let sum: number = 0;
    for (let i: number = 0; i < p; i++) { sum += valueAt(rows, i).close; }
    let prev: number = sum / p;
    setValue(out, p - 1, prev);
    for (let i: number = p; i < rows.length; i++) {
        prev = (valueAt(rows, i).close - prev) * k + prev;
        setValue(out, i, prev);
    }
    return out;
}

/**
 * Calculates triangular moving average values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Moving average period.
 * @returns {(number | null)[]} Row-aligned TMA values.
 * @private
 */
function tmaValues(rows: FinancialRow[], p: number): (number | null)[] {
    const out: (number | null)[] = blank(rows.length);
    const n: number = rows.length;
    if (n < p || p < 1) { return out; }
    // Simple averages, with growing windows for the first p - 1 bars.
    const sma: number[] = [];
    for (let i: number = 0; i < n; i++) {
        const from: number = Math.max(0, i - p + 1);
        let sum: number = 0;
        for (let j: number = from; j <= i; j++) { sum += valueAt(rows, j).close; }
        sma.push(sum / (i - from + 1));
    }
    for (let i: number = p - 1; i < n; i++) {
        let sum: number = 0;
        for (let j: number = i - p + 1; j <= i; j++) { sum += valueAt(sma, j); }
        setValue(out, i, sum / p);
    }
    return out;
}

/**
 * Calculates average true range values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Average true range period.
 * @returns {(number | null)[]} Row-aligned ATR values.
 * @private
 */
function atrValues(rows: FinancialRow[], p: number): (number | null)[] {
    const out: (number | null)[] = blank(rows.length);
    if (rows.length <= p) { return out; }
    let sum: number = 0;
    let avg: number = 0;
    for (let i: number = 0; i < rows.length; i++) {
        const r: FinancialRow = valueAt(rows, i);
        let tr: number = r.high - r.low;
        if (i > 0) {
            const previous: FinancialRow = valueAt(rows, i - 1);
            tr = Math.max(tr, Math.abs(r.high - previous.close), Math.abs(r.low - previous.close));
        }
        sum += tr;
        if (i >= p) {
            avg = (avg * (p - 1) + tr) / p;
            setValue(out, i, avg);
        } else {
            avg = sum / p;
            if (i === p - 1) { setValue(out, i, avg); }
        }
    }
    return out;
}

/**
 * Calculates accumulation/distribution values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Accumulation/distribution period.
 * @returns {(number | null)[]} Row-aligned accumulation/distribution values.
 * @private
 */
function adValues(rows: FinancialRow[], p: number): (number | null)[] {
    const out: (number | null)[] = blank(rows.length);
    if (rows.length <= p) { return out; }
    let sum: number = 0;
    for (let i: number = 0; i < rows.length; i++) {
        const r: FinancialRow = valueAt(rows, i);
        const range: number = r.high - r.low;
        sum += (((r.close - r.low) - (r.high - r.close)) / (range || 1)) * r.volume;
        setValue(out, i, sum);
    }
    return out;
}

/**
 * Calculates momentum values and its upper reference line.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - Momentum period.
 * @returns {IndicatorLine[]} Momentum and upper reference lines.
 * @private
 */
function momentum(rows: FinancialRow[], p: number): IndicatorLine[] {
    const signal: (number | null)[] = blank(rows.length);
    const upper: (number | null)[] = blank(rows.length);
    if (rows.length >= p) {
        for (let i: number = 0; i < rows.length; i++) {
            setValue(upper, i, 100);
            if (i >= p) { setValue(signal, i, valueAt(rows, i).close / valueAt(rows, i - p).close * 100); }
        }
    }
    return [{ name: 'Momentum', values: signal }, { name: 'UpperLine', values: upper }];
}

/**
 * Calculates relative strength index values and its reference lines.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {number} p - RSI period.
 * @param {IndicatorParams} params - Indicator thresholds.
 * @returns {IndicatorLine[]} RSI, upper, and lower lines.
 * @private
 */
function rsi(rows: FinancialRow[], p: number, params: IndicatorParams): IndicatorLine[] {
    const signal: (number | null)[] = blank(rows.length);
    const upper: (number | null)[] = blank(rows.length);
    const lower: (number | null)[] = blank(rows.length);
    if (rows.length > p) {
        for (let i: number = 0; i < rows.length; i++) {
            setValue(upper, i, params.overBought);
            setValue(lower, i, params.overSold);
        }
        let prev: number = valueAt(rows, 0).close;
        let gain: number = 0;
        let loss: number = 0;
        for (let i: number = 1; i <= p; i++) {
            const c: number = valueAt(rows, i).close;
            if (c > prev) { gain += c - prev; } else { loss += prev - c; }
            prev = c;
        }
        gain /= p;
        loss /= p;
        setValue(signal, p, 100 - (100 / (1 + gain / loss)));
        for (let j: number = p + 1; j < rows.length; j++) {
            const c: number = valueAt(rows, j).close;
            if (c > prev) {
                gain = (gain * (p - 1) + (c - prev)) / p;
                loss = (loss * (p - 1)) / p;
            } else if (c < prev) {
                loss = (loss * (p - 1) + (prev - c)) / p;
                gain = (gain * (p - 1)) / p;
            }
            prev = c;
            setValue(signal, j, 100 - (100 / (1 + gain / loss)));
        }
    }
    return [{ name: 'RSI', values: signal }, { name: 'UpperLine', values: upper }, { name: 'LowerLine', values: lower }];
}

/**
 * Calculates an exponential moving average for a numeric sequence.
 *
 * @param {number[]} values - Values to calculate.
 * @param {number} p - Moving average period.
 * @returns {number[]} EMA values.
 * @private
 */
function emaOf(values: number[], p: number): number[] {
    const out: number[] = [];
    if (values.length < p) { return out; }
    const k: number = 2 / (p + 1);
    let sum: number = 0;
    for (let i: number = 0; i < p; i++) { sum += valueAt(values, i); }
    let avg: number = sum / p;
    out.push(avg);
    for (let j: number = p; j < values.length; j++) {
        avg = (valueAt(values, j) - avg) * k + avg;
        out.push(avg);
    }
    return out;
}

/**
 * Calculates MACD, signal, and histogram values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {IndicatorParams} params - MACD periods.
 * @returns {IndicatorLine[]} MACD, signal, and histogram lines.
 * @private
 */
function macd(rows: FinancialRow[], params: IndicatorParams): IndicatorLine[] {
    const n: number = rows.length;
    const signal: (number | null)[] = blank(n);
    const line: (number | null)[] = blank(n);
    const histogram: (number | null)[] = blank(n);
    const { fastPeriod: fast, slowPeriod: slow, period: trigger } = params;
    if (n > fast + trigger && slow <= fast && slow > 0) {
        const closes: number[] = rows.map((r: FinancialRow): number => r.close);
        const shortEma: number[] = emaOf(closes, slow);
        const longEma: number[] = emaOf(closes, fast);
        const diff: number = fast - slow;
        const macdValues: number[] = longEma.map((v: number, i: number): number => valueAt(shortEma, i + diff) - v);
        macdValues.forEach((v: number, i: number): void => { setValue(line, fast - 1 + i, v); });
        const signalEma: number[] = emaOf(macdValues, trigger);
        signalEma.forEach((v: number, i: number): void => {
            const at: number = fast + trigger - 2 + i;
            setValue(signal, at, v);
            setValue(histogram, at, valueAt(macdValues, i + trigger - 1) - v);
        });
    }
    return [{ name: 'MACD', values: signal }, { name: 'MacdLine', values: line }, { name: 'Histogram', values: histogram }];
}

/**
 * Calculates stochastic oscillator values and its reference lines.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {IndicatorParams} params - Stochastic periods and thresholds.
 * @returns {IndicatorLine[]} Stochastic, period, upper, and lower lines.
 * @private
 */
function stochastic(rows: FinancialRow[], params: IndicatorParams): IndicatorLine[] {
    const n: number = rows.length;
    const { period, kPeriod, dPeriod } = params;
    const signal: (number | null)[] = blank(n);
    const periodLine: (number | null)[] = blank(n);
    const upper: (number | null)[] = blank(n);
    const lower: (number | null)[] = blank(n);
    if (n >= period) {
        for (let i: number = 0; i < n; i++) {
            setValue(upper, i, params.overBought);
            setValue(lower, i, params.overSold);
        }
        const y: number[] = [];
        for (let i: number = 0; i < n; i++) {
            const current: FinancialRow = valueAt(rows, i);
            if (i < period - 1) { y.push(current.close); continue; }
            let min: number = Number.MAX_VALUE;
            let max: number = Number.MIN_VALUE;
            for (let j: number = 0; j < period; j++) {
                const row: FinancialRow = valueAt(rows, i - j);
                min = Math.min(min, row.low);
                max = Math.max(max, row.high);
            }
            y.push(((current.close - min) / (max - min)) * 100);
        }
        // Moving average of `y` over `window` bars; written back so the next smoothing stage reads the smoothed %K.
        const smooth: (lead: number, window: number, out: (number | null)[]) => void =
            (lead: number, window: number, out: (number | null)[]): void => {
                if (n < lead + window) { return; }
                const first: number = lead + window - 2;
                const next: number[] = [];
                for (let i: number = first; i < n; i++) {
                    let sum: number = 0;
                    for (let j: number = i - window + 1; j <= i; j++) { sum += valueAt(y, j); }
                    next.push(Number((sum / window).toFixed(2)));
                }
                next.forEach((v: number, k: number): void => {
                    setValue(out, first + k, v);
                    setValue(y, first + k, v);
                });
            };
        smooth(period, kPeriod, periodLine);
        smooth(period + kPeriod - 1, dPeriod, signal);
    }
    return [
        { name: 'Stochastic', values: signal }, { name: 'PeriodLine', values: periodLine },
        { name: 'UpperLine', values: upper }, { name: 'LowerLine', values: lower }
    ];
}

/**
 * Calculates Bollinger Band values.
 *
 * @param {FinancialRow[]} rows - Financial rows to calculate.
 * @param {IndicatorParams} params - Bollinger period and standard deviation.
 * @returns {IndicatorLine[]} Middle, upper, and lower lines.
 * @private
 */
function bollinger(rows: FinancialRow[], params: IndicatorParams): IndicatorLine[] {
    const n: number = rows.length;
    const p: number = Math.round(params.period);
    const mid: (number | null)[] = blank(n);
    const upper: (number | null)[] = blank(n);
    const lower: (number | null)[] = blank(n);
    if (n >= p && p > 0) {
        let sum: number = 0;
        for (let i: number = 0; i < p; i++) { sum += valueAt(rows, i).close; }
        let sma: number = sum / p;
        let deviationSum: number = 0;
        const smaAt: number[] = new Array<number>(n);
        const dev: number[] = new Array<number>(n);
        for (let i: number = 0; i < n; i++) {
            const y: number = valueAt(rows, i).close;
            if (i >= p - 1) {
                if (i - p >= 0) {
                    sum += y - valueAt(rows, i - p).close;
                    sma = sum / p;
                    setValue(smaAt, i, sma);
                    setValue(dev, i, Math.pow(y - sma, 2));
                    deviationSum += valueAt(dev, i) - valueAt(dev, i - p);
                } else {
                    setValue(smaAt, i, sma);
                    setValue(dev, i, Math.pow(y - sma, 2));
                    deviationSum += valueAt(dev, i);
                }
                const range: number = Math.sqrt(deviationSum / p);
                setValue(mid, i, valueAt(smaAt, i));
                setValue(lower, i, valueAt(smaAt, i) - params.standardDeviation * range);
                setValue(upper, i, valueAt(smaAt, i) + params.standardDeviation * range);
            } else {
                setValue(smaAt, i, sma);
                setValue(dev, i, Math.pow(y - sma, 2));
                deviationSum += valueAt(dev, i);
            }
        }
    }
    return [{ name: 'BollingerBand', values: mid }, { name: 'UpperLine', values: upper }, { name: 'LowerLine', values: lower }];
}

/**
 * Computes the value lines of an indicator for the given rows. The algorithms follow the EJ2 Chart technical
 * indicators, so the tooltip shows the same numbers as the plotted lines.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @param {FinancialRow[]} rows - Rows of the primary series.
 * @param {Partial<IndicatorParams>} overrides - Parameter overrides.
 * @returns {IndicatorLine[]} The lines, in tooltip order.
 * @private
 */
export function computeIndicator(type: StockChartIndicatorType, rows: FinancialRow[],
                                 overrides?: Partial<IndicatorParams>): IndicatorLine[] {
    const params: IndicatorParams = { ...DEFAULT_INDICATOR_PARAMS, ...overrides };
    const p: number = params.period;
    switch (type) {
    case 'Sma': return [{ name: 'SMA', values: smaValues(rows, p) }];
    case 'Ema': return [{ name: 'EMA', values: emaValues(rows, p) }];
    case 'Tma': return [{ name: 'TMA', values: tmaValues(rows, p) }];
    case 'Atr': return [{ name: 'ATR', values: atrValues(rows, p) }];
    case 'AccumulationDistribution': return [{ name: 'AccumulationDistribution', values: adValues(rows, p) }];
    case 'Momentum': return momentum(rows, p);
    case 'Rsi': return rsi(rows, p, params);
    case 'Macd': return macd(rows, params);
    case 'Stochastic': return stochastic(rows, params);
    case 'BollingerBands': return bollinger(rows, { ...params, period: overrides?.period ?? 20 });
    }
}
