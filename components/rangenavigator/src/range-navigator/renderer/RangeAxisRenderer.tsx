/**
 * Range Navigator axis: full-range / interval calculation for the four value types
 * (Double, DateTime, Logarithmic, DateTimeCategory), grid / tick paths, first and second
 * level labels, formatting, placement and collision handling.
 *
 * Calculation functions are faithful ports of EJ2 `RangeSeries.processXAxis / processYAxis /
 * calculateGroupingBounds` and `RangeNavigatorAxis`.
 */
import { memo, type JSX, type NamedExoticComponent } from 'react';
import type { FontModel, Rect, Size } from '../base/interfaces';
import type {
    AxisModel, AxisRenderModel, IRangeStyle, LabelRenderModel, ProcessedData, ResolvedConfig, VisibleLabel
} from '../base/internal-interfaces';
import type { RangeIntervalTypeValue } from '../base/enum';
import {
    alignRangeStart, arrayItem, calculateDateTimeNiceInterval, calculateLogNiceInterval, calculateNumericNiceInterval,
    createVisibleLabel, doubleRange, findCustomFormats, firstToLowerCase, fontToSvgStyle, formatNumericValue,
    getDateFormat, getNumberFormat, getSkeleton, increaseDateTimeInterval, isMaximum, isNullOrUndefined, logBase,
    measureText, n, sameInterval, startOfWeek, toTime, valueToCoefficient, withIn, type DateFormatter, type NumberFormatter
} from '../utils/helper';

/* ------------------------------------------------------------------ */
/* Axis construction                                                   */
/* ------------------------------------------------------------------ */

/**
 *
 * @returns {Object} The computed result.
 */
function emptyRange(): AxisModel['actualRange'] {
    return { min: 0, max: 0, interval: 0, delta: 0 };
}

/**
 * Maps a Date bound of a DateTimeCategory axis to a category index.
 *
 * @param {string[]} labels - labels.
 *
 * @param {number | Date} value - value.
 * @param {boolean} isStart - isStart.
 * @returns {number} The computed result.
 */
function categoryIndexOf(labels: string[], value: number | Date, isStart: boolean): number {
    const time: number = toTime(value);
    let index: number = labels.length - 1;
    while (index >= 0 && parseInt(arrayItem(labels, index), 10) > time) { index--; }
    if (isStart) {
        return index < 0 ? 0 : (parseInt(arrayItem(labels, index), 10) === time ? index : Math.min(index + 1, labels.length - 1));
    }
    return index < 0 ? 0 : index;
}

/**
 * Normalizes explicit minimum / maximum for the axis value type.
 *
 * @param {ResolvedConfig} config - config.
 *
 * @param {string[]} labels - labels.
 * @param {number | Date | null} value - value.
 * @param {boolean} isStart - isStart.
 * @returns {number | null} The computed result.
 */
function normalizeBound(config: ResolvedConfig, labels: string[], value: number | Date | null, isStart: boolean): number | null {
    if (isNullOrUndefined(value)) { return null; }
    switch (config.valueType) {
    case 'DateTime': {
        const time: number = toTime(value);
        // EJ2 round-trips the bound through a full date-time format (second precision).
        return isNaN(time) ? null : Math.floor(time / 1000) * 1000;
    }
    case 'DateTimeCategory':
        return labels.length ? categoryIndexOf(labels, value, isStart) : null;
    default: {
        const numericValue: number = +value;
        return isFinite(numericValue) ? numericValue : null;
    }
    }
}

/**
 * Creates the mutable axis model (EJ2 `processXAxis` axis literal).
 *
 * @param {ResolvedConfig} config - config.
 *
 * @param {Rect} bounds - bounds.
 * @param {'Horizontal' | 'Vertical'} orientation - orientation.
 * @param {string[]} labels - labels.
 * @param {Record<string, number>} indexLabels - Category index labels.
 * @returns {AxisModel} The configured axis model.
 * @private
 */
export function createAxis(config: ResolvedConfig, bounds: Rect, orientation: 'Horizontal' | 'Vertical', labels: string[], indexLabels: Record<string, number>): AxisModel {
    return {
        minimum: null,
        maximum: null,
        interval: null,
        valueType: 'Double',
        isInversed: orientation === 'Horizontal' ? config.rtl : false,
        labelFormat: orientation === 'Horizontal' ? config.labelFormat : '',
        logBase: config.logBase,
        skeleton: orientation === 'Horizontal' ? config.skeleton : '',
        skeletonType: config.skeletonType,
        intervalType: orientation === 'Horizontal' ? config.intervalType : 'Auto',
        actualIntervalType: 'Auto',
        maximumLabels: 3,
        intervalDivs: [10, 5, 2, 1],
        rect: bounds,
        visibleLabels: [],
        orientation,
        labels,
        indexLabels,
        actualRange: emptyRange(),
        visibleRange: emptyRange(),
        doubleRange: { start: 0, end: 0, delta: 0 },
        labelStyle: config.labelStyle,
        isChart: false
    };
}

/**
 * EJ2 `Double.initializeDoubleRange`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {number} dataMin - dataMin.
 * @param {number} dataMax - dataMax.
 * @returns {Object} The computed result.
 */
function initializeDoubleRange(axis: AxisModel, dataMin: number, dataMax: number): { min: number; max: number } {
    let min: number; let max: number;
    if (axis.minimum !== null) {
        min = axis.minimum as number;
    } else if (dataMin === null || dataMin === Number.POSITIVE_INFINITY) {
        min = 0;
    } else {
        min = dataMin;
    }
    if (axis.maximum !== null) {
        max = axis.maximum as number;
    } else if (dataMax === null || dataMax === Number.NEGATIVE_INFINITY) {
        max = 5;
    } else {
        max = dataMax;
    }
    if (min === max) {
        max = axis.valueType.indexOf('Category') > -1 ? max : min + 1;
    }
    axis.doubleRange = doubleRange(min, max);
    axis.actualRange = emptyRange();
    return { min, max };
}

