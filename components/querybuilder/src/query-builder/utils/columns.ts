import { Column, FieldOption, FieldType, RuleTemplateProps } from '../types';
import { ReactNode } from 'react';

export const renderRuleTemplate: (
    column: RuleTemplateProps['column'],
    props: RuleTemplateProps
) => ReactNode | null = (
    column: RuleTemplateProps['column'],
    props: RuleTemplateProps
): ReactNode | null => {
    const template: unknown = column?.ruleTemplate;
    if (template === undefined || template === null) { return null; }
    if (typeof template === 'function') {
        return (template as (templateProps: RuleTemplateProps) => ReactNode)(props);
    }
    return template as ReactNode;
};

export const isLeafColumn: (column: Column) => boolean = (column: Column): boolean => {
    return !column.columns || (Array.isArray(column.columns) && column.columns.length === 0);
};

export const resolveColumnType: (column: Column) => FieldType = (column: Column): FieldType => {
    return (column.type ?? 'string') as FieldType;
};

export const flattenColumns: (
    columns: Column[],
    parentPath?: string,
    separator?: string
) => FieldOption[] = (
    columns: Column[],
    parentPath: string = '',
    separator: string = '.'
): FieldOption[] => {
    const out: FieldOption[] = [];
    if (!Array.isArray(columns) || columns.length === 0) {
        return out;
    }
    for (const col of columns) {
        const path: string = parentPath ? `${parentPath}${separator}${col.field}` : col.field;
        if (!isLeafColumn(col)) {
            const nested: Column[] = col.columns ?? [];
            const flat: FieldOption[] = flattenColumns(nested, path, separator);
            out.push(...flat);
            continue;
        }
        out.push({
            field: path,
            label: col.label ?? col.field,
            type: resolveColumnType(col)
        });
    }
    return out;
};

export const findColumnByField: (columns: Column[], field: string, separator?: string) => Column | undefined = (
    columns: Column[], field: string, separator: string = '.'): Column | undefined => {
    if (!Array.isArray(columns) || columns.length === 0 || !field) {
        return undefined;
    }
    const segments: string[] = field.split(separator);
    let current: Column[] | undefined = columns;
    let matched: Column | undefined;
    for (let i: number = 0; i < segments.length; i++) {
        const segment: string = segments[i as number];
        const found: Column | undefined = (current ?? []).find((c: Column): boolean => c.field === segment);
        if (!found) {
            return undefined;
        }
        matched = found;
        if (i < segments.length - 1) {
            current = found.columns ?? [];
        }
    }
    return matched;
};

export const findFieldOption: (
    fields: FieldOption[],
    field: string
) => FieldOption | undefined = (fields: FieldOption[], field: string): FieldOption | undefined => {
    if (!Array.isArray(fields) || !field) {
        return undefined;
    }
    return fields.find((f: FieldOption): boolean => f.field === field);
};
