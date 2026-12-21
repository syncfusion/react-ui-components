/**
 * Inline Advanced Filter expression grammar and typed validation utilities.
 *
 * Parses sequential stage tokens (field, operator, value, connector) into a
 * `RuleGroup` suitable for the existing Advanced Filter commit path. Stages
 * are validated independently and combined left-to-right with `And`/`Or`
 * connectors. Connector order can display mixed groups, but explicit group
 * boundaries are not represented by the inline token model.
 *
 * @private
 */

import type { FieldType, RuleGroup, RuleModel, Column, OperatorModel } from '@syncfusion/react-querybuilder';
import type { ColumnProps } from '../types/column.interfaces';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { getDateFormat, getDateParser } from '@syncfusion/react-base/src/internationalization';
import type { DateFormatOptions } from '@syncfusion/react-base/src/internationalization';
import type { CustomOperators } from '../types/filter.interfaces';
import type { FilterPredicates } from '../types/filter.interfaces';
import { getDatePredicate } from './utils';
import { Predicate } from '@syncfusion/react-data';
import {InlineConditionToken, InlineConnector, InlineConnectorToken, InlineToken, InlineTypedValueValidation, InlineValidationMessage} from '../types/inline-filter.interfaces';
import { getCustomDateFormat } from './utils';


/**
 * Determine whether the token is a connector token.
 *
 * @param {InlineToken} token - The token to check.
 * @returns {boolean} Whether the token is a connector token.
 */
export const isConnectorToken: (token: InlineToken) => token is InlineConnectorToken =
    (token: InlineToken): token is InlineConnectorToken =>
        (token as InlineConnectorToken).connector !== undefined;

/**
 * Resolve a Grid column's FieldType from `column.type`.
 *
 * @param {ColumnProps | undefined} column - The Grid column.
 * @returns {FieldType | null} The resolved FieldType or null if unknown.
 */
export const resolveInlineFieldType: (column: ColumnProps | undefined) => FieldType | null =
    (column: ColumnProps | undefined): FieldType | null => {
        if (!column) {
            return null;
        }
        return mapGridColumnTypeToFieldType(column.type);
    };

/**
 * Validate a numeric typed value entry.
 *
 * @param {string} raw - The typed numeric operand.
 * @returns {number | null} The parsed number or null if invalid.
 */
export const validateNumericEntry: (raw: string) => number | null =
    (raw: string): number | null => {
        if (!raw) {
            return null;
        }
        if (raw.indexOf(',') !== -1) {
            return null;
        }
        const trimmed: string = raw.trim();
        // The anchored numeric-entry pattern is intentionally narrow.
        // eslint-disable-next-line security/detect-unsafe-regex
        if (!/^-?\d*(\.\d*)?$/.test(trimmed)) {
            return null;
        }
        if (trimmed === '-' || trimmed === '' || trimmed === '.') {
            return null;
        }
        const parsed: number = Number(trimmed);
        if (!Number.isFinite(parsed)) {
            return null;
        }
        return parsed;
    };

/**
 * Validate a quoted string entry.
 *
 * @param {string} raw - The typed string operand.
 * @returns {string | null} The interior value or null if invalid.
 */
export const validateQuotedStringEntry: (raw: string) => string | null =
    (raw: string): string | null => {
        if (!raw) {
            return null;
        }
        const trimmed: string = raw.trim();
        if (trimmed.length < 2) {
            return null;
        }
        if (trimmed.charAt(0) !== '"' || trimmed.charAt(trimmed.length - 1) !== '"') {
            return null;
        }
        const interior: string = trimmed.substring(1, trimmed.length - 1);
        if (interior.length === 0) {
            return null;
        }
        if (interior.indexOf('"') !== -1) {
            return null;
        }
        return interior;
    };

/**
 * Resolve formatter options from the selected date column.
 *
 * @param {FieldType} fieldType - The resolved date field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {DateFormatOptions} The resolved formatter options.
 */
const getDateFormatOptions: (fieldType: FieldType, column?: ColumnProps) => DateFormatOptions =
    (fieldType: FieldType, column?: ColumnProps): DateFormatOptions => {
        const type: string = fieldType === 'date' ? 'date' : 'datetime';
        if (typeof column?.format === 'string') {
            return column.format === 'yMd'
                ? { type, skeleton: column.format }
                : { type, format: column.format, skeleton: column.format };
        }
        if (column?.format) {
            const format: string = getCustomDateFormat(column.format, fieldType);
            return { type, format, skeleton: format };
        }
        return { type };
    };

/**
 * Parse a date only when formatting it back preserves the exact input.
 *
 * @param {string} value - The formatted date string.
 * @param {FieldType} fieldType - The resolved date field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {Date | null} The parsed date or null if invalid.
 */
