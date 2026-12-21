import { DEFAULT_LARGE_STEP_INTERVALS, MAX_TICK_INTERVALS } from '../constants';
import { decimalsOf } from './validation';

export interface TickDescriptor {
    value: number;
    major: boolean;
}

const MAX_PRECISION: number = 10;

const roundTo: (value: number, precision: number) => number = (value: number, precision: number): number =>
    Number(value.toFixed(precision));

export const boundedInterval: (interval: number, range: number) => number = (interval: number, range: number): number =>
    Math.max(interval, range / MAX_TICK_INTERVALS);

export const defaultLargeStep: (min: number, max: number) => number = (min: number, max: number): number =>
    (max - min) / DEFAULT_LARGE_STEP_INTERVALS;

const isUsable: (interval: number | undefined) => interval is number = (interval: number | undefined): interval is number =>
    typeof interval === 'number' && Number.isFinite(interval) && interval > 0;

export const buildTicks: (min: number, max: number, largeStep: number | undefined, smallStep: number | undefined,
    smallTicks: boolean, step: number) => TickDescriptor[] =
    (min: number, max: number, largeStep: number | undefined, smallStep: number | undefined, smallTicks: boolean,
     step: number): TickDescriptor[] => {
        const range: number = max - min;
        if (range <= 0) {
            return [];
        }
        const large: number = boundedInterval(isUsable(largeStep) ? largeStep : defaultLargeStep(min, max), range);
        const small: number = boundedInterval(isUsable(smallStep) ? smallStep : step, range);
        const precision: number = Math.min(MAX_PRECISION, Math.max(decimalsOf(min), decimalsOf(large), decimalsOf(small)));

        const along: (interval: number) => number[] = (interval: number): number[] => {
            const values: number[] = [];
            const count: number = Math.floor(range / interval + 1e-9);
            for (let i: number = 0; i <= count; i++) {
                values.push(roundTo(min + i * interval, precision));
            }
            return values.filter((v: number): boolean => v <= max);
        };

        const majors: number[] = along(large);
        const ticks: TickDescriptor[] = majors.map((value: number): TickDescriptor => ({ value, major: true }));
        if (smallTicks) {
            const majorSet: Set<number> = new Set<number>(majors);
            along(small).forEach((value: number): void => {
                if (!majorSet.has(value)) {
                    ticks.push({ value, major: false });
                }
            });
            ticks.sort((a: TickDescriptor, b: TickDescriptor): number => a.value - b.value);
        }
        return ticks;
    };
