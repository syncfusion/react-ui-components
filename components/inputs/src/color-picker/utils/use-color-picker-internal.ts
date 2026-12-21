import type { PointerEvent } from 'react';

export const normalisePropValue: (value: string | undefined) => string = (
    value: string | undefined
): string => (value === undefined ? '' : String(value).trim().toLowerCase());

export const calculateAreaSaturationValue: (
    point: { x: number; y: number } | null,
    rect: DOMRect | null
) => { s: number; v: number } | null = (
    point: { x: number; y: number } | null,
    rect: DOMRect | null
): { s: number; v: number } | null => {
    if (!point || !rect) {
        return null;
    }
    const x: number = point.x - rect.left;
    const y: number = point.y - rect.top;
    const s: number = Math.max(0, Math.min(100, (x / rect.width) * 100));
    const v: number = Math.max(0, Math.min(100, 100 - (y / rect.height) * 100));
    return { s, v };
};

export const calculateSliderValue: (
    event: PointerEvent<HTMLDivElement>,
    rect: DOMRect
) => number | null = (
    event: PointerEvent<HTMLDivElement>,
    rect: DOMRect
): number | null => {
    if (rect.width === 0 || !Number.isFinite(event.clientX)) {
        return null;
    }
    return ((event.clientX - rect.left) / rect.width) * 100;
};
