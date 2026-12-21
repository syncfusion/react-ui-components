import { type ColorPickerState, DEFAULT_COLOR_VALUE } from '../internal-types';
import { ColorPickerMode, ColorInputFormat } from '../types';
import { parse, rgbaToHsva, rgbaToHex, type Rgba, type Hsva } from '../color-core';

interface InitialOptions {
    value?: string;
    defaultValue?: string;
    inputFormat?: ColorInputFormat;
    mode?: ColorPickerMode;
}

export const buildInitial: (options: InitialOptions) => ColorPickerState =
    (options: InitialOptions): ColorPickerState => {
        const rawSeed: string | undefined = options.value !== undefined ? options.value : options.defaultValue;
        const isNoColor: boolean = rawSeed !== undefined && String(rawSeed).trim().length === 0;
        const seed: string = isNoColor ? DEFAULT_COLOR_VALUE : options.value !== undefined
            ? normaliseOrDefault(String(options.value))
            : (options.defaultValue !== undefined
                ? normaliseOrDefault(String(options.defaultValue))
                : DEFAULT_COLOR_VALUE);
        const defaultColor: string = normaliseOrDefault(seed);
        const normalised: string = isNoColor ? '' : defaultColor;
        const rgba: Rgba | null = parse(defaultColor);
        const hsva: Hsva = rgba === null
            ? rgbaToHsva({ r: 0, g: 128, b: 0, a: 1 })
            : rgbaToHsva(rgba);
        return {
            committed: normalised,
            pending: hsva,
            pendingNoColor: isNoColor,
            recent: [],
            openedWith: normalised,
            mode: options.mode ?? ColorPickerMode.Picker,
            inputFormat: options.inputFormat ?? ColorInputFormat.Rgb,
            open: false,
            lastEmitted: normalised,
            hasApplyButton: false
        };
    };

const normaliseOrDefault: (value: string) => string = (value: string): string => {
    const trimmed: string = value.trim();
    if (trimmed.length === 0) {
        return DEFAULT_COLOR_VALUE;
    }
    const rgba: Rgba | null = parse(trimmed);
    if (rgba === null) {
        return DEFAULT_COLOR_VALUE;
    }
    return rgbaToHex(rgba);
};
