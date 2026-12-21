import { useCallback, useRef } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import type { Orientation } from '@syncfusion/react-base';
import { PAGE_STEP_MULTIPLIER } from '../constants';

export interface KeyboardSnapshot {
    value: number | number[];
    min: number;
    max: number;
    step: number;
    disabled: boolean;
    readOnly: boolean;
    orientation?: Orientation;
}

export interface UseSliderKeyboardParams {
    isRtl: boolean;
    getSnapshot: () => KeyboardSnapshot;
    moveHandle: (index: number, rawValue: number, event: KeyboardEvent<HTMLElement>) => void;
}

const HANDLED_KEYS: string[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
const HORIZONTAL_KEYS: string[] = ['ArrowLeft', 'ArrowRight'];

export const useSliderKeyboard: (params: UseSliderKeyboardParams) => (event: KeyboardEvent<HTMLElement>, index: number) => void =
    (params: UseSliderKeyboardParams): (event: KeyboardEvent<HTMLElement>, index: number) => void => {
        const latest: RefObject<UseSliderKeyboardParams> = useRef<UseSliderKeyboardParams>(params);
        latest.current = params;

        return useCallback((event: KeyboardEvent<HTMLElement>, index: number): void => {
            if (!HANDLED_KEYS.includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }
            const { isRtl, getSnapshot, moveHandle } = latest.current;
            const snap: KeyboardSnapshot = getSnapshot();
            if (snap.disabled) {
                return;
            }
            event.preventDefault();
            if (snap.readOnly) {
                return;
            }
            if (snap.orientation === 'Vertical' && HORIZONTAL_KEYS.includes(event.key)) {
                return;
            }
            const current: number = Array.isArray(snap.value) ? snap.value[index as number] : snap.value;
            let raw: number;
            if (event.key === 'Home') {
                raw = snap.min;
            } else if (event.key === 'End') {
                raw = snap.max;
            } else if (event.key === 'PageUp' || event.key === 'PageDown') {
                const pageDirection: number = event.key === 'PageUp' ? 1 : -1;
                raw = current + pageDirection * snap.step * PAGE_STEP_MULTIPLIER;
            } else {
                let direction: number;
                if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                    direction = 1;
                } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                    direction = -1;
                } else {
                    return;
                }
                if (isRtl && HORIZONTAL_KEYS.includes(event.key)) {
                    direction = -direction;
                }

                raw = current + direction * snap.step;
            }
            moveHandle(index, raw, event);
        }, []);
    };
