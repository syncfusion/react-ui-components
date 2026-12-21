import { Query } from '@syncfusion/react-data';
import { Column, FieldType, QueryBuilderDataSource } from '../types';

interface QueryBuilderDataManagerLike {
    executeLocal: (...args: unknown[]) => object[];
    executeQuery?: (query: Query) => Promise<unknown>;
}

export const isDataManager: (value: unknown) => value is QueryBuilderDataManagerLike = (
    value: unknown
): value is QueryBuilderDataManagerLike => {
    if (value === null || value === undefined || typeof value !== 'object') {
        return false;
    }
    const candidate: Record<string, unknown> = value as Record<string, unknown>;
    return typeof candidate.executeLocal === 'function';
};

type ResolvedDataSource = object[] | undefined;

export const resolveDataSource: (source?: QueryBuilderDataSource) => ResolvedDataSource = (
    source?: QueryBuilderDataSource
): ResolvedDataSource => {
    if (source === undefined || source === null) {
        return undefined;
    }
    if (isDataManager(source)) {
        try {
            const result: object[] = source.executeLocal(new Query());
            return Array.isArray(result) ? result : undefined;
        } catch (_err) {
            return undefined;
        }
    }
    if (Array.isArray(source)) {
        return source as object[];
    }
    if (typeof source === 'object') {
        return [source];
    }
    return undefined;
};

export const getDistinctFieldValues: (
    source: QueryBuilderDataSource,
    field: string
) => Promise<Array<string | number | boolean>> = async (
    source: QueryBuilderDataSource,
    field: string
): Promise<Array<string | number | boolean>> => {
    let rows: object[] | undefined;
    if (isDataManager(source) && typeof source.executeQuery === 'function') {
        const response: unknown = await source.executeQuery(new Query().select(field));
        if (Array.isArray(response)) {
            rows = response as object[];
        } else if (response !== null && typeof response === 'object') {
            const result: Record<string, unknown> = response as Record<string, unknown>;
            const actual: unknown = result.actual;
            const actualRows: unknown = actual !== null && typeof actual === 'object'
                ? (actual as Record<string, unknown>).result
                : undefined;
            const responseRows: unknown = result.result;
            const candidate: unknown = Array.isArray(actualRows) ? actualRows : responseRows;
            rows = Array.isArray(candidate) ? candidate as object[] : undefined;
        }
    } else {
        rows = resolveDataSource(source);
    }

    const values: Array<string | number | boolean> = [];
    const seen: Set<string | number | boolean> = new Set<string | number | boolean>();
    for (const row of rows ?? []) {
        let value: unknown = row;
        for (const segment of field.split('.')) {
            if (value === null || typeof value !== 'object') {
                value = undefined;
                break;
            }
            value = (value as Record<string, unknown>)[segment as string];
        }
        if ((typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') && !seen.has(value)) {
            seen.add(value);
            values.push(value);
        }
    }
    return values;
};

export const isDateLikeValue: (value: unknown) => boolean = (value: unknown): boolean => {
    if (value === null || value === undefined) {
        return false;
    }
    if (value instanceof Date) {
        return !isNaN(value.getTime());
    }
    if (typeof value === 'string') {
        const parsed: number = Date.parse(value);
        return !isNaN(parsed) && /\d{4}-\d{2}-\d{2}/.test(value);
    }
    return false;
};

export const inferFieldType: (value: unknown) => FieldType = (value: unknown): FieldType => {
    if (value === null || value === undefined || value === '') {
        return 'string';
    }
    if (typeof value === 'number') {
        return 'number';
    }
    if (typeof value === 'boolean') {
        return 'boolean';
    }
    if (isDateLikeValue(value)) {
        return 'date';
    }
    return 'string';
};

export const inferColumnsFromDataSource: (rows?: object[]) => Column[] = (
    rows?: object[]
): Column[] => {
    if (!rows || rows.length === 0) {
        return [];
    }
    const seed: object = rows[0];
    const keys: string[] = Object.keys(seed);
    const cols: Column[] = [];
    for (const key of keys) {
        const value: unknown = (seed as Record<string, unknown>)[key as string];
        cols.push({
            field: key,
            label: humaniseLabel(key),
            type: inferFieldType(value),
            validation: { isRequired: true, min: 0, max: Number.MAX_VALUE }
        });
    }
    return cols;
};

export const humaniseLabel: (field: string) => string = (field: string): string => {
    if (!field) {
        return field;
    }
    const spaced: string = field.replace(/[_-]+/g, ' ');
    return spaced.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (c: string): string => c.toUpperCase());
};
