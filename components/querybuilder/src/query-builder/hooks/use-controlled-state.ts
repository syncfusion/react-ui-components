import { useCallback, useMemo, useRef, useState } from 'react';

interface UseControlledStateOptions<T> {
    value: T | undefined;
    defaultValue?: T;
    onChange?: (value: T) => void;
}

interface ControlledState<T> {
    value: T | undefined;
    isControlled: boolean;
    set: (next: T) => void;
}

export const useControlledState: <T>(opts: UseControlledStateOptions<T>) => ControlledState<T> = <T, >(
    opts: UseControlledStateOptions<T>
): ControlledState<T> => {
    const { value, defaultValue, onChange } = opts;
    const isControlled: boolean = value !== undefined;
    const isControlledRef: { current: boolean } = useRef<boolean>(isControlled);
    isControlledRef.current = isControlled;
    const [uncontrolledValue, setUncontrolledValue] = useState<T | undefined>(
        defaultValue
    );

    const onChangeRef: { current: typeof onChange } = useRef<typeof onChange>(onChange);
    onChangeRef.current = onChange;
    const valueOrDefault: T | undefined = isControlled
        ? value
        : uncontrolledValue;

    const set: (next: T) => void = useCallback((next: T) => {
        if (isControlledRef.current) {
            onChangeRef.current?.(next);
        } else {
            setUncontrolledValue(next);
            onChangeRef.current?.(next);
        }
    }, []);

    return useMemo<ControlledState<T>>(() => ({
        value: valueOrDefault,
        isControlled,
        set
    }), [valueOrDefault, isControlled, set]);
};
