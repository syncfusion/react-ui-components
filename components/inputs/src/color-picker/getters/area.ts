import { useCallback, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { Hsva } from '../color-core';
import { calculateAreaSaturationValue } from '../utils/use-color-picker-internal';
import type { PropGetterFactoryArgs } from './types';
import type { ColorPickerAreaTooltipProps } from '../internal-types';

export const useAreaPropGetters: (args: PropGetterFactoryArgs) => {
    getAreaProps: () => HTMLAttributes<HTMLDivElement>;
    getAreaThumbProps: () => HTMLAttributes<HTMLDivElement>;
    getAreaTooltipProps: () => ColorPickerAreaTooltipProps;
} = (args: PropGetterFactoryArgs) => {
    const {
        l10n, state, applyHsva, areaFrameRef, areaRectRef, areaPointRef, areaEventRef
    } = args;

    const [tooltipOpen, setTooltipOpen] = useState<boolean>(false);
    const pressPointRef: RefObject<{ x: number; y: number } | null> = useRef<{ x: number; y: number } | null>(null);

    const flush: () => void = useCallback((): void => {
        areaFrameRef.current = null;
        const sv: { s: number; v: number } | null = calculateAreaSaturationValue(
            areaPointRef.current,
            areaRectRef.current
        );
        if (sv) {
            applyHsva({ ...state.pending, ...sv }, 'picker', areaEventRef.current ?? undefined);
        }
    }, [applyHsva, areaEventRef, areaPointRef, areaRectRef, state.pending]);

    const setPoint: (event: PointerEvent<HTMLDivElement>) => boolean = useCallback((
        event: PointerEvent<HTMLDivElement>
    ): boolean => {
        if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
            return false;
        }
        areaPointRef.current = { x: event.clientX, y: event.clientY };
        areaEventRef.current = event;
        return true;
    }, [areaEventRef, areaPointRef]);

    const handlePointerMove: (event: PointerEvent<HTMLDivElement>) => void = useCallback(
        (event: PointerEvent<HTMLDivElement>): void => {
            if (event.buttons === 0 || !setPoint(event)) {
                return;
            }
            const press: { x: number; y: number } | null = pressPointRef.current;
            if (!tooltipOpen && press && (event.clientX !== press.x || event.clientY !== press.y)) {
                setTooltipOpen(true);
            }
            if (areaFrameRef.current === null) {
                areaFrameRef.current = requestAnimationFrame(flush);
            }
        },
        [areaFrameRef, flush, setPoint, tooltipOpen]
    );

    const handlePointerDown: (event: PointerEvent<HTMLDivElement>) => void = useCallback(
        (event: PointerEvent<HTMLDivElement>): void => {
            const rect: DOMRect = event.currentTarget.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) {
                return;
            }
            areaRectRef.current = rect;
            pressPointRef.current = {
                x: event.clientX,
                y: event.clientY
            };
            event.currentTarget.setPointerCapture?.(event.pointerId);
            if (setPoint(event)) {
                flush();
            }
        },
        [areaRectRef, flush, setPoint]
    );

    const handlePointerUp: (event: PointerEvent<HTMLDivElement>) => void = useCallback(
        (event: PointerEvent<HTMLDivElement>): void => {
            if (areaFrameRef.current !== null) {
                cancelAnimationFrame(areaFrameRef.current);
                areaFrameRef.current = null;
            }
            if (setPoint(event)) {
                flush();
            }
            event.currentTarget.releasePointerCapture?.(event.pointerId);
            pressPointRef.current = null;
            setTooltipOpen(false);
        },
        [areaFrameRef, flush, setPoint]
    );

    const handlePointerCancel: () => void = useCallback((): void => {
        pressPointRef.current = null;
        setTooltipOpen(false);
    }, []);

    const handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void = useCallback(
        (event: KeyboardEvent<HTMLDivElement>): void => {
            const hsvaCopy: Hsva = state.pending;
            const step: number = event.shiftKey ? 10 : 1;
            let s: number = hsvaCopy.s;
            let v: number = hsvaCopy.v;
            switch (event.key) {
            case 'ArrowLeft':
                s = Math.max(0, s - step);
                break;
            case 'ArrowRight':
                s = Math.min(100, s + step);
                break;
            case 'ArrowUp':
                v = Math.min(100, v + step);
                break;
            case 'ArrowDown':
                v = Math.max(0, v - step);
                break;
            case 'Home':
                s = 0;
                v = 100;
                break;
            case 'End':
                s = 0;
                v = 0;
                break;
            default:
                return;
            }
            event.preventDefault();
            applyHsva({ ...hsvaCopy, s, v }, 'picker', event);
        },
        [applyHsva, state.pending]
    );

    const getAreaProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        const hsvaCopy: Hsva = state.pending;
        return {
            'data-colorpicker-area': true,
            style: { '--sf-area-hue': String(hsvaCopy.h) },
            role: 'slider' as const,
            'aria-roledescription': '2D slider',
            'aria-label': l10n.colorArea,
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round(hsvaCopy.s),
            tabIndex: 0,
            'aria-valuetext': `${l10n.saturation} ${Math.round(hsvaCopy.s)}%, ${l10n.value.toLowerCase()} ${Math.round(hsvaCopy.v)}%, ${state.committed.slice(0, 7)}`,
            onPointerDown: handlePointerDown,
            onPointerMove: handlePointerMove,
            onPointerUp: handlePointerUp,
            onPointerCancel: handlePointerCancel,
            onKeyDown: handleKeyDown
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [
        handleKeyDown, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel,
        state.committed, state.pending, l10n.saturation, l10n.value, l10n.colorArea
    ]);

    const areaColor: string = useMemo((): string => {
        const { h, s, v }: Hsva = state.pending;
        const value: number = v / 100;
        const lightness: number = value * (1 - s / 200);
        const saturation: number = lightness === 0 || lightness === 1 ? 0 : (value - lightness) / Math.min(lightness, 1 - lightness);
        return `hsl(${h}, ${(saturation * 100).toFixed(2)}%, ${(lightness * 100).toFixed(2)}%)`;
    }, [state.pending]);

    const getAreaThumbProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        const hsvaCopy: Hsva = state.pending;
        return {
            'data-colorpicker-area-thumb': true,
            'data-colorpicker-area-thumb-hidden': tooltipOpen,
            'aria-hidden': true,
            style: {
                left: hsvaCopy.s + '%',
                top: (100 - hsvaCopy.v) + '%',
                background: areaColor
            }
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [state.pending, areaColor, tooltipOpen]);

    const getAreaTooltipProps: () => ColorPickerAreaTooltipProps = useCallback((): ColorPickerAreaTooltipProps => {
        return {
            open: tooltipOpen,
            color: areaColor,
            'data-colorpicker-area-tooltip-color': true
        } as ColorPickerAreaTooltipProps;
    }, [areaColor, tooltipOpen]);

    return {
        getAreaProps,
        getAreaThumbProps,
        getAreaTooltipProps
    };
};
