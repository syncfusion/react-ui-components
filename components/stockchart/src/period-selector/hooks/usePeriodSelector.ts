import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PeriodChangeEvent, PeriodProps, PeriodSelectorProps } from '../base/interfaces';
import { DEFAULT_PERIODS, defaultPeriodSelectorProps } from '../base/default-properties';
import {
    NumericRange, findMatchingPeriodIndex, pickedDayRange, rangesMatch, resolvePeriodRange
} from '../utils/period-utils';

interface PeriodSelectorState {
    periods: PeriodProps[];
    minimum: number;
    maximum: number;
    hasBounds: boolean;
    disabled: boolean;
    currentRange: NumericRange;
    selectedIndex: number;
    selectPeriod: (index: number) => void;
    onPeriodClick: (index: number) => void;
    onDateRangeChange: (value: [Date | null, Date | null]) => void;
}

/**
 * Converts a date or epoch value to milliseconds.
 *
 * @param {Date | number | null | undefined} value - Input value.
 * @returns {number} Epoch milliseconds, or `NaN` for a missing value.
 */
function toTime(value: Date | number | null | undefined): number {
    if (value === null || value === undefined) {
        return NaN;
    }
    return value instanceof Date ? value.getTime() : Number(value);
}

/**
 * Clamps a range to the available data bounds while keeping its endpoints ordered.
 *
 * @param {NumericRange} range - Range to clamp.
 * @param {number} minimum - Lower bound.
 * @param {number} maximum - Upper bound.
 * @returns {NumericRange} The clamped range.
 */
function clampRange(range: NumericRange, minimum: number, maximum: number): NumericRange {
    if (!isFinite(minimum) || !isFinite(maximum)) {
        return range;
    }
    const start: number = Math.min(Math.max(range.start, minimum), maximum);
    const end: number = Math.min(Math.max(range.end, minimum), maximum);
    return start <= end ? { start, end } : { start: end, end: start };
}

/**
 * Validates the range supplied by an event handler and clamps it to current bounds.
 *
 * @param {Date} start - Proposed start.
 * @param {Date} end - Proposed end.
 * @param {number} minimum - Lower bound.
 * @param {number} maximum - Upper bound.
 * @returns {NumericRange | null} The normalized range, or `null` when invalid.
 */
function validateRange(start: Date, end: Date, minimum: number, maximum: number): NumericRange | null {
    const first: number = start instanceof Date ? start.getTime() : NaN;
    const second: number = end instanceof Date ? end.getTime() : NaN;
    if (!isFinite(first) || !isFinite(second)) {
        return null;
    }
    return clampRange({ start: Math.min(first, second), end: Math.max(first, second) }, minimum, maximum);
}

/**
 * Returns configured periods, or the standard periods when none are supplied.
 *
 * @param {PeriodSelectorProps} props - Selector properties.
 * @returns {PeriodProps[]} Configured or default periods.
 */
function periodsOf(props: PeriodSelectorProps): PeriodProps[] {
    return props.periods && props.periods.length > 0 ? props.periods : DEFAULT_PERIODS;
}

/**
 * Finds the period that should be highlighted for the current range.
 *
 * @param {PeriodProps[]} periods - Available periods.
 * @param {number} clickedIndex - Last selected index.
 * @param {NumericRange} current - Current range.
 * @param {number} minimum - Lower bound.
 * @param {number} maximum - Upper bound.
 * @returns {number} The matching index, or `-1`.
 */
function highlightedIndex(periods: PeriodProps[], clickedIndex: number, current: NumericRange, minimum: number, maximum: number): number {
    const fullRange: number = maximum - minimum;
    const clicked: PeriodProps | undefined = clickedIndex >= 0 ? periods.slice(clickedIndex, clickedIndex + 1)[0] : undefined;
    if (clicked && !clicked.disabled && rangesMatch(resolvePeriodRange(clicked, minimum, maximum), current, fullRange)) {
        return clickedIndex;
    }
    const declared: number = periods.findIndex((period: PeriodProps): boolean => !!period.selected && !period.disabled);
    const declaredPeriod: PeriodProps | undefined = periods.slice(declared, declared + 1)[0];
    if (declared >= 0 && declaredPeriod && rangesMatch(resolvePeriodRange(declaredPeriod, minimum, maximum), current, fullRange)) {
        return declared;
    }
    return findMatchingPeriodIndex(periods, current, minimum, maximum, fullRange);
}

/**
 * Applies the initially selected period once valid bounds are available.
 *
 * @param {boolean} hasBounds - Whether valid bounds are available.
 * @param {boolean} controlled - Whether the range is controlled.
 * @param {PeriodProps[]} periods - Available periods.
 * @param {number} minimum - Lower bound.
 * @param {number} maximum - Upper bound.
 * @param {*} commit - Commits an accepted range.
 * @returns {void} No value is returned.
 */
