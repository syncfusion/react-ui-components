import { useEffect, useId, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type { GridRef } from '../types/grid.interfaces';
import type { MutableGridBase } from '../types/interfaces';
import { useGridMutableProvider } from '../contexts/GridProviders';
import { useGridCsvExport } from './useCsvExport';
import { useGridExcelExport } from './useExcelExport';
import { useGridPdfExport } from './usePdfExport';
import { useGridPrint } from './usePrint';
import type {
    BeforeWebMcpToolExecuteEventArgs, WebMcpCustomTool, WebMcpJsonSchema, WebMcpModuleProps,
    WebMcpSettings, WebMcpToolResult, WebMcpToolSelection
} from '../types/webmcp.interfaces';
import {
    createWebMcpSuccessResult, executeWebMcpBuiltInTool, getWebMcpBuiltInTool, validateWebMcpInput,
    WEBMCP_BUILT_IN_TOOLS
} from '../utils/webmcp-tools';
import type { WebMcpBuiltInTool, WebMcpExecutionOperations } from '../utils/webmcp-tools';

interface WebMcpRegisteredTool {
    name: string;
    description: string;
    inputSchema: WebMcpJsonSchema;
    annotations?: WebMcpCustomTool['annotations'];
    execute: (input: unknown) => Promise<WebMcpToolResult>;
}

interface WebMcpRegisterOptions {
    signal: AbortSignal;
    exposedTo?: string[];
}

interface WebMcpModelContext {
    registerTool: (tool: WebMcpRegisteredTool, options: WebMcpRegisterOptions) => void | Promise<void>;
}

interface WebMcpDocument extends Document {
    modelContext?: WebMcpModelContext;
}

const normalizePrefix: (value: string) => string = (value: string): string =>
    value.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'grid';

const toErrorResult: (message: string) => WebMcpToolResult = (message: string): WebMcpToolResult => ({
    content: [{ type: 'text', text: message }],
    isError: true
});

const reportRegistrationError: (toolName: string, error: unknown) => void =
    (toolName: string, error: unknown): void => {
        const detail: string = error instanceof Error ? error.message : String(error);
        console.error(`WebMCP tool registration failed for "${toolName}": ${detail}`);
    };

const isRecord: (value: unknown) => value is Record<string, unknown> =
    (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const validateCustomTool: <T>(tool: WebMcpCustomTool<T>) => string | undefined =
    <T, >(tool: WebMcpCustomTool<T>): string | undefined => {
        if (!isRecord(tool)) {
            return 'Custom tool definition must be an object.';
        }
        if (!/^[a-zA-Z0-9_-]+$/.test(tool.name)) {
            return 'Custom tool names must contain only letters, numbers, underscores, and hyphens.';
        }
        if (typeof tool.description !== 'string' || !tool.description.trim()) {
            return 'Custom tool description must not be empty.';
        }
        if (typeof tool.execute !== 'function') {
            return 'Custom tool requires an executor function.';
        }
        if (!isRecord(tool.inputSchema) || tool.inputSchema.type !== 'object') {
            return 'Custom tool inputSchema must describe an object.';
        }
        return undefined;
    };

const areJsonValuesEqual: (left: unknown, right: unknown) => boolean =
    (left: unknown, right: unknown): boolean => {
        if (left === right) {
            return true;
        }
        try {
            return JSON.stringify(left) === JSON.stringify(right);
        } catch {
            return false;
        }
    };

const areSettingsEqual: <T>(left: WebMcpSettings<T> | undefined, right: WebMcpSettings<T> | undefined) => boolean =
    <T, >(left: WebMcpSettings<T> | undefined, right: WebMcpSettings<T> | undefined): boolean => {
        if (left?.name !== right?.name) {
            return false;
        }
        const leftExposure: string[] | undefined = left?.exposedTo;
        const rightExposure: string[] | undefined = right?.exposedTo;
        if (leftExposure?.length !== rightExposure?.length || !areJsonValuesEqual(leftExposure, rightExposure)) {
            return false;
        }
        const leftTools: WebMcpToolSelection<T>[] | undefined = left?.tools;
        const rightTools: WebMcpToolSelection<T>[] | undefined = right?.tools;
        if (leftTools?.length !== rightTools?.length) {
            return false;
        }
        const rightToolsIterator: IterableIterator<WebMcpToolSelection<T>> | undefined = rightTools?.values();
        return leftTools?.every((tool: WebMcpToolSelection<T>): boolean => {
            const other: WebMcpToolSelection<T> | undefined = rightToolsIterator?.next().value;
            if (typeof tool === 'string' || typeof other === 'string') {
                return tool === other;
            }
            if (!other) {
                return false;
            }
            return tool.name === other.name && tool.description === other.description &&
                areJsonValuesEqual(tool.inputSchema, other.inputSchema) &&
                areJsonValuesEqual(tool.annotations, other.annotations);
        }) ?? true;
    };

/**
 * Registers the WebMCP catalog for one Grid instance and aborts registrations on cleanup.
 *
 * @param {RefObject<GridRef>} gridRef - Grid instance reference.
 * @param {boolean} enabled - WebMCP enable state.
 * @param {Object} settings - Tool selection and browser metadata.
 * @param {Function | undefined} onBeforeExecute - Tool pre-execution event.
 * @param {string} gridId - Stable Grid id for default tool names.
 * @returns {void}
 */
const useWebMcp: <T>(
    gridRef: RefObject<GridRef<T>>,
    enabled: boolean,
    settings: WebMcpModuleProps<T>['settings'],
    onBeforeExecute: WebMcpModuleProps<T>['onBeforeWebMcpToolExecute'],
    gridId: string | undefined
) => void = <T, >(
    gridRef: RefObject<GridRef<T>>,
    enabled: boolean,
    settings: WebMcpModuleProps<T>['settings'],
    onBeforeExecute: WebMcpModuleProps<T>['onBeforeWebMcpToolExecute'],
    gridId: string | undefined
): void => {
    const generatedId: string = useId();
    const mutableGrid: MutableGridBase<T> = useGridMutableProvider<T>();
    const exportOptions: { gridRef: RefObject<GridRef<T>> } = useMemo(() => ({ gridRef }), [gridRef]);
    const { csvExport } = useGridCsvExport<T>(exportOptions);
    const { excelExport } = useGridExcelExport<T>(exportOptions);
    const { pdfExport } = useGridPdfExport<T>(exportOptions);
    const { print } = useGridPrint<T>(exportOptions);
    const internalOperations: { current: WebMcpExecutionOperations } =
        useRef<WebMcpExecutionOperations>({});
    internalOperations.current = {
        csvExport: (fileName?: string): Promise<Blob> => csvExport({ fileName }),
        excelExport: (fileName?: string): Promise<Blob> => excelExport({ fileName }),
        pdfExport: (fileName?: string): ReturnType<typeof pdfExport> => pdfExport({ fileName }),
        print: (): ReturnType<typeof print> => print(),
        groupModule: mutableGrid?.groupModule,
        groupSettings: mutableGrid?.groupModule?.groupSettings,
        treeModeActive: mutableGrid?.treeDataSettings?.enabled === true,
        editModule: mutableGrid?.editModule
    };
    const currentSettings: { current: WebMcpSettings<T> | undefined } = useRef(settings);
    currentSettings.current = settings;
    const registrationSettings: { current: WebMcpSettings<T> | undefined } = useRef(settings);
    if (!areSettingsEqual(registrationSettings.current, settings)) {
        registrationSettings.current = settings;
    }
    const currentBeforeExecute: { current: WebMcpModuleProps<T>['onBeforeWebMcpToolExecute'] } =
        useRef(onBeforeExecute);
    currentBeforeExecute.current = onBeforeExecute;

    useEffect((): (() => void) | void => {
        if (!enabled || typeof document === 'undefined') {
            return;
        }
        const modelContext: WebMcpModelContext | undefined = (document as WebMcpDocument).modelContext;
        if (!modelContext || typeof modelContext.registerTool !== 'function') {
            return;
        }

        const configuredName: unknown = registrationSettings.current?.name;
        if (configuredName !== undefined && (typeof configuredName !== 'string' || configuredName.trim().length === 0)) {
            reportRegistrationError('grid', new Error('The WebMCP name setting must be a non-empty string.'));
            return;
        }
        const prefix: string = normalizePrefix(typeof configuredName === 'string' ? configuredName : gridId ?? generatedId);
        if (typeof AbortController === 'undefined') {
            reportRegistrationError(prefix, new Error('AbortController is unavailable; WebMCP tools were not registered.'));
            return;
        }
        const controller: AbortController = new AbortController();
        const selectedTools: WebMcpToolSelection<T>[] = Array.isArray(registrationSettings.current?.tools) ?
            registrationSettings.current.tools : registrationSettings.current?.tools === undefined ? WEBMCP_BUILT_IN_TOOLS.map(
                (tool: WebMcpBuiltInTool): WebMcpToolSelection<T> => tool.name
            ) : [];
        if (registrationSettings.current?.tools !== undefined && !Array.isArray(registrationSettings.current.tools)) {
            reportRegistrationError(prefix, new Error('The WebMCP tools setting must be an array.'));
            return;
        }
        const exposureList: unknown = registrationSettings.current?.exposedTo;
        if (exposureList !== undefined && (!Array.isArray(exposureList) ||
            exposureList.some((origin: unknown): boolean => typeof origin !== 'string' || origin.trim().length === 0))) {
            reportRegistrationError(prefix, new Error('The WebMCP exposedTo setting must contain non-empty strings.'));
            return;
        }
        const exposedTo: string[] | undefined =
            Array.isArray(exposureList) && exposureList.length > 0 ? [...exposureList] as string[] : undefined;
        const registrationNames: Set<string> = new Set<string>();
        const selectedBuiltInNames: Set<string> = new Set<string>();
        const allBuiltInNames: Set<string> = new Set<string>(
            WEBMCP_BUILT_IN_TOOLS.map((tool: WebMcpBuiltInTool): string => tool.name)
        );
        selectedTools.forEach((selection: WebMcpToolSelection<T>): void => {
            if (typeof selection === 'string' && getWebMcpBuiltInTool(selection)) {
                selectedBuiltInNames.add(`${prefix}_${selection}`);
            }
        });

        const register: (tool: WebMcpRegisteredTool) => void = (tool: WebMcpRegisteredTool): void => {
            if (registrationNames.has(tool.name)) {
                reportRegistrationError(tool.name, new Error('Duplicate tool name.'));
                return;
            }
            registrationNames.add(tool.name);
            try {
                const result: void | Promise<void> = modelContext.registerTool(tool, {
                    signal: controller.signal,
                    ...(exposedTo ? { exposedTo } : {})
                });
                void Promise.resolve(result).catch((error: unknown): void => reportRegistrationError(tool.name, error));
            } catch (error) {
                reportRegistrationError(tool.name, error);
            }
        };

        selectedTools.forEach((selection: WebMcpToolSelection<T>): void => {
            if (typeof selection === 'string') {
                const definition: WebMcpBuiltInTool | undefined = getWebMcpBuiltInTool(selection);
                if (!definition) {
                    reportRegistrationError(selection, new Error('Unknown built-in tool name.'));
                    return;
                }
                const name: string = `${prefix}_${definition.name}`;
                register({
                    name,
                    description: definition.description,
                    inputSchema: definition.inputSchema,
                    annotations: definition.annotations,
                    execute: async (rawInput: unknown): Promise<WebMcpToolResult> => {
                        if (!isRecord(rawInput)) {
                            return toErrorResult('Tool input must be an object.');
                        }
                        const eventArgs: BeforeWebMcpToolExecuteEventArgs = {
                            toolName: name,
                            input: rawInput,
                            cancel: false
                        };
                        try {
                            currentBeforeExecute.current?.(eventArgs);
                            if (eventArgs.cancel) {
                                return toErrorResult(`Tool "${name}" execution cancelled.`);
                            }
                            return await executeWebMcpBuiltInTool(
                                definition.name,
                                rawInput,
                                gridRef as RefObject<GridRef<unknown>>,
                                internalOperations.current
                            );
                        } catch (error) {
                            return toErrorResult(error instanceof Error ? error.message : String(error));
                        }
                    }
                });
                return;
            }

            const invalidReason: string | undefined = validateCustomTool(selection);
            if (invalidReason) {
                const invalidName: string = isRecord(selection) && typeof selection.name === 'string'
                    ? selection.name
                    : '<invalid>';
                reportRegistrationError(invalidName, new Error(invalidReason));
                return;
            }
            if (selectedBuiltInNames.has(selection.name) || allBuiltInNames.has(selection.name)) {
                reportRegistrationError(selection.name, new Error('Custom tool name collides with a built-in tool.'));
                return;
            }
            register({
                name: selection.name,
                description: selection.description,
                inputSchema: selection.inputSchema,
                annotations: selection.annotations ?? { readOnlyHint: false },
                execute: async (rawInput: unknown): Promise<WebMcpToolResult> => {
                    if (!isRecord(rawInput)) {
                        return toErrorResult('Tool input must be an object.');
                    }
                    const eventArgs: BeforeWebMcpToolExecuteEventArgs = {
                        toolName: selection.name,
                        input: rawInput,
                        cancel: false
                    };
                    try {
                        currentBeforeExecute.current?.(eventArgs);
                        if (eventArgs.cancel) {
                            return toErrorResult(`Tool "${selection.name}" execution cancelled.`);
                        }
                        validateWebMcpInput(selection.inputSchema, rawInput);
                        const latestSelection: WebMcpCustomTool<T> | undefined =
                            currentSettings.current?.tools?.find((tool: WebMcpToolSelection<T>):
                                tool is WebMcpCustomTool<T> => typeof tool !== 'string' && tool.name === selection.name);
                        const result: unknown = await (latestSelection?.execute ?? selection.execute)(rawInput, gridRef);
                        return createWebMcpSuccessResult(result);
                    } catch (error) {
                        return toErrorResult(error instanceof Error ? error.message : String(error));
                    }
                }
            });
        });

        return (): void => controller.abort();
    }, [enabled, registrationSettings.current, gridId, generatedId, gridRef]);
};

/**
 * Injects browser-native WebMCP registration without rendering Grid UI.
 *
 * @param {WebMcpModuleProps} props - Grid reference and WebMCP configuration.
 * @returns {null} No rendered output.
 */
export const WebMcpModule: <T>(props: WebMcpModuleProps<T>) => null =
    <T, >(props: WebMcpModuleProps<T>): null => {
        useWebMcp(props.gridRef, props.enabled, props.settings, props.onBeforeWebMcpToolExecute, props.gridId);
        return null;
    };
