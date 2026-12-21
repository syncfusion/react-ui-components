/**
 * Technical indicator values computed exactly as the packaged Chart computes them (same seeding, smoothing and
 * rounding), so the legend, the data tooltip, snapping and the indicator pane axes show the values that are drawn.
 */
import type { StockChartFinancialField, StockChartIndicatorType } from '../../base/enum';

/**
 * Input bar of the indicator calculations (values in axis units).
 *
 * @private
 */
export interface IndicatorBar {
    x: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

/**
 * Parameters of the indicators.
 *
 * @private
 */
export interface IndicatorParameters {
    period: number;
    kPeriod: number;
    dPeriod: number;
    fastPeriod: number;
    slowPeriod: number;
    standardDeviation: number;
    overBought: number;
    overSold: number;
    /** Price field the close-based indicators read (`Close` when not set). */
    field?: StockChartFinancialField;
}

/**
 * One output line of an indicator, aligned with the input bars (`null` where the line has no value).
 *
 * @private
 */
export interface IndicatorOutput {
    key: string;
    name: string;
    values: (number | null)[];
}

/**
 * An indicator output line as shown in the tooltip.
 *
 * @private
 */
export interface IndicatorLine {
    /** Line name shown in the tooltip (identical to the packaged indicator target-series names). */
    name: string;
    values: (number | null)[];
}

/**
 * Result of an indicator calculation.
 *
 * @private
 */
export interface IndicatorResult {
    type: StockChartIndicatorType;
    /** Parameter summary shown by the legend, for example `14` or `26, 12, 14`. */
    parameters: string;
    outputs: IndicatorOutput[];
    /** Fixed reference levels (zones). */
    levels: number[];
}

/**
 * Defaults of the packaged indicator properties.
 *
 * @private
 */
export const PACKAGE_INDICATOR_DEFAULTS: IndicatorParameters = {
    period: 14, kPeriod: 14, dPeriod: 3, fastPeriod: 26, slowPeriod: 12, standardDeviation: 2, overBought: 80, overSold: 20
};

/**
 * Parameters the Stock Chart applies to an indicator (Bollinger Bands use a 20 period, all others 14).
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @returns {IndicatorParameters} The parameters.
 * @private
 */
export function indicatorParameters(type: StockChartIndicatorType): IndicatorParameters {
    return { ...PACKAGE_INDICATOR_DEFAULTS, period: type === 'BollingerBands' ? 20 : 14 };
}

/** Declared indicator settings that change the computed values. */
export interface DeclaredIndicatorParameters {
    period?: number;
    kPeriod?: number;
    dPeriod?: number;
    fastPeriod?: number;
    slowPeriod?: number;
    standardDeviation?: number;
    overBought?: number;
    overSold?: number;
    field?: StockChartFinancialField;
}

/**
 * Parameters of an indicator: the declared settings over the defaults the chart draws with, so the legend, tooltip, pane
 * axes and snapping use the same values as the drawn indicator.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @param {DeclaredIndicatorParameters} [declared] - Declared settings (`StockChartIndicator` properties).
 * @returns {IndicatorParameters} The parameters.
 * @private
 */
export function resolveIndicatorParameters(type: StockChartIndicatorType, declared?: DeclaredIndicatorParameters | null):
IndicatorParameters {
    const p: IndicatorParameters = indicatorParameters(type);
    if (!declared) { return p; }
    const pick: (value: number | undefined, fallback: number) => number = (value: number | undefined, fallback: number): number =>
        (typeof value === 'number' && isFinite(value) ? value : fallback);
    return {
        ...p,
        period: Math.max(1, Math.round(pick(declared.period, p.period))),
        kPeriod: Math.max(1, Math.round(pick(declared.kPeriod, p.kPeriod))),
        dPeriod: Math.max(1, Math.round(pick(declared.dPeriod, p.dPeriod))),
        fastPeriod: Math.max(1, Math.round(pick(declared.fastPeriod, p.fastPeriod))),
        slowPeriod: Math.max(1, Math.round(pick(declared.slowPeriod, p.slowPeriod))),
        standardDeviation: pick(declared.standardDeviation, p.standardDeviation),
        overBought: pick(declared.overBought, p.overBought), overSold: pick(declared.overSold, p.overSold),
        field: declared.field ?? 'Close'
    };
}

/**
 * Signature of indicator parameters, for memoisation.
 *
 * @param {IndicatorParameters} p - Parameters.
 * @returns {string} The signature.
 * @private
 */
export function parameterSignature(p: IndicatorParameters): string {
    return [p.period, p.kPeriod, p.dPeriod, p.fastPeriod, p.slowPeriod, p.standardDeviation, p.overBought, p.overSold,
        p.field ?? 'Close'].join(',');
}

/**
 * Creates an empty output.
 *
 * @param {string} key - Output key.
 * @param {string} name - Display name.
 * @param {number} length - Number of bars.
 * @returns {IndicatorOutput} The output.
 */
function output(key: string, name: string, length: number): IndicatorOutput {
    return { key, name, values: new Array<number | null>(length).fill(null) };
}

/**
 * Sets a value of an output.
 *
 * @param {IndicatorOutput} out - Output.
 * @param {number} index - Bar index.
 * @param {number} value - Value.
 * @returns {void}
 */
function put(out: IndicatorOutput, index: number, value: number): void {
    out.values.splice(index, 1, value);
}

/**
 * Value of an array at an index (0 when missing).
 *
 * @param {number[]} list - Values.
 * @param {number} index - Index.
 * @returns {number} The value.
 */
function at(list: number[], index: number): number {
    return list.slice(index, index + 1)[0] ?? 0;
}

/**
 * Simple moving average.
 *
 * @param {number[]} closes - Values.
 * @param {number} period - Period.
 * @returns {(number | null)[]} Values aligned with the input.
 * @private
 */
export function sma(closes: number[], period: number): (number | null)[] {
    const out: (number | null)[] = closes.map((): null => null);
    if (period < 1 || closes.length < period) {
        return out;
    }
    let sum: number = 0;
    for (let i: number = 0; i < period; i++) { sum += at(closes, i); }
    out.splice(period - 1, 1, sum / period);
    for (let i: number = period; i < closes.length; i++) {
        sum += at(closes, i) - at(closes, i - period);
        out.splice(i, 1, sum / period);
    }
    return out;
}

/**
 * Exponential moving average seeded with the simple average of the first period.
 *
 * @param {number[]} closes - Values.
 * @param {number} period - Period.
 * @returns {(number | null)[]} Values aligned with the input.
 * @private
 */
export function ema(closes: number[], period: number): (number | null)[] {
    const out: (number | null)[] = closes.map((): null => null);
    if (period < 1 || closes.length < period) {
        return out;
    }
    const k: number = 2 / (period + 1);
    let sum: number = 0;
    for (let i: number = 0; i < period; i++) { sum += at(closes, i); }
    let previous: number = sum / period;
    out.splice(period - 1, 1, previous);
    for (let i: number = period; i < closes.length; i++) {
        previous = (at(closes, i) - previous) * k + previous;
        out.splice(i, 1, previous);
    }
    return out;
}

/**
 * Triangular moving average: the average of the simple averages, where the first `period - 1` simple averages are
 * partial (cumulative) averages.
 *
 * @param {number[]} closes - Values.
 * @param {number} period - Period.
 * @returns {(number | null)[]} Values aligned with the input.
 * @private
 */
export function tma(closes: number[], period: number): (number | null)[] {
    const out: (number | null)[] = closes.map((): null => null);
    if (period < 1 || closes.length < period) {
        return out;
    }
    const full: (number | null)[] = sma(closes, period);
    const smas: number[] = closes.map((_: number, i: number): number => {
        if (i >= period - 1) {
            return full.slice(i, i + 1)[0] as number;
        }
        let sum: number = 0;
        for (let j: number = 0; j <= i; j++) { sum += at(closes, j); }
        return sum / (i + 1);
    });
    for (let i: number = period - 1; i < closes.length; i++) {
        let sum: number = 0;
        for (let j: number = i - period + 1; j <= i; j++) { sum += at(smas, j); }
        out.splice(i, 1, sum / period);
    }
    return out;
}

/**
 * Bollinger Bands (middle, upper, lower) with the packaged rolling deviation sum.
 *
 * @param {number[]} closes - Values.
 * @param {number} period - Period.
 * @param {number} multiplier - Standard deviation multiplier.
 * @returns {IndicatorOutput[]} Middle, upper and lower bands.
 * @private
 */
export function bollinger(closes: number[], period: number, multiplier: number): IndicatorOutput[] {
    const n: number = closes.length;
    const middle: IndicatorOutput = output('middle', 'Middle', n);
    const upper: IndicatorOutput = output('upper', 'Upper', n);
    const lower: IndicatorOutput = output('lower', 'Lower', n);
    if (period < 1 || n < period) {
        return [middle, upper, lower];
    }
    let sum: number = 0;
    for (let i: number = 0; i < period; i++) { sum += at(closes, i); }
    let mean: number = sum / period;
    const deviations: number[] = [];
    let deviationSum: number = 0;
    for (let i: number = 0; i < n; i++) {
        const y: number = at(closes, i);
        if (i >= period) {
            sum += y - at(closes, i - period);
            mean = sum / period;
        }
        deviations.push(Math.pow(y - mean, 2));
        deviationSum += at(deviations, i) - (i >= period ? at(deviations, i - period) : 0);
        if (i >= period - 1) {
            const range: number = Math.sqrt(deviationSum / period);
            put(middle, i, mean);
            put(upper, i, mean + multiplier * range);
            put(lower, i, mean - multiplier * range);
        }
    }
    return [middle, upper, lower];
}

/**
 * Average true range (Wilder smoothing after the first simple average).
 *
 * @param {IndicatorBar[]} bars - Bars.
 * @param {number} period - Period.
 * @returns {(number | null)[]} Values aligned with the input.
 * @private
 */
export function atr(bars: IndicatorBar[], period: number): (number | null)[] {
    const out: (number | null)[] = bars.map((): null => null);
    if (bars.length <= period) {
        return out;
    }
    let sum: number = 0;
    let highClose: number = 0;
    let lowClose: number = 0;
    let previous: number = 0;
    bars.forEach((bar: IndicatorBar, i: number): void => {
        if (i > 0) {
            const prior: IndicatorBar = bars[i - 1] as IndicatorBar;
            highClose = Math.abs(bar.high - prior.close);
            lowClose = Math.abs(bar.low - prior.close);
        }
        const trueRange: number = Math.max(bar.high - bar.low, highClose, lowClose);
        sum += trueRange;
        const average: number = i >= period ? (previous * (period - 1) + trueRange) / period : sum / period;
        if (i >= period - 1) {
            out.splice(i, 1, average);
        }
        previous = average;
    });
    return out;
}

/**
 * RSI from the average gain and loss. Without losses the RSI is 100, and without any change at all (flat prices, 0 / 0)
 * it is the neutral 50 instead of NaN.
 *
 * @param {number} gain - Average gain.
 * @param {number} loss - Average loss.
 * @returns {number} The RSI value.
 * @private
 */
export function rsiValue(gain: number, loss: number): number {
    if (loss === 0) { return gain === 0 ? 50 : 100; }
    return 100 - 100 / (1 + gain / loss);
}

/**
 * Relative strength index (Wilder smoothing; unchanged closes leave the averages unchanged, as in the packaged Chart).
 *
 * @param {number[]} closes - Values.
 * @param {number} period - Period.
 * @returns {(number | null)[]} Values aligned with the input.
 * @private
 */
export function rsi(closes: number[], period: number): (number | null)[] {
    const out: (number | null)[] = closes.map((): null => null);
    if (closes.length <= period || period < 1) {
        return out;
    }
    let gain: number = 0;
    let loss: number = 0;
    for (let i: number = 1; i <= period; i++) {
        const change: number = at(closes, i) - at(closes, i - 1);
        if (change > 0) { gain += change; } else { loss -= change; }
    }
    gain /= period;
    loss /= period;
    out.splice(period, 1, rsiValue(gain, loss));
    for (let j: number = period + 1; j < closes.length; j++) {
        const change: number = at(closes, j) - at(closes, j - 1);
        if (change > 0) {
            gain = (gain * (period - 1) + change) / period;
            loss = loss * (period - 1) / period;
        } else if (change < 0) {
            loss = (loss * (period - 1) - change) / period;
            gain = gain * (period - 1) / period;
        }
        out.splice(j, 1, rsiValue(gain, loss));
    }
    return out;
}

/**
 * Trailing average of `count` values rounded to two decimals, starting at `start` (packaged Stochastic smoothing).
 *
 * @param {number[]} values - Source values.
 * @param {number} count - Window.
 * @param {number} start - First index with a value.
 * @returns {(number | null)[]} Smoothed values.
 * @private
 */
function roundedAverage(values: number[], count: number, start: number): (number | null)[] {
    return values.map((_: number, i: number): number | null => {
        if (i < start) {
            return null;
        }
        let sum: number = 0;
        for (let j: number = i - count + 1; j <= i; j++) { sum += at(values, j); }
        return Number((sum / count).toFixed(2));
    });
}

/**
 * Stochastic oscillator: %K (smoothed with `kPeriod`) and %D (`dPeriod` average of %K).
 *
 * @param {IndicatorBar[]} bars - Bars.
 * @param {IndicatorParameters} p - Parameters.
 * @returns {IndicatorOutput[]} %K and %D.
 * @private
 */
export function stochastic(bars: IndicatorBar[], p: IndicatorParameters): IndicatorOutput[] {
    const n: number = bars.length;
    const k: IndicatorOutput = output('k', '%K', n);
    const d: IndicatorOutput = output('d', '%D', n);
    if (n <= p.period || n < p.period + p.kPeriod) {
        return [k, d];
    }
    const raw: number[] = bars.map((bar: IndicatorBar, i: number): number => {
        if (i < p.period - 1) {
            return bar.close;
        }
        let min: number = Number.MAX_VALUE;
        let max: number = Number.MIN_VALUE;
        for (let j: number = 0; j < p.period; j++) {
            const b: IndicatorBar = bars[i - j] as IndicatorBar;
            min = Math.min(min, b.low);
            max = Math.max(max, b.high);
        }
        // A flat window (no high-low range) has no position within the range: the neutral 50.
        return max > min ? (bar.close - min) / (max - min) * 100 : 50;
    });
    const kStart: number = p.period + p.kPeriod - 2;
    const kValues: (number | null)[] = roundedAverage(raw, p.kPeriod, kStart);
    kValues.forEach((v: number | null, i: number): void => { if (v !== null) { put(k, i, v); } });
    if (n >= p.period + p.kPeriod - 1 + p.dPeriod) {
        const mutated: number[] = raw.map((v: number, i: number): number => kValues.slice(i, i + 1)[0] ?? v);
        roundedAverage(mutated, p.dPeriod, kStart + p.dPeriod - 1).forEach((v: number | null, i: number): void => {
            if (v !== null) { put(d, i, v); }
        });
    }
    return [k, d];
}

/**
 * MACD: the short (slow period) EMA minus the long (fast period) EMA, its signal line (EMA of `period`) and histogram.
 *
 * @param {number[]} closes - Values.
 * @param {IndicatorParameters} p - Parameters.
 * @returns {IndicatorOutput[]} MACD, signal and histogram.
 * @private
 */
export function macd(closes: number[], p: IndicatorParameters): IndicatorOutput[] {
    const n: number = closes.length;
    const line: IndicatorOutput = output('macd', 'MACD', n);
    const signal: IndicatorOutput = output('signal', 'Signal', n);
    const histogram: IndicatorOutput = output('histogram', 'Histogram', n);
    if (!(p.fastPeriod + p.period < n && p.slowPeriod <= p.fastPeriod && p.slowPeriod > 0)) {
        return [line, signal, histogram];
    }
    const short: (number | null)[] = ema(closes, p.slowPeriod);
    const long: (number | null)[] = ema(closes, p.fastPeriod);
    const values: number[] = [];
    for (let i: number = p.fastPeriod - 1; i < n; i++) {
        const value: number = (short.slice(i, i + 1)[0] as number) - (long.slice(i, i + 1)[0] as number);
        values.push(value);
        put(line, i, value);
    }
    const signalValues: (number | null)[] = ema(values, p.period);
    signalValues.forEach((v: number | null, j: number): void => {
        if (v !== null) {
            const index: number = j + p.fastPeriod - 1;
            put(signal, index, v);
            put(histogram, index, at(values, j) - v);
        }
    });
    return [line, signal, histogram];
}

/**
 * Computes an indicator over bars.
 *
 * @param {StockChartIndicatorType} type - Indicator.
 * @param {IndicatorBar[]} bars - Bars in axis units.
 * @param {IndicatorParameters} [parameters] - Parameters (Stock Chart defaults when omitted).
 * @returns {IndicatorResult} The result.
 * @private
 */
export function computeIndicator(type: StockChartIndicatorType, bars: IndicatorBar[],
                                 parameters: IndicatorParameters = indicatorParameters(type)): IndicatorResult {
    const p: IndicatorParameters = parameters;
    const field: StockChartFinancialField = p.field ?? 'Close';
    const closes: number[] = bars.map((b: IndicatorBar): number => (field === 'Open' ? b.open : field === 'High' ? b.high :
        field === 'Low' ? b.low : b.close));
    const single: (key: string, values: (number | null)[]) => IndicatorOutput[] = (key: string, values: (number | null)[]):
    IndicatorOutput[] => [{ key, name: key, values }];
    switch (type) {
    case 'Sma': return { type, parameters: String(p.period), outputs: single('SMA', sma(closes, p.period)), levels: [] };
    case 'Ema': return { type, parameters: String(p.period), outputs: single('EMA', ema(closes, p.period)), levels: [] };
    case 'Tma': return { type, parameters: String(p.period), outputs: single('TMA', tma(closes, p.period)), levels: [] };
    case 'BollingerBands':
        return { type, parameters: p.period + ', ' + p.standardDeviation, outputs: bollinger(closes, p.period, p.standardDeviation),
            levels: [] };
    case 'Atr': return { type, parameters: String(p.period), outputs: single('ATR', atr(bars, p.period)), levels: [] };
    case 'Rsi':
        return { type, parameters: String(p.period), outputs: single('RSI', rsi(closes, p.period)),
            levels: [p.overSold, p.overBought] };
    case 'Momentum':
        return { type, parameters: String(p.period), outputs: single('Momentum', closes.map((c: number, i: number): number | null =>
            (i >= p.period && bars.length >= p.period ? c / at(closes, i - p.period) * 100 : null))), levels: [100] };
    case 'Stochastic':
        return { type, parameters: p.period + ', ' + p.kPeriod + ', ' + p.dPeriod, outputs: stochastic(bars, p),
            levels: [p.overSold, p.overBought] };
    case 'Macd':
        return { type, parameters: p.fastPeriod + ', ' + p.slowPeriod + ', ' + p.period, outputs: macd(closes, p), levels: [0] };
    default: {
        let sum: number = 0;
        return { type, parameters: '', levels: [], outputs: single('A/D', bars.map((b: IndicatorBar): number | null => {
            sum += ((b.close - b.low) - (b.high - b.close)) / (b.high - b.low ? b.high - b.low : 1) * b.volume;
            return bars.length > p.period ? sum : null;
        })) };
    }
    }
}

/**
 * Value range of indicator outputs over an index window, including the reference levels.
 *
 * @param {*} result - Indicator result.
 * @param {*} first - First index.
 * @param {*} last - Last index.
 * @returns {*} | null} The range, or `null` without values.
 * @private
 */
export function indicatorRange(result: IndicatorResult, first: number, last: number): { minimum: number; maximum: number } | null {
    let min: number = Number.POSITIVE_INFINITY;
    let max: number = Number.NEGATIVE_INFINITY;
    for (const out of result.outputs) {
        for (let i: number = Math.max(0, first); i <= last && i < out.values.length; i++) {
            const v: number | null | undefined = out.values.slice(i, i + 1)[0];
            if (v !== null && v !== undefined && isFinite(v)) {
                min = Math.min(min, v);
                max = Math.max(max, v);
            }
        }
    }
    if (!isFinite(min)) {
        return null;
    }
    for (const level of result.levels) {
        min = Math.min(min, level);
        max = Math.max(max, level);
    }
    return { minimum: min, maximum: max };
}

/**
 * Result of a power-law regression `y = a * k ^ b` over the bar ordinal `k` (1 for the first bar).
 *
 * @private
 */
export interface PowerFit {
    /** Natural logarithm of the coefficient `a`. */
    logCoefficient: number;
    /** Exponent `b`. */
    exponent: number;
}

/**
 * Least-squares power-law fit `y = a * k ^ b` of positive values against the bar ordinal `k = 1..n`, solved in log-log space
 * with centered sums. Using the bar ordinal (instead of epoch milliseconds) keeps the fit well conditioned for intraday and
 * daily data and independent of the inactivity-gap mode.
 *
 * @param {number[]} values - Values in bar order.
 * @returns {PowerFit | null} The fit, or `null` when fewer than two values are given or a value is not positive (a power
 * law is not defined for non-positive values, for example in the Percentage scale).
 * @private
 */
export function powerFit(values: number[]): PowerFit | null {
    const n: number = values.length;
    if (n < 2) { return null; }
    let meanX: number = 0;
    let meanY: number = 0;
    let ordinal: number = 0;
    for (const v of values) {
        if (!(v > 0) || !isFinite(v)) { return null; }
        meanX += Math.log(++ordinal);
        meanY += Math.log(v);
    }
    meanX /= n;
    meanY /= n;
    let sxy: number = 0;
    let sxx: number = 0;
    ordinal = 0;
    for (const v of values) {
        const dx: number = Math.log(++ordinal) - meanX;
        sxy += dx * (Math.log(v) - meanY);
        sxx += dx * dx;
    }
    const exponent: number = sxx > 0 ? sxy / sxx : 0;
    return { logCoefficient: meanY - exponent * meanX, exponent };
}

/**
 * Value of a power fit at a bar ordinal, evaluated in log space so that large exponents cannot overflow.
 *
 * @param {PowerFit} fit - Power fit.
 * @param {number} ordinal - Bar ordinal (1 for the first bar).
 * @returns {number} The value.
 * @private
 */
export function powerValue(fit: PowerFit, ordinal: number): number {
    return Math.exp(fit.logCoefficient + fit.exponent * Math.log(ordinal));
}