function useInitialPeriod(hasBounds: boolean, controlled: boolean, periods: PeriodProps[], minimum: number, maximum: number,
                          commit: (range: NumericRange, period: PeriodProps | null, index: number, isInteraction: boolean) => void): void {
    const initialized: React.RefObject<boolean> = useRef<boolean>(false);
    const latest: React.RefObject<{ controlled: boolean; periods: PeriodProps[]; minimum: number; maximum: number }> =
        useRef({ controlled, periods, minimum, maximum });
    latest.current = { controlled, periods, minimum, maximum };
    useEffect((): void => {
        if (initialized.current || !hasBounds) {
            return;
        }
        initialized.current = true;
        const state: { controlled: boolean; periods: PeriodProps[]; minimum: number; maximum: number } = latest.current;
        if (state.controlled) {
            return;
        }
        const initialIndex: number = state.periods.findIndex((period: PeriodProps): boolean => !!period.selected && !period.disabled);
        const initial: PeriodProps | undefined = state.periods.slice(initialIndex, initialIndex + 1)[0];
        if (initialIndex >= 0 && initial) {
            commit(resolvePeriodRange(initial, state.minimum, state.maximum), initial, initialIndex, false);
        }
    }, [hasBounds, commit]);
}

/**
 * Manages the period selector's controlled and uncontrolled range state.
 *
 * @param {PeriodSelectorProps} props - Selector properties.
 * @returns {PeriodSelectorState} The current selector state and handlers.
 */
export function usePeriodSelectorState(props: PeriodSelectorProps): PeriodSelectorState {
    const propsRef: React.RefObject<PeriodSelectorProps> = useRef<PeriodSelectorProps>(props);
    propsRef.current = props;
    const periods: PeriodProps[] = periodsOf(props);
    const minimum: number = toTime(props.minimum);
    const maximum: number = toTime(props.maximum);
    const hasBounds: boolean = isFinite(minimum) && isFinite(maximum) && maximum > minimum;
    const controlled: boolean = props.start !== undefined || props.end !== undefined;
    const disabled: boolean = props.disabled ?? defaultPeriodSelectorProps.disabled;
    const [internalRange, setInternalRange] = useState<NumericRange | null>(null);
    const [clickedIndex, setClickedIndex] = useState<number>(-1);
    const currentRange: NumericRange = useMemo((): NumericRange => {
        if (controlled) {
            const start: number = toTime(props.start);
            const end: number = toTime(props.end);
            return { start: isFinite(start) ? start : minimum, end: isFinite(end) ? end : maximum };
        }
        return clampRange(internalRange ?? { start: minimum, end: maximum }, minimum, maximum);
    }, [controlled, props.start, props.end, internalRange, minimum, maximum]);
    const selectedIndex: number = useMemo((): number => (hasBounds ?
        highlightedIndex(periods, clickedIndex, currentRange, minimum, maximum) : -1),
                                          [hasBounds, periods, clickedIndex, currentRange, minimum, maximum]);
    const commit: (range: NumericRange, period: PeriodProps | null, index: number, isInteraction: boolean) => void =
        useCallback((range: NumericRange, period: PeriodProps | null, index: number, isInteraction: boolean): void => {
            const args: PeriodChangeEvent = { cancel: false, period, index, start: new Date(range.start), end: new Date(range.end),
                isInteraction };
            propsRef.current.onPeriodChange?.(args);
            if (args.cancel) {
                return;
            }
            const accepted: NumericRange | null = validateRange(args.start, args.end, toTime(propsRef.current.minimum),
                                                                toTime(propsRef.current.maximum));
            if (accepted) {
                setInternalRange(accepted);
                setClickedIndex(index);
            }
        }, []);
    const selectPeriod: (index: number) => void = useCallback((index: number): void => {
        const period: PeriodProps | undefined = periodsOf(propsRef.current).slice(index, index + 1)[0];
        const min: number = toTime(propsRef.current.minimum);
        const max: number = toTime(propsRef.current.maximum);
        if (index >= 0 && period && !period.disabled && isFinite(min) && isFinite(max) && max > min) {
            commit(resolvePeriodRange(period, min, max), period, index, false);
        }
    }, [commit]);
    useInitialPeriod(hasBounds, controlled, periods, minimum, maximum, commit);
    return {
        periods, minimum, maximum, hasBounds, disabled, currentRange, selectedIndex, selectPeriod,
        onPeriodClick: (index: number): void => {
            const period: PeriodProps | undefined = periods.slice(index, index + 1)[0];
            if (period && hasBounds && !disabled) {
                commit(resolvePeriodRange(period, minimum, maximum), period, index, true);
            }
        },
        onDateRangeChange: (value: [Date | null, Date | null]): void => {
            if (!hasBounds || disabled || !value[0] || !value[1]) {
                return;
            }
            const picked: NumericRange | null = pickedDayRange(value[0], value[1], minimum, maximum);
            if (picked) {
                commit(picked, null, -1, true);
            }
        }
    };
}

export type { PeriodSelectorState };
