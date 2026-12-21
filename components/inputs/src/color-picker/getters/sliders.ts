import { useCallback, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type SyntheticEvent } from 'react';
import { hsvaToRgba, type Rgba, type Hsva } from '../color-core';
import { calculateSliderValue } from '../utils/use-color-picker-internal';
import type { PropGetterFactoryArgs } from './types';

export const useSliderPropGetters: (args: PropGetterFactoryArgs) => {
    getHueSliderTrackProps: () => HTMLAttributes<HTMLDivElement>;
    getAlphaSliderTrackProps: () => HTMLAttributes<HTMLDivElement>;
    getSliderThumbProps: (kind?: 'hue' | 'opacity') => HTMLAttributes<HTMLDivElement>;
} = (args: PropGetterFactoryArgs) => {
    const { state, applyHsva } = args;

    const commitTrackValue: (
        kind: 'hue' | 'opacity',
        percent: number,
        event: SyntheticEvent
    ) => void = useCallback((
        kind: 'hue' | 'opacity',
        percent: number,
        event: SyntheticEvent
    ): void => {
        const clamped: number = Math.max(0, Math.min(100, percent));
        applyHsva(
            kind === 'hue'
                ? { ...state.pending, h: (clamped / 100) * 360 }
                : { ...state.pending, a: clamped / 100 },
            kind,
            event
        );
    }, [applyHsva, state.pending]);

    const handleTrackPointerUp: (kind: 'hue' | 'opacity', event: PointerEvent<HTMLDivElement>) => void = useCallback(
        (kind: 'hue' | 'opacity', event: PointerEvent<HTMLDivElement>): void => {
            event.currentTarget.releasePointerCapture?.(event.pointerId);
            const value: number | null = calculateSliderValue(
                event,
                event.currentTarget.getBoundingClientRect()
            );
            if (value !== null) {
                commitTrackValue(kind, value, event);
            }
        },
        [commitTrackValue]
    );

    const handleTrackPointerMove: (
        kind: 'hue' | 'opacity',
        event: PointerEvent<HTMLDivElement>
    ) => void = useCallback((
        kind: 'hue' | 'opacity',
        event: PointerEvent<HTMLDivElement>
    ): void => {
        if (event.buttons === 0) {
            return;
        }
        const value: number | null = calculateSliderValue(
            event,
            event.currentTarget.getBoundingClientRect()
        );
        if (value !== null) {
            commitTrackValue(kind, value, event);
        }
    }, [commitTrackValue]);

    const handleTrackPointerDown: (
        kind: 'hue' | 'opacity',
        event: PointerEvent<HTMLDivElement>
    ) => void = useCallback((
        kind: 'hue' | 'opacity',
        event: PointerEvent<HTMLDivElement>
    ): void => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const value: number | null = calculateSliderValue(
            event,
            event.currentTarget.getBoundingClientRect()
        );
        if (value !== null) {
            commitTrackValue(kind, value, event);
        }
    }, [commitTrackValue]);

    const trackHandlers: (
        kind: 'hue' | 'opacity'
    ) => HTMLAttributes<HTMLDivElement> = useCallback((kind: 'hue' | 'opacity') => {
        return {
            onPointerDown: (event: PointerEvent<HTMLDivElement>): void => handleTrackPointerDown(kind, event),
            onPointerMove: (event: PointerEvent<HTMLDivElement>): void => handleTrackPointerMove(kind, event),
            onPointerUp: (event: PointerEvent<HTMLDivElement>): void => handleTrackPointerUp(kind, event)
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [
        handleTrackPointerDown, handleTrackPointerMove, handleTrackPointerUp
    ]);

    const handleSliderThumbKeyDown: (
        kind: 'hue' | 'opacity',
        event: KeyboardEvent<HTMLDivElement>
    ) => void = useCallback((
        kind: 'hue' | 'opacity',
        event: KeyboardEvent<HTMLDivElement>
    ): void => {
        const hsvaCopy: Hsva = state.pending;
        const current: number = kind === 'hue' ? (hsvaCopy.h / 360) * 100 : hsvaCopy.a * 100;
        const unit: number = kind === 'hue' ? 100 / 360 : 1;
        const step: number = (event.shiftKey ? 10 : 1) * unit;
        let next: number;
        switch (event.key) {
        case 'ArrowRight':
        case 'ArrowUp':
            next = current + step;
            break;
        case 'ArrowLeft':
        case 'ArrowDown':
            next = current - step;
            break;
        case 'Home':
            next = 0;
            break;
        case 'End':
            next = 100;
            break;
        default:
            return;
        }
        event.preventDefault();
        commitTrackValue(kind, next, event);
    }, [commitTrackValue, state.pending]);

    const handleHueThumbKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void = useCallback(
        (event: KeyboardEvent<HTMLDivElement>): void => handleSliderThumbKeyDown('hue', event),
        [handleSliderThumbKeyDown]
    );

    const handleOpacityThumbKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void = useCallback(
        (event: KeyboardEvent<HTMLDivElement>): void => handleSliderThumbKeyDown('opacity', event),
        [handleSliderThumbKeyDown]
    );

    const getHueSliderTrackProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        const hsvaCopy: Hsva = state.pending;
        return {
            ...trackHandlers('hue'),
            'data-colorpicker-hue-slider': true,
            style: {
                '--sf-hue-percent': String((hsvaCopy.h / 360) * 100),
                '--sf-slider-percent': (hsvaCopy.h / 360) * 100 + '%'
            }
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [state.pending, trackHandlers]);

    const getAlphaSliderTrackProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        const hsvaCopy: Hsva = state.pending;
        const base: Rgba = hsvaToRgba(hsvaCopy);
        return {
            ...trackHandlers('opacity'),
            'data-colorpicker-alpha-slider': true,
            style: {
                '--sf-alpha-percent': hsvaCopy.a * 100 + '%',
                '--sf-slider-percent': hsvaCopy.a * 100 + '%',
                '--sf-alpha-base': 'rgba(' + base.r + ', ' + base.g + ', ' + base.b + ', 1)'
            }
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [state.pending, trackHandlers]);

    const getSliderThumbProps: (kind?: 'hue' | 'opacity') => HTMLAttributes<HTMLDivElement> = useCallback((kind?: 'hue' | 'opacity') => {
        if (!kind) {
            return {
                'data-colorpicker-slider-thumb': true
            } as unknown as HTMLAttributes<HTMLDivElement>;
        }
        const hsvaCopy: Hsva = state.pending;
        const onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void =
            kind === 'hue' ? handleHueThumbKeyDown : handleOpacityThumbKeyDown;
        if (kind === 'hue') {
            return {
                'data-colorpicker-slider-thumb': true,
                role: 'slider' as const,
                tabIndex: 0,
                'aria-label': 'Hue',
                'aria-valuemin': 0,
                'aria-valuemax': 360,
                'aria-valuenow': Math.round(hsvaCopy.h),
                'aria-valuetext': Math.round(hsvaCopy.h) + ' degrees',
                onKeyDown
            } as unknown as HTMLAttributes<HTMLDivElement>;
        } else {
            const alphaPercent: number = Math.round(hsvaCopy.a * 100);
            return {
                'data-colorpicker-slider-thumb': true,
                role: 'slider' as const,
                tabIndex: 0,
                'aria-label': 'Opacity',
                'aria-valuemin': 0,
                'aria-valuemax': 100,
                'aria-valuenow': alphaPercent,
                'aria-valuetext': alphaPercent + '%',
                onKeyDown
            } as unknown as HTMLAttributes<HTMLDivElement>;
        }
    }, [handleHueThumbKeyDown, handleOpacityThumbKeyDown, state.pending]);

    return { getHueSliderTrackProps, getAlphaSliderTrackProps, getSliderThumbProps };
};
