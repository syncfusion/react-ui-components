import { IL10n, L10n } from '@syncfusion/react-base';

export interface SliderLocale {
    slider: string;
    minimum: string;
    maximum: string;
    value: string;
    increment: string;
    decrement: string;
}

export const getSliderLocale: (locale: string) => SliderLocale = (locale: string): SliderLocale => {
    const l10n: IL10n = L10n('slider', {
        slider: 'Slider',
        minimum: 'Minimum',
        maximum: 'Maximum',
        value: 'Value',
        increment: 'Increment value',
        decrement: 'Decrement value'
    }, locale);
    return {
        slider: l10n.getConstant('slider'),
        minimum: l10n.getConstant('minimum'),
        maximum: l10n.getConstant('maximum'),
        value: l10n.getConstant('value'),
        increment: l10n.getConstant('increment'),
        decrement: l10n.getConstant('decrement')
    };
};