const parseFormattedDate: (value: string, fieldType: FieldType, column?: ColumnProps) => Date | null =
    (value: string, fieldType: FieldType, column?: ColumnProps): Date | null => {
        const parser: Function = column?.parseFn ?? getDateParser(getDateFormatOptions(fieldType, column));
        const formatter: Function = column?.formatFn ?? getDateFormat(getDateFormatOptions(fieldType, column));
        const parsed: unknown = parser(value);
        if (!(parsed instanceof Date) || isNaN(parsed.getTime())) {
            return null;
        }
        return formatter(parsed) === value ? parsed : null;
    };

/**
 * Read a date operand with one exact pair of double quotes.
 *
 * @param {string} raw - The quoted date operand.
 * @returns {string | null} The interior value or null if invalid.
 */
const unquoteDateValue: (raw: string) => string | null =
    (raw: string): string | null => {
        if (raw.length < 3 || raw.charAt(0) !== '"' || raw.charAt(raw.length - 1) !== '"') {
            return null;
        }
        const interior: string = raw.substring(1, raw.length - 1);
        return interior && interior.indexOf('"') === -1 ? interior : null;
    };

/**
 * Parse a quoted date operand using its selected column format.
 *
 * @param {string|number|boolean|Date|string[]|number[]|Date[]|null} raw - The quoted date operand or parsed date.
 * @param {FieldType} fieldType - The resolved date field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {Date | null} The parsed date or null if invalid.
 */
const parseDateEntry: (raw: RuleModel['value'], fieldType: FieldType, column?: ColumnProps) => Date | null =
    (raw: RuleModel['value'], fieldType: FieldType, column?: ColumnProps): Date | null => {
        if (raw instanceof Date) {
            return !isNaN(raw.getTime()) ? raw : null;
        }
        if (typeof raw !== 'string') {
            return null;
        }
        const value: string | null = unquoteDateValue(raw);
        return value === null ? null : parseFormattedDate(value, fieldType, column);
    };

/**
 * Parse two independently formatted bounds from a quoted range operand.
 *
 * @param {string} raw - The quoted range operand.
 * @param {FieldType} fieldType - The resolved date field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {Date[] | null} The parsed date range or null if invalid.
 */
const parseDateRange: (raw: string, fieldType: FieldType, column?: ColumnProps) => Date[] | null =
    (raw: string, fieldType: FieldType, column?: ColumnProps): Date[] | null => {
        if (raw.charAt(0) !== '(' || raw.charAt(raw.length - 1) !== ')') {
            return null;
        }
        const bounds: string = raw.substring(1, raw.length - 1);
        let parsedRange: Date[] | null = null;
        for (let index: number = 0; index < bounds.length; index++) {
            if (bounds.charAt(index) !== ',') {
                continue;
            }
            const lower: Date | null = parseFormattedDate(bounds.substring(0, index).trim(), fieldType, column);
            const upper: Date | null = parseFormattedDate(bounds.substring(index + 1).trim(), fieldType, column);
            if (lower && upper) {
                if (parsedRange) {
                    return null;
                }
                parsedRange = [lower, upper];
            }
        }
        return parsedRange;
    };

/**
 * Validate a date entry against the selected column's configured format.
 *
 * @param {string|number|boolean|Date|string[]|number[]|Date[]|null} raw - The quoted date operand or parsed date.
 * @param {FieldType} [fieldType] - The resolved date field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {boolean} Whether the date matches the configured format.
 */
export const validateDateEntry: (
    raw: RuleModel['value'],
    fieldType?: FieldType,
    column?: ColumnProps
) => boolean =
    (raw: RuleModel['value'], fieldType: FieldType = 'date', column?: ColumnProps): boolean =>
        parseDateEntry(raw, fieldType, column) !== null;

/**
 * Validate a typed value entry.
 *
 * @param {string|number|boolean|Date|string[]|number[]|Date[]|null} raw - The typed operand.
 * @param {FieldType} fieldType - The resolved field type.
 * @param {string} operator - The selected operator.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {InlineTypedValueValidation} The validation result and parsed value.
 */
