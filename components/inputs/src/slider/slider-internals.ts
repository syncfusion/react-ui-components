import type { SliderInternals } from './internal-types';
import type { UseSliderResult } from './types';

const internalsByResult: WeakMap<UseSliderResult, SliderInternals> = new WeakMap<UseSliderResult, SliderInternals>();

export const attachSliderInternals: (result: UseSliderResult, internals: SliderInternals) => void =
    (result: UseSliderResult, internals: SliderInternals): void => {
        internalsByResult.set(result, internals);
    };

export const getSliderInternals: (result: UseSliderResult) => SliderInternals = (result: UseSliderResult): SliderInternals => {
    const internals: SliderInternals | undefined = internalsByResult.get(result);
    if (!internals) {
        throw new Error('getSliderInternals expects the result of useSlider');
    }
    return internals;
};
