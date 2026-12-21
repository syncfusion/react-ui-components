import type { PanelConstraints } from '../internal-types';

export const toPixels: (spec: string | number | undefined, area: number, fallback: number) => number =
    (spec: string | number | undefined, area: number, fallback: number): number => {
        if (typeof spec === 'number') {
            return Number.isFinite(spec) ? spec : fallback;
        }
        if (typeof spec !== 'string') {
            return fallback;
        }
        const value: number = parseFloat(spec);
        if (!Number.isFinite(value)) {
            return fallback;
        }
        return spec.trim().endsWith('%') ? (value / 100) * area : value;
    };

const isPercent: (spec: string | number | undefined) => boolean =
    (spec: string | number | undefined): boolean => typeof spec === 'string' && spec.trim().endsWith('%');

const isMissing: (spec: string | number | undefined) => boolean =
    (spec: string | number | undefined): boolean => spec === undefined || !Number.isFinite(toPixels(spec, 100, NaN));

export const resolveSizes: (specs: (string | number)[] | undefined, count: number, area: number) => number[] =
    (specs: (string | number)[] | undefined, count: number, area: number): number[] => {
        const list: (string | number | undefined)[] = [];
        for (let i: number = 0; i < count; i += 1) {
            list.push(specs ? specs[i as number] : undefined);
        }
        const fixed: number = list.reduce((sum: number, spec: string | number | undefined): number =>
            sum + (isMissing(spec) || isPercent(spec) ? 0 : toPixels(spec, area, 0)), 0);
        const remaining: number = Math.max(area - fixed, 0);
        const percentUsed: number = list.reduce((sum: number, spec: string | number | undefined): number =>
            sum + (!isMissing(spec) && isPercent(spec) ? (toPixels(spec, 100, 0) / 100) * remaining : 0), 0);
        const missing: number = list.filter(isMissing).length;
        const share: number = missing > 0 ? Math.max(remaining - percentUsed, 0) / missing : 0;
        const result: number[] = list.map((spec: string | number | undefined): number => {
            if (isMissing(spec)) {
                return share;
            }
            return isPercent(spec) ? (toPixels(spec, 100, 0) / 100) * remaining : toPixels(spec, area, 0);
        });
        const total: number = result.reduce((sum: number, size: number): number => sum + size, 0);
        return total > area && area > 0 ? result.map((size: number): number => (size * area) / total) : result;
    };

export const buildConstraints: (minSize: string | number | undefined, maxSize: string | number | undefined,
    collapsedSize: number, area: number) => PanelConstraints =
    (minSize: string | number | undefined, maxSize: string | number | undefined, collapsedSize: number, area: number): PanelConstraints => {
        const min: number = Math.max(toPixels(minSize, area, 0), 0);
        const max: number = Math.max(toPixels(maxSize, area, Infinity), min);
        return { min, max, collapsedSize: Math.max(collapsedSize, 0) };
    };

export const clamp: (value: number, min: number, max: number) => number =
    (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

export const getRange: (sizes: number[], constraints: PanelConstraints[], index: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], index: number): number[] => {
        const prev: PanelConstraints = constraints[index as number];
        const next: PanelConstraints = constraints[(index + 1) as number];
        const total: number = sizes[index as number] + sizes[(index + 1) as number];
        return [Math.max(prev.min, total - next.max), Math.min(prev.max, total - next.min)];
    };

export const setPairSize: (sizes: number[], constraints: PanelConstraints[], index: number, target: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], index: number, target: number): number[] => {
        if (index < 0 || index + 1 >= sizes.length) {
            return sizes;
        }
        const [low, high]: number[] = getRange(sizes, constraints, index);
        if (low > high) {
            return sizes;
        }
        const total: number = sizes[index as number] + sizes[(index + 1) as number];
        const first: number = clamp(target, low, high);
        if (first === sizes[index as number]) {
            return sizes;
        }
        const next: number[] = sizes.slice();
        next[index as number] = first;
        next[(index + 1) as number] = total - first;
        return next;
    };

export const applyDelta: (sizes: number[], constraints: PanelConstraints[], index: number, delta: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], index: number, delta: number): number[] =>
        setPairSize(sizes, constraints, index, sizes[index as number] + delta);

export const moveToStart: (sizes: number[], constraints: PanelConstraints[], index: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], index: number): number[] =>
        setPairSize(sizes, constraints, index, -Infinity);

export const moveToEnd: (sizes: number[], constraints: PanelConstraints[], index: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], index: number): number[] =>
        setPairSize(sizes, constraints, index, Infinity);

export const sameSizes: (a: number[], b: number[]) => boolean =
    (a: number[], b: number[]): boolean => a.length === b.length && a.every((v: number, i: number): boolean => v === b[i as number]);

export const collapsePair: (sizes: number[], constraints: PanelConstraints[], target: number, other: number) => number[] =
    (sizes: number[], constraints: PanelConstraints[], target: number, other: number): number[] => {
        const total: number = sizes[target as number] + sizes[other as number];
        const next: number[] = sizes.slice();
        next[target as number] = Math.min(constraints[target as number].collapsedSize, total);
        next[other as number] = total - next[target as number];
        return next;
    };

export const expandPair: (sizes: number[], target: number, other: number, stored: number) => number[] =
    (sizes: number[], target: number, other: number, stored: number): number[] => {
        const total: number = sizes[target as number] + sizes[other as number];
        const next: number[] = sizes.slice();
        next[target as number] = clamp(stored, 0, total);
        next[other as number] = total - next[target as number];
        return next;
    };
