import { clampValue, snapToStep } from './validation';

export interface LimitWindow {
    start: number;
    end: number;
}

export interface SliderLimitsState {
    min: LimitWindow | null;
    max: LimitWindow | null;
}

export const EMPTY_LIMITS: SliderLimitsState = { min: null, max: null };

const finiteOr: (value: number | undefined, fallback: number) => number = (value: number | undefined, fallback: number): number =>
    (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

export const resolveLimitWindow: (start: number | undefined, end: number | undefined, min: number, max: number) => LimitWindow =
    (start: number | undefined, end: number | undefined, min: number, max: number): LimitWindow => {
        const a: number = clampValue(finiteOr(start, min), min, max);
        const b: number = clampValue(finiteOr(end, max), min, max);
        return a <= b ? { start: a, end: b } : { start: b, end: a };
    };

export const sameWindow: (a: LimitWindow | null, b: LimitWindow | null) => boolean =
    (a: LimitWindow | null, b: LimitWindow | null): boolean =>
        (a === null || b === null ? a === b : a.start === b.start && a.end === b.end);

export const constrainHandleValue: (raw: number, index: number, value: number | number[], min: number, max: number,
    step: number, limits: SliderLimitsState) => number =
    (raw: number, index: number, value: number | number[], min: number, max: number, step: number, limits: SliderLimitsState): number => {
        let next: number = snapToStep(raw, min, max, step);
        const isRange: boolean = Array.isArray(value);
        const window: LimitWindow | null = isRange && index === 1 ? limits.max : limits.min;
        if (window) {
            next = clampValue(next, window.start, window.end);
        }
        if (Array.isArray(value)) {
            next = index === 0 ? Math.min(next, value[1]) : Math.max(next, value[0]);
        }
        return next;
    };
