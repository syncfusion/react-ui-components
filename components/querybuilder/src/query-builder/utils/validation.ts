import { Column, RuleGroup, RuleItem, RuleModel } from '../types';
import { findColumnByField } from './columns';
import { isRuleGroup } from './rule-tree';
import { NO_VALUE_OPERATORS } from '../constants';
import { ValidationResult } from '../internal-types';

interface ColumnValidation {
    isRequired?: boolean;
    min?: number;
    max?: number;
    pattern?: string | RegExp;
}

const toValidation: (v: unknown) => ColumnValidation = (v: unknown): ColumnValidation => {
    if (v && typeof v === 'object') {
        return v as ColumnValidation;
    }
    return {};
};

const isEmpty: (value: unknown) => boolean = (value: unknown): boolean => {
    if (value === null || value === undefined || value === '') {
        return true;
    }
    if (Array.isArray(value) && value.length === 0) {
        return true;
    }
    if (value instanceof Date && isNaN(value.getTime())) {
        return true;
    }
    return false;
};

const validateRule: (rule: RuleModel, column: Column | undefined) => ValidationResult['errors'] = (
    rule: RuleModel, column: Column | undefined): ValidationResult['errors'] => {
    const errs: ValidationResult['errors'] = [];
    if (!rule.field || !rule.operator) {
        errs.push({
            ruleId: rule.id ?? '',
            message: 'Field and operator are required.',
            type: 'required'
        });
        return errs;
    }
    const validation: ColumnValidation = toValidation(column?.validation);
    if (!validation.isRequired && !validation.min && !validation.max && !validation.pattern) {
        return errs;
    }
    if (validation.isRequired && NO_VALUE_OPERATORS.indexOf(rule.operator) < 0) {
        const isIncompleteDateRange: boolean = (rule.type ?? column?.type) === 'date'
            && Array.isArray(rule.value)
            && rule.value.some((value: unknown) => value === null);
        if (isEmpty(rule.value) || isIncompleteDateRange) {
            errs.push({
                ruleId: rule.id ?? '',
                message: 'Value is required.',
                type: 'required'
            });
            return errs;
        }
    }
    if ((validation.min !== undefined || validation.max !== undefined) && typeof rule.value === 'number') {
        if (validation.min !== undefined && rule.value < validation.min) {
            errs.push({
                ruleId: rule.id ?? '',
                message: `Value must be >= ${validation.min}.`,
                type: 'min'
            });
        }
        if (validation.max !== undefined && rule.value > validation.max) {
            errs.push({
                ruleId: rule.id ?? '',
                message: `Value must be <= ${validation.max}.`,
                type: 'max'
            });
        }
    }
    if (validation.pattern !== undefined && typeof rule.value === 'string') {
        const pattern: RegExp | undefined = validation.pattern instanceof RegExp ? validation.pattern : undefined;
        if (!pattern?.test(rule.value)) {
            errs.push({
                ruleId: rule.id ?? '',
                message: 'Value does not match pattern.',
                type: 'pattern'
            });
        }
    }
    return errs;
};

export const validateRuleTree: (
    tree: RuleGroup,
    columns: Column[]
) => ValidationResult = (tree: RuleGroup, columns: Column[]): ValidationResult => {
    const errors: ValidationResult['errors'] = [];
    const visit: (group: RuleGroup) => void = (group: RuleGroup) => {
        for (const item of group.rules as RuleItem[]) {
            if (isRuleGroup(item)) {
                visit(item);
            } else {
                const column: Column | undefined = columns.length > 0
                    ? findColumnByField(columns, item.field)
                    : undefined;
                errors.push(...validateRule(item, column));
            }
        }
    };
    visit(tree);
    return {
        valid: errors.length === 0,
        firstInvalidRuleId: errors[0]?.ruleId,
        errors
    };
};

export const getValidRules: (
    tree: RuleGroup,
    columns: Column[]
) => RuleGroup = (tree: RuleGroup, columns: Column[]): RuleGroup => {
    const filterValid: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => {
        const { ...groupWithoutId } = group;
        return {
            ...groupWithoutId,
            rules: group.rules
                .filter((item: RuleItem): boolean => {
                    if (isRuleGroup(item)) {
                        return true;
                    }
                    return validateRule(item, columns.length > 0 ? findColumnByField(columns, item.field) : undefined).length === 0;
                })
                .map((item: RuleItem): RuleItem => {
                    if (isRuleGroup(item)) {
                        return filterValid(item);
                    }
                    const { ...ruleWithoutId } = item;
                    return ruleWithoutId;
                })
        };
    };
    return filterValid(tree);
};