export const validateTypedValue: (
    raw: RuleModel['value'],
    fieldType: FieldType,
    operator: string,
    column?: ColumnProps
) => InlineTypedValueValidation =
    (raw: RuleModel['value'], fieldType: FieldType, operator: string, column?: ColumnProps): InlineTypedValueValidation => {
        if (isNoValueOperator(operator)) {
            return { valid: true, parsed: null };
        }
        if (fieldType === 'number') {
            if (typeof raw !== 'string') {
                return { valid: false, parsed: null, message: 'Numeric value required.' };
            }
            if (operator === 'between') {
                const trimmed: string = raw.trim();
                if (trimmed.charAt(0) !== '(' || trimmed.charAt(trimmed.length - 1) !== ')') {
                    return { valid: false, parsed: null, message: 'Enter two numeric bounds in (lower,upper) form.' };
                }
                const bounds: string[] = trimmed.substring(1, trimmed.length - 1).split(',');
                if (bounds.length !== 2) {
                    return { valid: false, parsed: null, message: 'Enter two numeric bounds in (lower,upper) form.' };
                }
                const lower: number | null = validateNumericEntry(bounds[0]);
                const upper: number | null = validateNumericEntry(bounds[1]);
                if (lower === null || upper === null) {
                    return { valid: false, parsed: null, message: 'Enter two numeric bounds in (lower,upper) form.' };
                }
                if (lower >= upper) {
                    return { valid: false, parsed: null, message: 'The lower bound must be less than the upper bound.' };
                }
                return { valid: true, parsed: [lower, upper] };
            }
            const parsed: number | null = validateNumericEntry(raw);
            if (parsed === null) {
                return { valid: false, parsed: null, message: 'Enter a numeric value (digits, optional minus and decimal).' };
            }
            return { valid: true, parsed: isArrayValueOperator(operator) ? [parsed] : parsed };
        }
        if (fieldType === 'string') {
            if (typeof raw !== 'string') {
                return { valid: false, parsed: null, message: 'String value required.' };
            }
            if (isArrayValueOperator(operator)) {
                const interior: string[] = raw.split(',').map((s: string) => s.trim()).filter((s: string) => !!s);
                if (interior.length === 0) {
                    return { valid: false, parsed: null, message: 'Provide at least one string value.' };
                }
                return { valid: true, parsed: interior };
            }
            const parsed: string | null = validateQuotedStringEntry(raw);
            if (parsed === null) {
                return { valid: false, parsed: null, message: 'Wrap non-empty text in matching double quotes.' };
            }
            return { valid: true, parsed };
        }
        if (fieldType === 'date' || fieldType === 'datetime') {
            const invalidDateMessage: string = 'Enter a valid date or date-time value.';
            if (operator === 'between') {
                if (typeof raw !== 'string') {
                    return { valid: false, parsed: null, message: invalidDateMessage };
                }
                const value: string | null = unquoteDateValue(raw);
                const parsedRange: Date[] | null = value === null
                    ? null
                    : parseDateRange(value, fieldType, column);
                return parsedRange
                    ? { valid: true, parsed: parsedRange }
                    : { valid: false, parsed: null, message: invalidDateMessage };
            }
            const parsedDate: Date | null = parseDateEntry(raw, fieldType, column);
            if (!parsedDate) {
                return { valid: false, parsed: null, message: invalidDateMessage };
            }
            return { valid: true, parsed: isArrayValueOperator(operator) ? [parsedDate] : parsedDate };
        }
        if (fieldType === 'boolean') {
            return { valid: true, parsed: raw };
        }
        return { valid: true, parsed: raw };
    };

/**
 * Determine whether a typed value is still missing.
 *
 * @param {string|number|boolean|Date|string[]|number[]|Date[]|null} value - The typed operand.
 * @returns {boolean} Whether the value is missing.
 */
export const isMissingValue: (value: RuleModel['value']) => boolean =
    (value: RuleModel['value']): boolean => {
        if (isNullOrUndefined(value)) {
            return true;
        }
        if (typeof value === 'string') {
            return value.trim().length === 0;
        }
        if (Array.isArray(value)) {
            return value.length === 0;
        }
        return false;
    };

/**
 * Validate the connector selection.
 *
 * @param {InlineConnector | undefined} connector - The selected connector.
 * @returns {boolean} Whether the connector is valid.
 */
export const isValidConnector: (connector: InlineConnector | undefined) => boolean =
    (connector: InlineConnector | undefined): boolean =>
        connector === 'And' || connector === 'Or';

/**
 * Validate a sequence of tokens.
 *
 * @param {InlineToken[]} tokens - The token sequence.
 * @param {ColumnProps[]} columns - The Grid columns.
 * @returns {InlineValidationMessage[]} The validation messages.
 */
