import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FieldType, RuleGroup, RuleModel } from '@syncfusion/react-querybuilder';
import type { ColumnProps } from '../types/column.interfaces';
import type {
    InlineConditionToken, InlineConnector, InlineConnectorToken,
    InlineStage, InlineToken, UseInlineAdvancedFilterArgs, UseInlineAdvancedFilterResult,
    InlineTypedValueValidation,
    InlineValidationMessage, InlineFilterModuleType
} from '../types/inline-filter.interfaces';
import {
    buildRuleGroupFromTokens, formatValueForText, isConnectorToken, isMissingValue,
    renderExpressionText, validateTokenSequence, validateTypedValue
} from '../utils/inlineAdvancedFilterUtils';
import { getOperatorsForFieldType, isNoValueOperator, mapGridColumnTypeToFieldType } from '../utils/inlineAdvancedFilterUtils';
import { InlineAdvancedFilter } from '../views/InlineAdvancedFilter';
import { AdvancedFilterModule } from './useAdvancedFilter';


const NUMERIC_INLINE_OPERATOR_SUGGESTIONS: Array<{ value: string; text: string }> = [
    { value: 'equal', text: '=' },
    { value: 'notEqual', text: '!=' },
    { value: 'greaterThan', text: '>' },
    { value: 'greaterThanOrEqual', text: '>=' },
    { value: 'lessThan', text: '<' },
    { value: 'lessThanOrEqual', text: '<=' },
    { value: 'between', text: 'Is Between' },
    { value: 'isempty', text: 'Is Blank' },
    { value: 'isnotempty', text: 'Is Not Blank' }
];


/**
 * Convert a committed `RuleGroup` into a flat token sequence for the inline
 * editor, preserving the connector between each rule group’s conditions.
 *
 * @param {RuleGroup | null} rule - The committed rule.
 * @param {ColumnProps[]} columns - The grid columns.
 * @returns {InlineToken[]} The token sequence (may be empty).
 * @private
 */
const tokensFromRule: (rule: RuleGroup | null, columns: ColumnProps[]) => InlineToken[] =
    (rule: RuleGroup | null, columns: ColumnProps[]): InlineToken[] => {
        if (!rule || !Array.isArray(rule.rules) || rule.rules.length === 0) {
            return [];
        }
        const tokens: InlineToken[] = [];
        for (const item of rule.rules) {
            if (tokens.length > 0) {
                tokens.push({
                    connector: rule.condition === 'or' ? 'Or' : 'And',
                    isRestored: true
                });
            }
            const isGroup: boolean = (item as RuleGroup).condition !== undefined;
            if (isGroup) {
                const nested: InlineToken[] = tokensFromRule(item as RuleGroup, columns);
                for (let i: number = 0; i < nested.length; i++) {
                    tokens.push(nested[parseInt(i.toString(), 10)]);
                }
            } else {
                const leaf: RuleModel = item as RuleModel;
                const type: InlineConditionToken['type'] =
                    (leaf.type as InlineConditionToken['type']) || 'string';
                tokens.push({
                    field: leaf.field,
                    type,
                    operator: leaf.operator,
                    value: isNoValueOperator(leaf.operator)
                        ? leaf.value
                        : formatValueForText(
                            leaf.value,
                            type,
                            leaf.operator,
                            columns.find((column: ColumnProps) => column.field === leaf.field)
                        ),
                    isNoValue: isNoValueOperator(leaf.operator)
                });
            }
        }
        return tokens;
    };

const isManualConnectorToken: (token: InlineToken) => token is InlineConnectorToken =
    (token: InlineToken): token is InlineConnectorToken =>
        isConnectorToken(token) && !token.isRestored;

const hasCompleteValue: (tokens: InlineToken[]) => boolean =
    (tokens: InlineToken[]): boolean => {
        const last: InlineToken | undefined = tokens[tokens.length - 1];
        if (!last || isConnectorToken(last)) {
            return false;
        }
        const condition: InlineConditionToken = last as InlineConditionToken;
        return Boolean(condition.operator && !isMissingValue(condition.value));
    };

/**
 * Determine whether a raw numeric entry contains a comma separator.
 *
 * @param {string} raw - The raw numeric entry.
 * @returns {boolean} True if the entry contains a comma, false otherwise.
 */
const textHasComma: (raw: string) => boolean =
    (raw: string): boolean => raw.indexOf(',') !== -1;

