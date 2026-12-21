import { parse, rgbaToHex, type Rgba } from '../color-core';
import type { ColorPreset } from '../types';
import type { ResolvedPresetGroup } from '../internal-types';

export const DEFAULT_COLUMNS: number = 10;
export const DEFAULT_RECENT_LIMIT: number = 10;

const DEFAULT_PALETTE_ROWS: string[][] = [
    ['ffcccc', 'ffeecc', 'eeffcc', 'ccffcc', 'ccffee', 'cceeff', 'ccccff', 'eeccff', 'ffccee', 'ffffff'],
    ['ff9999', 'ffdd99', 'ddff99', '99ff99', '99ffdd', '99ddff', '9999ff', 'dd99ff', 'ff99dd', 'e3e3e3'],
    ['ff6666', 'ffcc66', 'ccff66', '66ff66', '66ffcc', '66ccff', '6666ff', 'cc66ff', 'ff66cc', 'c6c6c6'],
    ['ff3333', 'ffbb33', 'bbff33', '33ff33', '33ffbb', '33bbff', '3333ff', 'bb33ff', 'ff33bb', 'aaaaaa'],
    ['ff0000', 'ffaa00', 'aaff00', '00ff00', '00ffaa', '00aaff', '0000ff', 'aa00ff', 'ff00aa', '8e8e8e'],
    ['d60000', 'd68f00', '8fd600', '00d600', '00d68f', '008fd6', '0000d6', '8f00d6', 'd6008f', '717171'],
    ['ad0000', 'ad7400', '74ad00', '00ad00', '00ad74', '0074ad', '0000ad', '7400ad', 'ad0074', '555555'],
    ['8a0000', '8a5c00', '5c8a00', '008a00', '008a5c', '005c8a', '00008a', '5c008a', '8a005c', '393939'],
    ['660000', '664400', '446600', '006600', '006644', '004466', '000066', '440066', '660044', '1c1c1c'],
    ['420000', '422c00', '2c4200', '004200', '00422c', '002c42', '000042', '2c0042', '42002c', '000000']
];

export const DEFAULT_PALETTE: string[] = DEFAULT_PALETTE_ROWS
    .reduce((all: string[], row: string[]): string[] => all.concat(row), [])
    .map((hex: string): string => `#${hex}ff`);

export const resolveColumns: (columns: unknown) => number = (columns: unknown): number => {
    if (columns === undefined) {
        return DEFAULT_COLUMNS;
    }
    if (typeof columns === 'number' && Number.isInteger(columns) && columns > 0) {
        return columns;
    }
    return DEFAULT_COLUMNS;
};

export const resolveRecentLimit: (limit: unknown) => number = (limit: unknown): number => {
    if (limit === undefined) {
        return DEFAULT_RECENT_LIMIT;
    }
    if (typeof limit === 'number' && Number.isInteger(limit) && limit > 0) {
        return limit;
    }
    return DEFAULT_RECENT_LIMIT;
};

export const resolvePresetGroups: (presets: ColorPreset[] | undefined, columns: number) => ResolvedPresetGroup[] =
    (presets: ColorPreset[] | undefined, columns: number): ResolvedPresetGroup[] => {
        const groups: ResolvedPresetGroup[] = [];
        (presets ?? []).forEach((preset: ColorPreset): void => {
            const colors: string[] = [];
            (preset.colors ?? []).forEach((color: string): void => {
                const rgba: Rgba | null = typeof color === 'string' ? parse(color) : null;
                if (rgba === null) {
                    return;
                }
                colors.push(rgbaToHex(rgba));
            });
            if (colors.length > 0) {
                groups.push({ label: preset.label, colors, columns });
            }
        });
        if (groups.length === 0) {
            return [{ label: '', colors: DEFAULT_PALETTE, columns }];
        }
        return groups;
    };

export const toRows: (colors: string[], columns: number) => string[][] = (colors: string[], columns: number): string[][] => {
    const rows: string[][] = [];
    for (let index: number = 0; index < colors.length; index += columns) {
        rows.push(colors.slice(index, index + columns));
    }
    return rows;
};

export const addRecent: (recent: string[], value: string, limit: number) => string[] =
    (recent: string[], value: string, limit: number): string[] =>
        [value].concat(recent.filter((item: string): boolean => item !== value)).slice(0, limit);