export const validateTokenSequence: (tokens: InlineToken[], columns: ColumnProps[]) => InlineValidationMessage[] =
    (tokens: InlineToken[], columns: ColumnProps[]): InlineValidationMessage[] => {
        const messages: InlineValidationMessage[] = [];
        for (let i: number = 0; i < tokens.length; i++) {
            const token: InlineToken = tokens[parseInt(i.toString(), 10)];
            if (isConnectorToken(token)) {
                const c: InlineConnector | undefined = (token as InlineConnectorToken).connector;
                if (!isValidConnector(c)) {
                    messages.push({ stage: 'connector', message: 'Invalid connector.' });
                }
                continue;
            }
            const condition: InlineConditionToken = token as InlineConditionToken;
            const column: ColumnProps | undefined = columns.find(
                (col: ColumnProps) => col.field === condition.field
            );
            if (!column) {
                messages.push({ stage: 'field', message: `Field "${condition.field}" is not available.` });
                continue;
            }
            if (!condition.operator) {
                continue;
            }
            const gridOp: string | null = mapQueryBuilderOperatorToGrid(condition.operator, condition.type);
            if (!gridOp) {
                messages.push({ stage: 'operator', message: `Operator "${condition.operator}" is unsupported.` });
                continue;
            }
            if (!isNoValueOperator(condition.operator) && isMissingValue(condition.value)) {
                messages.push({ stage: 'value', message: 'Missing value.' });
            }
        }
        const last: InlineToken | undefined = tokens[tokens.length - 1];
        if (last && isConnectorToken(last)) {
            messages.push({ stage: 'connector', message: 'Expression must end with a condition.' });
        }
        return messages;
    };

/**
 * Convert a typed condition token to a `RuleModel`.
 *
 * @param {InlineConditionToken} condition - The typed condition token.
 * @param {ColumnProps[]} columns - The Grid columns.
 * @returns {RuleModel} The converted rule model.
 */
const toRuleModel: (condition: InlineConditionToken, columns: ColumnProps[]) => RuleModel =
    (condition: InlineConditionToken, columns: ColumnProps[]): RuleModel => {
        const validation: InlineTypedValueValidation = validateTypedValue(
            condition.value,
            condition.type,
            condition.operator,
            columns.find((column: ColumnProps) => column.field === condition.field)
        );
        const rule: RuleModel = {
            field: condition.field,
            operator: condition.operator,
            value: validation.valid ? validation.parsed : condition.value,
            type: condition.type
        };
        return rule;
    };

/**
 * Build a `RuleGroup` from a token sequence.
 *
 * @param {InlineToken[]} tokens - The token sequence.
 * @param {ColumnProps[]} [columns] - The Grid columns.
 * @returns {RuleGroup | null} The constructed rule group or null if empty.
 * @private
 */
export const buildRuleGroupFromTokens: (tokens: InlineToken[], columns?: ColumnProps[]) => RuleGroup | null =
    (tokens: InlineToken[], columns: ColumnProps[] = []): RuleGroup | null => {
        const conditions: InlineConditionToken[] = [];
        const connectors: InlineConnector[] = [];
        for (const token of tokens) {
            if (isConnectorToken(token)) {
                connectors.push((token as InlineConnectorToken).connector);
            } else {
                conditions.push(token as InlineConditionToken);
            }
        }
        if (conditions.length === 0) {
            return null;
        }
        if (conditions.length === 1) {
            const only: InlineConditionToken = conditions[0];
            return {
                condition: 'and',
                rules: [toRuleModel(only, columns)]
            };
        }
        let group: RuleGroup = {
            condition: 'and',
            rules: [toRuleModel(conditions[0], columns)]
        };
        for (let i: number = 1; i < conditions.length; i++) {
            const left: RuleModel | RuleGroup = group.rules[group.rules.length - 1];
            const right: InlineConditionToken = conditions[parseInt(i.toString(), 10)];
            const connector: InlineConnector = connectors[parseInt((i - 1).toString(), 10)] || 'And';
            const inner: RuleGroup = {
                condition: connector === 'Or' ? 'or' : 'and',
                rules: [left as RuleModel | RuleGroup, toRuleModel(right, columns)]
            };
            group = {
                condition: 'and',
                rules: [inner]
            };
        }
        return group;
    };

/**
 * Format a value for display in the rendered expression text.
 *
 * @param {string|number|boolean|Date|string[]|number[]|Date[]|null} value - The rule value.
 * @param {FieldType} fieldType - The resolved field type.
 * @param {string} operator - The selected operator.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @returns {string} The formatted expression operand.
 * @private
 */
export const formatValueForText: (
    value: RuleModel['value'],
    fieldType: FieldType,
    operator: string,
    column?: ColumnProps
) => string =
    (value: RuleModel['value'], fieldType: FieldType, operator: string, column?: ColumnProps): string => {
        if (value === null || value === undefined) {
            return '';
        }
        if (Array.isArray(value)) {
            if (operator === 'between' && (fieldType === 'date' || fieldType === 'datetime')) {
                const formattedBounds: string = value.map((item: string | number | boolean | Date) =>
                    formatScalarForText(item, fieldType, column, false)).join(',');
                return `"(${formattedBounds})"`;
            }
            const formatted: string = value.map((v: string | number | boolean | Date) =>
                formatScalarForText(v, fieldType, column)).join(operator === 'between' ? ',' : ', ');
            return operator === 'between' ? `(${formatted})` : formatted;
        }
        return formatScalarForText(value, fieldType, column);
    };

