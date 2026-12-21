import type { RegisteredHandle } from '../internal-types';

export const valuesEqual: (a: number | number[], b: number | number[]) => boolean =
    (a: number | number[], b: number | number[]): boolean => {
        if (Array.isArray(a) && Array.isArray(b)) {
            return a[0] === b[0] && a[1] === b[1];
        }
        if (Array.isArray(a) || Array.isArray(b)) {
            return false;
        }
        return a === b;
    };

export const registerHandle: (registry: Map<number, RegisteredHandle>, index: number, ref: HTMLElement, locked?: boolean) => void =
    (registry: Map<number, RegisteredHandle>, index: number, ref: HTMLElement, locked?: boolean): void => {
        const existing: RegisteredHandle | undefined = registry.get(index);
        registry.set(index, { index, ref, locked: locked ?? (existing ? existing.locked : false) });
    };

export const unregisterHandle: (registry: Map<number, RegisteredHandle>, index: number, ref: HTMLElement) => void =
    (registry: Map<number, RegisteredHandle>, index: number, ref: HTMLElement): void => {
        if (registry.get(index)?.ref === ref) {
            registry.delete(index);
        }
    };

export const getNearestHandleIndex: (centers: number[], pointer: number) => number =
    (centers: number[], pointer: number): number => {
        let nearest: number = 0;
        let best: number = Infinity;
        centers.forEach((center: number, index: number): void => {
            const distance: number = Math.abs(pointer - center);
            if (distance <= best) {
                best = distance;
                nearest = index;
            }
        });
        return nearest;
    };
