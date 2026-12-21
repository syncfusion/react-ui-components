import type { CSSProperties } from 'react';

type Composable = (...args: unknown[]) => void;

const assignRef: (target: unknown, element: unknown) => void = (target: unknown, element: unknown): void => {
    if (typeof target === 'function') {
        (target as Composable)(element);
    } else if (target && typeof target === 'object') {
        (target as { current: unknown }).current = element;
    }
};

export const mergeProps: <T extends object>(generated: T, consumer: Partial<T>) => T =
    <T extends object>(generated: T, consumer: Partial<T>): T => {
        const out: Record<string, unknown> = { ...generated } as Record<string, unknown>;
        const mineAll: Record<string, unknown> = consumer as Record<string, unknown>;
        const theirsAll: Record<string, unknown> = generated as Record<string, unknown>;
        Object.keys(mineAll).forEach((key: string): void => {
            const mine: unknown = mineAll[key as string];
            const theirs: unknown = theirsAll[key as string];
            if (/^on[A-Z]/.test(key) && typeof mine === 'function' && typeof theirs === 'function') {
                out[key as string] = (...args: unknown[]): void => {
                    (mine as Composable)(...args);
                    (theirs as Composable)(...args);
                };
            } else if (key === 'ref' && mine && theirs) {
                out.ref = (element: unknown): void => {
                    assignRef(mine, element);
                    assignRef(theirs, element);
                };
            } else if (key === 'style') {
                out.style = { ...(theirs as CSSProperties | undefined), ...(mine as CSSProperties | undefined) };
            } else if (mine !== undefined) {
                out[key as string] = mine;
            }
        });
        return out as T;
    };
