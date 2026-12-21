import { defaultOperators } from '../constants';
import { Column, FieldType, OperatorModel, OperatorsByType } from '../types';

export const getOperatorsForColumn: (
    column: Column,
    operators: OperatorsByType
) => OperatorModel[] = (column: Column, operators: OperatorsByType): OperatorModel[] => {
    const base: OperatorModel[] = operators[column.type ?? 'string'] ?? defaultOperators.string;
    if (!column.operators || column.operators.length === 0) {
        return base.slice();
    }
    const merged: OperatorModel[] = [];
    const seen: Set<string> = new Set<string>();
    for (const op of column.operators) {
        if (op && !seen.has(op.value)) {
            merged.push(op);
            seen.add(op.value);
        }
    }
    return merged.length > 0 ? merged : base.slice();
};

export const getFirstOperator: (
    column: Column,
    operators: OperatorsByType
) => OperatorModel | undefined = (column: Column, operators: OperatorsByType): OperatorModel | undefined => {
    const list: OperatorModel[] = getOperatorsForColumn(column, operators);
    return list[0];
};

export const mergeOperators: (
    base: OperatorsByType,
    overrides?: Partial<OperatorsByType>
) => OperatorsByType = (base: OperatorsByType, overrides?: Partial<OperatorsByType>): OperatorsByType => {
    const merged: OperatorsByType = { ...base };
    if (overrides) {
        (Object.keys(overrides) as FieldType[]).forEach((key: FieldType) => {
            const list: OperatorModel[] | undefined = overrides[key as FieldType];
            if (Array.isArray(list) && list.length > 0) {
                merged[key as FieldType] = list;
            }
        });
    }
    return merged;
};

export const isSingleValueOperator: (operator: string) => boolean = (operator: string): boolean => {
    return operator !== 'in'
        && operator !== 'notin'
        && operator !== 'notIn'
        && operator !== 'between'
        && operator !== 'notbetween'
        && operator !== 'notBetween';
};