/**
 * Format a scalar value for display.
 *
 * @param {string | number | boolean | Date} value - The scalar value.
 * @param {FieldType} fieldType - The resolved field type.
 * @param {ColumnProps} [column] - The selected Grid column.
 * @param {boolean} [quoteDate] - Whether to quote date values.
 * @returns {string} The formatted scalar value.
 * @private
 */
const formatScalarForText: (
    value: string | number | boolean | Date,
    fieldType: FieldType,
    column?: ColumnProps,
    quoteDate?: boolean
) => string =
    (
        value: string | number | boolean | Date,
        fieldType: FieldType,
        column?: ColumnProps,
        quoteDate: boolean = true
    ): string => {
        if (fieldType === 'date' || fieldType === 'datetime') {
            const formattedValue: unknown = value instanceof Date && column?.formatFn
                ? column.formatFn(value)
                : undefined;
            let valueText: string;
            if (value instanceof Date) {
                valueText = typeof formattedValue === 'string' ? formattedValue : value.toISOString();
            } else if (typeof value === 'string') {
                const unquoted: string | null = unquoteDateValue(value);
                if (unquoted === null && (value.charAt(0) === '"' || value.charAt(value.length - 1) === '"')) {
                    return value;
                }
                valueText = unquoted ?? value;
            } else {
                valueText = String(value);
            }
            return quoteDate ? `"${valueText}"` : valueText;
        }
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (typeof value === 'string') {
            if (!value || fieldType !== 'string' || value.charAt(0) === '"') {
                return value;
            }
            return `"${value}"`;
        }
        return String(value);
    };

/**
 * Render an inline expression string from the supplied tokens.
 *
 * @param {InlineToken[]} tokens - The token sequence.
 * @param {ColumnProps[]} columns - The Grid columns.
 * @param {Record<string, string>} operatorTextByValue - The operator text mapping.
 * @param {string | null} operatorTextOverride - The preserved label for the final condition.
 * @returns {string} The rendered expression text.
 * @private
 */
export const renderExpressionText: (
    tokens: InlineToken[],
    columns: ColumnProps[],
    operatorTextByValue: Record<string, string>,
    operatorTextOverride?: string | null
) => string =
    (
        tokens: InlineToken[],
        columns: ColumnProps[],
        operatorTextByValue: Record<string, string>,
        operatorTextOverride?: string | null
    ): string => {
        type ExpressionNode = { text: string } | {
            connector: InlineConnector;
            left: ExpressionNode;
            right: ExpressionNode;
        };
        const conditions: string[] = [];
        const connectors: InlineConnector[] = [];
        for (let tokenIndex: number = 0; tokenIndex < tokens.length; tokenIndex++) {
            //eslint-disable-next-line security/detect-object-injection
            const token: InlineToken = tokens[tokenIndex];
            if (isConnectorToken(token)) {
                connectors.push((token as InlineConnectorToken).connector);
            } else {
                const c: InlineConditionToken = token as InlineConditionToken;
                const col: ColumnProps | undefined = columns.find((cc: ColumnProps) => cc.field === c.field);
                const label: string = `[${col?.headerText || c.field}]`;
                const opText: string = tokenIndex === tokens.length - 1 && c.operator && operatorTextOverride !== null
                    && operatorTextOverride !== undefined
                    ? operatorTextOverride
                    : operatorTextByValue[`${c.type}:${c.operator}`]
                    || operatorTextByValue[c.operator]
                    || c.operator;
                const valueText: string = isNoValueOperator(c.operator)
                    ? ''
                    : ` ${formatValueForText(c.value, c.type, c.operator, col)}`;
                conditions.push(`${label} ${opText}${valueText}`);
            }
        }
        let expression: ExpressionNode | null = null;
        for (let i: number = 0; i < conditions.length; i++) {
            const condition: ExpressionNode = { text: conditions[parseInt(i.toString(), 10)] };
            if (!expression) {
                expression = condition;
                continue;
            }
            expression = {
                connector: connectors[parseInt((i - 1).toString(), 10)] || 'And',
                left: expression,
                right: condition
            };
        }
        const renderNode: (node: ExpressionNode, parentConnector?: InlineConnector) => string =
            (node: ExpressionNode, parentConnector?: InlineConnector): string => {
                if ('text' in node) {
                    return node.text;
                }
                const connector: string = node.connector.toUpperCase();
                const text: string = `${renderNode(node.left, node.connector)} ${connector} `
                    + `${renderNode(node.right, node.connector)}`;
                return parentConnector && parentConnector !== node.connector ? `(${text})` : text;
            };
        const rendered: string = expression ? renderNode(expression) : '';
        const last: InlineToken | undefined = tokens[tokens.length - 1];
        const trailingConnector: string = last && isConnectorToken(last)
            ? ` ${((last as InlineConnectorToken).connector).toUpperCase()}`
            : '';
        return `${rendered}${trailingConnector}`.trim();
    };


