import type { Rgba } from './types';

export const equalRgba: (firstColor: Rgba, secondColor: Rgba, tolerance?: number) => boolean =
    (firstColor: Rgba, secondColor: Rgba, tolerance: number = 1): boolean => (
        Math.abs(firstColor.r - secondColor.r) <= tolerance &&
        Math.abs(firstColor.g - secondColor.g) <= tolerance &&
        Math.abs(firstColor.b - secondColor.b) <= tolerance &&
        Math.abs(firstColor.a - secondColor.a) <= tolerance / 255
    );

export const sameHex: (firstHex: string, secondHex: string) => boolean =
    (firstHex: string, secondHex: string): boolean => {
        if (firstHex === secondHex) {
            return true;
        }
        return firstHex.toLowerCase() === secondHex.toLowerCase();
    };
