import type { ComponentType, RefObject } from 'react';
import type { GridRef } from './grid.interfaces';

/**
 * Defines the JSON Schema subset accepted by Grid WebMCP tool definitions.
 * Describes object properties, required values, array items, enumerated values,
 * and whether additional object properties are accepted.
 */
export interface WebMcpJsonSchema {
    /** JSON value type accepted by the schema. */
    type?: 'array' | 'boolean' | 'integer' | 'null' | 'number' | 'object' | 'string';
    /** Schema definitions for accepted object properties. */
    properties?: Record<string, WebMcpJsonSchema>;
    /** Alternative schemas accepted for one value. */
    anyOf?: WebMcpJsonSchema[];
    /** Names of object properties required for valid input. */
    required?: string[];
    /** Schema applied to each array item. */
    items?: WebMcpJsonSchema;
    /** Whether properties not listed in `properties` are accepted. */
    additionalProperties?: boolean;
    /** Literal values accepted by the schema instead of a type-specific range. */
    enum?: unknown[];
}

/**
 * Defines safety metadata published with a registered WebMCP tool.
 * The metadata describes execution behavior to the browser model context.
 * It does not enforce authorization or change the Grid operation itself.
 */
export interface WebMcpToolAnnotations {
    /** Indicates whether the operation leaves Grid state unchanged. */
    readOnlyHint?: boolean;
    /** Indicates whether the operation is destructive. */
    destructiveHint?: boolean;
    /** Indicates whether repeated execution has the same effect. */
    idempotentHint?: boolean;
    /** Indicates whether the operation is open-ended. */
    openWorldHint?: boolean;
}

/**
 * Identifies a built-in Grid WebMCP operation backed by an existing Grid API,
 * hook, or module operation.
 */
export type WebMcpBuiltInToolName =
    | 'getSelectedRecords'
    | 'getSelectedRowIndexes'
    | 'navigateToPage'
    | 'sortByColumn'
    | 'clearSorting'
    | 'filterByColumn'
    | 'clearFiltering'
    | 'setRowData'
    | 'setCellValue'
    | 'saveBulkChanges'
    | 'getCurrentViewRecords'
    | 'getFilteredRecords'
    | 'selectRows'
    | 'selectCells'
    | 'selectRowByRange'
    | 'clearSelection'
    | 'exports'
    | 'startEdit'
    | 'endEdit'
    | 'closeEdit'
    | 'addRecord'
    | 'deleteRecord'
    | 'refresh'
    | 'refreshColumns'
    | 'showSpinner'
    | 'hideSpinner'
    | 'openColumnChooser'
    | 'autoFitColumns'
    | 'refreshHeader'
    | 'reorderColumns'
    | 'reorderColumnByIndex'
    | 'groupColumn'
    | 'ungroupColumn'
    | 'clearGrouping'
    | 'groupExpandAll'
    | 'groupCollapseAll'
    | 'pinColumn'
    | 'unpinColumn'
    | 'pinRows'
    | 'unpinRows'
    | 'getBatchChanges'
    | 'getColumns'
    | 'getColumnByField'
    | 'getColumnByUid'
    | 'getPrimaryKeyFieldNames'
    | 'getColumnFieldNames'
    | 'getVisibleColumns'
    | 'copy'
    | 'print';

/**
 * Defines a consumer-owned WebMCP tool, input schema, and executor.
 * The executor runs only after registration and input validation succeed.
 * The executor receives the Grid ref and returns its operation result.
 */
export interface WebMcpCustomTool<T = unknown> {
    /** Unique tool name supplied to the browser model context. */
    name: string;
    /** Human-readable description of the operation. */
    description: string;
    /** JSON Schema describing the executor input. */
    inputSchema: WebMcpJsonSchema;
    /** Optional safety metadata for the tool. */
    annotations?: WebMcpToolAnnotations;
    /**
     * Executes the consumer-defined operation after schema validation.
     * The callback is consumer code and is not evaluated from a string.
     */
    execute: (input: Record<string, unknown>, gridRef: RefObject<GridRef<T>>) => unknown | Promise<unknown>;
}

/**
 * Represents a built-in tool name or consumer-defined tool configuration.
 * Values in this type are accepted by `WebMcpSettings.tools`.
 * An empty tools array registers no tools.
 */
export type WebMcpToolSelection<T = unknown> = WebMcpBuiltInToolName | WebMcpCustomTool<T>;

/**
 * Configures built-in and consumer-defined tools registered for one Grid.
 * Omitted tool selection includes the built-in catalog; an empty list disables
 * registration. Exposure metadata is forwarded to the browser API, not auth.
 */
export interface WebMcpSettings<T = unknown> {
    /**
     * Prefix applied to built-in tool names.
     * The Grid id is used when the setting is omitted.
     *
     * @default Grid id
     */
    name?: string;
    /**
     * Selects built-in names and custom tool definitions. Omission selects all built-ins;
     * an empty array registers no tools.
     *
     * @default all built-in tools
     */
    tools?: WebMcpToolSelection<T>[];
    /**
     * Origin metadata forwarded to the browser model context registration call.
     * This metadata is not an application authorization boundary.
     */
    exposedTo?: string[];
}

/**
 * Provides the tool invocation context to the public pre-execution callback.
 * The callback can cancel a built-in or consumer-defined tool before execution.
 * Setting `cancel` to true returns an error result without invoking the tool.
 */
export interface BeforeWebMcpToolExecuteEventArgs {
    /** Registered tool name. */
    toolName: string;
    /** Parsed tool input. */
    input: Record<string, unknown>;
    /** Set to true to prevent executor invocation. */
    cancel: boolean;
}

/**
 * Defines the properties required by the injected, headless WebMCP module.
 * The module uses the Grid ref for built-in calls and consumer executors.
 * Registration requires both module injection and the enabled setting.
 */
export interface WebMcpModuleProps<T = unknown> {
    /** Grid instance reference used by built-in operations and custom executors. */
    gridRef: RefObject<GridRef<T>>;
    /** Enables browser registration when this module is injected. */
    enabled: boolean;
    /** WebMCP tool configuration. */
    settings?: WebMcpSettings<T>;
    /** Grid id used as the default built-in tool prefix. */
    gridId?: string;
    /** Fires before a tool executor runs. */
    onBeforeWebMcpToolExecute?: (args: BeforeWebMcpToolExecuteEventArgs) => void;
}

/**
 * Defines the component type accepted by the Grid module-injection property.
 * Implementations register browser tools without rendering Grid interface.
 * The component receives the Grid ref, configuration, and cancellation event.
 */
export type WebMcpModuleType<T = unknown> = ComponentType<WebMcpModuleProps<T>>;

/**
 * Represents an MCP-compatible result returned by a registered tool.
 * Successful results include text and optional structured output.
 * Failed operations set `isError` and provide an explanatory text block.
 */
export interface WebMcpToolResult {
    /** Textual result blocks. */
    content: { type: 'text'; text: string }[];
    /** Indicates execution failure. */
    isError?: boolean;
    /** Structured operation output when available. */
    structuredContent?: unknown;
}
