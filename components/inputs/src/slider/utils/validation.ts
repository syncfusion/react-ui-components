export const clampValue: (value: number, min: number, max: number) => number =
    (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const normalizeMinMax: (min?: number, max?: number) => { min: number; max: number } =
    (min?: number, max?: number): { min: number; max: number } => {
        let safeMin: number = min === undefined ? 0 : min;
        let safeMax: number = max === undefined ? 100 : max;
        if (!Number.isFinite(safeMin)) {
            safeMin = 0;
        }
        if (!Number.isFinite(safeMax)) {
            safeMax = 100;
        }
        if (safeMax < safeMin) {
            return { min: safeMax, max: safeMin };
        }
        return { min: safeMin, max: safeMax };
    };

export const normalizeStep: (step: number | undefined, min: number, max: number) => number =
    (step: number | undefined, min: number, max: number): number => {
        let safeStep: number = step === undefined ? 1 : step;
        if (!Number.isFinite(safeStep) || safeStep <= 0) {
            safeStep = 1;
        }
        const range: number = max - min;
        if (range > 0 && safeStep > range) {
            safeStep = range;
        }
        return safeStep;
    };

export const decimalsOf: (n: number) => number = (n: number): number => {
    if (!Number.isFinite(n)) {
        return 0;
    }
    const text: string = String(n);
    const exp: RegExpMatchArray | null = text.match(/e-(\d+)$/);
    if (exp) {
        return Number(exp[1]);
    }
    const dot: number = text.indexOf('.');
    return dot === -1 ? 0 : text.length - dot - 1;
};

export const snapToStep: (value: number, min: number, max: number, step: number) => number =
    (value: number, min: number, max: number, step: number): number => {
        const snapped: number = min + Math.round((value - min) / step) * step;
        const precision: number = Math.min(20, Math.max(decimalsOf(step), decimalsOf(min)));
        return clampValue(Number(snapped.toFixed(precision)), min, max);
    };

export const normalizeValue: (value: number | number[], min: number, max: number, report?: boolean) => number | number[] =
    (value: number | number[], min: number, max: number): number | number[] => {
        const fix: (n: number) => number = (n: number): number => {
            if (typeof n !== 'number' || Number.isNaN(n)) {
                return min;
            }
            return clampValue(n, min, max);
        };
        if (Array.isArray(value)) {
            const first: number = fix(value[0]);
            const second: number = fix(value.length > 1 ? value[1] : value[0]);
            return first <= second ? [first, second] : [second, first];
        }
        return fix(value);
    };
