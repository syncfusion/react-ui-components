import type { RefObject } from 'react';
import type { ColumnProps } from '../types/column.interfaces';
import type { IRow, ValueType } from '../types/interfaces';
import type { GridRef } from '../types/grid.interfaces';
import type {
    WebMcpBuiltInToolName, WebMcpJsonSchema, WebMcpToolAnnotations, WebMcpToolResult
} from '../types/webmcp.interfaces';

/** Internal description of one built-in WebMCP operation. */
export interface WebMcpBuiltInTool {
    name: WebMcpBuiltInToolName;
    description: string;
    inputSchema: WebMcpJsonSchema;
    annotations: WebMcpToolAnnotations;
}

const stringSchema: WebMcpJsonSchema = { type: 'string' };
const numberSchema: WebMcpJsonSchema = { type: 'number' };
const integerSchema: WebMcpJsonSchema = { type: 'integer' };
const booleanSchema: WebMcpJsonSchema = { type: 'boolean' };
const objectValueSchema: WebMcpJsonSchema = { type: 'object', additionalProperties: true };
const keyValidationSchema: WebMcpJsonSchema = { anyOf: [stringSchema, numberSchema] };
const cellValueValidationSchema: WebMcpJsonSchema = {
    anyOf: [stringSchema, numberSchema, booleanSchema, { type: 'null' }]
};
const arraySchema: (items?: WebMcpJsonSchema) => WebMcpJsonSchema =
    (items?: WebMcpJsonSchema): WebMcpJsonSchema => ({ type: 'array', items });
// The native tool form needs a primitive type; runtime validation still accepts Grid's full filter value range.
const filterValueSchema: WebMcpJsonSchema = stringSchema;
const filterValueValidationSchema: WebMcpJsonSchema = {
    anyOf: [
        stringSchema,
        numberSchema,
        booleanSchema,
        arraySchema({ anyOf: [stringSchema, numberSchema, booleanSchema] })
    ]
};
const objectSchema: (
    properties?: Record<string, WebMcpJsonSchema>,
    required?: string[]
) => WebMcpJsonSchema =
    (properties: Record<string, WebMcpJsonSchema> = {}, required: string[] = []): WebMcpJsonSchema =>
        ({ type: 'object', properties, required, additionalProperties: false });
const rowPinningInputSchema: WebMcpJsonSchema = {
    type: 'object', properties: { rowKey: stringSchema }, additionalProperties: true
};
const asyncProperties: Record<string, WebMcpJsonSchema> = { awaitCompletion: booleanSchema };
const stringArray: WebMcpJsonSchema = arraySchema(stringSchema);
const rowCellSchema: WebMcpJsonSchema =
    objectSchema({ rowKey: stringSchema, fieldNames: stringArray }, ['rowKey', 'fieldNames']);
const catalogEntry: (
    name: WebMcpBuiltInToolName,
    description: string,
    properties?: Record<string, WebMcpJsonSchema>,
    required?: string[],
    readOnly?: boolean
) => WebMcpBuiltInTool = (
    name: WebMcpBuiltInToolName,
    description: string,
    properties: Record<string, WebMcpJsonSchema> = {},
    required: string[] = [],
    readOnly: boolean = false
): WebMcpBuiltInTool => ({
    name, description, inputSchema: objectSchema(properties, required), annotations: { readOnlyHint: readOnly }
});