// Advanced Filter utility functions.
/**
 * Map a Grid `ColumnType` value to a Query Builder `FieldType`.
 *
 * Supported Grid values: `string`, `number`, `boolean`, `date`, `dateTime`,
 * `dateonly`. Unsupported column types (`checkbox`, `command`, `pin`,
 * `singlegroup`) return `null` and should be excluded from the field catalogue.
 *
 * @param {string | undefined} columnType - The Grid column type.
 * @returns {FieldType | null} The Query Builder field type, or null if unsupported.
 * @private
 */
export const mapGridColumnTypeToFieldType: (columnType?: string) => FieldType | null =
    (columnType?: string): FieldType | null => {
        if (!columnType) {
            return 'string';
        }
        switch (columnType.toLowerCase()) {
        case 'string':
            return 'string';
        case 'number':
            return 'number';
        case 'boolean':
            return 'boolean';
        case 'date':
        case 'dateonly':
            return 'date';
        case 'datetime':
            return 'datetime';
        default:
            return null;
        }
    };

/**
 * Build the Query Builder column catalogue from Grid columns.
 *
 * - Excludes columns with `allowFilter === false`.
 * - Excludes hidden columns unless `showHiddenFields === true`.
 * - Maps column types using `mapGridColumnTypeToFieldType`.
 * - Uses `headerText` (or falls back to `field`) as the Query Builder label.
 * - Does not scan row data.
 *
 * @param {ColumnProps[]} columns - Grid columns.
 * @param {boolean} showHiddenFields - Whether to include hidden columns.
 * @returns {Column[]} Query Builder column descriptors.
 * @private
 */
export const buildFieldCatalogue: (columns: ColumnProps[], showHiddenFields: boolean) => Column[] =
    (columns: ColumnProps[], showHiddenFields: boolean): Column[] => {
        const result: Column[] = [];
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
            const queryBuilderColumn: Column = {
                field: col.field,
                label: col.headerText || col.field,
                type
            };
            if ((type === 'date' || type === 'datetime') && col.format) {
                queryBuilderColumn.format = getCustomDateFormat(col.format, type);
            }
            result.push(queryBuilderColumn);
        }
        return result;
    };

/**
 * Operators that need no value input (Query Builder omits value editor).
 */
const NO_VALUE_OPERATORS: readonly string[] = ['isnull', 'isnotnull', 'isempty', 'isnotempty'];

/**
 * Operators that take a value array (e.g. `in`, `notin`, `between`, `notbetween`).
 */
const ARRAY_VALUE_OPERATORS: readonly string[] = ['in', 'notin', 'between', 'notbetween'];

const FIELD_TYPE_OPERATOR_CATEGORY: Record<string, keyof CustomOperators> = {
    string: 'stringOperator',
    number: 'numberOperator',
    date: 'dateOperator',
    datetime: 'datetimeOperator',
    boolean: 'booleanOperator',
    object: 'stringOperator'
};

/**
 * Translate a Query Builder operator value to its Grid predicate equivalent.
 * Returns `null` when no Grid translation exists for the operator.
 *
 * @param {string} qbOperator - The Query Builder operator value.
 * @param {string} _fieldType - The Query Builder FieldType.
 * @returns {string | null} The Grid operator name, or null if unsupported.
 * @private
 */
export const mapQueryBuilderOperatorToGrid: (qbOperator: string, fieldType?: string) => string | null =
    (qbOperator: string, _fieldType?: string): string | null => {
        const op: string = qbOperator.toLowerCase();
        switch (op) {
        case 'equal':
            return 'equal';
        case 'notequal':
            return 'notEqual';
        case 'contains':
            return 'contains';
        case 'notcontains':
        case 'doesnotcontain':
            return 'doesNotContain';
        case 'startswith':
            return 'startsWith';
        case 'notstartswith':
        case 'doesnotstartwith':
            return 'doesNotStartWith';
        case 'endswith':
            return 'endsWith';
        case 'notendswith':
        case 'doesnotendwith':
            return 'doesNotEndWith';
        case 'greaterthan':
            return 'greaterThan';
        case 'greaterthanorequal':
            return 'greaterThanOrEqual';
        case 'lessthan':
            return 'lessThan';
        case 'lessthanorequal':
            return 'lessThanOrEqual';
        case 'between':
            return 'between';
        case 'notbetween':
            return 'notBetween';
        case 'in':
            return 'in';
        case 'notin':
            return 'notIn';
        case 'isnull':
            return 'isNull';
        case 'isnotnull':
            return 'isNotNull';
        case 'isempty':
            return 'isEmpty';
        case 'isnotempty':
            return 'isNotEmpty';
        default:
            return null;
        }
    };

