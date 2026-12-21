import { PeriodProps } from './interfaces';

/**
 * Default periods used when the `periods` property of the period selector is not provided.
 *
 * @private
 */
export const DEFAULT_PERIODS: PeriodProps[] = [
    { text: '1M', intervalType: 'Months', interval: 1 },
    { text: '3M', intervalType: 'Months', interval: 3 },
    { text: '6M', intervalType: 'Months', interval: 6 },
    { text: 'YTD', intervalType: 'YTD' },
    { text: '1Y', intervalType: 'Years', interval: 1 },
    { text: 'All', intervalType: 'All', selected: true }
];

/**
 * Default values of the period selector properties.
 *
 * @private
 */
export const defaultPeriodSelectorProps: {
    width: string;
    showDateRangePicker: boolean;
    dateFormat: string;
    disabled: boolean;
    overflowMode: 'Scrollable';
    ariaLabel: string;
} = {
    width: '100%',
    showDateRangePicker: false,
    dateFormat: 'MMM d, y',
    disabled: false,
    overflowMode: 'Scrollable',
    ariaLabel: 'Period selector'
};