/**
 * EJ2 `Double.updateActualRange`.
 *
 * @param {AxisModel} axis - axis.
 *
 * @param {number} minimum - minimum.
 * @param {number} maximum - maximum.
 * @param {number} interval - interval.
 * @returns {void} No return value.
 */
function updateActualRange(axis: AxisModel, minimum: number, maximum: number, interval: number): void {
    axis.actualRange = {
        min: axis.minimum != null ? axis.minimum as number : minimum,
        max: axis.maximum != null ? axis.maximum as number : maximum,
        interval: axis.interval != null ? axis.interval : interval,
        delta: axis.actualRange.delta
    };
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {number} dataMin - dataMin.
 * @param {number} dataMax - dataMax.
 * @param {Size} size - size.
 * @returns {void} No return value.
 */
function getActualRangeDouble(axis: AxisModel, dataMin: number, dataMax: number, size: Size): void {
    initializeDoubleRange(axis, dataMin, dataMax);
    axis.actualRange.interval = axis.interval || calculateNumericNiceInterval(axis, axis.doubleRange.delta, size);
    axis.actualRange.min = axis.doubleRange.start;
    axis.actualRange.max = axis.doubleRange.end;
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {number} dataMin - dataMin.
 * @param {number} dataMax - dataMax.
 * @param {Size} size - size.
 * @returns {void} No return value.
 */
function getActualRangeDateTime(axis: AxisModel, dataMin: number, dataMax: number, size: Size): void {
    let min: number; let max: number;
    if (axis.minimum !== null) { min = axis.minimum as number; } else if (dataMin === null || dataMin === Number.POSITIVE_INFINITY) {
        min = Math.floor(new Date(1970, 1, 1).getTime() / 1000) * 1000;
    } else { min = dataMin; }
    if (axis.maximum !== null) { max = axis.maximum as number; } else if (dataMax === null || dataMax === Number.NEGATIVE_INFINITY) {
        max = Math.floor(new Date(1970, 5, 1).getTime() / 1000) * 1000;
    } else { max = dataMax; }
    if (min === max) {
        max = max + 2592000000;
        min = min - 2592000000;
    }
    axis.actualRange = emptyRange();
    axis.doubleRange = doubleRange(min, max);
    const datetimeInterval: number = calculateDateTimeNiceInterval(axis, size, axis.doubleRange.start, axis.doubleRange.end);
    axis.actualRange.interval = !axis.interval ? datetimeInterval : axis.interval;
    axis.actualRange.min = axis.doubleRange.start;
    axis.actualRange.max = axis.doubleRange.end;
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {number} dataMin - dataMin.
 * @param {number} dataMax - dataMax.
 * @param {Size} size - size.
 * @returns {void} No return value.
 */
function getActualRangeLogarithmic(axis: AxisModel, dataMin: number, dataMax: number, size: Size): void {
    let { min, max } = initializeDoubleRange(axis, dataMin, dataMax);
    min = min < 0 ? 0 : min;
    let logStart: number = logBase(min, axis.logBase);
    logStart = isFinite(logStart) ? logStart : min;
    let logEnd: number = max === 1 ? 1 : logBase(max, axis.logBase);
    logEnd = isFinite(logStart) ? logEnd : max;
    min = Math.floor(logStart / 1);
    max = Math.ceil(logEnd / 1);
    max = max === min ? max + 1 : max;
    axis.actualRange.interval = axis.interval || calculateLogNiceInterval(max - min, size, axis);
    axis.actualRange.min = min;
    axis.actualRange.max = max;
    axis.actualRange.delta = max - min;
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {number} dataMin - dataMin.
 * @param {number} dataMax - dataMax.
 * @param {Size} size - size.
 * @returns {void} No return value.
 */
function getActualRangeCategory(axis: AxisModel, dataMin: number, dataMax: number, size: Size): void {
    initializeDoubleRange(axis, dataMin, dataMax);
    axis.actualRange = emptyRange();
    if (!axis.interval) {
        const labelWidth: number = Math.max(size.width * (0.533 * axis.maximumLabels / 100), 1);
        axis.actualRange.interval = Math.max(1, Math.floor(axis.doubleRange.delta / labelWidth));
    } else {
        axis.actualRange.interval = Math.ceil(axis.interval);
    }
    axis.actualRange.min = axis.doubleRange.start;
    axis.actualRange.max = axis.doubleRange.end;
    axis.actualRange.delta = axis.doubleRange.delta;
}

/* ------------------------------------------------------------------ */
/* Visible labels per value type                                       */
/* ------------------------------------------------------------------ */

/**
 * @param {AxisModel} axis - axis.
 * @returns {string} The computed result.
 */
function getNumericFormat(axis: AxisModel): string {
    return axis.labelFormat ? axis.labelFormat : '';
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {ResolvedConfig} config - config.
 * @returns {void} No return value.
 */
function calculateVisibleLabelsDouble(axis: AxisModel, config: ResolvedConfig): void {
    axis.visibleLabels = [];
    let tempInterval: number = axis.visibleRange.min;
    const format: string = getNumericFormat(axis);
    const isCustom: boolean = format.match('{value}') !== null;
    let intervalDigits: number = 0;
    let formatDigits: number = 0;
    if (axis.labelFormat && axis.labelFormat.indexOf('n') > -1) {
        formatDigits = parseInt(axis.labelFormat.substring(1, axis.labelFormat.length), 10);
    }
    const numberFormatter: NumberFormatter = getNumberFormat({ format: isCustom ? '' : format, useGrouping: config.useGroupingSeparator }, config.locale);
    if (axis.visibleRange.interval && (axis.visibleRange.interval + '').indexOf('.') >= 0) {
        intervalDigits = (axis.visibleRange.interval + '').split('.')[1].length;
    }
    let duplicateTempInterval: number | undefined;
    let guard: number = 0;
    for (;
        tempInterval <= axis.visibleRange.max && duplicateTempInterval !== tempInterval && guard < 10000;
        tempInterval += axis.visibleRange.interval, guard++
    ) {
        duplicateTempInterval = tempInterval;
        if (withIn(tempInterval, axis.visibleRange)) {
            const text: string = formatNumericValue(numberFormatter, isCustom, format, tempInterval);
            axis.visibleLabels.push(createVisibleLabel(text, tempInterval, { ...axis.labelStyle }, text));
        }
    }
    if (tempInterval && (tempInterval + '').indexOf('.') >= 0 && (tempInterval + '').split('.')[1].length > 10) {
        tempInterval = (tempInterval + '').split('.')[1].length > (formatDigits || intervalDigits) ?
            +tempInterval.toFixed(formatDigits || intervalDigits) : tempInterval;
        if (tempInterval <= axis.visibleRange.max) {
            const text: string = formatNumericValue(numberFormatter, isCustom, format, tempInterval);
            axis.visibleLabels.push(createVisibleLabel(text, tempInterval, { ...axis.labelStyle }, text));
        }
    }
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {ResolvedConfig} config - config.
 * @returns {void} No return value.
 */
function calculateVisibleLabelsDateTime(axis: AxisModel, config: ResolvedConfig): void {
    axis.visibleLabels = [];
    let tempInterval: number = axis.visibleRange.min;
    if (axis.minimum === null) {
        tempInterval = alignRangeStart(axis, tempInterval, axis.visibleRange.interval).getTime();
    }
    let guard: number = 0;
    while (tempInterval <= axis.visibleRange.max && guard++ < 10000) {
        const format: DateFormatter = getDateFormat({
            format: findCustomFormats(axis), type: firstToLowerCase(axis.skeletonType), skeleton: getSkeleton(axis)
        }, config.locale);
        axis.format = (v: number | Date) => format(v instanceof Date ? v : new Date(v));
        if (withIn(tempInterval, axis.visibleRange)) {
            const text: string = format(new Date(tempInterval));
            axis.visibleLabels.push(createVisibleLabel(text, tempInterval, { ...axis.labelStyle }, text));
        }
        const actualInterval: number = tempInterval;
        tempInterval = increaseDateTimeInterval(axis, tempInterval, axis.visibleRange.interval).getTime();
        if (actualInterval === tempInterval || isNaN(tempInterval)) { break; }
    }
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {ResolvedConfig} config - config.
 * @returns {void} No return value.
 */
function calculateVisibleLabelsLogarithmic(axis: AxisModel, config: ResolvedConfig): void {
    let tempInterval: number = axis.visibleRange.min;
    axis.visibleLabels = [];
    const axisFormat: string = getNumericFormat(axis);
    const isCustomFormat: boolean = axisFormat.match('{value}') !== null;
    const startValue: number = Math.pow(axis.logBase, axis.visibleRange.min);
    const numberFormatter: NumberFormatter = getNumberFormat({
        format: isCustomFormat ? '' : axisFormat, useGrouping: config.useGroupingSeparator,
        maximumFractionDigits: startValue < 1 ? 20 : 3
    }, config.locale);
    let guard: number = 0;
    for (; tempInterval <= axis.visibleRange.max && guard < 10000; tempInterval += axis.visibleRange.interval, guard++) {
        if (withIn(tempInterval, axis.visibleRange)) {
            const value: number = Math.pow(axis.logBase, tempInterval);
            const text: string = formatNumericValue(numberFormatter, isCustomFormat, axisFormat, value < 1 ? +value.toPrecision(1) : value);
            axis.visibleLabels.push(createVisibleLabel(text, tempInterval, { ...axis.labelStyle }, text));
        }
        if (!(axis.visibleRange.interval > 0)) { break; }
    }
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {ResolvedConfig} config - config.
 * @param {Size} availableSize - availableSize.
 * @returns {void} No return value.
 */
function calculateVisibleLabelsDateTimeCategory(axis: AxisModel, config: ResolvedConfig, availableSize: Size): void {
    axis.visibleLabels = [];
    let previousIndex: number = 0;
    axis.labels.sort((a: string, b: string) => Number(a) - Number(b));
    if (axis.intervalType === 'Auto') {
        calculateDateTimeNiceInterval(axis, availableSize, parseInt(axis.labels[0], 10), parseInt(axis.labels[axis.labels.length - 1], 10));
    } else {
        axis.actualIntervalType = axis.intervalType;
    }
    const format: DateFormatter = getDateFormat({
        format: axis.labelFormat, type: firstToLowerCase(axis.skeletonType), skeleton: getSkeleton(axis)
    }, config.locale);
    axis.format = (v: number | Date) => format(v instanceof Date ? v : new Date(v));
    const values: number[] = axis.labels.map(Number);
    const interval: number = axis.interval ? axis.interval : 1;
    for (let index: number = 0; index < axis.labels.length; index += interval) {
        const currentValue: number = arrayItem(values, index);
        const previousValue: number = arrayItem(values, index - 1);
        if (axis.intervalType === 'Auto') {
            const isWeekStart: boolean = startOfWeek(currentValue, previousValue, axis, index, previousIndex) || !!axis.isIndexed;
            if (isWeekStart && withIn(index, axis.visibleRange)) {
                const text: string = format(new Date(currentValue));
                axis.visibleLabels.push(createVisibleLabel(text, index, { ...axis.labelStyle }, text));
                previousIndex = index;
            }
        } else if (
            (!sameInterval(currentValue, previousValue, axis.actualIntervalType, index) || axis.isIndexed) &&
            withIn(index, axis.visibleRange)
        ) {
            if (isMaximum(index, previousIndex, axis)) {
                const text: string = format(new Date(currentValue));
                axis.visibleLabels.push(createVisibleLabel(text, index, { ...axis.labelStyle }, text));
                previousIndex = index;
            }
        }
    }
}

/* ------------------------------------------------------------------ */
/* processXAxis / processYAxis / calculateGroupingBounds               */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `RangeSeries.processXAxis`.
 *
 * @param {ResolvedConfig} config - config.
 *
 * @param {ProcessedData} data - data.
 * @param {Rect} bounds - bounds.
 * @param {Size} availableSize - availableSize.
 * @returns {AxisModel} The computed result.
 * @private
 */
export function processXAxis(config: ResolvedConfig, data: ProcessedData, bounds: Rect, availableSize: Size): AxisModel {
    const axis: AxisModel = createAxis(config, bounds, 'Horizontal', data.labels, data.indexLabels);
    axis.valueType = config.valueType;
    axis.interval = config.interval;
    axis.minimum = normalizeBound(config, data.labels, config.minimum, true);
    axis.maximum = normalizeBound(config, data.labels, config.maximum, false);
    const size: Size = { width: bounds.width, height: bounds.height };
    switch (config.valueType) {
    case 'DateTime': getActualRangeDateTime(axis, data.xMin, data.xMax, size); break;
    case 'Logarithmic': getActualRangeLogarithmic(axis, data.xMin, data.xMax, size); break;
    case 'DateTimeCategory': getActualRangeCategory(axis, data.xMin, data.xMax, size); break;
    default: getActualRangeDouble(axis, data.xMin, data.xMax, size); break;
    }
    if (config.valueType !== 'Logarithmic') {
        updateActualRange(axis, axis.actualRange.min, axis.actualRange.max, axis.actualRange.interval);
    }
    axis.actualRange.delta = axis.actualRange.max - axis.actualRange.min;
    axis.visibleRange = axis.actualRange;
    switch (config.valueType) {
    case 'DateTime': calculateVisibleLabelsDateTime(axis, config); break;
    case 'Logarithmic': calculateVisibleLabelsLogarithmic(axis, config); break;
    case 'DateTimeCategory': calculateVisibleLabelsDateTimeCategory(axis, config, availableSize); break;
    default: calculateVisibleLabelsDouble(axis, config); break;
    }
    return axis;
}

/**
 * EJ2 `RangeSeries.processYAxis`.
 *
 * @param {ResolvedConfig} config - config.
 *
 * @param {ProcessedData} data - data.
 * @param {Rect} bounds - bounds.
 * @returns {AxisModel} The computed result.
 * @private
 */
export function processYAxis(config: ResolvedConfig, data: ProcessedData, bounds: Rect): AxisModel {
    const axis: AxisModel = createAxis(config, bounds, 'Vertical', [], {});
    let yMin: number = data.yMin;
    let yMax: number = data.yMax;
    if (yMin === yMax) {
        yMax += 1;
        yMin -= 1;
    }
    getActualRangeDouble(axis, yMin, yMax, { width: bounds.width, height: bounds.height });
    updateActualRange(axis, axis.actualRange.min, axis.actualRange.max, axis.actualRange.interval);
    axis.actualRange.delta = axis.actualRange.max - axis.actualRange.min;
    axis.visibleRange = axis.actualRange;
    return axis;
}

/**
 * EJ2 `RangeSeries.calculateGroupingBounds` (mutates `bounds`).
 *
 * @param {ResolvedConfig} config - config.
 *
 * @param {AxisModel} axis - axis.
 * @param {ProcessedData} data - data.
 * @param {Rect} bounds - bounds.
 * @param {IRangeStyle} themeStyle - themeStyle.
 * @param {boolean} hasSeries - hasSeries.
 * @returns {void} No return value.
 * @private
 */
export function calculateGroupingBounds(config: ResolvedConfig, axis: AxisModel, data: ProcessedData, bounds: Rect,
                                        themeStyle: IRangeStyle, hasSeries: boolean): void {
    const padding: number = config.margin.bottom;
    const labelHeight: number = measureText('string', config.labelStyle, themeStyle.axisLabelFont).height;
    const isDtc: boolean = config.valueType === 'DateTimeCategory';
    const xMin: number = isDtc ? parseInt(axis.labels[data.xMin], 10) : data.xMin;
    const xMax: number = isDtc ? parseInt(axis.labels[data.xMax], 10) : data.xMax;
    calculateDateTimeNiceInterval(axis, { width: bounds.width, height: bounds.height }, xMin, xMax, false);
    if (config.enableGrouping && (config.valueType === 'DateTime' || isDtc) &&
        (axis.actualIntervalType !== 'Years' || !hasSeries)) {
        bounds.height -= (config.labelPosition === 'Outside' || !hasSeries) ? padding + labelHeight : (labelHeight + 2 * padding);
    }
    if (!hasSeries) {
        bounds.y += bounds.height / 4;
        bounds.height = bounds.height / 2;
    }
}

/* ------------------------------------------------------------------ */
/* Grid lines and labels (EJ2 RangeNavigatorAxis)                      */
/* ------------------------------------------------------------------ */

interface AxisRenderContext {
    id: string;
    config: ResolvedConfig;
    bounds: Rect;
    themeStyle: IRangeStyle;
    hasSeries: boolean;
    firstLevelLabels: VisibleLabel[];
}

/**
 * @param {RangeIntervalTypeValue} type - type.
 * @returns {RangeIntervalTypeValue} The computed result.
 */
function getSecondaryLabelType(type: RangeIntervalTypeValue): RangeIntervalTypeValue {
    const types: RangeIntervalTypeValue[] = ['Years', 'Quarter', 'Months', 'Weeks', 'Days', 'Hours', 'Minutes', 'Seconds'];
    return (type === 'Years' ? 'Years' : types[types.indexOf(type) - 1]);
}

/**
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {string} text - text.
 * @param {AxisModel} axis - axis.
 * @param {number} index - index.
 * @returns {string} The computed result.
 */
function dateFormats(ctx: AxisRenderContext, text: string, axis: AxisModel, index: number): string {
    let changedText: string = text;
    const isFirstLevel: boolean = ctx.config.enableGrouping && ctx.firstLevelLabels.length === 0;
    switch (axis.actualIntervalType) {
    case 'Quarter':
        if (text.indexOf('Jan') > -1) {
            changedText = !isFirstLevel ? text.replace('Jan', 'Quarter1') : 'Quarter1';
        } else if (text.indexOf('Apr') > -1) {
            changedText = !isFirstLevel ? text.replace('Apr', 'Quarter2') : 'Quarter2';
        } else if (text.indexOf('Jul') > -1) {
            changedText = !isFirstLevel ? text.replace('Jul', 'Quarter3') : 'Quarter3';
        } else if (text.indexOf('Oct') > -1) {
            changedText = !isFirstLevel ? text.replace('Oct', 'Quarter4') : 'Quarter4';
        }
        break;
    case 'Weeks':
        changedText = 'Week' + ++index;
        break;
    default:
        changedText = text;
        break;
    }
    return changedText;
}

/**
 * EJ2 `RangeNavigatorAxis.findAxisLabels` (DateTime).
 *
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {AxisModel} axis - axis.
 * @param {number} interval - interval.
 * @returns {void} No return value.
 */
function findAxisLabels(ctx: AxisRenderContext, axis: AxisModel, interval: number): void {
    axis.visibleLabels = [];
    let start: Date = new Date(axis.visibleRange.min);
    interval = ctx.config.interval ? ctx.config.interval : interval;
    switch (axis.actualIntervalType) {
    case 'Years': start = new Date(start.getFullYear(), 0, 1); break;
    case 'Quarter':
        if (start.getMonth() <= 2) { start = new Date(start.getFullYear(), 0, 1); } else if (start.getMonth() <= 5) {
            start = new Date(start.getFullYear(), 3, 1);
        } else if (start.getMonth() <= 8) { start = new Date(start.getFullYear(), 6, 1); } else {
            start = new Date(start.getFullYear(), 9, 1);
        }
        break;
    case 'Months': start = new Date(start.getFullYear(), start.getMonth()); break;
    case 'Weeks': start = new Date(start.getFullYear(), start.getMonth(), start.getDate() - start.getDay()); break;
    case 'Days': start = new Date(start.getFullYear(), start.getMonth(), start.getDate()); break;
    case 'Hours': start = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours()); break;
    case 'Minutes': start = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()); break;
    case 'Seconds':
        start = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes(), start.getSeconds());
        break;
    }
    let nextInterval: number = start.getTime();
    const format: DateFormatter = getDateFormat({
        format: axis.labelFormat || '', type: firstToLowerCase(axis.skeletonType), skeleton: getSkeleton(axis)
    }, ctx.config.locale);
    let guard: number = 0;
    while (nextInterval <= axis.visibleRange.max && guard++ < 10000) {
        const text: string = dateFormats(ctx, format(new Date(nextInterval)), axis, axis.visibleLabels.length);
        axis.visibleLabels.push(createVisibleLabel(text, nextInterval, ctx.config.labelStyle, text));
        const next: number = increaseDateTimeInterval(axis, nextInterval, interval).getTime();
        if (next === nextInterval || isNaN(next)) { break; }
        nextInterval = next;
    }
}

/**
 * EJ2 `RangeNavigatorAxis.findSecondaryAxisLabels` (DateTimeCategory).
 *
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {AxisModel} axis - axis.
 * @returns {void} No return value.
 */
function findSecondaryAxisLabels(ctx: AxisRenderContext, axis: AxisModel): void {
    axis.visibleLabels = [];
    axis.visibleRange.interval = Math.max(axis.visibleRange.interval, 1);
    let previousIndex: number | undefined;
    const format: DateFormatter = getDateFormat({
        format: axis.labelFormat || '', type: firstToLowerCase(axis.skeleton), skeleton: getSkeleton(axis)
    }, ctx.config.locale);
    const values: number[] = axis.labels.map(Number);
    for (let index: number = Math.ceil(axis.visibleRange.min); index <= axis.visibleRange.max; index += axis.visibleRange.interval) {
        const currentValue: number = arrayItem(values, index);
        const previousValue: number = arrayItem(values, index - axis.visibleRange.interval);
        if ((!sameInterval(currentValue, previousValue, axis.actualIntervalType, index) || axis.isIndexed)
            && withIn(index, axis.visibleRange)
            && isMaximum(index, previousIndex as number, axis)) {
            const currentLabel: Date = new Date(currentValue);
            if (axis.actualIntervalType === 'Quarter') {
                const quarterMonths: number[] = [0, 3, 6, 9];
                const quarterIndex: number = Math.floor(currentLabel.getMonth() / 3);
                currentLabel.setMonth(arrayItem(quarterMonths, quarterIndex));
            }
            const text: string = format(currentLabel);
            axis.visibleLabels.push(createVisibleLabel(
                dateFormats(ctx, text, axis, axis.visibleLabels.length), index, ctx.config.labelStyle, text
            ));
            previousIndex = index;
        }
    }
}

/**
 * @param {AxisModel} axis - axis.
 *
 * @param {number} currentX - currentX.
 * @param {number} currentWidth - currentWidth.
 * @param {number} prevX - prevX.
 * @param {number} prevWidth - prevWidth.
 * @returns {boolean} The computed result.
 */
function isIntersect(axis: AxisModel, currentX: number, currentWidth: number, prevX: number, prevWidth: number): boolean {
    return (axis.isInversed) ? (currentX + currentWidth / 2 > prevX - prevWidth / 2) :
        (currentX - currentWidth / 2 < prevX + prevWidth / 2);
}

/**
 * EJ2 `RangeNavigatorAxis.findSuitableFormat`.
 *
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {AxisModel} axis - axis.
 * @returns {void} No return value.
 */
function findSuitableFormat(ctx: AxisRenderContext, axis: AxisModel): void {
    const labels: VisibleLabel[] = axis.visibleLabels;
    const labelLength: number = labels.length;
    const bounds: Rect = ctx.bounds;
    let prevX: number = 0;
    const interval: number = ctx.config.valueType === 'DateTime' ?
        labelLength > 1 ? (labels[1].value - labels[0].value) : axis.visibleRange.interval : 0;
    for (let index: number = 0; index < labelLength; index++) {
        const label: VisibleLabel = arrayItem(labels, index);
        const previousLabel: VisibleLabel = arrayItem(labels, index - 1);
        let currentX: number = (valueToCoefficient((label.value + interval / 2), axis) * bounds.width) + bounds.x;
        label.size = measureText(label.text, axis.labelStyle, ctx.themeStyle.axisLabelFont);
        if (index === 0 && currentX < bounds.x) {
            currentX = bounds.x + label.size.width / 2;
        }
        if (axis.actualIntervalType === 'Quarter') {
            if (index !== 0) {
                if ((label.text.indexOf('Quarter') > -1) &&
                    (isIntersect(axis, currentX, label.size.width, prevX, previousLabel.size.width))) {
                    labels.forEach((label: VisibleLabel) => { label.text = label.text.toString().replace('Quarter', 'QTR'); });
                    axis.visibleLabels = labels;
                    findSuitableFormat(ctx, axis);
                } else if (isIntersect(axis, currentX, label.size.width, prevX, previousLabel.size.width)) {
                    labels.forEach((label: VisibleLabel) => { label.text = label.text.toString().replace('QTR', 'Q'); });
                    axis.visibleLabels = labels;
                }
            }
        } else if (axis.actualIntervalType === 'Weeks') {
            if ((index !== 0) && ((label.text.indexOf('Week') > -1) &&
                (isIntersect(axis, currentX, label.size.width, prevX, previousLabel.size.width)))) {
                labels.forEach((label: VisibleLabel) => { label.text = label.text.toString().replace('Week', 'W'); });
                axis.visibleLabels = labels;
            }
        }
        prevX = currentX;
    }
}

/**
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {AxisModel} axis - axis.
 * @param {number} index - index.
 * @returns {number} The computed result.
 */
function findAlignment(ctx: AxisRenderContext, axis: AxisModel, index: number): number {
    const label: VisibleLabel = arrayItem(axis.visibleLabels, index);
    const nextLabel: VisibleLabel = arrayItem(axis.visibleLabels, index + 1);
    const bounds: Rect = ctx.bounds;
    return (ctx.config.secondaryLabelAlignment === 'Near' ?
        (valueToCoefficient((label.value), axis) * bounds.width) + bounds.x + label.size.width / 2 :
        (valueToCoefficient((nextLabel ? nextLabel.value : axis.visibleRange.max), axis) * bounds.width) + bounds.x - label.size.width);
}

/**
 * EJ2 `RangeNavigatorAxis.findLabelY`.
 *
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {boolean} isSecondary - isSecondary.
 * @returns {number} The computed result.
 */
function findLabelY(ctx: AxisRenderContext, isSecondary: boolean): number {
    const { config, bounds, hasSeries } = ctx;
    let pointY: number;
    const reference: number = bounds.y + bounds.height;
    const tickHeight: number = config.majorTickLines.height;
    const textHeight: number = measureText('Quarter1 2011', config.labelStyle, ctx.themeStyle.axisLabelFont).height;
    let padding: number = config.labelPosition === 'Inside' ? 3 : 8;
    if ((config.labelPosition === 'Outside' && config.tickPosition === 'Outside') || !hasSeries) {
        pointY = reference + tickHeight + padding + textHeight * 0.75;
    } else if (config.labelPosition === 'Inside' && config.tickPosition === 'Inside') {
        pointY = reference - tickHeight - padding;
    } else if (config.labelPosition === 'Inside' && config.tickPosition === 'Outside') {
        pointY = reference - padding;
    } else {
        pointY = reference + padding + (textHeight * 0.75);
    }
    if (isSecondary) {
        padding = 15;
        if (config.labelPosition === 'Outside' || !hasSeries) {
            pointY += padding + textHeight * 0.75;
        } else {
            pointY = (config.tickPosition === 'Outside' || !hasSeries) ?
                reference + tickHeight + padding + textHeight * 0.75 : reference + padding + textHeight * 0.75;
        }
    }
    return pointY;
}

/**
 * EJ2 `RangeNavigatorAxis.placeAxisLabels`; returns the secondary border path.
 *
 * @param {AxisRenderContext} ctx - ctx.
 *
 * @param {AxisModel} axis - axis.
 * @param {number} pointY - pointY.
 * @param {string} id - id.
 * @param {LabelRenderModel[]} output - output.
 * @returns {string} The computed result.
 */
function placeAxisLabels(ctx: AxisRenderContext, axis: AxisModel, pointY: number, id: string, output: LabelRenderModel[]): string {
    const { config, bounds: rect, themeStyle } = ctx;
    const maxLabels: number = axis.visibleLabels.length;
    let prevLabel: VisibleLabel | undefined;
    let pointX: number = 0;
    const padding: number = 2;
    let border: string = '';
    let prevX: number = config.rtl ? (rect.x + rect.width) : rect.x;
    const intervalType: RangeIntervalTypeValue = axis.actualIntervalType;
    const intervalInTime: number = ((config.labelPlacement === 'Auto' && config.valueType === 'DateTime') || config.labelPlacement === 'BetweenTicks') ?
        maxLabels > 1 ? (axis.visibleLabels[1].value - axis.visibleLabels[0].value) :
            maxLabels ? (axis.visibleRange.max - axis.visibleLabels[0].value) / 2 : 0 : 0;
    if (config.valueType.indexOf('DateTime') > -1 && (intervalType === 'Quarter' || intervalType === 'Weeks')) {
        findSuitableFormat(ctx, axis);
    }
    for (let index: number = 0; index < maxLabels; index++) {
        const label: VisibleLabel = arrayItem(axis.visibleLabels, index);
        label.size = measureText(label.text, axis.labelStyle, themeStyle.axisLabelFont);
        if ((config.secondaryLabelAlignment === 'Middle' || id.indexOf('_AxisLabel_') > -1) &&
            (config.labelPlacement === 'Auto' || config.labelPlacement === 'BetweenTicks')) {
            pointX = (valueToCoefficient((label.value + intervalInTime / 2), axis) * rect.width) + rect.x;
        } else if ((id.indexOf('Secondary') > -1)) {
            pointX = findAlignment(ctx, axis, index);
        }
        if (config.labelPlacement === 'OnTicks' && config.labelPosition === 'Inside') {
            pointX = (valueToCoefficient(label.value, axis) * rect.width) + rect.x + label.size.width / 2 + padding;
        } else if (config.labelPlacement === 'OnTicks' && config.labelPosition === 'Outside') {
            pointX = (valueToCoefficient(label.value, axis) * rect.width) + rect.x;
        }
        const pointXGrid: number = (valueToCoefficient((label.value), axis) * rect.width) + rect.x;
        // edge label placements
        if ((index === 0 || (index === axis.visibleLabels.length - 1 && config.rtl)) && pointX < rect.x) {
            pointX = rect.x + label.size.width / 2;
        }
        if ((index === axis.visibleLabels.length - 1 || (index === 0 && config.rtl)) &&
            ((pointX + label.size.width) > (rect.x + rect.width))) {
            pointX = rect.x + rect.width - label.size.width / 2;
        }
        // secondary axis grid lines
        if (id.indexOf('_SecondaryLabel_') > -1) {
            if (pointX >= rect.x && (rect.x + rect.width) >= pointX) {
                border = border.concat('M ' + pointXGrid + ' ' + pointY + ' L ' + pointXGrid + ' ' + (pointY - label.size.height));
            }
        }
        // smart axis label position
        if (config.labelIntersectAction === 'Hide' && index !== 0 && prevLabel &&
            isIntersect(axis, pointX, label.size.width, prevX, prevLabel.size.width)) {
            continue;
        }
        // label alignment for single visible label
        if (config.secondaryLabelAlignment === 'Middle' && axis.visibleLabels.length === 1) {
            pointX = valueToCoefficient(label.value, axis) + (rect.x + (rect.width / 2));
        }
        const labelStyle: FontModel = config.labelStyle;
        const style: FontModel = {
            size: labelStyle.size, color: labelStyle.color || themeStyle.axisLabelFont.color,
            fontFamily: labelStyle.fontFamily,
            fontStyle: labelStyle.fontStyle,
            fontWeight: labelStyle.fontWeight,
            opacity: labelStyle.opacity,
            textAlignment: labelStyle.textAlignment,
            textOverflow: labelStyle.textOverflow
        };
        output.push({
            id: ctx.id + id + index,
            x: n(pointX),
            y: n(pointY),
            text: label.text,
            style: style,
            color: style.color || themeStyle.labelFontColor,
            cursor: ''
        });
        prevX = pointX;
        prevLabel = label;
    }
    return border;
}

/**
 * EJ2 `renderGridLines` + `renderAxisLabels`.
 *
 * @param {string} id - id.
 *
 * @param {ResolvedConfig} config - config.
 * @param {AxisModel} chartAxis - chartAxis.
 * @param {Rect} bounds - bounds.
 * @param {*} themeStyle - parameter.
 * @param {*} hasSeries - parameter.
 * @returns {AxisRenderModel} The computed result.
 * @private
 */
export function computeAxisRender(
    id: string,
    config: ResolvedConfig,
    chartAxis: AxisModel,
    bounds: Rect,
    themeStyle: IRangeStyle,
    hasSeries: boolean
): AxisRenderModel {
    const ctx: AxisRenderContext = { id, config, bounds, themeStyle, hasSeries, firstLevelLabels: [] };
    const { majorGridLines, majorTickLines } = config;
    const rect: Rect = bounds;
    let majorGrid: string = '';
    let majorTick: string = '';
    const tick: number = (config.tickPosition === 'Outside' || !hasSeries) ?
        rect.y + rect.height + majorTickLines.height : rect.y + rect.height - majorTickLines.height;
    chartAxis.labelStyle = config.labelStyle;
    chartAxis.skeleton = config.skeleton;
    chartAxis.skeletonType = config.skeletonType;
    chartAxis.isChart = false;
    let actualIntervalType: RangeIntervalTypeValue = chartAxis.actualIntervalType;
    if (config.valueType.indexOf('DateTime') > -1) {
        const interval: number = calculateDateTimeNiceInterval(chartAxis, { width: rect.width, height: rect.height },
                                                               chartAxis.doubleRange.start, chartAxis.doubleRange.end, chartAxis.isChart);
        if (config.valueType === 'DateTime') {
            findAxisLabels(ctx, chartAxis, interval);
        }
        actualIntervalType = chartAxis.actualIntervalType;
        if (config.valueType === 'DateTimeCategory' && (actualIntervalType === 'Quarter' || actualIntervalType === 'Weeks')) {
            findSecondaryAxisLabels(ctx, chartAxis);
        }
    }
    const firstLevelLabels: VisibleLabel[] = chartAxis.visibleLabels;
    ctx.firstLevelLabels = firstLevelLabels;
    const lowerValues: number[] = [];
    for (let index: number = 0; index < firstLevelLabels.length; index++) {
        const firstLevelLabel: VisibleLabel = arrayItem(firstLevelLabels, index);
        lowerValues.push(firstLevelLabel.value);
        const pointX: number = (valueToCoefficient(firstLevelLabel.value, chartAxis) * rect.width) + rect.x;
        if (pointX >= rect.x && (rect.x + rect.width) >= pointX) {
            majorGrid = majorGrid.concat('M ' + pointX + ' ' + (bounds.y + bounds.height) + ' L ' + pointX + ' ' + bounds.y + ' ');
            majorTick = majorTick.concat('M ' + (pointX) + ' ' + (rect.y + rect.height) + ' L ' + (pointX) + ' ' + tick + ' ');
        }
    }
    // Axis labels
    const firstLevel: LabelRenderModel[] = [];
    const secondLevel: LabelRenderModel[] = [];
    let pointY: number = findLabelY(ctx, false);
    placeAxisLabels(ctx, chartAxis, pointY, '_AxisLabel_', firstLevel);
    const secondaryAxis: AxisModel = chartAxis;
    secondaryAxis.intervalType = secondaryAxis.actualIntervalType = (config.groupBy || getSecondaryLabelType(chartAxis.actualIntervalType));
    secondaryAxis.labelFormat = '';
    let secondaryBorder: string | null = null;
    let secondLevelLabels: VisibleLabel[] = [];
    if (config.enableGrouping && config.valueType.indexOf('DateTime') > -1 && actualIntervalType !== 'Years') {
        secondaryAxis.visibleRange.interval = 1;
        secondaryAxis.visibleLabels = [];
        const interval: number = calculateDateTimeNiceInterval(
            secondaryAxis,
            { width: bounds.width, height: bounds.height },
            secondaryAxis.doubleRange.start,
            secondaryAxis.doubleRange.end,
            secondaryAxis.isChart
        );
        if (config.valueType === 'DateTime') {
            findAxisLabels(ctx, secondaryAxis, interval);
        } else {
            findSecondaryAxisLabels(ctx, secondaryAxis);
        }
        secondLevelLabels = secondaryAxis.visibleLabels;
        pointY = findLabelY(ctx, true);
        secondaryBorder = placeAxisLabels(ctx, secondaryAxis, pointY, '_SecondaryLabel_', secondLevel);
    }
    return {
        majorGrid,
        majorTick,
        gridColor: hasSeries ? majorGridLines.color || themeStyle.gridLineColor : 'transparent',
        gridWidth: majorGridLines.width,
        gridDashArray: majorGridLines.dashArray,
        tickColor: majorTickLines.color || themeStyle.gridLineColor,
        tickWidth: majorTickLines.width,
        secondaryBorder,
        firstLevel,
        secondLevel,
        labelsCursor: '',
        firstLevelLabels,
        secondLevelLabels,
        lowerValues
    };
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

/**
 * @param {Object} props - The label and theme font.
 *
 * @param {LabelRenderModel} props.label - The label to render.
 * @param {FontModel} props.themeFont - The theme font.
 * @returns {JSX.Element} The rendered axis label.
 */
function LabelText(props: { label: LabelRenderModel; themeFont: FontModel }): JSX.Element {
    const { label } = props;
    const style: ReturnType<typeof fontToSvgStyle> = fontToSvgStyle(label.style, props.themeFont);
    return (
        <text id={label.id} x={label.x} y={label.y} textAnchor="middle" fontSize={style.fontSize} fontFamily={style.fontFamily}
            fontWeight={style.fontWeight} fontStyle={style.fontStyle} opacity={style.opacity} fill={label.color}>
            {label.text}
        </text>
    );
}
/** @private */

export interface RangeAxisRendererProps {
    id: string;
    axis: AxisRenderModel;
    themeFont: FontModel;
    majorTickColor: string;
}

/**
 * Renders `{id}_GridLines` and `{id}_AxisLabels`.
 *
 * @param {RangeAxisRendererProps} props - The axis render properties.
 * @returns {JSX.Element} The rendered axis groups.
 */
function RangeAxisRendererComponent(props: RangeAxisRendererProps): JSX.Element {
    const { id, axis, themeFont } = props;
    return (
        <>
            <g id={id + '_GridLines'}>
                <path id={id + '_MajorGridLine'} fill="transparent" strokeWidth={axis.gridWidth} stroke={axis.gridColor}
                    strokeDasharray={axis.gridDashArray || undefined} d={axis.majorGrid || undefined} />
                <path id={id + '_MajorTickLine'} fill="transparent" strokeWidth={axis.tickWidth} stroke={axis.tickColor}
                    strokeDasharray={axis.gridDashArray || undefined} d={axis.majorTick || undefined} />
                {axis.secondaryBorder !== null && (
                    <path id={id + '_SecondaryMajorLines'} fill="transparent" strokeWidth={axis.tickWidth} stroke={props.majorTickColor}
                        strokeDasharray={axis.gridDashArray || undefined} d={axis.secondaryBorder || undefined} />
                )}
            </g>
            <g id={id + '_AxisLabels'}>
                <g id={id + '_FirstLevelAxisLabels'}>
                    {axis.firstLevel.map((label: LabelRenderModel) => <LabelText key={label.id} label={label} themeFont={themeFont} />)}
                </g>
                <g id={id + '_SecondLevelAxisLabels'}>
                    {axis.secondLevel.map((label: LabelRenderModel) => <LabelText key={label.id} label={label} themeFont={themeFont} />)}
                </g>
            </g>
        </>
    );
}
/** @private */

export const RangeAxisRenderer: NamedExoticComponent<RangeAxisRendererProps> = memo(RangeAxisRendererComponent);