/**
 * Build a Query Builder operator catalogue mapped to Grid-compatible operators.
 * The set is filtered so only operators with a verified Grid translation are offered.
 *
 * @param {string} fieldType - The Query Builder FieldType.
 * @param {CustomOperators} customOperators - Operators returned by the Grid FilterModule.
 * @returns {OperatorModel[]} Operator descriptors for the given field type.
 * @private
 */
export const getOperatorsForFieldType: (fieldType: string, customOperators: CustomOperators) => OperatorModel[] =
    (fieldType: string, customOperators: CustomOperators): OperatorModel[] => {
        //eslint-disable-next-line security/detect-object-injection
        const category: keyof CustomOperators = FIELD_TYPE_OPERATOR_CATEGORY[fieldType] || 'stringOperator';
        //eslint-disable-next-line security/detect-object-injection
        const fieldOperators : OperatorModel[] = customOperators[category] || [];
        //eslint-disable-next-line security/detect-object-injection
        const matchingOperators: OperatorModel[] = fieldType === 'object' || !FIELD_TYPE_OPERATOR_CATEGORY[fieldType]
            ? fieldOperators.filter((operator: OperatorModel) => operator.value === 'equal' || operator.value === 'notEqual')
            : fieldOperators;
        const operators: OperatorModel[] = matchingOperators.map((operator: OperatorModel) => ({
            text: operator.text,
            value: operator.value
        }));
        // Filter to only operators with a Grid translation.
        return operators.filter((op: OperatorModel) => mapQueryBuilderOperatorToGrid(op.value, fieldType) !== null);
    };

/**
 * Build the operators catalogue for Query Builder, keyed by FieldType.
 * Use this as the `operators` prop value on `<QueryBuilder>`.
 *
 * @param {CustomOperators} customOperators - Operators returned by the Grid FilterModule.
 * @returns {Record<FieldType, OperatorModel[]>} Operators grouped by FieldType.
 * @private
 */
export const buildOperatorsByType: (customOperators: CustomOperators) => Record<string, OperatorModel[]> =
    (customOperators: CustomOperators): Record<string, OperatorModel[]> => {
        const types: string[] = ['string', 'number', 'date', 'datetime', 'boolean', 'object'];
        const result: Record<string, OperatorModel[]> = {};
        for (const t of types) {
            //eslint-disable-next-line security/detect-object-injection
            result[t] = getOperatorsForFieldType(t, customOperators);
        }
        return result;
    };

/**
 * Determine whether an operator requires no value input.
 *
 * @param {string} operator - The Query Builder operator value.
 * @returns {boolean} True if no value is required.
 * @private
 */
export const isNoValueOperator: (operator: string) => boolean =
    (operator: string): boolean => NO_VALUE_OPERATORS.indexOf(operator.toLowerCase()) !== -1;

/**
 * Determine whether an operator expects an array of values.
 *
 * @param {string} operator - The Query Builder operator value.
 * @returns {boolean} True if the operator expects an array value.
 * @private
 */
export const isArrayValueOperator: (operator: string) => boolean =
    (operator: string): boolean => ARRAY_VALUE_OPERATORS.indexOf(operator.toLowerCase()) !== -1;

/**
 * Translate a single leaf rule (RuleModel) to a Grid Predicate.
 *
 * - Validates that the operator has a Grid translation.
 *
 * @param {RuleModel} rule - The Query Builder leaf rule.
 * @param {ColumnProps[]} columns - Grid columns (used to resolve type and uid).
 * @returns {Predicate | null} The Grid predicate, or null if invalid.
 * @private
 */
