export const setProp: (target: Record<string, unknown>, key: string, value: unknown) => void =
    (target: Record<string, unknown>, key: string, value: unknown): void => {
        Object.defineProperty(target, key, {
            value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    };

export const getProp: (target: Record<string, unknown>, key: string) => unknown =
    (target: Record<string, unknown>, key: string): unknown =>
        Object.getOwnPropertyDescriptor(target, key)?.value;
