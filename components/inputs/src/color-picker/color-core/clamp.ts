export const clamp: (value: number, min: number, max: number) => number = (value: number, min: number, max: number): number => {
    if (Number.isNaN(value)) {
        return value;
    }
    if (value < min) {
        return min;
    }
    if (value > max) {
        return max;
    }
    return value;
};

export const round: (value: number) => number = (value: number): number => Math.round(value);

export const clampChannel: (value: number) => number = (value: number): number => round(clamp(value, 0, 255));

export const wrapHue: (value: number) => number = (value: number): number => {
    if (Number.isNaN(value)) {
        return value;
    }
    const wrapped: number = value % 360;
    if (wrapped < 0) {
        return wrapped + 360;
    }
    return wrapped;
};
