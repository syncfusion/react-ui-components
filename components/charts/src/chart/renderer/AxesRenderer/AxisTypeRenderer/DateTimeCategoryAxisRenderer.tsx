/**
 * DateTime Category axis type renderer.
 *
 * Handles range calculation for the `DateTimeCategory` axis kind. The axis uses the same
 * category-shaped slot layout as the Category axis (one equal-width slot per data point,
 * keyed by array index). It delegates range, interval, padding, and visible-label
 * generation to the Category renderer, then resolves the CLDR skeleton on top.
 */

import { DateFormatOptions, getDateFormat } from '@syncfusion/react-base';
import { IntervalType } from '../../..';
import { AxisModel, Chart, ChartSizeProps } from '../../../chart-area/chart-interfaces';
import { firstToLowerCase, withIn } from '../../../utils/helper';
import { applyRangePadding, getActualRange } from './CategoryAxisRenderer';
import { calculateDateTimeNiceInterval, getSkeleton } from './DateTimeAxisRenderer';
import { calculateRange, DoubleRange, triggerLabelRender } from './DoubleAxisRenderer';
import { getMaxLabelWidth } from './AxisUtils';

/**
 * Calculates the range and interval for a DateTime Category axis within a chart.
 *
 * Delegates to category-axis calculations for index-space range, interval, and label
 * generation (same slot-per-data-point layout) then resolves the CLDR skeleton for
 * label formatting.
 *
 * @param {ChartSizeProps} size - The dimensions of the chart area.
 * @param {AxisModel} axis  - The axis model to be calculated.
 * @param {Chart} chart      - The chart instance.
 * @returns {void}
 * @private
 */
export function calculateDateTimeCategoryAxis(
    size: ChartSizeProps,
    axis: AxisModel,
    chart: Chart
): void {

    const categoryRange: DoubleRange = {
        min: null,
        max: null
    };
    calculateRange(axis, chart, categoryRange as Required<DoubleRange>);
    getActualRange(axis, size, categoryRange as Required<DoubleRange>);
    applyRangePadding(axis, size);
    calculateVisibleLabels(size, axis);
}

/**
 * Calculates visible labels for DateTime Category axis.
 *
 * @param {ChartSizeProps} size - The dimensions of the chart area.
 * @param {AxisModel} axis - The axis model to calculate labels for.
 * @returns {void}
 * @private
 */
export function calculateVisibleLabels(
    size: ChartSizeProps,
    axis: AxisModel
): void {

    axis.visibleLabels = [];
    if (axis.intervalType === 'Auto') {
        calculateDateTimeNiceInterval(
            axis, size, parseInt(axis.labels[0], 10),
            parseInt(axis.labels[axis.labels.length - 1], 10)
        );
    } else {
        axis.actualIntervalType = axis.intervalType as IntervalType;
    }
    const option: DateFormatOptions = {
        locale: axis.chart.locale,
        format: axis.labelStyle.format,
        type: firstToLowerCase(axis.skeletonType as string),
        skeleton: getSkeleton(axis)
    };
    axis.format = getDateFormat(option);

    let i: number = 0;
    const interval: number = axis.interval ? axis.interval : 1;
    for (; i < axis.labels.length; i += interval) {
        if (!sameInterval(axis.labels.map(Number)[i as number], axis.labels.map(Number)[i - 1], axis.actualIntervalType, i)
            || axis.indexed) {
            if (withIn(i, axis.visibleRange)) {
                triggerLabelRender(
                    i, (axis.indexed ? getIndexedAxisLabel(axis.labels[i as number], axis.format) :
                        axis.format(new Date(axis.labels.map(Number)[i as number]))),
                    axis.labelStyle, axis
                );
            }
        }
    }
    getMaxLabelWidth(axis.chart, axis);
}

/**
 * Checks if consecutive datetime values belong to the same interval.
 *
 * @param {number} currentDate - The current date timestamp.
 * @param {number} previousDate - The previous date timestamp.
 * @param {IntervalType} type - The interval type to check.
 * @param {number} index - The current index.
 * @returns {boolean} - True if dates belong to the same interval.
 * @private
 */
function sameInterval(currentDate: number, previousDate: number, type: IntervalType, index: number): boolean {
    let sameValue: boolean = false;
    if (index === 0) {
        sameValue = false;
    } else {
        switch (type) {
        case 'Years':
            sameValue = new Date(currentDate).getFullYear() === new Date(previousDate).getFullYear();
            break;
        case 'Months':
            sameValue = new Date(currentDate).getFullYear() === new Date(previousDate).getFullYear() &&
                new Date(currentDate).getMonth() === new Date(previousDate).getMonth();
            break;
        case 'Days':
            sameValue = (Math.abs(currentDate - previousDate) < 24 * 60 * 60 * 1000 &&
                new Date(currentDate).getDay() === new Date(previousDate).getDay());
            break;
        case 'Hours':
            sameValue = (Math.abs(currentDate - previousDate) < 60 * 60 * 1000 &&
                new Date(currentDate).getDay() === new Date(previousDate).getDay());
            break;
        case 'Minutes':
            sameValue = (Math.abs(currentDate - previousDate) < 60 * 1000 &&
                new Date(currentDate).getMinutes() === new Date(previousDate).getMinutes());
            break;
        case 'Seconds':
            sameValue = (Math.abs(currentDate - previousDate) < 1000 &&
                new Date(currentDate).getDay() === new Date(previousDate).getDay());
            break;
        }
    }
    return sameValue;
}

/**
 * Formats an indexed axis label with applied date formatting.
 *
 * @param {string} value - The indexed label value (comma-separated timestamps).
 * @param {Function} format - The date formatting function.
 * @returns {string} - The formatted label.
 * @private
 */
function getIndexedAxisLabel(value: string, format: Function): string {
    const texts: string[] = value.split(',');
    for (let i: number = 0; i < texts.length; i++) {
        texts[i as number] = format(new Date(parseInt(texts[i as number], 10)));
    }
    return texts.join(', ');
}