/** Built-in operations backed by existing React Grid APIs, hooks, and modules. */
export const WEBMCP_BUILT_IN_TOOLS: WebMcpBuiltInTool[] = [
    catalogEntry('getSelectedRecords', 'Returns selected Grid records.', {}, [], true),
    catalogEntry('getSelectedRowIndexes', 'Returns indexes of selected Grid rows.', {}, [], true),
    catalogEntry('navigateToPage', 'Navigates to a Grid page.', { pageNumber: integerSchema, ...asyncProperties }, ['pageNumber']),
    catalogEntry('sortByColumn', 'Sorts a Grid column.', {
        columnName: stringSchema, direction: { type: 'string', enum: ['Ascending', 'Descending'] },
        isMultiSort: booleanSchema, ...asyncProperties
    }, ['columnName', 'direction']),
    catalogEntry('clearSorting', 'Clears Grid sorting.', { fields: stringArray, ...asyncProperties }),
    catalogEntry('filterByColumn',
                 'Filters a Grid column; enter multiple filter values as a JSON array, such as [1, 2] or ["A", "B"].', {
                     fieldName: stringSchema, filterOperator: stringSchema, filterValue: filterValueSchema,
                     predicate: { type: 'string', enum: ['AND', 'OR', 'and', 'or'] },
                     caseSensitive: booleanSchema, ignoreAccent: booleanSchema, ...asyncProperties
                 }, ['fieldName', 'filterOperator', 'filterValue']),
    catalogEntry('clearFiltering', 'Clears Grid filters.', { fields: stringArray, ...asyncProperties }),
    catalogEntry('setRowData', 'Updates a Grid row by its primary key.', {
        key: stringSchema, data: objectValueSchema, isDataSourceChangeRequired: booleanSchema, ...asyncProperties
    }, ['key', 'data']),
    catalogEntry('setCellValue', 'Updates a Grid cell by primary key and field; values are converted using the column type.', {
        key: stringSchema, field: stringSchema, value: stringSchema,
        isDataSourceChangeRequired: booleanSchema, ...asyncProperties
    }, ['key', 'field', 'value']),
    catalogEntry('saveBulkChanges', 'Applies a bulk change to Grid records.', {
        changedData: objectValueSchema, rowData: arraySchema(objectValueSchema), ...asyncProperties
    }, ['changedData']),
    catalogEntry('getCurrentViewRecords', 'Returns records in the current Grid view.', {}, [], true),
    catalogEntry('getFilteredRecords',
                 'Returns the Grid data-binding result with paging skipped; remote sources provide current-view data, ' +
        'and custom-binding results depend on the supplied response.', {}, [], true),
    catalogEntry('selectRows', 'Selects Grid rows by index.', { rowIndexes: arraySchema(integerSchema) }, ['rowIndexes']),
    catalogEntry('selectCells', 'Selects Grid cells by primary-key value and field names.', {
        cells: arraySchema(rowCellSchema)
    }, ['cells']),
    catalogEntry('selectRowByRange', 'Selects a range of Grid rows.',
                 { startIndex: integerSchema, endIndex: integerSchema }, ['startIndex']),
    catalogEntry('clearSelection', 'Clears Grid selection.'),
    catalogEntry('exports', 'Exports Grid data in the requested format.',
                 { format: { type: 'string', enum: ['CSV', 'Excel', 'PDF'] }, fileName: stringSchema }, ['format']),
    catalogEntry('startEdit', 'Starts editing a cell in a current-view row.',
                 { rowIndex: integerSchema, initialField: stringSchema }, ['rowIndex', 'initialField']),
    catalogEntry('endEdit', 'Saves the current Grid edit.'),
    catalogEntry('closeEdit', 'Cancels the current Grid edit.'),
    catalogEntry('addRecord', 'Adds a record to the Grid.', { data: objectValueSchema, index: integerSchema, ...asyncProperties }),
    catalogEntry('deleteRecord', 'Deletes matching Grid records.', { fieldName: stringSchema, data: objectValueSchema, ...asyncProperties }),
    catalogEntry('refresh', 'Refreshes the Grid view.'),
    catalogEntry('showSpinner', 'Shows the Grid loading indicator.'),
    catalogEntry('hideSpinner', 'Hides the Grid loading indicator.'),
    catalogEntry('openColumnChooser', 'Opens the Grid column chooser.', { x: numberSchema, y: numberSchema }),
    catalogEntry('autoFitColumns', 'Auto-fits Grid columns.', {
        fieldNames: stringArray
    }),
    catalogEntry('reorderColumns', 'Moves a Grid column before a target field.',
                 { fieldName: stringSchema, targetField: stringSchema, ...asyncProperties }, ['fieldName', 'targetField']),
    catalogEntry('reorderColumnByIndex', 'Moves a Grid column by index.',
                 { fromIndex: integerSchema, toIndex: integerSchema, ...asyncProperties }, ['fromIndex', 'toIndex']),
    catalogEntry('groupColumn', 'Groups the Grid by a column field.',
                 { columnName: stringSchema, fieldName: stringSchema, isResetRequired: booleanSchema, ...asyncProperties }),
    catalogEntry('ungroupColumn', 'Removes a Grid column from grouping.',
                 { columnName: stringSchema, fieldName: stringSchema, ...asyncProperties }),
    catalogEntry('clearGrouping', 'Clears Grid grouping.', { ...asyncProperties }),
    catalogEntry('groupExpandAll', 'Expands all groups in the Grid.'),
    catalogEntry('groupCollapseAll', 'Collapses all groups in the Grid.'),
    catalogEntry('pinColumn', 'Pins a Grid column to the left or right.',
                 { field: stringSchema, direction: { type: 'string', enum: ['Left', 'Right'] } }, ['field', 'direction']),
    catalogEntry('unpinColumn', 'Removes a Grid column from its pinned section.', { field: stringSchema }, ['field']),
    catalogEntry('pinRows', 'Pins Grid row records to the top or bottom by primary-key value or row data (default: top).',
                 { rows: arraySchema(rowPinningInputSchema), position: { type: 'string', enum: ['top', 'bottom'] } },
                 ['rows']),
    catalogEntry('unpinRows', 'Unpins Grid row records by primary-key value or row data.',
                 { rows: arraySchema(rowPinningInputSchema) }, ['rows']),
    catalogEntry('getBatchChanges', 'Returns staged Grid edit changes.', {}, [], true),
    catalogEntry('getColumns', 'Returns configured Grid columns.', {}, [], true),
    catalogEntry('getColumnByField', 'Returns a Grid column by field name.', { field: stringSchema }, ['field'], true),
    catalogEntry('getColumnByUid', 'Returns a Grid column by unique id.', { uid: stringSchema }, ['uid'], true),
    catalogEntry('getPrimaryKeyFieldNames', 'Returns Grid primary-key field names.', {}, [], true),
    catalogEntry('getColumnFieldNames', 'Returns Grid column field names.', {}, [], true),
    catalogEntry('getVisibleColumns', 'Returns visible Grid columns.', {}, [], true),
    catalogEntry(
        'copy',
        'Returns the current Grid selection and attempts to copy it to the clipboard.',
        { withHeaders: booleanSchema }
    ),
    catalogEntry('print', 'Prints the Grid using the configured print operation.')
];