/**
 * Implements the inline Advanced Filter state machine.
 *
 * @param {UseInlineAdvancedFilterArgs} args - Hook arguments.
 * @returns {UseInlineAdvancedFilterResult} Hook result.
 * @private
 */
export const useInlineAdvancedFilter: (args: UseInlineAdvancedFilterArgs) => UseInlineAdvancedFilterResult =
    (args: UseInlineAdvancedFilterArgs): UseInlineAdvancedFilterResult => {
        const { enabled, showHiddenFields, columns, customOperators, committedRule, applyRule, resetRule } = args;

        const [tokens, setTokens] = useState<InlineToken[]>([]);
        const [isValueConfirmed, setIsValueConfirmed] = useState<boolean>(false);
        const [operatorEditText, setOperatorEditText] = useState<string | null>(null);
        const [fieldEditText, setFieldEditText] = useState<string | null>(null);
        const [replacementOperatorText, setReplacementOperatorText] = useState<string | null>(null);
        const [clearRevision, setClearRevision] = useState<number>(0);
        const tokensRef: React.RefObject<InlineToken[]> = useRef<InlineToken[]>([]);
        tokensRef.current = tokens;

        // Rebuild from type-detected UI columns because Grid infers some column types
        // after the initial render by mutating that column list in place.
        const fieldSuggestions: Array<{ field: string; label: string; type: string }> = [];
        for (const col of columns) {
            if (!col || !col.field) {
                continue;
            }
            if (col.allowFilter === false) {
                continue;
            }
            if (col.visible === false && !showHiddenFields) {
                continue;
            }
            const type: FieldType | null = mapGridColumnTypeToFieldType(col.type);
            if (!type) {
                continue;
            }
            fieldSuggestions.push({ field: col.field, label: col.headerText || col.field, type });
        }

        // Stage derived from token tail.
        const stage: InlineStage = useMemo((): InlineStage => {
            if (fieldEditText !== null) {
                return 'field';
            }
            if (operatorEditText !== null) {
                return 'operator';
            }
            const last: InlineToken | undefined = tokens[tokens.length - 1];
            if (!last) {
                return 'field';
            }
            if (isConnectorToken(last)) {
                return 'field';
            }
            const c: InlineConditionToken = last as InlineConditionToken;
            if (!c.field) {
                return 'field';
            }
            if (!c.operator) {
                return 'operator';
            }
            if (isNoValueOperator(c.operator)) {
                return 'connector';
            }
            if (isMissingValue(c.value) || !isValueConfirmed) {
                return 'value';
            }
            return 'connector';
        }, [tokens, isValueConfirmed, operatorEditText, fieldEditText]);

        // Operator suggestions for the current field.
        const operatorSuggestions: Array<{ value: string; text: string }> = useMemo((): Array<{ value: string;
            text: string }> => {
            const last: InlineToken | undefined = tokens[tokens.length - 1];
            if (!last || isConnectorToken(last)) {
                return [];
            }
            const c: InlineConditionToken = last as InlineConditionToken;
            if (!c.field) {
                return [];
            }
            const fieldType: string = c.type || 'string';
            return fieldType === 'number' || fieldType === 'date' || fieldType === 'datetime'
                ? NUMERIC_INLINE_OPERATOR_SUGGESTIONS
                : getOperatorsForFieldType(fieldType, customOperators);
        }, [tokens, customOperators]);

        const operatorTextByValue: Record<string, string> = useMemo((): Record<string, string> => {
            const map: Record<string, string> = {};
            for (const key of ['string', 'number', 'date', 'datetime', 'boolean', 'object']) {
                const ops: Array<{ value: string; text: string }> = key === 'number' || key === 'date' || key === 'datetime'
                    ? NUMERIC_INLINE_OPERATOR_SUGGESTIONS
                    : getOperatorsForFieldType(key, customOperators);
                for (const op of ops) {
                    map[`${key}:${op.value}`] = op.text;
                    map[op.value] = op.text;
                }
            }
            return map;
        }, [customOperators]);

        const firstManualConnectorToken: InlineConnectorToken | undefined = tokens.find(isManualConnectorToken);
        const connectorSuggestions: InlineConnector[] = firstManualConnectorToken
            ? [firstManualConnectorToken.connector] : ['And', 'Or'];

        const validationMessages: InlineValidationMessage[] = useMemo(() => {
            if (!enabled) { return []; }
            return validateTokenSequence(tokens, columns);
        }, [tokens, columns, enabled]);

        const lastToken: InlineToken | undefined = tokens[tokens.length - 1];
        const hasIncompleteCondition: boolean = lastToken !== undefined
            && !('connector' in lastToken)
            && (!lastToken.field || !lastToken.operator);

        // Typed value validation: an entry that is present but malformed (for
        // example an unclosed quoted string or an invalid number) must keep the
        // expression incomplete so Apply is blocked.
        const typedValueErrors: Array<{ stage: InlineStage; message: string }> = useMemo(() => {
            const errors: Array<{ stage: InlineStage; message: string }> = [];
            for (const token of tokens) {
                if (isConnectorToken(token)) {
                    continue;
                }
                const c: InlineConditionToken = token as InlineConditionToken;
                if (!c.field || !c.operator) {
                    continue;
                }
                if (isNoValueOperator(c.operator)) {
                    continue;
                }
                const result: InlineTypedValueValidation = validateTypedValue(
                    c.value,
                    c.type,
                    c.operator,
                    columns.find((column: ColumnProps) => column.field === c.field)
                );
                if (!result.valid) {
                    errors.push({ stage: 'value', message: result.message ?? 'Invalid value.' });
                }
            }
            return errors;
        }, [tokens, columns]);

        const isCurrentRuleCommitted: boolean = useMemo((): boolean => {
            const currentRule: RuleGroup | null = buildRuleGroupFromTokens(tokens, columns);
            return JSON.stringify(currentRule) === JSON.stringify(committedRule);
        }, [tokens, columns, committedRule]);

        const canApply: boolean = !hasIncompleteCondition && validationMessages.length === 0 && tokens.length > 0
            && !isConnectorToken(tokens[tokens.length - 1]) && typedValueErrors.length === 0
            && !isCurrentRuleCommitted;

        const canClear: boolean = tokens.length > 0;

        const expressionText: string = useMemo(() => {
            return renderExpressionText(tokens, columns, operatorTextByValue, replacementOperatorText);
        }, [tokens, columns, operatorTextByValue, replacementOperatorText]);

        const operatorInputPrefix: string = useMemo((): string => {
            if (stage !== 'operator') {
                return '';
            }
            const lastIndex: number = tokens.length - 1;
            //eslint-disable-next-line security/detect-object-injection
            const last: InlineToken | undefined = tokens[lastIndex];
            if (!last || isConnectorToken(last)) {
                return '';
            }
            const prefixTokens: InlineToken[] = tokens.slice();
            const condition: InlineConditionToken = last as InlineConditionToken;
            //eslint-disable-next-line security/detect-object-injection
            prefixTokens[lastIndex] = { ...condition, operator: '', value: undefined, isNoValue: false };
            return renderExpressionText(prefixTokens, columns, operatorTextByValue).trimEnd();
        }, [stage, tokens, columns, operatorTextByValue]);

        const fieldInputPrefix: string = useMemo((): string => {
            if (stage !== 'field') {
                return '';
            }
            const last: InlineToken | undefined = tokens[tokens.length - 1];
            return last && isConnectorToken(last) && expressionText ? `${expressionText} ` : '';
        }, [stage, tokens, expressionText]);

        const valueInputPrefix: string = useMemo((): string => {
            if (stage !== 'value') {
                return '';
            }
            const last: InlineToken | undefined = tokens[tokens.length - 1];
            if (!last || isConnectorToken(last)) {
                return '';
            }
            const prefixTokens: InlineToken[] = tokens.slice();
            const condition: InlineConditionToken = last as InlineConditionToken;
            prefixTokens[prefixTokens.length - 1] = {
                ...condition,
                value: undefined
            };
            return renderExpressionText(prefixTokens, columns, operatorTextByValue, replacementOperatorText);
        }, [stage, tokens, columns, operatorTextByValue, replacementOperatorText]);

        /**
         * Update tokens immutably.
         */
        const setNextTokens: (next: InlineToken[]) => void = useCallback((next: InlineToken[]): void => {
            setTokens(next);
        }, []);

        const updateOperatorEditText: (text: string) => void = useCallback((text: string): void => {
            setOperatorEditText(text);
        }, []);

        const updateFieldEditText: (text: string) => void = useCallback((text: string): void => {
            setFieldEditText(text);
        }, []);

        const selectField: (fieldName: string, fieldType?: FieldType | null) => void = useCallback((
            fieldName: string,
            fieldType?: FieldType | null
        ): void => {
            if (!fieldName) {
                return;
            }
            const fieldEntry: { field: string; label: string; type: string } | undefined =
                fieldSuggestions.find((f: { field: string }) => f.field === fieldName);
            if (!fieldEntry) {
                return;
            }
            const next: InlineToken[] = tokensRef.current.slice();
            const selectedFieldType: FieldType = fieldType || fieldEntry.type as FieldType;
            // If last token is a connector, append new condition after it.
            const last: InlineToken | undefined = next[next.length - 1];
            if (last && isConnectorToken(last)) {
                next.push({
                    field: fieldEntry.field,
                    type: selectedFieldType,
                    operator: '',
                    value: undefined,
                    isNoValue: false
                });
            } else {
                // Replace or append a fresh condition.
                const newCondition: InlineToken = {
                    field: fieldEntry.field,
                    type: selectedFieldType,
                    operator: '',
                    value: undefined,
                    isNoValue: false
                };
                next.push(newCondition);
            }
            setNextTokens(next);
            setReplacementOperatorText(null);
            setIsValueConfirmed(false);
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [fieldSuggestions, setNextTokens]);

        const replaceCurrentField: (fieldName: string, fieldType?: FieldType | null) => void = useCallback((
            fieldName: string,
            fieldType?: FieldType | null
        ): void => {
            const fieldEntry: { field: string; label: string; type: string } | undefined =
                fieldSuggestions.find((field: { field: string }) => field.field === fieldName);
            const next: InlineToken[] = tokensRef.current.slice();
            const lastIndex: number = next.length - 1;
            //eslint-disable-next-line security/detect-object-injection
            const last: InlineToken | undefined = next[lastIndex];
            if (!fieldEntry || !last || isConnectorToken(last)) {
                return;
            }
            const condition: InlineConditionToken = last as InlineConditionToken;
            const replacementType: FieldType = fieldType || fieldEntry.type as FieldType;
            if (condition.operator && condition.type !== replacementType && replacementOperatorText === null) {
                setReplacementOperatorText(
                    operatorTextByValue[`${condition.type}:${condition.operator}`]
                    || operatorTextByValue[condition.operator]
                    || condition.operator
                );
            }
            //eslint-disable-next-line security/detect-object-injection
            next[lastIndex] = {
                ...condition,
                field: fieldEntry.field,
                type: replacementType
            };
            setNextTokens(next);
        }, [fieldSuggestions, operatorTextByValue, replacementOperatorText, setNextTokens]);

        const selectOperator: (operatorValue: string) => void = useCallback((operatorValue: string): void => {
            const next: InlineToken[] = tokensRef.current.slice();
            const last: InlineToken | undefined = next[next.length - 1];
            if (!last || isConnectorToken(last)) {
                return;
            }
            const c: InlineConditionToken = last as InlineConditionToken;
            if (!c.field) {
                return;
            }
            const noValue: boolean = isNoValueOperator(operatorValue);
            const existingValueText: string | null = c.value === undefined || c.value === null || Array.isArray(c.value)
                ? null
                : c.value instanceof Date
                    ? c.value.toISOString()
                    : String(c.value);
            const stringValue: RuleModel['value'] = c.type === 'string'
                && existingValueText !== null
                && existingValueText.charAt(0) !== '"'
                ? `"${existingValueText}`
                : c.value;
            next[next.length - 1] = {
                field: c.field,
                type: c.type,
                operator: operatorValue,
                value: noValue
                    ? null
                    : (c.value === undefined
                        ? (c.type === 'string' || c.type === 'date' || c.type === 'datetime'
                            ? '"'
                            : (c.type === 'number' && operatorValue === 'between' ? '(' : ''))
                        : stringValue),
                isNoValue: noValue
            };
            setNextTokens(next);
            setReplacementOperatorText(null);
            setIsValueConfirmed(false);
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [setNextTokens]);

        const updateValue: (value: RuleModel['value']) => void = useCallback((value: RuleModel['value']): void => {
            const next: InlineToken[] = tokensRef.current.slice();
            const last: InlineToken | undefined = next[next.length - 1];
            if (!last || isConnectorToken(last)) {
                return;
            }
            const c: InlineConditionToken = last as InlineConditionToken;
            next[next.length - 1] = {
                field: c.field,
                type: c.type,
                operator: c.operator,
                value,
                isNoValue: c.isNoValue
            };
            setNextTokens(next);
            setIsValueConfirmed(false);
        }, [setNextTokens]);

        /**
         * Apply a raw typed value for the current value stage. String and date
         * fields receive an opening quote, and date/date-time values use the selected
         * column's configured format. Numeric fields reject commas.
         */
        const applyTypedValue: (raw: string) => void = useCallback((raw: string): void => {
            const last: InlineToken | undefined = tokensRef.current[tokensRef.current.length - 1];
            if (!last || isConnectorToken(last)) {
                return;
            }
            const c: InlineConditionToken = last as InlineConditionToken;
            if (!c.operator || isNoValueOperator(c.operator)) {
                return;
            }
            if (c.type === 'string') {
                // Supply the opening quote when the user has not typed one yet.
                let text: string = raw;
                if (text.length > 0 && text.charAt(0) !== '"') {
                    text = `"${text}`;
                }
                updateValue(text);
                return;
            }
            if (c.type === 'date' || c.type === 'datetime') {
                let text: string = raw;
                if (text.length > 0 && text.charAt(0) !== '"') {
                    text = `"${text}`;
                }
                updateValue(text);
                return;
            }
            if (c.type === 'number') {
                // Reject commas outright; other invalid input is retained as draft
                // text so the user can correct it, and stays invalid for Apply.
                if (c.operator !== 'between' && textHasComma(raw)) {
                    return;
                }
                updateValue(raw);
                return;
            }
            updateValue(raw);
        }, [updateValue]);

        const confirmValue: () => void = useCallback((): void => {
            const last: InlineToken | undefined = tokensRef.current[tokensRef.current.length - 1];
            if (!last || isConnectorToken(last)) {
                return;
            }
            const condition: InlineConditionToken = last as InlineConditionToken;
            if (!condition.operator || isNoValueOperator(condition.operator)) {
                return;
            }
            if (validateTypedValue(
                condition.value,
                condition.type,
                condition.operator,
                columns.find((column: ColumnProps) => column.field === condition.field)
            ).valid) {
                setIsValueConfirmed(true);
            }
        }, [columns]);

        const backspace: () => void = useCallback((): void => {
            const next: InlineToken[] = tokensRef.current.slice();
            const last: InlineToken | undefined = next[next.length - 1];
            if (stage === 'field' && fieldEditText !== null) {
                if (fieldEditText.length > 0) {
                    setFieldEditText(fieldEditText.slice(0, -1));
                }
                return;
            }
            if (!last) {
                return;
            }
            if (stage === 'field' && isConnectorToken(last)) {
                next.pop();
                setNextTokens(next);
                setIsValueConfirmed(hasCompleteValue(next));
                return;
            }
            if (isConnectorToken(last)) {
                return;
            }
            const condition: InlineConditionToken = last as InlineConditionToken;
            if (stage === 'operator') {
                if (operatorEditText !== null && operatorEditText.length > 0) {
                    const text: string = operatorEditText.slice(0, -1);
                    setOperatorEditText(text);
                    return;
                }
                const fieldLabel: string = fieldSuggestions.find((field: { field: string; label: string }) => field.field ===
                condition.field)?.label
                    ?? condition.field;
                next.pop();
                setNextTokens(next);
                setIsValueConfirmed(hasCompleteValue(next));
                setOperatorEditText(null);
                setFieldEditText(fieldLabel.slice(0, -1));
                return;
            }
            if (stage === 'value' && isMissingValue(condition.value)) {
                const operatorText: string = operatorSuggestions.find(
                    (operator: { value: string; text: string }) => operator.value === condition.operator
                )?.text ?? condition.operator;
                setOperatorEditText(operatorText);
                setFieldEditText(null);
                setIsValueConfirmed(false);
                return;
            }
            if (stage === 'connector') {
                if (isNoValueOperator(condition.operator)) {
                    const operatorText: string = operatorSuggestions.find(
                        (operator: { value: string; text: string }) => operator.value === condition.operator
                    )?.text ?? condition.operator;
                    setOperatorEditText(operatorText);
                    setFieldEditText(null);
                    setIsValueConfirmed(false);
                    return;
                }
                const value: RuleModel['value'] = condition.value;
                const text: string = value instanceof Date
                    ? value.toISOString() : Array.isArray(value)
                        ? value.map((item: unknown) => String(item)).join(', ') : String(value ?? '');
                updateValue(text.slice(0, -1));
            }
        }, [stage, operatorEditText, fieldEditText, fieldSuggestions, operatorSuggestions, setNextTokens, updateValue]);

        const selectConnector: (connector: InlineConnector) => void = useCallback((connector: InlineConnector): void => {
            if (connector !== 'And' && connector !== 'Or') {
                return;
            }
            const next: InlineToken[] = tokensRef.current.slice();
            const firstManualConnectorToken: InlineConnectorToken | undefined = next.find(isManualConnectorToken);
            if (firstManualConnectorToken && firstManualConnectorToken.connector !== connector) {
                return;
            }
            next.push({ connector });
            setNextTokens(next);
            setReplacementOperatorText(null);
            setIsValueConfirmed(false);
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [setNextTokens]);

        const clear: () => void = useCallback((): void => {
            setNextTokens([]);
            setReplacementOperatorText(null);
            setIsValueConfirmed(false);
            setOperatorEditText(null);
            setFieldEditText(null);
            setClearRevision((revision: number): number => revision + 1);
        }, [setNextTokens]);

        const loadFromRule: (rule: RuleGroup | null) => void = useCallback((rule: RuleGroup | null): void => {
            const next: InlineToken[] = tokensFromRule(rule, columns);
            setNextTokens(next);
            setReplacementOperatorText(null);
            setIsValueConfirmed(hasCompleteValue(next));
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [columns, setNextTokens]);

        const cancel: () => void = useCallback((): void => {
            // Restore draft from the committed rule. Cancel never touches applied state.
            const next: InlineToken[] = tokensFromRule(committedRule, columns);
            setNextTokens(next);
            setReplacementOperatorText(null);
            setIsValueConfirmed(hasCompleteValue(next));
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [committedRule, columns, setNextTokens]);

        // Keep draft text when its parsed rule matches the committed rule.
        useEffect((): void => {
            const currentRule: RuleGroup | null = buildRuleGroupFromTokens(tokensRef.current, columns);
            const matchesCurrentDraft: boolean =
            JSON.stringify(currentRule) === JSON.stringify(committedRule);
            const next: InlineToken[] = matchesCurrentDraft ? tokensRef.current : tokensFromRule(committedRule, columns);
            setNextTokens(next);
            if (!matchesCurrentDraft) {
                setReplacementOperatorText(null);
            }
            setIsValueConfirmed(hasCompleteValue(next));
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [committedRule]);

        const apply: () => void = useCallback((): void => {
            if (!enabled) { return; }
            if (!canApply) { return; }
            const rule: RuleGroup | null = buildRuleGroupFromTokens(tokensRef.current, columns);
            if (!rule) { return; }
            applyRule(rule, true);
        }, [enabled, canApply, applyRule, columns]);

        const applyInlineFilter: (rule: RuleGroup) => void =
        useCallback((rule: RuleGroup): void => {
            if (!enabled) { return; }
            applyRule(rule);
        }, [enabled, applyRule]);

        const reset: () => void = useCallback((): void => {
            if (!enabled) { return; }
            if (!resetRule()) { return; }
            setNextTokens([]);
            setReplacementOperatorText(null);
            setIsValueConfirmed(false);
            setOperatorEditText(null);
            setFieldEditText(null);
        }, [enabled, resetRule, setNextTokens]);

        return {
            stage,
            tokens,
            fieldSuggestions,
            operatorSuggestions,
            connectorSuggestions,
            operatorTextByValue,
            expressionText,
            operatorEditText,
            fieldEditText,
            operatorInputPrefix,
            fieldInputPrefix,
            valueInputPrefix,
            validationMessages: validationMessages.concat(typedValueErrors),
            canClear,
            canApply,
            clearRevision,
            selectField,
            replaceCurrentField,
            selectOperator,
            updateValue,
            applyTypedValue,
            confirmValue,
            backspace,
            updateOperatorEditText,
            updateFieldEditText,
            selectConnector,
            clear,
            cancel,
            apply,
            applyInlineFilter,
            reset,
            loadFromRule
        };
    };

export const InlineFilterModule: InlineFilterModuleType = {
    View: InlineAdvancedFilter,
    AdvancedFilterModule,
    useInlineAdvancedFilter
};
