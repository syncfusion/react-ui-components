import { useEffect, useRef, useState } from 'react';

/**
 * Subscribes to an external store and returns the latest snapshot. Re-renders only
 * when the snapshot value changes.
 *
 * The snapshot is read on every render, so a change in the selector inputs is reflected
 * even when the store does not publish. The subscription only rerenders the consumer when
 * the selected value changes under `Object.is`.
 *
 * @param {Function} subscribe - Registers a change listener; returns unsubscribe.
 * @param {Function} getSnapshot - Returns the latest value to read.
 * @param {boolean} [enabled] - When false, stops subscribing and converges on
 * the current snapshot.
 * @returns {*} The current snapshot value.
 * @private
 */
export function useInlineEditSelection<T>(
    subscribe: (listener: () => void) => () => void,
    getSnapshot: () => T,
    enabled: boolean = true
): T {
    const [value, setValue] = useState<T>(() => getSnapshot());
    const valueRef: React.MutableRefObject<T> = useRef<T>(value);
    const getSnapshotRef: React.MutableRefObject<() => T> = useRef<() => T>(getSnapshot);
    valueRef.current = value;
    getSnapshotRef.current = getSnapshot;

    const snapshot: T = getSnapshot();
    if (!Object.is(snapshot, value)) {
        valueRef.current = snapshot;
        setValue(snapshot);
    }

    useEffect((): (() => void) | void => {
        const checkForUpdates: () => void = (): void => {
            const latest: T = getSnapshotRef.current();
            const previous: T = valueRef.current;
            if (!Object.is(latest, previous)) {
                valueRef.current = latest;
                setValue(latest);
            }
        };
        if (!enabled) {
            checkForUpdates();
            return undefined;
        }
        const unsubscribe: () => void = subscribe(checkForUpdates);
        checkForUpdates();
        return unsubscribe;
    }, [subscribe, enabled]);

    return value;
}