const builtinByName: Map<string, WebMcpBuiltInTool> =
    new Map(WEBMCP_BUILT_IN_TOOLS.map((tool: WebMcpBuiltInTool): [string, WebMcpBuiltInTool] => [tool.name, tool]));

/**
 * Gets a built-in definition by its stable tool name.
 *
 * @param {string} name - Built-in tool name.
 * @returns {WebMcpBuiltInTool | undefined} Matching definition, when present.
 */
export const getWebMcpBuiltInTool: (name: string) => WebMcpBuiltInTool | undefined =
    (name: string): WebMcpBuiltInTool | undefined => builtinByName.get(name);

/**
 * Validates an input object against the supported JSON Schema subset.
 *
 * @param {WebMcpJsonSchema} schema - Input schema.
 * @param {*} input - Input value to validate.
 * @returns {void}
 */
export const validateWebMcpInput: (schema: WebMcpJsonSchema, input: unknown) => void =
    (schema: WebMcpJsonSchema, input: unknown): void => {
        const validate: (currentSchema: WebMcpJsonSchema, value: unknown, path: string) => void =
            (currentSchema: WebMcpJsonSchema, value: unknown, path: string): void => {
                if (currentSchema.anyOf && !currentSchema.anyOf.some((alternative: WebMcpJsonSchema): boolean => {
                    try {
                        validate(alternative, value, path);
                        return true;
                    } catch (error) {
                        if (!(error instanceof Error)) {
                            throw error;
                        }
                        return false;
                    }
                })) {
                    throw new Error(`Invalid WebMCP input at ${path}: value does not match any allowed schema.`);
                }
                const type: string | undefined = currentSchema.type;
                const validType: boolean = type === undefined ||
                    (type === 'null' && value === null) ||
                    (type === 'array' && Array.isArray(value)) ||
                    (type === 'object' && typeof value === 'object' && value !== null && !Array.isArray(value)) ||
                    (type === 'integer' && typeof value === 'number' && Number.isInteger(value)) ||
                    (type === 'number' && typeof value === 'number' && Number.isFinite(value)) ||
                    (type === 'boolean' && typeof value === 'boolean') ||
                    (type === 'string' && typeof value === 'string');
                if (!validType) {
                    throw new Error(`Invalid WebMCP input at ${path}: expected ${type}.`);
                }
                if (currentSchema.enum && !currentSchema.enum.some((allowed: unknown): boolean => allowed === value)) {
                    throw new Error(`Invalid WebMCP input at ${path}: value is not in the allowed set.`);
                }
                if (Array.isArray(value) && currentSchema.items) {
                    value.forEach((item: unknown, index: number): void => {
                        validate(currentSchema.items as WebMcpJsonSchema, item, `${path}[${index}]`);
                    });
                }
                if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                    const objectValue: Record<string, unknown> = value as Record<string, unknown>;
                    const properties: Record<string, WebMcpJsonSchema> = currentSchema.properties ?? {};
                    (currentSchema.required ?? []).forEach((key: string): void => {
                        if (!Object.prototype.hasOwnProperty.call(objectValue, key)) {
                            throw new Error(`Invalid WebMCP input at ${path}: missing required property "${key}".`);
                        }
                    });
                    Object.keys(objectValue).forEach((key: string): void => {
                        const propertySchema: WebMcpJsonSchema | undefined =
                            Object.prototype.hasOwnProperty.call(properties, key)
                                ? Reflect.get(properties, key) as WebMcpJsonSchema
                                : undefined;
                        if (propertySchema) {
                            validate(propertySchema, Reflect.get(objectValue, key), `${path}.${key}`);
                        } else if (currentSchema.additionalProperties === false) {
                            throw new Error(`Invalid WebMCP input at ${path}: unexpected property "${key}".`);
                        }
                    });
                }
            };
        validate(schema, input, 'input');
    };

const requiredKey: (input: Record<string, unknown>, key: string) => string | number =
    (input: Record<string, unknown>, key: string): string | number => {
        const value: unknown = Reflect.get(input, key);
        if (typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value))) {
            throw new Error(`Expected "${key}" to be a string or finite number.`);
        }
        return value;
    };

const optionalString: (input: Record<string, unknown>, key: string) => string | undefined =
    (input: Record<string, unknown>, key: string): string | undefined => {
        const value: unknown = Reflect.get(input, key);
        if (value === undefined) {
            return undefined;
        }
        if (typeof value !== 'string' || value.length === 0) {
            throw new Error(`Expected "${key}" to be a non-empty string.`);
        }
        return value;
    };

const isRecord: (value: unknown) => value is Record<string, unknown> =
    (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const requiredString: (input: Record<string, unknown>, key: string) => string =
    (input: Record<string, unknown>, key: string): string => {
        const value: unknown = Reflect.get(input, key);
        if (typeof value !== 'string' || value.length === 0) {
            throw new Error(`Expected "${key}" to be a non-empty string.`);
        }
        return value;
    };

const requiredNumber: (input: Record<string, unknown>, key: string) => number =
    (input: Record<string, unknown>, key: string): number => {
        const value: unknown = Reflect.get(input, key);
        if (typeof value !== 'number' || !Number.isInteger(value)) {
            throw new Error(`Expected "${key}" to be an integer.`);
        }
        return value;
    };

const requiredArray: (input: Record<string, unknown>, key: string) => unknown[] =
    (input: Record<string, unknown>, key: string): unknown[] => {
        const value: unknown = Reflect.get(input, key);
        if (!Array.isArray(value)) {
            throw new Error(`Expected "${key}" to be an array.`);
        }
        return value;
    };

const isGridValue: (value: unknown) => value is ValueType =
    (value: unknown): value is ValueType => value instanceof Date ||
        typeof value === 'string' || typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value));

