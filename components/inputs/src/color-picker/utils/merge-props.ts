import { getProp, setProp } from './props';

export const mergeProps: (componentProps: object, consumerProps?: object) => Record<string, unknown> =
    (componentProps: object, consumerProps?: object): Record<string, unknown> => {
        const mergedProps: Record<string, unknown> = { ...(componentProps as Record<string, unknown>) };
        if (!consumerProps) {
            return mergedProps;
        }
        for (const [key, consumerValue] of Object.entries(consumerProps)) {
            const componentValue: unknown = getProp(mergedProps, key);
            if (key === 'className') {
                const combined: string = [componentValue as string, consumerValue as string]
                    .filter(Boolean)
                    .join(' ');
                setProp(mergedProps, key, combined);
                continue;
            }
            if (typeof componentValue === 'function' && typeof consumerValue === 'function' && key.startsWith('on')) {
                setProp(mergedProps, key, (...args: unknown[]): void => {
                    (componentValue as (...args: unknown[]) => void)(...args);
                    (consumerValue as (...args: unknown[]) => void)(...args);
                });
                continue;
            }
            setProp(mergedProps, key, consumerValue);
        }
        return mergedProps;
    };

export const composeClass: (themeClass: string | undefined, consumerClass: string | undefined, unstyled: boolean) => string =
    (themeClass: string | undefined, consumerClass: string | undefined, unstyled: boolean): string => {
        const parts: string[] = [];
        if (!unstyled && themeClass) {
            parts.push(themeClass);
        }
        if (consumerClass) {
            parts.push(consumerClass);
        }
        return parts.join(' ');
    };

export const mergePropsWithClass: (componentProps: object, consumerProps: object, className: string) => Record<string, unknown> =
    (componentProps: object, consumerProps: object, className: string): Record<string, unknown> => {
        const mergedProps: Record<string, unknown> = mergeProps(componentProps, consumerProps);
        const mergedClassNames: string[] = [];
        [className, mergedProps.className].forEach((value: unknown): void => {
            if (typeof value !== 'string') {
                return;
            }
            value.split(/\s+/).forEach((name: string): void => {
                if (name && mergedClassNames.indexOf(name) === -1) {
                    mergedClassNames.push(name);
                }
            });
        });
        setProp(mergedProps, 'className', mergedClassNames.join(' '));
        return mergedProps;
    };
