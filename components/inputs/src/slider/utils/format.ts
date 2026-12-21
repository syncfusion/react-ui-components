export const substituteFormat: (format: string, value: number | number[]) => string =
    (format: string, value: number | number[]): string => {
        const known: Record<string, string> = Array.isArray(value)
            ? { '0': String(value[0]), '1': String(value[1]), value: value.join(' - ') }
            : { value: String(value) };
        const OPEN: string = '\uE000';
        const CLOSE: string = '\uE001';
        return format
            .split('{{').join(OPEN)
            .split('}}').join(CLOSE)
            .replace(/\{([^{}]*)\}/g, (match: string, key: string): string =>
                Object.prototype.hasOwnProperty.call(known, key) ? known[key as string] : match)
            .split(OPEN).join('{')
            .split(CLOSE).join('}');
    };

export const defaultTooltipText: (value: number | number[]) => string = (value: number | number[]): string =>
    substituteFormat(Array.isArray(value) ? '{0} - {1}' : '{value}', value);