const normalizeColumnValue: (value: ValueType, columnType?: string, inputName?: string) => ValueType =
    (value: ValueType, columnType?: string, inputName: string = 'value'): ValueType => {
        if (typeof value !== 'string' || value.length === 0) {
            return value;
        }
        switch (columnType) {
        case 'number': {
            const numericValue: number = Number(value);
            if (!Number.isFinite(numericValue)) {
                throw new Error(`Invalid ${inputName} "${value}": expected a number for this column.`);
            }
            return numericValue;
        }
        case 'boolean': {
            const booleanValue: string = value.trim().toLowerCase();
            if (booleanValue === 'true' || booleanValue === '1') {
                return true;
            }
            if (booleanValue === 'false' || booleanValue === '0') {
                return false;
            }
            throw new Error(`Invalid ${inputName} "${value}": expected true or false for this column.`);
        }
        case 'date':
        case 'datetime':
        case 'dateonly': {
            const dateValue: Date = new Date(value);
            if (Number.isNaN(dateValue.getTime())) {
                throw new Error(`Invalid ${inputName} "${value}": expected a valid date for this column.`);
            }
            return dateValue;
        }
        default:
            return value;
        }
    };

const requiredCellValue: (input: Record<string, unknown>, key: string) => ValueType | null =
    (input: Record<string, unknown>, key: string): ValueType | null => {
        const value: unknown = Reflect.get(input, key);
        if (value === null) {
            return null;
        }
        if (isGridValue(value)) {
            return value;
        }
        throw new Error(`Unsupported "${key}" value: expected a Grid value.`);
    };

const requiredFilterValue: (input: Record<string, unknown>, key: string) => ValueType | ValueType[] =
    (input: Record<string, unknown>, key: string): ValueType | ValueType[] => {
        let value: unknown = Reflect.get(input, key);
        if (typeof value === 'string' && value.trim().startsWith('[')) {
            try {
                value = JSON.parse(value) as unknown;
            } catch {
                throw new Error(`Invalid "${key}" value: expected a valid JSON array.`);
            }
        }
        if (isGridValue(value)) {
            return value;
        }
        if (Array.isArray(value) && value.every((item: unknown): boolean => isGridValue(item))) {
            return value as ValueType[];
        }
        throw new Error(`Unsupported "${key}" value: expected a Grid value or array of Grid values.`);
    };

const normalizeFilterValue: (value: ValueType | ValueType[], columnType?: string) => ValueType | ValueType[] =
    (value: ValueType | ValueType[], columnType?: string): ValueType | ValueType[] => {
        return Array.isArray(value)
            ? value.map((item: ValueType): ValueType => normalizeColumnValue(item, columnType, 'filterValue'))
            : normalizeColumnValue(value, columnType, 'filterValue');
    };

const requiredObject: (input: Record<string, unknown>, key: string) => Record<string, unknown> =
    (input: Record<string, unknown>, key: string): Record<string, unknown> => {
        const value: unknown = Reflect.get(input, key);
        if (!isRecord(value)) {
            throw new Error(`Expected "${key}" to be an object.`);
        }
        return value;
    };

const normalizePrimaryKey: (grid: GridRef<unknown>, key: string | number) => string | number =
    (grid: GridRef<unknown>, key: string | number): string | number => {
        if (typeof key !== 'string') {
            return key;
        }
        const primaryKeyField: string | undefined = grid.getPrimaryKeyFieldNames?.()?.[0];
        if (!primaryKeyField) {
            return key;
        }
        const primaryKeyColumn: ColumnProps<unknown> | undefined = grid.getColumnByField?.(primaryKeyField);
        const firstRecord: unknown = grid.getCurrentViewRecords?.()?.[0];
        const firstKey: unknown = isRecord(firstRecord) ? Reflect.get(firstRecord, primaryKeyField) : undefined;
        if (primaryKeyColumn?.type !== 'number' && typeof firstKey !== 'number') {
            return key;
        }
        const numericKey: number = Number(key);
        if (!Number.isFinite(numericKey)) {
            throw new Error(`Expected "${key}" to be a finite number for the numeric primary key.`);
        }
        return numericKey;
    };

const optionalStringArray: (input: Record<string, unknown>, key: string) => string[] | undefined =
    (input: Record<string, unknown>, key: string): string[] | undefined => {
        const value: unknown = Reflect.get(input, key);
        if (value === undefined) {
            return undefined;
        }
        if (!Array.isArray(value) || value.some((entry: unknown): boolean => typeof entry !== 'string')) {
            throw new Error(`Expected "${key}" to be an array of strings.`);
        }
        return value as string[];
    };

/** Provides internal Grid module and hook operations to the WebMCP dispatcher. */
export interface WebMcpExecutionOperations {
    csvExport?: (fileName?: string) => unknown | Promise<unknown>;
    excelExport?: (fileName?: string) => unknown | Promise<unknown>;
    pdfExport?: (fileName?: string) => unknown | Promise<unknown>;
    print?: () => unknown | Promise<unknown>;
    groupModule?: {
        groupSettings?: { enabled?: boolean };
    };
    groupSettings?: { enabled?: boolean };
    treeModeActive?: boolean;
    isTreeMode?: boolean;
    editModule?: { getBatchQueue?: () => unknown };
}

