import { useCallback, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import type { Dispatch, RefObject, SyntheticEvent } from 'react';
import type { Orientation } from '@syncfusion/react-base';
import type { SliderAction, SliderCommitSource, SliderState } from '../internal-types';
import type { SliderChangeEvent, UseSliderProps } from '../types';
import { initialSliderState } from '../state/initial-state';
import { sliderReducer } from '../state/reducer';
import { valuesEqual } from '../utils/array-utils';
import { normalizeMinMax, normalizeStep, normalizeValue } from '../utils/validation';

export interface SliderSnapshot {
    value: number | number[];
    lastEmitted: number | number[];
    min: number;
    max: number;
    step: number;
    disabled: boolean;
    readOnly: boolean;
    orientation: Orientation;
    onChange?: (event: SliderChangeEvent) => void;
}

export interface UseSliderStateResult {
    state: SliderState;
    dispatch: Dispatch<SliderAction>;
    snapshot: RefObject<SliderSnapshot>;
    commitValue: (next: number | number[], source: SliderCommitSource, event?: SyntheticEvent, index?: number) => boolean;
}

export const useSliderState: (options: UseSliderProps) => UseSliderStateResult =
    (options: UseSliderProps): UseSliderStateResult => {
        const { value, defaultValue, min, max, step, orientation, disabled = false, readOnly = false, onChange } = options;
        const isControlled: boolean = value !== undefined;
        const bounds: { min: number; max: number } = useMemo(() => normalizeMinMax(min, max), [min, max]);
        const normalizedStep: number = useMemo(() => normalizeStep(step, bounds.min, bounds.max), [step, bounds.min, bounds.max]);
        const resolvedOrientation: Orientation = orientation === 'Vertical' ? ('Vertical' as Orientation) : ('Horizontal' as Orientation);

        const first: number | undefined = Array.isArray(value) ? value[0] : value;
        const second: number | undefined = Array.isArray(value) ? value[1] : undefined;
        const isRangeValue: boolean = Array.isArray(value);
        const controlledValue: number | number[] | undefined = useMemo(
            () => (value === undefined ? undefined :
                normalizeValue(isRangeValue ? [first as number, second as number] : first as number, bounds.min, bounds.max, true)),
            [value === undefined, isRangeValue, first, second, bounds.min, bounds.max]
        );

        const [state, dispatch] = useReducer(
            sliderReducer,
            undefined,
            () => initialSliderState({
                value: controlledValue ?? normalizeValue(defaultValue ?? 0, bounds.min, bounds.max, true),
                min: bounds.min,
                max: bounds.max,
                step: normalizedStep,
                orientation: resolvedOrientation,
                disabled,
                readOnly,
                controlled: isControlled
            })
        );

        const displayValue: number | number[] = controlledValue !== undefined && !state.dragging ? controlledValue : state.committed;

        const snapshot: RefObject<SliderSnapshot> = useRef<SliderSnapshot>({
            value: displayValue,
            lastEmitted: displayValue,
            min: bounds.min,
            max: bounds.max,
            step: normalizedStep,
            disabled,
            readOnly,
            orientation: resolvedOrientation,
            onChange
        });

        useLayoutEffect(() => {
            const snap: SliderSnapshot = snapshot.current;
            snap.value = displayValue;
            snap.lastEmitted = displayValue;
            snap.min = bounds.min;
            snap.max = bounds.max;
            snap.step = normalizedStep;
            snap.disabled = disabled;
            snap.readOnly = readOnly;
            snap.orientation = resolvedOrientation;
            snap.onChange = onChange;
        });

        const commitValue: UseSliderStateResult['commitValue'] = useCallback(
            (next: number | number[], source: SliderCommitSource, event?: SyntheticEvent, index?: number): boolean => {
                const snap: SliderSnapshot = snapshot.current;
                const previousValue: number | number[] = snap.value;
                if (valuesEqual(next, snap.lastEmitted)) {
                    dispatch({ type: 'COMMIT', value: next, previousValue, source, event, index });
                    return false;
                }
                snap.lastEmitted = next;
                snap.value = next;
                dispatch({ type: 'COMMIT', value: next, previousValue, source, event, index });
                snap.onChange?.({ value: next, previousValue, event });
                return true;
            }, []);

        const merged: SliderState = useMemo(() => ({
            ...state,
            committed: displayValue,
            min: bounds.min,
            max: bounds.max,
            step: normalizedStep,
            orientation: resolvedOrientation,
            type: Array.isArray(displayValue) ? 'range' : 'single',
            disabled,
            readOnly,
            controlled: isControlled
        }), [state, displayValue, bounds.min, bounds.max, normalizedStep, resolvedOrientation, disabled, readOnly, isControlled]);

        return { state: merged, dispatch, snapshot, commitValue };
    };
