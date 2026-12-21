/**
 * Small state helpers of the Stock Chart.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Controlled-or-internal state: the property is authoritative when defined; otherwise an internal value is used.
 *
 * @template T
 * @param {*} controlled - Controlled value.
 * @param {*} initial - Initial internal value.
 * @returns {*} The value, the internal setter and whether the value is controlled.
 * @private
 */
export function useControllable<T>(controlled: T | undefined, initial: T): [T, (value: T) => void, boolean] {
    const [internal, setInternal] = useState<T>(initial);
    const isControlled: boolean = controlled !== undefined;
    return [isControlled ? controlled as T : internal, setInternal, isControlled];
}

/**
 * Ref that always holds the latest value.
 *
 * @template T
 * @param {T} value - Value.
 * @returns {RefObject<T>} The ref.
 * @private
 */
export function useLatest<T>(value: T): RefObject<T> {
    const ref: RefObject<T> = useRef<T>(value);
    ref.current = value;
    return ref;
}

/**
 * Applies a configuration value to internal state whenever the configuration value changes.
 *
 * @template T
 * @param {*} value - Configuration value.
 * @param {*} apply - Applies the value.
 * @returns {void} No value is returned.
 * @private
 */
export function useSyncOnChange<T>(value: T | undefined, apply: (value: T) => void): void {
    const previous: RefObject<T | undefined> = useRef<T | undefined>(value);
    const applyRef: RefObject<(value: T) => void> = useLatest(apply);
    useEffect((): void => {
        if (value !== undefined && value !== previous.current) { applyRef.current(value); }
        previous.current = value;
    }, [value, applyRef]);
}

/**
 * Copy of an object without its `undefined` members.
 *
 * @template T
 * @param {T | null | undefined} value - Object.
 * @returns {Partial<T>} The defined members.
 * @private
 */
export function clean<T extends object>(value: T | null | undefined): Partial<T> {
    if (!value) { return {}; }
    return Object.fromEntries(Object.entries(value).filter((entry: [string, unknown]): boolean => entry[1] !== undefined)) as Partial<T>;
}

/**
 * Tells whether two lists have the same items in the same order.
 *
 * @template T
 * @param {T[]} a - First list.
 * @param {T[]} b - Second list.
 * @returns {boolean} `true` when equal.
 * @private
 */
export function sameList<T>(a: T[], b: T[]): boolean {
    return a.length === b.length && a.every((v: T, i: number): boolean => v === b.slice(i, i + 1)[0]);
}