export const createWebMcpSuccessResult: (value: unknown) => WebMcpToolResult =
    (value: unknown): WebMcpToolResult => {
        let text: string = 'Tool executed successfully.';
        if (value !== undefined) {
            const serialized: string | undefined = JSON.stringify(value);
            if (serialized === undefined) {
                throw new Error('WebMCP tool result is not JSON serializable.');
            }
            text = serialized;
        }
        return {
            content: [{ type: 'text', text }],
            ...(value === undefined ? {} : { structuredContent: value })
        };
    };

const errorResult: (error: unknown) => WebMcpToolResult = (error: unknown): WebMcpToolResult => ({
    content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }],
    isError: true
});

/**
 * Executes a built-in tool against only the documented React Grid public API.
 *
 * @param {WebMcpBuiltInToolName} name - Built-in tool name.
 * @param {Object} input - Validated tool input.
 * @param {RefObject<GridRef>} gridRef - Grid instance reference.
 * @param {WebMcpExecutionOperations | undefined} internalOperations - Hook and module operations.
 * @returns {Promise<WebMcpToolResult>} Execution result or explicit error.
 */
export const executeWebMcpBuiltInTool: (
    name: WebMcpBuiltInToolName,
    input: Record<string, unknown>,
    gridRef: RefObject<GridRef<unknown>>,
    internalOperations?: WebMcpExecutionOperations
) => Promise<WebMcpToolResult> = async (
    name: WebMcpBuiltInToolName,
    input: Record<string, unknown>,
    gridRef: RefObject<GridRef<unknown>>,
    internalOperations?: WebMcpExecutionOperations
): Promise<WebMcpToolResult> => {
    const definition: WebMcpBuiltInTool | undefined = getWebMcpBuiltInTool(name);
    if (!definition) {
        return errorResult(`Unsupported WebMCP tool "${name}".`);
    }
    try {
        const validationSchema: WebMcpJsonSchema = name === 'filterByColumn' ? {
            ...definition.inputSchema,
            properties: {
                ...(definition.inputSchema.properties ?? {}),
                filterValue: filterValueValidationSchema
            }
        } : name === 'setRowData' ? {
            ...definition.inputSchema,
            properties: {
                ...(definition.inputSchema.properties ?? {}),
                key: keyValidationSchema
            }
        } : name === 'setCellValue' ? {
            ...definition.inputSchema,
            properties: {
                ...(definition.inputSchema.properties ?? {}),
                key: keyValidationSchema,
                value: cellValueValidationSchema
            }
        } : definition.inputSchema;
        validateWebMcpInput(validationSchema, input);
        const grid: GridRef<unknown> | null = gridRef.current;
        if (!grid) {
            throw new Error('Grid instance is not available.');
        }
        const operations: WebMcpExecutionOperations = {
            ...(grid as unknown as WebMcpExecutionOperations),
            ...internalOperations
        };
        const awaitCompletion: boolean = input.awaitCompletion === true;
        let value: unknown;
        switch (name) {
        case 'getSelectedRecords':
            value = grid.getSelectedRecords();
            break;
        case 'getSelectedRowIndexes':
            value = grid.getSelectedRowIndexes();
            break;
        case 'navigateToPage':
            value = awaitCompletion ? await grid.goToPageAsync(requiredNumber(input, 'pageNumber')) :
                grid.goToPage(requiredNumber(input, 'pageNumber'));
            break;
        case 'sortByColumn': {
            const direction: string = requiredString(input, 'direction');
            const columnName: string = requiredString(input, 'columnName');
            if (awaitCompletion) {
                value = await grid.sortColumnAsync(columnName, direction, input.isMultiSort === true);
            } else {
                value = grid.sortByColumn(columnName, direction, input.isMultiSort === true);
            }
            break;
        }
        case 'clearSorting': {
            const fields: string[] | undefined = optionalStringArray(input, 'fields');
            value = awaitCompletion ? await grid.clearSortingAsync(fields) : grid.clearSort(fields);
            break;
        }
        case 'filterByColumn': {
            const field: string = requiredString(input, 'fieldName');
            const operator: string = requiredString(input, 'filterOperator');
            const rawFilterValue: ValueType | ValueType[] = requiredFilterValue(input, 'filterValue');
            const columnType: string | undefined = grid.getColumnByField(field)?.type;
            const filterValue: ValueType | ValueType[] = normalizeFilterValue(rawFilterValue, columnType);
            const predicate: string | undefined = typeof input.predicate === 'string' ? input.predicate.toLowerCase() : undefined;
            const caseSensitive: boolean = input.caseSensitive === true;
            const ignoreAccent: boolean = input.ignoreAccent === true;
            const filterArgs: [string, string, ValueType | ValueType[], string | undefined, boolean, boolean] =
                [field, operator, filterValue, predicate, caseSensitive, ignoreAccent];
            if (awaitCompletion) {
                value = await grid.filterByColumnAsync(...filterArgs);
            } else {
                value = grid.filterByColumn(...filterArgs);
            }
            break;
        }
        case 'clearFiltering': {
            const fields: string[] | undefined = optionalStringArray(input, 'fields');
            if (awaitCompletion) {
                const clearFields: string[] = fields ?? grid.getColumns()
                    .map((column: { field?: string }): string | undefined => column.field)
                    .filter((field: string | undefined): field is string => Boolean(field));
                value = await grid.clearFilteringAsync(clearFields);
            } else {
                value = grid.clearFilter(fields);
            }
            break;
        }
        case 'setRowData': {
            const key: string | number = normalizePrimaryKey(grid, requiredKey(input, 'key'));
            const rowData: Record<string, unknown> = requiredObject(input, 'data');
            if (awaitCompletion) {
                value = await grid.setRowDataAsync(key, rowData, input.isDataSourceChangeRequired === true);
            } else {
                value = grid.setRowData(key, rowData, input.isDataSourceChangeRequired === true);
            }
            break;
        }
        case 'setCellValue': {
            const key: string | number = normalizePrimaryKey(grid, requiredKey(input, 'key'));
            const field: string = requiredString(input, 'field');
            const rawCellValue: ValueType | null = requiredCellValue(input, 'value');
            const cellValue: ValueType | null = rawCellValue === null ? null :
                normalizeColumnValue(rawCellValue, grid.getColumnByField?.(field)?.type);
            const isDataSourceChangeRequired: boolean = input.isDataSourceChangeRequired === true;
            if (awaitCompletion) {
                value = await grid.setCellValueAsync(key, field, cellValue, isDataSourceChangeRequired);
            } else {
                value = grid.setCellValue(key, field, cellValue, isDataSourceChangeRequired);
            }
            break;
        }
        case 'saveBulkChanges': {
            const changedData: Record<string, unknown> = requiredObject(input, 'changedData');
            const rows: unknown[] | undefined = input.rowData === undefined ? undefined : requiredArray(input, 'rowData');
            if (awaitCompletion) {
                value = await grid.saveBulkChangesAsync(changedData, rows as Record<string, unknown>[] | undefined);
            } else {
                value = grid.saveBulkChanges(changedData, rows as Record<string, unknown>[] | undefined);
            }
            break;
        }
        case 'getCurrentViewRecords':
            value = grid.getCurrentViewRecords();
            break;
        case 'getFilteredRecords':
            value = await grid.getData(true);
            break;
        case 'selectRows': {
            const rowIndexes: number[] = requiredArray(input, 'rowIndexes') as number[];
            const [rowIndex] = rowIndexes;
            value = rowIndexes.length === 1 ? grid.selectRow(rowIndex) : grid.selectRows(rowIndexes);
            break;
        }
        case 'selectCells': {
            const cells: unknown[] = requiredArray(input, 'cells');
            const isCompatibleCell: (cell: unknown) => boolean = (cell: unknown): boolean => {
                if (!isRecord(cell)) {
                    return false;
                }
                const hasValidKey: boolean = typeof cell.rowKey === 'string' ||
                    (typeof cell.rowKey === 'number' && Number.isFinite(cell.rowKey));
                const hasValidFields: boolean = Array.isArray(cell.fieldNames) &&
                    cell.fieldNames.every((field: unknown): boolean => typeof field === 'string');
                return hasValidKey && hasValidFields;
            };
            if (cells.some((cell: unknown): boolean => !isCompatibleCell(cell))) {
                throw new Error('Unsupported cell input: expected cells with rowKey and string fieldNames.');
            }
            value = grid.selectCells(cells as { rowKey: string | number; fieldNames: string[] }[]);
            break;
        }
        case 'selectRowByRange': {
            const startIndex: number = requiredNumber(input, 'startIndex');
            const endIndex: number | undefined = input.endIndex === undefined ? undefined : requiredNumber(input, 'endIndex');
            value = grid.selectRowByRange(startIndex, endIndex);
            break;
        }
        case 'clearSelection':
            value = grid.clearSelection();
            break;
        case 'endEdit':
            value = grid.saveDataChanges();
            break;
        case 'closeEdit':
            value = grid.cancelDataChanges();
            break;
        case 'addRecord': {
            const data: Record<string, unknown> | undefined =
                input.data === undefined ? undefined : requiredObject(input, 'data');
            const index: number | undefined = input.index === undefined ? undefined : requiredNumber(input, 'index');
            value = awaitCompletion ? await grid.addRecordAsync(data, index) : grid.addRecord(data, index);
            break;
        }
        case 'deleteRecord': {
            const field: string | undefined = input.fieldName === undefined ? undefined : requiredString(input, 'fieldName');
            const data: Record<string, unknown> | undefined =
                input.data === undefined ? undefined : requiredObject(input, 'data');
            let resolvedData: Record<string, unknown> | undefined = data;
            // eslint-disable-next-line security/detect-object-injection
            if (field && data && typeof data[field] === 'string') {
                const currentViewRecords: unknown[] = grid.getCurrentViewRecords();
                const hasExactMatch: boolean = currentViewRecords.some((record: unknown): boolean =>
                    // eslint-disable-next-line security/detect-object-injection
                    isRecord(record) && record[field] === data[field]
                );
                if (!hasExactMatch) {
                    const numericMatches: Record<string, unknown>[] = currentViewRecords.filter(
                        (record: unknown): record is Record<string, unknown> => isRecord(record) &&
                            // eslint-disable-next-line security/detect-object-injection
                            typeof record[field] === 'number' && String(record[field]) === data[field]
                    );
                    if (numericMatches.length === 1) {
                        resolvedData = numericMatches[0];
                    }
                }
            }
            value = awaitCompletion ? await grid.deleteRecordAsync(field, resolvedData) :
                grid.deleteRecord(field, resolvedData);
            break;
        }
        case 'refresh':
            value = grid.refresh();
            break;
        case 'showSpinner':
            value = grid.showSpinner();
            break;
        case 'hideSpinner':
            value = grid.hideSpinner();
            break;
        case 'openColumnChooser':
            value = grid.openColumnChooser(input.x as number | undefined, input.y as number | undefined);
            break;
        case 'autoFitColumns': {
            if (input.startRowIndex !== undefined || input.endRowIndex !== undefined) {
                throw new Error('Unsupported auto-fit arguments: React Grid does not support row-range measurement.');
            }
            const fields: string[] | undefined = optionalStringArray(input, 'fieldNames');
            value = grid.autoFitColumns(fields?.map((field: string): { field: string } => ({ field })));
            break;
        }
        case 'startEdit': {
            if (grid.editSettings?.mode !== 'Cell') {
                throw new Error('Cell editing must be enabled to start editing a Grid cell.');
            }
            const rowIndex: number = requiredNumber(input, 'rowIndex');
            const field: string = requiredString(input, 'initialField');
            const currentViewRecords: unknown[] = grid.getCurrentViewRecords();
            if (rowIndex < 0 || rowIndex >= currentViewRecords.length) {
                throw new Error(`No current-view Grid row exists at index ${rowIndex}.`);
            }
            const row: unknown = currentViewRecords.slice(rowIndex, rowIndex + 1).pop();
            if (!isRecord(row)) {
                throw new Error(`No current-view Grid row exists at index ${rowIndex}.`);
            }
            const primaryKeyFields: string[] = grid.getPrimaryKeyFieldNames();
            const primaryKeyField: string | undefined = primaryKeyFields[0];
            if (!primaryKeyField || !Object.prototype.hasOwnProperty.call(row, primaryKeyField)) {
                throw new Error('The current-view row does not contain an available primary-key value.');
            }
            const primaryKeyValue: unknown = Reflect.get(row, primaryKeyField);
            if (typeof primaryKeyValue !== 'string' &&
                (typeof primaryKeyValue !== 'number' || !Number.isFinite(primaryKeyValue))) {
                throw new Error('The current-view row primary-key value must be a string or finite number.');
            }
            grid.editCell(primaryKeyValue, field);
            value = undefined;
            break;
        }
        case 'exports': {
            const format: string = requiredString(input, 'format').toLowerCase();
            const fileName: string | undefined = optionalString(input, 'fileName');
            if (format === 'csv' && operations.csvExport) {
                value = await operations.csvExport(fileName);
            } else if (format === 'excel' && operations.excelExport) {
                value = await operations.excelExport(fileName);
            } else if (format === 'pdf' && operations.pdfExport) {
                value = await operations.pdfExport(fileName);
            } else {
                throw new Error(`The ${format} export operation is unavailable.`);
            }
            break;
        }
        case 'print':
            if (!operations.print) {
                throw new Error('The Grid print operation is unavailable.');
            }
            value = await operations.print();
            break;
        case 'reorderColumns': {
            const field: string = requiredString(input, 'fieldName');
            const targetField: string = requiredString(input, 'targetField');
            const toIndex: number = grid.getVisibleColumns().findIndex(
                (column: { field?: string }): boolean => column.field === targetField
            );
            if (toIndex < 0) {
                throw new Error(`Unsupported column target "${targetField}".`);
            }
            value = await grid.reorderColumns(field, toIndex);
            break;
        }
        case 'reorderColumnByIndex':
            value = await grid.reorderColumnByIndex(requiredNumber(input, 'fromIndex'), requiredNumber(input, 'toIndex'));
            break;
        case 'groupColumn': {
            const field: string = optionalString(input, 'columnName') ?? requiredString(input, 'fieldName');
            if (awaitCompletion) {
                value = await grid.groupColumnAsync([field], input.isResetRequired === true);
            } else {
                value = grid.groupColumn([field], input.isResetRequired === true);
            }
            break;
        }
        case 'ungroupColumn': {
            const field: string = optionalString(input, 'columnName') ?? requiredString(input, 'fieldName');
            if (awaitCompletion) {
                value = await grid.ungroupColumnAsync([field]);
            } else {
                value = grid.ungroupColumn([field]);
            }
            break;
        }
        case 'clearGrouping':
            value = awaitCompletion ? await grid.clearGroupingAsync() : grid.clearGrouping();
            break;
        case 'groupExpandAll':
        case 'groupCollapseAll': {
            const groupModule: WebMcpExecutionOperations['groupModule'] = operations.groupModule;
            const groupingEnabled: boolean = (groupModule?.groupSettings?.enabled ??
                operations.groupSettings?.enabled) === true;
            const treeModeActive: boolean = operations.treeModeActive === true || operations.isTreeMode === true;
            if (!groupingEnabled || treeModeActive || !groupModule) {
                throw new Error('Group expansion requires active grouping and inactive tree mode.');
            }
            if (name === 'groupExpandAll') {
                grid.expandAll();
            } else {
                grid.collapseAll();
            }
            value = undefined;
            break;
        }
        case 'pinColumn': {
            const field: string = requiredString(input, 'field');
            const direction: string = requiredString(input, 'direction');
            if (direction !== 'Left' && direction !== 'Right') {
                throw new Error('Unsupported pinColumn direction: expected "Left" or "Right".');
            }
            value = grid.pinColumn(field, direction);
            break;
        }
        case 'unpinColumn':
            value = grid.unpinColumn(requiredString(input, 'field'));
            break;
        case 'pinRows': {
            const requestedPosition: string | undefined = optionalString(input, 'position');
            if (requestedPosition !== undefined && requestedPosition !== 'top' && requestedPosition !== 'bottom') {
                throw new Error('Unsupported pinRows position: expected "top" or "bottom".');
            }
            const position: 'top' | 'bottom' = requestedPosition === 'bottom' ? 'bottom' : 'top';
            const inputRows: unknown[] = requiredArray(input, 'rows');
            if (inputRows.some((row: unknown): boolean => !isRecord(row))) {
                throw new Error('Unsupported row input: pinRows requires Grid row objects.');
            }
            const hasRowKey: boolean = inputRows.some((row: unknown): boolean => {
                const rowData: Record<string, unknown> = row as Record<string, unknown>;
                return Object.keys(rowData).length === 1 && Object.prototype.hasOwnProperty.call(rowData, 'rowKey');
            });
            const primaryKeyField: string | undefined = hasRowKey ? grid.getPrimaryKeyFieldNames?.()?.[0] : undefined;
            if (hasRowKey && !primaryKeyField) {
                throw new Error('Pinning by rowKey requires a Grid primary-key column.');
            }
            const rowsByKey: Map<string, Record<string, unknown>> = new Map();
            if (primaryKeyField) {
                const renderedRows: IRow<ColumnProps<unknown>>[] = [
                    ...(grid.getContentTableRowsObject?.() ?? []),
                    ...(grid.getPinnedTopTableRowsObject?.() ?? []),
                    ...(grid.getPinnedBottomTableRowsObject?.() ?? [])
                ];
                renderedRows.forEach((rowObject: IRow<ColumnProps<unknown>>): void => {
                    const rowData: unknown = rowObject?.data;
                    if (!isRecord(rowData)) {
                        return;
                    }
                    // eslint-disable-next-line security/detect-object-injection
                    const key: unknown = rowData[primaryKeyField];
                    if (key !== undefined && key !== null) {
                        rowsByKey.set(String(key), rowData);
                    }
                });
            }
            const rows: Record<string, unknown>[] = inputRows.map((row: unknown): Record<string, unknown> => {
                const rowData: Record<string, unknown> = row as Record<string, unknown>;
                if (Object.keys(rowData).length !== 1 || !Object.prototype.hasOwnProperty.call(rowData, 'rowKey')) {
                    return rowData;
                }
                const rowKey: string | number = normalizePrimaryKey(grid, requiredKey(rowData, 'rowKey'));
                const resolvedRow: Record<string, unknown> | undefined = rowsByKey.get(String(rowKey));
                if (!resolvedRow) {
                    throw new Error(`pinRows could not find a rendered Grid row with primary-key value "${rowKey}".`);
                }
                return resolvedRow;
            });
            value = grid.pinRows(rows, position);
            break;
        }
        case 'unpinRows': {
            const inputRows: unknown[] = requiredArray(input, 'rows');
            if (inputRows.some((row: unknown): boolean => !isRecord(row))) {
                throw new Error('Unsupported row input: unpinRows requires Grid row objects.');
            }
            const primaryKeyField: string | undefined = grid.getPrimaryKeyFieldNames?.()?.[0];
            const rows: Record<string, unknown>[] = inputRows.map((row: unknown): Record<string, unknown> => {
                const rowData: Record<string, unknown> = row as Record<string, unknown>;
                if (Object.keys(rowData).length !== 1 || !Object.prototype.hasOwnProperty.call(rowData, 'rowKey')) {
                    return rowData;
                }
                if (!primaryKeyField) {
                    throw new Error('Unpinning by rowKey requires a Grid primary-key column.');
                }
                return { [primaryKeyField]: normalizePrimaryKey(grid, requiredKey(rowData, 'rowKey')) };
            });
            value = grid.unpinRows(rows as unknown[]);
            break;
        }
        case 'getColumns':
            value = grid.getColumns();
            break;
        case 'getBatchChanges':
            if (!operations.editModule?.getBatchQueue) {
                throw new Error('The Grid batch edit queue is unavailable.');
            }
            value = operations.editModule.getBatchQueue();
            break;
        case 'getColumnByField':
            value = grid.getColumnByField(requiredString(input, 'field'));
            break;
        case 'getColumnByUid':
            value = grid.getColumnByUid(requiredString(input, 'uid'));
            break;
        case 'getPrimaryKeyFieldNames':
            value = grid.getPrimaryKeyFieldNames();
            break;
        case 'getColumnFieldNames':
            value = grid.getColumns()
                .map((column: { field?: string }): string | undefined => column.field)
                .filter((field: string | undefined): field is string => Boolean(field));
            break;
        case 'getVisibleColumns':
            value = grid.getVisibleColumns();
            break;
        case 'copy':
            await grid.copyToClipboard(input.withHeaders === true);
            value = grid.getLastCopyText?.() ?? '';
            break;
        default:
            throw new Error(`Unsupported Grid capability for WebMCP tool "${name}".`);
        }
        return createWebMcpSuccessResult(value);
    } catch (error) {
        return errorResult(error);
    }
};