export const translateLeafRule: (rule: RuleModel, columns: ColumnProps[]) => Predicate | null =
    (rule: RuleModel, columns: ColumnProps[]): Predicate | null => {
        if (!rule || !rule.field || isNullOrUndefined(rule.operator)) {
            return null;
        }
        const column: ColumnProps | undefined = columns.find((c: ColumnProps) => c.field === rule.field);
        if (!column) {
            return null;
        }
        const columnType: string = column.type?.toLowerCase() || '';
        const fieldType: string = rule.type || mapGridColumnTypeToFieldType(column.type) || 'string';
        const gridOp: string | null = mapQueryBuilderOperatorToGrid(rule.operator, fieldType);
        if (!gridOp) {
            return null;
        }
        if (fieldType === 'number' && rule.operator.toLowerCase() === 'between') {
            const bounds: unknown[] = Array.isArray(rule.value) ? rule.value : [];
            const lower: unknown = bounds[0];
            const upper: unknown = bounds[1];
            if (
                bounds.length !== 2
                || typeof lower !== 'number'
                || typeof upper !== 'number'
                || !Number.isFinite(lower)
                || !Number.isFinite(upper)
                || lower >= upper
            ) {
                return null;
            }
            const predicate: Predicate = new Predicate(rule.field, 'greaterThanOrEqual', lower)
                .and(new Predicate(rule.field, 'lessThanOrEqual', upper));
            predicate.uid = column.uid;
            (predicate as Predicate & { actualFilterValue: unknown }).actualFilterValue = rule.value;
            (predicate as Predicate & { actualOperator: unknown }).actualOperator = { value: rule.value, operator: rule.operator };
            (predicate as Predicate & { type: string | undefined }).type = column.type;
            return predicate;
        }
        if (columnType === 'date' || columnType === 'datetime' || columnType === 'dateonly') {
            const filterObject: FilterPredicates = {
                field: rule.field,
                operator: gridOp,
                value: rule.value,
                type: columnType
            };
            const datePredicate: Predicate | null = getDatePredicate(filterObject, columnType, true);
            if (datePredicate) {
                datePredicate.uid = column.uid;
                (datePredicate as Predicate & { actualFilterValue: unknown }).actualFilterValue = rule.value;
                (datePredicate as Predicate & { actualOperator: unknown }).actualOperator = { value: rule.value, operator: rule.operator };
                (datePredicate as Predicate & { type: string | undefined }).type = column.type;
                return datePredicate;
            }
        }
        let value: unknown = rule.value;
        if (isNoValueOperator(rule.operator)) {
            value = null;
        } else if (isArrayValueOperator(rule.operator)) {
            value = Array.isArray(rule.value) ? rule.value : [rule.value];
        }
        const predicate: Predicate = new Predicate(
            rule.field,
            gridOp,
            value as never,
            typeof value === 'string',
            false,
            false,
            false,
            undefined
        );
        predicate.uid = column.uid;
        (predicate as Predicate & { actualFilterValue: unknown }).actualFilterValue = value;
        (predicate as Predicate & { actualOperator: unknown }).actualOperator = { value: rule.value, operator: rule.operator };
        (predicate as Predicate & { type: string | undefined }).type = column.type;
        return predicate;
    };

/**
 * Determine whether a RuleItem is a RuleGroup (has `condition`) or a RuleModel (has `field`).
 *
 * @param {RuleModel | RuleGroup} item - The rule item to check.
 * @returns {boolean} True if the item is a RuleGroup.
 * @private
 */
export const isRuleGroup: (item: RuleModel | RuleGroup) => boolean =
    (item: RuleModel | RuleGroup): boolean => {
        return (item as RuleGroup).condition !== undefined && Array.isArray((item as RuleGroup).rules);
    };

/**
 * Translate a Query Builder RuleGroup tree into a nested Grid Predicate.
 *
 * - Preserves nested AND/OR structure via `Predicate.and` / `Predicate.or`.
 *
 * @param {RuleGroup | null | undefined} ruleGroup - The Query Builder rule tree.
 * @param {ColumnProps[]} columns - Grid columns used for field/operator validation.
 * @returns {Predicate | null} The nested Grid predicate, or null if empty/invalid.
 * @private
 */
export const translateRuleToPredicate: (ruleGroup: RuleGroup | null | undefined, columns: ColumnProps[]) => Predicate | null =
    (ruleGroup: RuleGroup | null | undefined, columns: ColumnProps[]): Predicate | null => {
        if (!ruleGroup || !Array.isArray(ruleGroup.rules) || ruleGroup.rules.length === 0) {
            return null;
        }
        const childPredicates: Predicate[] = [];
        for (const child of ruleGroup.rules) {
            if (isRuleGroup(child)) {
                const nested: Predicate | null = translateRuleToPredicate(child as RuleGroup, columns);
                if (nested) {
                    childPredicates.push(nested);
                }
            } else {
                const leaf: Predicate | null = translateLeafRule(child as RuleModel, columns);
                if (leaf) {
                    childPredicates.push(leaf);
                }
            }
        }
        if (childPredicates.length === 0) {
            return null;
        }
        const condition: string = (ruleGroup.condition || 'and').toLowerCase();
        if (condition === 'or') {
            return Predicate.or(childPredicates);
        }
        return Predicate.and(childPredicates);
    };

