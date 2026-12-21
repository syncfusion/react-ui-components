import { useReducer, type Dispatch } from 'react';
import type { ColorAction, ColorPickerState } from '../internal-types';
import { ColorPickerMode, type ColorInputFormat } from '../types';
import { colorReducer } from '../state/reducer';
import { buildInitial } from '../state/build-initial';
export { buildInitial } from '../state/build-initial';
import { rgbaToHsva, parse, type Rgba, type Hsva } from '../color-core';

/**
 * Options used to initialize the color picker state.
 *
 * @private
 */
interface UseColorPickerStateOptions {
    value?: string;
    defaultValue?: string;
    inputFormat?: ColorInputFormat;
    mode?: ColorPickerMode;
}

type UseColorPickerStateResult = [ColorPickerState, Dispatch<ColorAction>];

/**
 * Creates the reducer-backed color picker state.
 *
 * @param {UseColorPickerStateOptions} options - The initial value and format options.
 * @returns {UseColorPickerStateResult} The current state and its dispatcher.
 * @private
 */
export const useColorPickerState: (options: UseColorPickerStateOptions) => UseColorPickerStateResult =
    (options: UseColorPickerStateOptions): UseColorPickerStateResult => {
        const [state, dispatch] = useReducer(colorReducer, options, buildInitial);
        return [state, dispatch];
    };

/**
 * Converts a supported color input to HSVA.
 *
 * @param {unknown} input - The input to parse.
 * @returns {Hsva | null} The parsed HSVA value, or null when invalid.
 * @private
 */
export const hsvaFromInput: (input: unknown) => Hsva | null = (input: unknown): Hsva | null => {
    if (input === null || input === undefined) {
        return null;
    }
    if (typeof input === 'object' && 'h' in input) {
        const obj: Record<string, unknown> = input as Record<string, unknown>;
        const h: number = Number(obj.h);
        const s: number = Number(obj.s);
        const v: number = Number(obj.v);
        const a: number = obj.a !== undefined ? Number(obj.a) : 1;
        if ([h, s, v, a].some((n: number) => Number.isNaN(n))) {
            return null;
        }
        return { h, s, v, a };
    }
    if (typeof input === 'object' && 'r' in input && 'g' in input && 'b' in input && 'a' in input) {
        const obj: Record<string, unknown> = input as Record<string, unknown>;
        const rgba: Rgba = {
            r: Number(obj.r),
            g: Number(obj.g),
            b: Number(obj.b),
            a: Number(obj.a)
        };
        if ([rgba.r, rgba.g, rgba.b, rgba.a].some((n: number) => Number.isNaN(n))) {
            return null;
        }
        return rgbaToHsva(rgba);
    }
    if (typeof input !== 'string') {
        return null;
    }
    const rgba: Rgba | null = parse(input);
    if (rgba === null) {
        return null;
    }
    return rgbaToHsva(rgba);
};

