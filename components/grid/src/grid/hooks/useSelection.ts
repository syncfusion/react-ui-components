import { RefObject, useCallback, useRef, KeyboardEvent, MouseEvent, useMemo, useEffect, useLayoutEffect } from 'react';
import { AutoSelectMode, GroupSelectType, ScrollMode, SelectionMode } from '../types/enum';
import { IRow, UseDataResult } from '../types/interfaces';
import { VirtualSettings } from '../types/virtualization.interface';
import { ShouldExpandGroupEvent, UseGroupResult, GroupedData } from '../types/grouping.interfaces';
import { HeaderCheckboxState, IsRowSelectable, RowSelectableParams, RowSelectEvent, RowSelectingEvent, SelectionModel } from '../types/selection.interfaces';
import { ColumnProps } from '../types/column.interfaces';
import { closest } from '@syncfusion/react-base/src/dom';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { CellFocusEvent } from '../types/focus.interfaces';
import { GridRef } from '../types/grid.interfaces';
import { CheckboxChangeEvent } from '@syncfusion/react-buttons/src/check-box/check-box';
import { buildDeletepayload, getGroupLayoutFlattedData, getRowObjFromElement, isRowPinningEnabled } from '../utils/utils';
import { payload } from '../types/edit.interfaces';
import { DataManager, Query, QueryOptions } from '@syncfusion/react-data';

/**
 * Custom hook to manage selection state and API
 *
 * @template T T
 * @private
 * @param {RefObject<GridRef>} gridRef - Reference to the grid component
 * @param {T[]} [currentViewData] - Current view data for the active page/view
 * @param {number} [totalRecordsCount] - Total records count across all pages
 * @param {boolean} [isCheckBoxColumn] - Specifies if the column renders a checkbox for selection
 * @param {UseDataResult} [dataModule] - The data module for data operations
 * @param {VirtualSettings} [virtualSettings] - The virtual settings for virtual row checkbox selection handling purpose.
 * @param {ScrollMode} [scrollMode] - The scroll mode for virtual scroll row checkbox selection handling purpose.
 * @param {IsRowSelectable<T>} [isRowSelectableProp] - Optional callback for row selectability evaluation.
 * @param {boolean} [isInitialLoad] - Flag indicating if this is the initial load
 * @param {ColumnProps<T>[]} [visibleColumns] - List of visible columns for header checkbox state update
 * @param {UseGroupResult<T>} [groupModule] - The group module for group operations
 * @param {RefObject<number>} [expandedGroupCountRef] - Reference to expanded group count
 * @param {Map<string, string[]>} [groupCaptionAggregateType] - Map of group caption aggregate types for each field
 * @returns {SelectionModel} An object containing selection-related state and API
 */
export const useSelection: <T>(gridRef?: RefObject<GridRef<T>>, currentViewData?: T[], totalRecordsCount?: number,
    isCheckBoxColumn?: boolean, dataModule?: UseDataResult<T>, virtualSettings?: VirtualSettings, scrollMode?: ScrollMode,
    isRowSelectableProp?: IsRowSelectable<T>, isInitialLoad?: boolean, visibleColumns?: ColumnProps<T>[],
    groupModule?: UseGroupResult<T>, expandedGroupCountRef?: RefObject<number>, groupCaptionAggregateType?: Map<string, string[]>) =>
SelectionModel<T> = <T>(gridRef?: RefObject<GridRef<T>>, currentViewData?: T[], totalRecordsCount?: number,
    isCheckBoxColumn?: boolean, dataModule?: UseDataResult<T>, virtualSettings?: VirtualSettings, scrollMode?: ScrollMode,
    isRowSelectableProp?: IsRowSelectable<T>, isInitialLoad?: boolean, visibleColumns?: ColumnProps<T>[],
    groupModule?: UseGroupResult<T>, expandedGroupCountRef?: RefObject<number>, groupCaptionAggregateType?: Map<string, string[]>):
SelectionModel<T> => {
    const selectedRowIndexes: RefObject<number[]> = useRef<number[]>([]);
    const selectedRowsRef: RefObject<HTMLTableRowElement[]> = useRef<HTMLTableRowElement[]>([]);
    const prevRowIndex: RefObject<number | null> = useRef(null);
    const activeEvent: RefObject<MouseEvent | React.KeyboardEvent> = useRef(null);
    const isMultiShiftRequest: RefObject<boolean> = useRef(false);
    const isMultiCtrlRequest: RefObject<boolean> = useRef(false);
    const isRowSelected: RefObject<boolean> = useRef(false);
    // Persistent selection state across paging
    const selectedRowState: RefObject<Set<string>> = useRef<Set<string>>(new Set());
    const persistSelectedData: RefObject<Map<string, T>> = useRef<Map<string, T>>(new Map());
    // Remote select-all tracking
    const isHeaderSelectAllMode: RefObject<boolean> = useRef<boolean>(false);
    const unselectedRowState: RefObject<Set<string>> = useRef<Set<string>>(new Set());
    const headerUpdateTimeoutHandle: RefObject<number> = useRef<number>(null);
    const headerUpdateRafHandle: RefObject<number> = useRef<number>(null);
    const isheaderClicked: RefObject<boolean> = useRef<boolean>(false);
    const isRemoteDataGrid : boolean = dataModule.isRemote() || dataModule.dataManager && 'result' in dataModule.dataManager;
    // Resets the `selectedRowIndexes` when the current view data changes
    //
    // The reset is replaced by a re-application that matches the previously
    // selected rows by their stable identity, because a `currentViewData`
    // republication does not necessarily mean the rendered rows changed.
    //
    // In TreeGrid, every Host component re-render causes `useTreeData` to
    // publish a new `currentViewData` array (the row content is identical,
    // only the array identity differs). When the consumer's
    // `onContextMenuClick` handler re-renders its Host through `setState`,
    // that republication used to clear the selection that the menu command
    // had just established, so **Select Row** and **Unselect Row** had to be
    // executed twice to take effect.
    //
    // The stable identity of a row is, in order of preference:
    //   1. `treeKey` — the TreeGrid identity carried by `NormalizedTreeRow`
    //   2. the primary-key field value — the regular Grid identity
    //   3. the row object's `uid` — last-resort fallback
    //
    // Rows whose identity cannot be resolved, and rows that are no longer
    // present in the new view, are dropped from the selection — the same
    // outcome the previous unconditional reset produced.
    //
    // The clipboard guard is preserved: a clipboard operation rebuilds the
    // selection intentionally and must not be re-applied here.
    //
    // Issue: PR #810 field validation, "SelectRow requires two executions".
    // Spec: openspec/changes/opsx-20261103-treegrid-context-menu/specs/context-menu/spec.md
    //   scenarios SelectRowSurvivesHostReRenderInTreeMode,
    //   SelectRowSurvivesHostReRenderInFlatGrid, and
    //   UnselectRowSurvivesHostReRenderInTreeMode.
    const prevCurrentViewData: RefObject<T[] | undefined> = useRef<T[] | undefined>(undefined);
    // Late-bound reference to `updateRelatedRowObjectsSelection`, which is
    // declared further down in the hook. The ref is assigned on every render
    // and is only read when the selection is actually re-applied.
    const applyRowSelectionRef: RefObject<((rowObject: IRow<ColumnProps<T>>, isSelected: boolean) => void) | undefined> =
        useRef<((rowObject: IRow<ColumnProps<T>>, isSelected: boolean) => void) | undefined>(undefined);
    useLayoutEffect(() => {
        const previousViewData: T[] | undefined = prevCurrentViewData.current;
        prevCurrentViewData.current = currentViewData;
        if (gridRef.current?.clipboardModule?.isClipboardOperation?.current) {
            return;
        }
        const isPersistSelection: boolean = Boolean(gridRef.current?.selectionSettings?.persistSelection);
        const persistedRows: T[] = isPersistSelection ? Array.from(persistSelectedData.current.values()) : [];
        // Group cascade keeps keys in selectedRowState; without persistSelection they are page-local.
        if (!isPersistSelection && selectedRowState.current.size) {
            const pk: string = gridRef.current?.getPrimaryKeyFieldNames?.()?.[0];
            const visibleKeys: Set<string> = new Set((currentViewData ?? []).map((r: T) => r?.[pk as string]));
            selectedRowState.current.forEach((key: string) => {
                if (!visibleKeys.has(key)) { selectedRowState.current.delete(key); persistSelectedData.current.delete(key); }
            });
        }
        // Grouped selection: rebuild indexes from selectedRowState in one pass over the view.
        // Non-Self modes cascade through data rows (positions shift on expand/collapse), so only data rows are keyed.
        // Self mode also keys caption rows by flattedKey and is restored only when persistSelection is enabled.
        const groupMode: string = (gridRef.current?.selectionSettings?.groupSelects as string) ?? GroupSelectType.Self;
        const isSelfGroupMode: boolean = groupMode === GroupSelectType.Self;
        if (gridRef.current?.groupSettings?.enabled &&
            (isSelfGroupMode ? gridRef.current?.selectionSettings?.persistSelection && selectedRowState.current.size : true)) {
            const pkField: string = gridRef.current?.getPrimaryKeyFieldNames?.()?.[0];
            const keyed: number[] = [];
            (currentViewData ?? []).forEach((row: T, index: number) => {
                const isCaption: boolean = Array.isArray((row as GroupedData<T>)?.items) &&
                    !isNullOrUndefined((row as GroupedData<T>).key);
                if (isCaption) {
                    if (isSelfGroupMode && selectedRowState.current.has((row as GroupedData<T>)?.flattedKey)) { keyed.push(index); }
                } else if (selectedRowState.current.has(Reflect.get(row ?? {}, pkField))) { keyed.push(index); }
            });
            selectedRowIndexes.current = keyed;
            selectedRowsRef.current.length = 0;
            return;
        }
        // Nothing was selected — the previous reset was a no-op.
        if (!selectedRowIndexes.current.length && !persistedRows.length) {
            return;
        }
        const primaryKeyField: string | undefined = gridRef.current?.getPrimaryKeyFieldNames?.()?.[0];
        /**
         * Reads a named property from a row's data without triggering the
         * object-injection sink rule.
         *
         * @param {Record<string, unknown>} rowData - The row's data
         * @param {string} fieldName - The property to read
         * @returns {unknown} The property value, or undefined when absent
         */
        const readRowField: (rowData: Record<string, unknown>, fieldName: string) => unknown =
            (rowData: Record<string, unknown>, fieldName: string): unknown => {
                if (!Object.prototype.hasOwnProperty.call(rowData, fieldName)) {
                    return undefined;
                }
                return Reflect.get(rowData, fieldName);
            };
        /**
         * Builds the stable identity of a row.
         *
         * @param {Record<string, unknown>} rowData - The row's data
         * @returns {string} The stable identity, or an empty string when the row has none
         */
        const buildStableIdentity: (rowData: Record<string, unknown>) => string = (rowData: Record<string, unknown>): string => {
            if (primaryKeyField) {
                const primaryKeyValue: unknown = readRowField(rowData, primaryKeyField);
                if (!isNullOrUndefined(primaryKeyValue)) {
                    return `pk:${String(primaryKeyValue)}`;
                }
            }
            const treeKey: string | undefined = readRowField(rowData, 'treeKey') as string | undefined;
            if (typeof treeKey === 'string' && treeKey.length > 0) {
                return `tree:${treeKey}`;
            }
            return '';
        };
        const restoredIdentities: Set<string> = new Set<string>();
        for (const rowData of persistedRows) {
            const identity: string = buildStableIdentity(rowData as Record<string, unknown>);
            if (identity) {
                restoredIdentities.add(identity);
            }
        }
        // Remote select-all can represent selected rows that are not in the local persistence map.
        if (!persistedRows.length || isRemoteDataGrid) {
            if (previousViewData?.length) {
                for (const oldIndex of selectedRowIndexes.current) {
                    const rowData: Record<string, unknown> | undefined =
                        previousViewData[oldIndex as number] as Record<string, unknown> | undefined;
                    const identity: string = rowData ? buildStableIdentity(rowData) : '';
                    if (identity) {
                        restoredIdentities.add(identity);
                    }
                }
            }
        }
        // Reset before re-applying so rows that are gone drop out cleanly.
        selectedRowIndexes.current.length = 0;
        selectedRowsRef.current.length = 0;
        if (!currentViewData?.length || !restoredIdentities.size) {
            return;
        }
        for (let newIndex: number = 0; newIndex < currentViewData.length; newIndex++) {
            const identity: string = buildStableIdentity(currentViewData[newIndex as number] as Record<string, unknown>);
            if (!restoredIdentities.has(identity)) {
                continue;
            }
            selectedRowIndexes.current.push(newIndex);
            // Restore the `isSelected` flag on the row object so the
            // rendered row keeps its selected appearance.
            const cachedRows: Map<number | string, IRow<ColumnProps<T>>> | undefined =
                gridRef.current?.getContentTableCachedRowObjects?.();
            const rowObject: IRow<ColumnProps<T>> | undefined = cachedRows?.get(newIndex);
            if (rowObject) {
                applyRowSelectionRef.current?.(rowObject, true);
            }
        }
    }, [currentViewData]);
    // Array to store non-selectable row keys from the current view data
    const currentViewNonSelectableRowKeys: RefObject<string[]> = useRef<string[]>([]);
    // Persistent cache for selectability results across page loads
    // Maps maintain selectability information for all rows keyed by primary key, not by object reference
    // This handles remote data where object references change on each fetch
    const cachedSelectableRows: RefObject<Map<string, RowSelectableParams>> = useRef<Map<string, RowSelectableParams>>(new Map());
    const cachedNonSelectableRows: RefObject<Map<string, RowSelectableParams>> = useRef<Map<string, RowSelectableParams>>(new Map());

    const updateRelatedRowObjectsSelection: (rowObject: IRow<ColumnProps<T>>, isSelected: boolean) => void =
        useCallback((rowObject: IRow<ColumnProps<T>>, isSelected: boolean): void => {
            if (!rowObject || !gridRef.current) {
                return;
            }
            rowObject.isSelected = isSelected;
            rowObject.setRowObject?.((previousRow: IRow<ColumnProps<T>>) => ({ ...previousRow, isSelected }));
            if (!rowObject.isPinned && !isRowPinningEnabled(gridRef.current.pinningSettings)) {
                return;
            }
            const primaryKeyField: string | undefined = gridRef.current.getPrimaryKeyFieldNames?.()?.[0];
            const rowData: Record<string, unknown> = rowObject.data as Record<string, unknown>;
            const relatedRows: IRow<ColumnProps<T>>[] = rowObject.isPinned ?
                gridRef.current.getRowsObject?.() ?? [] : [
                    ...(gridRef.current.getPinnedTopTableRowsObject?.() ?? []),
                    ...(gridRef.current.getPinnedBottomTableRowsObject?.() ?? [])
                ];
            relatedRows.forEach((relatedRow: IRow<ColumnProps<T>>): void => {
                const relatedData: Record<string, unknown> = relatedRow.data as Record<string, unknown>;
                const isRelatedRow: boolean = primaryKeyField && !isNullOrUndefined(rowData?.[primaryKeyField as string]) ?
                    String(relatedData?.[primaryKeyField as string]) === String(rowData[primaryKeyField as string]) :
                    relatedRow.data === rowObject.data;
                if (isRelatedRow) {
                    relatedRow.isSelected = isSelected;
                    relatedRow.setRowObject?.((previousRow: IRow<ColumnProps<T>>) => ({ ...previousRow, isSelected }));
                }
            });
        }, [gridRef]);
    // Bind the late-bound reference used by the `currentViewData`
    // re-application block, which runs before this declaration is reached.
    applyRowSelectionRef.current = updateRelatedRowObjectsSelection;

    const getContentRowElement: (rowIndex: number) => HTMLTableRowElement | undefined = useCallback((rowIndex: number) => {
        const topPinnedRowCount: number = gridRef.current?.getPinnedTopTableRowsObject?.()?.length ?? 0;
        const contentRowIndex: number = virtualSettings.enableRow ? rowIndex + topPinnedRowCount : rowIndex;
        return gridRef.current?.getContentRowByIndex?.(contentRowIndex);
    }, [gridRef, virtualSettings]);

    //Pre-computed selectability results for every row in `currentViewData`.
    // Separate maps for selectable and non-selectable records - maintained across page loads
    const { selectableRows, nonSelectableRows, currentViewSelectableRows, currentViewNonSelectableRows } = useMemo((): {
        selectableRows: Map<string, RowSelectableParams>;
        nonSelectableRows: Map<string, RowSelectableParams>;
        currentViewSelectableRows: Map<string, RowSelectableParams>;
        currentViewNonSelectableRows: Map<string, RowSelectableParams>;
    } => {
        const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
        // Process only rows in current view that haven't been cached yet - only on initial render
        if (isRowSelectableProp && currentViewData?.length && (isRemoteDataGrid || isInitialLoad)) {
            const gridData: T[] =  isRemoteDataGrid ? currentViewData : gridRef.current.getData?.(true) as T[] ?? [];
            for (const rowData of gridData) {
                const rowKey: string = rowData?.[primaryKeys[0]];
                // Skip if already cached in either map - .has() returns false for empty maps automatically
                if (rowKey && (cachedSelectableRows.current.has(rowKey) || cachedNonSelectableRows.current.has(rowKey))) {
                    continue;
                }
                const result: boolean | RowSelectableParams = isRowSelectableProp(rowData);
                const normalized: RowSelectableParams = typeof result === 'boolean'
                    ? { selectable: result, showDisabledCheckboxes: true }
                    : { showDisabledCheckboxes: true, ...result };
                if (rowKey) {
                    if (normalized.selectable) {
                        cachedSelectableRows.current.set(rowKey, normalized);
                    } else {
                        cachedNonSelectableRows.current.set(rowKey, normalized);
                    }
                }
            }
        }

        // Compute current view selectability rows
        const selectableRowsData: Map<string, RowSelectableParams> = new Map();
        const nonSelectableRowsData: Map<string, RowSelectableParams> = new Map();
        if (isRowSelectableProp && currentViewData?.length && (gridRef?.current?.pageSettings?.enabled
            || !virtualSettings?.enableRow)) {
            for (const rowData of currentViewData) {
                const rowKey: string = rowData?.[primaryKeys[0]];
                // Check cache first using primary key
                const cachedSelectable: RowSelectableParams = rowKey ? cachedSelectableRows.current.get(rowKey) : undefined;
                const cachedNonSelectable: RowSelectableParams = rowKey ? cachedNonSelectableRows.current.get(rowKey) : undefined;

                let isSelectable: boolean;
                let params: RowSelectableParams;

                if (cachedSelectable) {
                    isSelectable = true;
                    params = cachedSelectable;
                } else if (cachedNonSelectable) {
                    isSelectable = false;
                    params = cachedNonSelectable;
                }
                if (isSelectable) {
                    selectableRowsData.set(rowKey, params);
                } else {
                    nonSelectableRowsData.set(rowKey, params);
                }
            }
        } else if (currentViewData?.length && !isRowSelectableProp) {
            // No row selectability check - all are selectable
            for (const rowData of currentViewData) {
                const rowKey: string = rowData?.[primaryKeys[0]];
                selectableRowsData.set(rowKey, { selectable: true, showDisabledCheckboxes: true });
            }
        }

        // Return the persistent cached maps and current view rows
        return {
            selectableRows: cachedSelectableRows.current,
            nonSelectableRows: cachedNonSelectableRows.current,
            currentViewSelectableRows: selectableRowsData,
            currentViewNonSelectableRows: nonSelectableRowsData
        };
    }, [currentViewData, isRowSelectableProp]);

    // Function to calculate filtering state
    const getFilteringState: () => boolean = (): boolean => {
        const query: Query = dataModule?.generateQuery?.();
        return query?.queries?.some((q: QueryOptions) => {
            const fnName: string = (q && (q.fn || q['fn'])) as string;
            return fnName === 'onSearch' || fnName === 'onWhere';
        }) ?? false;
    };

    // Update persistent selection collection - Defined early to be used by other functions
    const updatePersistCollection: (rowData: T, isSelected: boolean) => void =
        useCallback((rowData: T, isSelected: boolean): void => {
            const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
            const isCaption: boolean = Array.isArray((rowData as GroupedData<T>)?.items) &&
                !isNullOrUndefined((rowData as GroupedData<T>)?.key);
            const key: string = isCaption
                ? (rowData as GroupedData<T>)?.flattedKey
                : (rowData?.[primaryKeys[0]] || (rowData as GroupedData<T>)?.flattedKey);
            if (!key) { return; }
            if (isSelected) {
                if (!selectedRowState.current.has(key)) {
                    selectedRowState.current.add(key);
                    persistSelectedData.current.set(key, rowData);
                }
                // If header select-all is active, remove from unselected set
                if (isHeaderSelectAllMode.current && unselectedRowState.current.has(key)) {
                    unselectedRowState.current.delete(key);
                }
            } else {
                if (selectedRowState.current.has(key)) {
                    selectedRowState.current.delete(key);
                    persistSelectedData.current.delete(key);
                }
                // If header select-all is active, track manual unselection
                if (isHeaderSelectAllMode.current) {
                    unselectedRowState.current.add(key);
                }
            }
        }, [gridRef, currentViewData]);

    // Evaluates row selectability for a given row data object.
    const isRowSelectableEval: (rowData: T) => RowSelectableParams = useCallback((rowData: T): RowSelectableParams => {
        if (!isRowSelectableProp) {
            return { selectable: true, showDisabledCheckboxes: true };
        }
        const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
        const rowKey: string = rowData?.[primaryKeys[0]];

        // Check selectable records map first using primary key
        const cachedSelectable: RowSelectableParams | undefined = selectableRows.get(rowKey);
        if (cachedSelectable !== undefined && !gridRef?.current?.editData) {
            return cachedSelectable;
        }
        // Check non-selectable records map using primary key
        const cachedNonSelectable: RowSelectableParams | undefined = nonSelectableRows.get(rowKey);
        if (cachedNonSelectable !== undefined && !gridRef?.current?.editData) {
            return cachedNonSelectable;
        }
        // Row is outside currentViewData (e.g. full data-source evaluation) — compute and cache.
        const result: boolean | RowSelectableParams = isRowSelectableProp(rowData);
        const normalized: RowSelectableParams = typeof result === 'boolean'
            ? { selectable: result, showDisabledCheckboxes: true }
            : { showDisabledCheckboxes: true, ...result };
        // Cache in appropriate map using primary key
        if (rowKey) {
            if (normalized.selectable) {
                selectableRows.set(rowKey, normalized);
                nonSelectableRows.delete(rowKey); // Ensure it's not in the non-selectable map
            } else {
                nonSelectableRows.set(rowKey, normalized);
                selectableRows.delete(rowKey); // Ensure it's not in the selectable map
            }
        }
        return normalized;
    }, [isRowSelectableProp, selectableRows, nonSelectableRows]);

    // Partitions an array of row indexes into selectable and non-selectable buckets.
    const filterSelectableIndices: (indexes: number[]) => { selectable: number[]; nonSelectable: number[] } =
        useCallback((indexes: number[]): { selectable: number[]; nonSelectable: number[] } => {
            if (!isRowSelectableProp || !gridRef.current?.currentViewData) {
                return { selectable: indexes, nonSelectable: [] };
            }
            const selectable: number[] = [];
            const nonSelectable: number[] = [];
            for (const idx of indexes) {
                let rowData: T;
                // For remote data grids, retrieve rowData from row objects by matching rowIndex
                if (isRemoteDataGrid) {
                    const rowsObject: IRow<ColumnProps<T>>[] = gridRef.current.getContentTableRowsObject?.();
                    if (rowsObject && rowsObject.length > 0) {
                        const matchedRow: IRow<ColumnProps<T>> | undefined = rowsObject.find((row: IRow<ColumnProps<T>>) =>
                            row.rowIndex === idx);
                        if (matchedRow && matchedRow.data) {
                            rowData = matchedRow.data as T;
                        }
                    }
                }
                else {
                    rowData = gridRef.current.currentViewData[idx as number] as T;
                }
                if (isNullOrUndefined(rowData)) { continue; }
                if (isRowSelectableEval(rowData).selectable) {
                    selectable.push(idx);
                } else {
                    nonSelectable.push(idx);
                }
            }
            return { selectable, nonSelectable };
        }, [isRowSelectableProp, currentViewData, isRowSelectableEval]);

    // Computes the header checkbox tri-state
    const getHeaderCheckboxState: () => HeaderCheckboxState = useCallback((): HeaderCheckboxState => {
        let isChecked: boolean = false;
        let isIndeterminate: boolean = false;
        let isDisabled: boolean = false;
        const currentData: T[] = currentViewData.length ? currentViewData : gridRef?.current?.currentViewData as T[];
        const isPaging: boolean = gridRef?.current?.pageSettings?.enabled;
        const isVirtualization: boolean = virtualSettings?.enableRow;
        const totalCount: number = groupModule?.groupSettings?.enabled && groupModule?.groupSettings?.columns?.length ?
            expandedGroupCountRef?.current ?? 0 :
            totalRecordsCount !== 0 ? totalRecordsCount : (gridRef?.current?.pageSettings?.totalRecordsCount ?? 0);
        const isInterMediateMode: boolean = gridRef.current?.selectionSettings.autoSelectMode === AutoSelectMode.Intermediate;
        const currentViewSelectableCount: number = isRowSelectableProp
            ? currentViewSelectableRows.size : currentViewData?.length ?? 0;
        const selectedRecords: T[] = gridRef.current?.selectionSettings.persistSelection
            ? getPersistSelectedData() : getSelectedRecords() as T[];
        let totalSelectedCount: number = selectedRecords.length;
        let currentViewSelectedCount: number = gridRef?.current?.pageSettings?.enabled
            ? getSelectedRowIndexes().length : totalSelectedCount;
        let totalNonSelectableCount: number = isRowSelectableProp ? nonSelectableRows.size : 0;
        if (getFilteringState()) {
            let filteredRecords: (T | GroupedData<T>)[] = (gridRef?.current?.getData?.(true, false, selectedRecords) as T[]);
            type ChildInfoType = {
                count: number;
                currentViewData: (GroupedData<T> | T)[];
                expandedGroups: string[];
                collapsedGroups: string[];
            };
            const childInfo: ChildInfoType = getGroupLayoutFlattedData(
                filteredRecords as GroupedData<T>[],
                (event: ShouldExpandGroupEvent) => {
                    const isExpanded: boolean = groupModule?.expandedGroups.has(event.groupKey as string) ?? false;
                    const isNotCollapsed: boolean = !groupModule?.collapsedGroups.has(event.groupKey as string);
                    return isExpanded && isNotCollapsed;
                },
                gridRef.current?.groupSettings?.groupSummaryPosition,
                groupCaptionAggregateType,
                gridRef.current?.groupSettings,
                groupModule?.collapsedGroups
            );
            filteredRecords = childInfo.currentViewData;
            totalSelectedCount = filteredRecords ? filteredRecords.length : 0;
            totalNonSelectableCount = isRowSelectableProp
                ? ((isInterMediateMode && isPaging) || isVirtualization
                    ? currentViewNonSelectableRowKeys.current.length
                    : totalCount - totalSelectedCount)
                : 0;
            if (!isPaging && !isVirtualization) {
                currentViewSelectedCount = filteredRecords.length;
            }
        }
        if (getFilteringState() && groupModule?.groupSettings?.enabled
            && groupModule?.groupSettings?.columns?.length && currentData?.length) {
            // Filtered grouped view: state reflects the whole underlying groups, not only the rows that pass the filter.
            const isLeaf: (row: T) => boolean = (row: T): boolean => !(row as GroupedData<T>)?.items;
            if (getGroupSelectMode() === GroupSelectType.Self) {
                // Caption rows stay selectable-but-unchecked in Self mode, so the header can only be partial.
                isChecked = false;
                isIndeterminate = (getSelectedRecords() as T[]).some(isLeaf);
            } else {
                const topGroups: GroupedData<T>[] = currentData.filter((row: T) =>
                    !isLeaf(row) && ((row as GroupedData<T>).flattedLevel ?? 1) === 1) as unknown as GroupedData<T>[];
                const records: T[] = topGroups.reduce((all: T[], group: GroupedData<T>) =>
                    all.concat(getSelectableDescendants(group, GroupSelectType.Descendants)), []);
                const selectedKeys: Set<string> = new Set<string>((getSelectedRecords() as T[]).map(getRecordKey));
                const selectedCount: number = records.filter((record: T) => selectedKeys.has(getRecordKey(record))).length;
                isChecked = records.length > 0 && selectedCount === records.length;
                isIndeterminate = selectedCount > 0 && !isChecked;
            }
        } else if (!gridRef.current?.selectionSettings.persistSelection) {
            // Local data with Default mode: select all local rows
            isChecked = currentData?.length > 0 && currentViewSelectedCount + currentViewNonSelectableRows.size === currentData?.length;
            // Tri-state visual based on any row selection
            if (!isChecked && currentViewSelectedCount > 0) {
                isIndeterminate = true;
            }
        } else {
            if (isPaging || !isVirtualization) {
                if ((isRowSelectableProp || currentData.length === 0) && ((currentViewSelectableCount === 0 &&
                    isHeaderSelectAllMode.current && currentViewSelectedCount === 0) || (!currentData?.length &&
                    totalSelectedCount && isHeaderSelectAllMode.current))) {
                    isDisabled = true;
                }
                if (isInterMediateMode) {
                    isChecked = !isDisabled && totalSelectedCount > 0 && totalSelectedCount === totalCount - totalNonSelectableCount;
                    isIndeterminate = !isDisabled &&  totalSelectedCount > 0 && (currentViewSelectedCount > 0 || totalSelectedCount > 0) &&
                        !isChecked;
                } else {
                    const matchedKeys: string[] = unselectedRowState.current.size > 0
                        ? [...unselectedRowState.current].filter((key: string) => currentViewSelectableRows.has(key)) : [];
                    isChecked = !isDisabled && currentViewSelectedCount > 0 && (currentViewSelectedCount === currentViewSelectableCount
                        || (isRemoteDataGrid && isHeaderSelectAllMode.current
                            && (unselectedRowState.current.size === 0 || matchedKeys.length === 0)));
                    isIndeterminate = !isDisabled && !isChecked && (currentViewSelectedCount > 0 || totalSelectedCount > 0)
                        && (currentViewSelectedCount < currentViewSelectableCount
                        || currentData?.length > currentViewSelectedCount || (currentData?.length === 0 && currentViewSelectedCount
                        < gridRef?.current?.getContentTableRowsObject?.()?.length));
                }
            } else if (isVirtualization) {
                if ((isRowSelectableProp || currentData.length === 0) && ((totalNonSelectableCount === 0 && isHeaderSelectAllMode.current)
                    || !currentData && totalSelectedCount && isHeaderSelectAllMode.current)) {
                    isDisabled = true;
                }
                isChecked = selectedRecords.length > 0 && !isDisabled && ((isHeaderSelectAllMode.current &&
                    unselectedRowState.current.size === 0) || ((isHeaderSelectAllMode.current || currentData.length ===
                    selectedRecords.length + totalNonSelectableCount) && (isRemoteDataGrid ? unselectedRowState.current.size === 0
                    : totalSelectedCount + totalNonSelectableCount === totalCount)));
                isIndeterminate = selectedRecords.length > 0 && !isDisabled && !isChecked && totalSelectedCount > 0
                    && (totalSelectedCount < totalCount && !isDisabled || isInterMediateMode);
            }
        }
        return {
            checked: isChecked,
            indeterminate: isIndeterminate,
            disabled: isDisabled
        };
    }, [isRowSelectableProp, currentViewData, selectedRowIndexes, isRowSelectableEval]);

    const updateHeaderSelectionState: () => void = useCallback((): void => {
        if (headerUpdateTimeoutHandle.current) {
            window.clearTimeout(headerUpdateTimeoutHandle.current);
            headerUpdateTimeoutHandle.current = null;
        }
        if (headerUpdateRafHandle.current) {
            cancelAnimationFrame(headerUpdateRafHandle.current);
            headerUpdateRafHandle.current = null;
        }
        if (!isCheckBoxColumn || !gridRef?.current) { return; }
        const row: IRow<ColumnProps> = gridRef?.current?.getHeaderRowsObject?.()?.[0];
        if (!row) { return; }
        // debounce: prevent redundant updates on rapid row selection changes
        headerUpdateTimeoutHandle.current = window.setTimeout(() => {
            // batch DOM updates in a single paint frame
            headerUpdateRafHandle.current = requestAnimationFrame(() => {
                refreshCaptionStates();
                const { checked, indeterminate, disabled } = getHeaderCheckboxState();
                row?.setRowObject?.((prev: IRow<ColumnProps<T>>) =>
                    ({ ...prev, isSelected: checked, isIntermediateState: indeterminate, isDisabled: disabled }));
                window.clearTimeout(headerUpdateTimeoutHandle.current);
                headerUpdateTimeoutHandle.current = null;
                cancelAnimationFrame(headerUpdateRafHandle.current);
                headerUpdateRafHandle.current = null;
                isheaderClicked.current = false;
            });
        }, 10);
    }, [gridRef, currentViewData, totalRecordsCount, selectedRowIndexes, isRowSelectableProp, getHeaderCheckboxState]);

    // Clear selectability cache when the selectability function changes
    useEffect(() => {
        cachedSelectableRows.current.clear();
        cachedNonSelectableRows.current.clear();
    }, [isRowSelectableProp]);

    // Component-level cleanup on unmount
    useEffect(() => {
        return () => {
            if (headerUpdateTimeoutHandle.current) {
                window.clearTimeout(headerUpdateTimeoutHandle.current);
                headerUpdateTimeoutHandle.current = null;
            }
            if (headerUpdateRafHandle.current) {
                cancelAnimationFrame(headerUpdateRafHandle.current);
                headerUpdateRafHandle.current = null;
            }
            // Clean up selectability caches on unmount
            cachedSelectableRows.current.clear();
            cachedNonSelectableRows.current.clear();
            // Clear non-selectable row keys array on unmount
            currentViewNonSelectableRowKeys.current = [];
        };
    }, []);

    /**
     * Recalculate header checkbox state when visible columns change
     * This ensures the header checkbox state is updated after column chooser applies changes
     * Triggered when column visibility changes (e.g., from column chooser dialog)
     */
    useEffect(() => {
        if (isCheckBoxColumn && visibleColumns && !isInitialLoad) {
            // Debounce the header state update to avoid redundant calculations
            updateHeaderSelectionState();
        }
    }, [visibleColumns?.length, isCheckBoxColumn]);

    // Updates the array of non-selectable row keys from current view data
    useMemo(() => {
        const isInterMediateMode: boolean = gridRef.current?.selectionSettings.autoSelectMode === AutoSelectMode.Intermediate;
        const isFilterIntermediate: boolean = getFilteringState() && (isInterMediateMode || virtualSettings?.enableRow);

        if (isRowSelectableProp && currentViewData?.length && isFilterIntermediate) {
            const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
            // Loop through current view data and update the array with non-selectable row keys
            for (const rowData of currentViewData) {
                const rowKey: string = rowData?.[primaryKeys?.[0]];
                if (!rowKey) { continue; }

                const isSelectableParams: RowSelectableParams = isRowSelectableEval(rowData);
                if (!isSelectableParams.selectable) {
                    if (!currentViewNonSelectableRowKeys.current.includes(rowKey)) {
                        currentViewNonSelectableRowKeys.current.push(rowKey);
                    }
                } else {
                    const index: number = currentViewNonSelectableRowKeys.current.indexOf(rowKey);
                    if (index > -1) {
                        currentViewNonSelectableRowKeys.current.splice(index, 1);
                    }
                }
            }
        }
    }, [gridRef.current?.pageSettings?.pageSize, currentViewData, isRowSelectableProp]);

    const generateRowSelectArgs: (indexes?: number[], isDeselect?: boolean, shiftSelectableRowIndexes?: number[]) => RowSelectEvent<T> =
        useCallback((indexes?: number[], isDeselect?: boolean, shiftSelectableRowIndexes?: number[]): RowSelectEvent<T> => {
            const selectedData: T[] = [];
            const selectedRows: HTMLTableRowElement[] = [];
            selectedDataUpdate(selectedData, selectedRows, indexes);
            return {
                data: (gridRef?.current?.selectionSettings.mode === 'Single' ? selectedData[0] : selectedData),
                row: (gridRef?.current?.selectionSettings.mode === 'Single' ? selectedRows[0] : selectedRows),
                ...(gridRef?.current?.selectionSettings.mode === 'Single' ? (
                    isDeselect ? { deSelectedRowIndex: indexes[0] } : { selectedRowIndex: indexes[0] }
                ) : (isDeselect ? {
                    selectedRowIndexes: selectedRowIndexes.current,
                    deSelectedCurrentRowIndexes: indexes
                } : {
                    selectedRowIndexes: indexes,
                    ...(shiftSelectableRowIndexes ? {selectedCurrentRowIndexes: shiftSelectableRowIndexes} :
                        {selectedCurrentRowIndexes: [indexes[indexes.length - 1]]})
                })),
                event: activeEvent.current
            };
        }, [currentViewData]);

    const triggerRowSelect: (rowSelect: boolean, shiftSelectableRowIndexes?: number[], deselectedRowIndexes?: number[]) => void =
        useCallback((rowSelect: boolean, shiftSelectableRowIndexes?: number[], deselectedRowIndexes?: number[]): void => {
            if (rowSelect) {
                gridRef?.current?.onRowSelect?.(generateRowSelectArgs(selectedRowIndexes.current, !rowSelect, shiftSelectableRowIndexes));
            } else {
                gridRef?.current?.onRowDeselect?.(generateRowSelectArgs(deselectedRowIndexes, !rowSelect, shiftSelectableRowIndexes));
            }
        }, [currentViewData]);

    /**
     * Updates row selection state
     */
    const updateRowSelection: (selectedRow: HTMLTableRowElement, rowIndex: number) => void =
        useCallback((selectedRow: HTMLTableRowElement, rowIndex: number): void => {
            let rowData: T;
            // For remote data grids, retrieve rowData from row objects by matching rowIndex
            if (isRemoteDataGrid && isRowSelectableProp) {
                const rowsObject: IRow<ColumnProps<T>>[] = gridRef.current.getContentTableRowsObject?.();
                if (rowsObject && rowsObject.length > 0) {
                    const matchedRow: IRow<ColumnProps<T>> | undefined = rowsObject.find((row: IRow<ColumnProps<T>>) =>
                        row.rowIndex === rowIndex);
                    if (matchedRow && matchedRow.data) {
                        rowData = matchedRow.data as T;
                    }
                }
            }
            else {
                rowData = gridRef.current.currentViewData?.[rowIndex as number];
            }
            const rowSelectability: boolean = isRowSelectableProp ? isRowSelectableEval(rowData).selectable : true;
            if ((!selectedRow || !gridRef?.current) && (!virtualSettings.enableRow || scrollMode !== ScrollMode.Auto ||
                !currentViewData?.[rowIndex as number])) { return; }
            // Defensive guard: skip non-selectable rows
            if (isRowSelectableProp) {
                if (rowData && !rowSelectability) { return; }
            }
            if (!selectedRowIndexes.current?.includes(rowIndex)) {
                selectedRowIndexes?.current?.push(rowIndex);
            }
            if (selectedRow) {
                selectedRowsRef?.current?.push(selectedRow);
            }
            const rowObj: IRow<ColumnProps<T>> = getRowObjFromElement(selectedRow, gridRef, virtualSettings);
            if ((!rowObj || !Object.keys(rowObj).length) && (!virtualSettings.enableRow || scrollMode !== ScrollMode.Auto ||
                !currentViewData?.[rowIndex as number])) { return; }
            if (rowObj && Object.keys(rowObj).length) {
                updateRelatedRowObjectsSelection(rowObj, true);
            }
            if (shouldTrackPersistedRows()) {
                updatePersistCollection(rowObj?.data as T ?? currentViewData?.[rowIndex as number], rowSelectability);
            }
            updateHeaderSelectionState();

            // Dispatch custom event for toolbar refresh
            const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
            const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
                detail: { selectedRowIndexes: selectedRowIndexes?.current }
            });
            gridElement?.dispatchEvent?.(selectionEvent);
        }, [gridRef, currentViewData, updatePersistCollection, updateHeaderSelectionState, updateRelatedRowObjectsSelection,
            virtualSettings, scrollMode, isRowSelectableProp, isRowSelectableEval]);

    /**
     * Deselects the currently selected rows.
     *
     * @returns {void}
     */
    const clearSelection: () => void = useCallback((): void => {
        if (isRowSelected?.current && gridRef?.current) {
            const data: T[] = [];
            const row: Element[] = [];
            const rowIndexes: number[] = [];
            for (let i: number = 0, len: number = selectedRowIndexes?.current.length; i < len; i++) {
                const currentRow: Element = getContentRowElement(selectedRowIndexes?.current[i as number]);
                const rowObj: IRow<ColumnProps<T>> = getRowObjFromElement(currentRow, gridRef, virtualSettings) as IRow<ColumnProps<T>>;
                if (Object.keys(rowObj).length || (virtualSettings.enableRow && scrollMode === ScrollMode.Auto
                    && currentViewData?.[selectedRowIndexes?.current[i as number] as number])) {
                    data.push((rowObj?.data ?? currentViewData?.[selectedRowIndexes?.current[i as number] as number]) as T);
                    if (currentRow) {
                        row.push(currentRow);
                    }
                    rowIndexes.push(selectedRowIndexes?.current[parseInt(i.toString(), 10)]);
                    if (rowObj && Object.keys(rowObj).length) {
                        updateRelatedRowObjectsSelection(rowObj, false);
                    }
                    if (shouldTrackPersistedRows()) {
                        updatePersistCollection(
                            rowObj?.data as T ?? currentViewData?.[selectedRowIndexes?.current[i as number] as number],
                            false);
                    }
                }
            }
            const args: RowSelectingEvent<T> = {
                data: data,
                selectedRowIndexes: rowIndexes,
                isCtrlPressed: isMultiCtrlRequest?.current,
                isShiftPressed: isMultiShiftRequest?.current,
                row: row,
                event: activeEvent?.current,
                cancel: false
            };
            // Trigger the onRowDeselecting event
            if (gridRef?.current?.onRowDeselecting) {
                gridRef?.current?.onRowDeselecting(args);
                if (args.cancel) { return; } // If canceled, don't proceed with deselection
            }
            selectedRowIndexes.current = [];
            selectedRowsRef.current = [];
            isRowSelected.current = false;

            // Clear all persistent selection states
            isHeaderSelectAllMode.current = false;
            unselectedRowState.current.clear();
            selectedRowState.current.clear();
            persistSelectedData.current.clear();

            triggerRowSelect(false, undefined, rowIndexes);

            // Dispatch custom event for toolbar refresh after deselection
            const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
            const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
                detail: { selectedRowIndexes: [] }
            });
            gridElement?.dispatchEvent?.(selectionEvent);
            updateHeaderSelectionState();
        }
    }, [gridRef, virtualSettings, updatePersistCollection, triggerRowSelect, updateHeaderSelectionState, scrollMode,
        getContentRowElement]);

    /**
     * Deselects specific rows by their indexes.
     *
     * @param {number[]} indexes - Array of row indexes to deselect
     *
     * @returns {void}
     */
    const clearRowSelection: (indexes?: number[]) => void = useCallback((indexes?: number[]): void => {
        if (isRowSelected?.current && gridRef?.current) {
            const data: T[] = [];
            const deSelectedRows: HTMLTableRowElement[] = [];
            const rowIndexes: number[] = [];
            const deSelectIndex: number[] = indexes ? indexes : selectedRowIndexes?.current;
            for (const rowIndex of deSelectIndex) {
                if (rowIndex < 0) {
                    continue;
                }
                const selectedIndex: number = selectedRowIndexes?.current.indexOf(rowIndex);
                if (selectedIndex < 0) {
                    continue;
                }
                const currentRow: HTMLTableRowElement = getContentRowElement(rowIndex);
                const rowObj: IRow<ColumnProps<T>> =
                    getRowObjFromElement(currentRow ?? rowIndex, gridRef, virtualSettings) as IRow<ColumnProps<T>>;

                if (Object.keys(rowObj).length || (virtualSettings.enableRow && scrollMode === ScrollMode.Auto &&
                    currentViewData?.[rowIndex as number])) {
                    data.push((rowObj?.data ?? currentViewData?.[rowIndex as number]) as T);
                    if (currentRow) {
                        deSelectedRows.push(currentRow);
                    }
                    rowIndexes.push(selectedRowIndexes?.current[parseInt(selectedIndex.toString(), 10)]);
                    if (rowObj && Object.keys(rowObj).length) {
                        updateRelatedRowObjectsSelection(rowObj, false);
                    }
                    if (shouldTrackPersistedRows()) {
                        updatePersistCollection(rowObj.data as T ?? currentViewData?.[rowIndex as number], false);
                    }
                    updateHeaderSelectionState();
                }
            }
            if (rowIndexes.length) {
                const args: RowSelectingEvent<T> = {
                    data: data,
                    selectedRowIndexes: rowIndexes,
                    isCtrlPressed: isMultiCtrlRequest?.current,
                    isShiftPressed: isMultiShiftRequest?.current,
                    row: deSelectedRows,
                    event: activeEvent?.current,
                    cancel: false
                };
                if (gridRef?.current?.onRowDeselecting) {
                    gridRef?.current?.onRowDeselecting(args);
                    if (args.cancel) { return; }
                }
                const setIndexes: Set<number> = new Set(rowIndexes);
                const setRows: Set<HTMLTableRowElement> = new Set(deSelectedRows);
                selectedRowIndexes.current = indexes ? selectedRowIndexes.current.filter((rowIndex: number) =>
                    !setIndexes.has(rowIndex)) : [];
                selectedRowsRef.current = indexes ?
                    selectedRowsRef.current.filter((record: HTMLTableRowElement) => !setRows.has(record)) : [];
                isRowSelected.current = selectedRowIndexes.current.length > 0;
                triggerRowSelect(false, undefined, rowIndexes);
                const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
                const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
                    detail: { selectedRowIndexes: selectedRowIndexes?.current }
                });
                gridElement?.dispatchEvent?.(selectionEvent);
            }
        }
    }, [gridRef, triggerRowSelect, updateHeaderSelectionState, virtualSettings, scrollMode, getContentRowElement]);

    /**
     * Gets the index of the selected row
     */
    const getSelectedRowIndexes: () => number[] = useCallback((): number[] => {
        if (getGroupSelectMode() !== GroupSelectType.Self && selectedRowIndexes.current.some(isCaptionIndex)) {
            selectedRowIndexes.current = selectedRowIndexes.current.filter((index: number) => !isCaptionIndex(index));
        }
        return selectedRowIndexes?.current;
    }, [selectedRowIndexes?.current]);

    /**
     * Gets the selected row data
     */
    const getSelectedRecords: () => T[] | { isSelectAll: boolean; primaryKeys: string[] } | null =
        useCallback((): T[] | { isSelectAll: boolean; primaryKeys: string[] } | null => {
            if (isRemoteDataGrid) {
                const payload: payload = buildDeletepayload<T>(gridRef.current as GridRef<T>, 'all');
                return { isSelectAll: payload.isHeaderSelectAllMode, primaryKeys: payload.toggleKeys };
            }
            if (gridRef?.current?.selectionSettings?.persistSelection) {
                return getPersistSelectedData();
            }
            // Fallback to current page selected rows
            let selectedData: T[] = [];
            if (selectedRowIndexes.current.length && gridRef?.current) {
                const rowsObj: IRow<ColumnProps<T>>[] = gridRef?.current?.getContentTableRowsObject?.();
                selectedData = (virtualSettings.enableRow ? selectedRowIndexes.current?.map((selectedIndex: number) => {
                    return gridRef?.current?.cachedRowObjects.current?.get(selectedIndex)?.data ??
                    currentViewData?.[selectedIndex as number];
                }) : rowsObj.filter((row: IRow<ColumnProps<T>>) => row?.isSelected)
                    .map((m: IRow<ColumnProps<T>>) => m.data)) as T[];
            }
            return selectedData;
        }, [gridRef, dataModule]);

    /**
     * Gets the persistent selected data as an array of record objects
     */
    const getPersistSelectedData: () => T[] = useCallback((): T[] => {
        return Array.from(persistSelectedData.current.values());
    }, []);

    /**
     * Gets a collection of indexes between start and end
     *
     * @param {number} startIndex - The starting index
     * @param {number} [endIndex] - The ending index (optional)
     * @returns {number[]} Array of indexes
     */
    const getCollectionFromIndexes: (startIndex: number, endIndex?: number) => number[] =
        useCallback((startIndex: number, endIndex?: number): number[] => {
            const indexes: number[] = [];
            // eslint-disable-next-line prefer-const
            let { i, max }: { i: number, max: number } = (startIndex <= endIndex) ?
                { i: startIndex, max: endIndex } : { i: endIndex, max: startIndex };
            for (; i <= max; i++) {
                indexes.push(i);
            }
            if (startIndex > endIndex) {
                indexes.reverse();
            }
            return indexes;
        }, [gridRef, currentViewData]);

    const selectedDataUpdate: (selectedData?: Object[], selectedRows?: HTMLTableRowElement[], rowIndexes?: number[]) => void =
        useCallback((selectedData?: Object[], selectedRows?: HTMLTableRowElement[], rowIndexes?: number[]): void => {
            if (!gridRef?.current || !rowIndexes?.length) { return; }
            for (let i: number = 0, len: number = rowIndexes.length; i < len; i++) {
                const currentRow: HTMLTableRowElement = getContentRowElement(rowIndexes[i as number]);
                const rowObj: IRow<ColumnProps<T>> = virtualSettings.enableRow ?
                    gridRef?.current?.getContentTableCachedRowObjects?.()?.get(rowIndexes[i as number] +
                        (gridRef.current?.getPinnedTopTableRowsObject?.()?.length ?? 0)) :
                    getRowObjFromElement(currentRow, gridRef, virtualSettings) as IRow<ColumnProps<T>>;
                if (rowObj && rowObj.isDataRow) {
                    selectedData.push(rowObj.data);
                    selectedRows.push(currentRow);
                } else if ((!rowObj || !Object.keys(rowObj).length) && virtualSettings.enableRow && scrollMode === ScrollMode.Auto &&
                    currentViewData?.[rowIndexes[i as number] as number]) {
                    selectedData.push(currentViewData?.[rowIndexes[i as number] as number]);
                }
            }
        }, [gridRef, currentViewData, virtualSettings, getContentRowElement]);

    const updateRowProps: (startIndex: number) => void = useCallback((startIndex: number): void => {
        prevRowIndex.current = startIndex;
        isRowSelected.current = !!selectedRowIndexes?.current.length;
    }, [selectedRowIndexes?.current]);

    /**
     * Selects a collection of rows by index.
     * Non-selectable rows in `rowIndexes` are silently filtered out before selection.
     * Selection events fire only for rows that are actually selected.
     *
     * @param  {number[]} rowIndexes - Specifies an array of row indexes.
     * @returns {void}
     */
    const selectRows: (rowIndexes: number[]) => void = useCallback((rowIndexes: number[]): void => {
        if (getGroupSelectMode() !== GroupSelectType.Self && rowIndexes.some(isCaptionIndex)) {
            rowIndexes.filter(isCaptionIndex).forEach((index: number) => toggleCaptionSelection(index, true));
            rowIndexes = rowIndexes.filter((index: number) => !isCaptionIndex(index));
            if (!rowIndexes.length) { return; }
        }
        const { selectable: selectableRowIndex } = filterSelectableIndices([...rowIndexes]);
        const rowIndex: number = gridRef?.current.selectionSettings.mode !== 'Single' ? rowIndexes[0] : rowIndexes[rowIndexes.length - 1];
        if (selectedRowIndexes.current?.length === rowIndexes.length && selectedRowIndexes.current?.toString() === rowIndexes.toString()) {
            return;
        }
        const selectedRows: HTMLTableRowElement[] = [];
        const selectedData: T[] = [];
        selectedDataUpdate(selectedData, selectedRows, selectableRowIndex); // Use selectableRowIndex instead of rowIndexes
        const selectingArgs: RowSelectingEvent<T> = {
            cancel: false,
            selectedRowIndexes: selectableRowIndex, row: selectedRows, selectedRowIndex: rowIndex,
            event: activeEvent?.current,
            isCtrlPressed: isMultiCtrlRequest?.current,
            isShiftPressed: isMultiShiftRequest?.current, data: selectedData
        };
        if (gridRef?.current.onRowSelecting) {
            gridRef?.current.onRowSelecting(selectingArgs);
            if (selectingArgs.cancel) {
                return;
            } // If canceled, don't proceed with deselection
        }
        const clearSelectedRowIndexes: number[] = selectedRowIndexes.current.filter((index: number) => !selectableRowIndex.includes(index));
        if (clearSelectedRowIndexes.length) {
            clearRowSelection(clearSelectedRowIndexes);
        }
        const shiftSelectableRowIndex: number[] = [];
        if (gridRef?.current.selectionSettings.mode !== 'Single') {
            for (const rowIdx of selectableRowIndex) {
                if (!selectedRowIndexes.current.includes(rowIdx)) {
                    shiftSelectableRowIndex.push(rowIdx);
                    updateRowSelection(gridRef?.current.getContentRowByIndex(rowIdx), rowIdx);
                }
                updateRowProps(rowIndex);
            }
        }
        else {
            updateRowSelection(gridRef?.current.getContentRowByIndex(rowIndex), rowIndex);
            updateRowProps(rowIndex);
        }
        if (shiftSelectableRowIndex.length) {
            triggerRowSelect(true, shiftSelectableRowIndex);
        }

        // Update header state after programmatic selection
        updateHeaderSelectionState();

        // Dispatch custom event for toolbar refresh after multiple row selection
        const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
        const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
            detail: { selectedRowIndexes: selectedRowIndexes?.current }
        });
        gridElement?.dispatchEvent?.(selectionEvent);
    }, [gridRef, selectedDataUpdate, clearRowSelection, updateRowSelection, updateRowProps, triggerRowSelect, currentViewData,
        filterSelectableIndices, updateHeaderSelectionState]);


    /**
     * Selects a range of rows from start and end row indexes.
     * Non-selectable rows within the range are silently skipped.
     *
     * @param  {number} startIndex - Specifies the start row index.
     * @param  {number} endIndex - Specifies the end row index.
     * @returns {void}
     */
    const selectRowByRange: (startIndex: number, endIndex?: number) => void = useCallback((startIndex: number, endIndex?: number): void => {
        const indexes: number[] = getCollectionFromIndexes(startIndex, endIndex);
        selectRows(indexes);
    }, [getCollectionFromIndexes, selectRows]);

    /**
     * Adds multiple rows to the current selection
     *
     * @param {number[]} rowIndexes - Array of row indexes to select
     * @param {boolean} isVirtualHeaderSelectAll - DOM virtualization enabled Grid header select all action purpose
     * @returns {void}
     */
    const addRowsToSelection: (rowIndexes: number[], isVirtualHeaderSelectAll?: boolean) => void =
    useCallback((rowIndexes: number[], isVirtualHeaderSelectAll?: boolean): void => {
        if (!gridRef?.current || !rowIndexes?.length) { return; }
        // Guard: filter non-selectable rows before any selection processing
        const { selectable: selectableRowIndexes } = filterSelectableIndices(rowIndexes);
        if (!selectableRowIndexes?.length) { return; }
        const indexes: number[] = getSelectedRowIndexes().concat(selectableRowIndexes);
        const selectedRow: HTMLTableRowElement = gridRef?.current?.selectionSettings?.mode !== 'Single' ?
            gridRef?.current?.getContentRowByIndex?.(selectableRowIndexes[0]) :
            gridRef?.current?.getContentRowByIndex?.(selectableRowIndexes[selectableRowIndexes.length - 1]);
        if (!selectedRow && (!virtualSettings.enableRow || scrollMode !== ScrollMode.Auto ||
            !currentViewData?.[selectableRowIndexes[0] as number])) { return; }
        const selectedRows: HTMLTableRowElement[] = [];
        const selectedData: T[] = [];
        if (isMultiCtrlRequest?.current) {
            selectedDataUpdate(selectedData, selectedRows, selectableRowIndexes);
        }
        // Process each row index for multi-selection
        for (const rowIndex of selectableRowIndexes) {
            const rowObj: IRow<ColumnProps<T>> = getRowObjFromElement(rowIndex, gridRef, virtualSettings) as IRow<ColumnProps<T>>;
            let isUnSelected: boolean;
            if (gridRef.current?.selectionSettings?.persistSelection) {
                const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
                isUnSelected = selectedRowState.current.has(rowObj.data?.[primaryKeys[0]] ??
                    rowObj.data?.['flattedKey'] ??
                    currentViewData?.[rowIndexes[rowIndex as number] as number]?.[primaryKeys[0]] ??
                    currentViewData?.[rowIndexes[rowIndex as number] as number]?.['flattedKey']);
            } else {
                isUnSelected = !!(getRowObjFromElement(rowIndex, gridRef, virtualSettings)?.isSelected);
            }
            if (isUnSelected && (gridRef.current?.selectionSettings?.enableToggle || isMultiCtrlRequest?.current)) {
                const rowDeselectingArgs: RowSelectingEvent<T> = {
                    data: rowObj.data as T,
                    isCtrlPressed: isMultiCtrlRequest?.current,
                    isShiftPressed: isMultiShiftRequest?.current,
                    selectedRowIndex: rowIndex,
                    row: selectedRow,
                    event: activeEvent?.current,
                    cancel: false
                };
                // Trigger the onRowDeselecting event
                if (gridRef?.current.onRowDeselecting) {
                    gridRef?.current.onRowDeselecting(rowDeselectingArgs);
                    if (rowDeselectingArgs.cancel) { return; }
                }
                // Remove selection from current page refs
                const idxInPage: number = selectedRowIndexes?.current.indexOf(rowIndex);
                if (idxInPage > -1) { selectedRowIndexes?.current.splice(idxInPage, 1); }
                const idxRowEl: number = selectedRowsRef?.current.indexOf(selectedRow);
                if (idxRowEl > -1) { selectedRowsRef?.current.splice(idxRowEl, 1); }
                if (rowObj && Object.keys(rowObj).length) {
                    updateRelatedRowObjectsSelection(rowObj, false);
                }
                if (shouldTrackPersistedRows()) {
                    updatePersistCollection(rowObj.data as T ?? currentViewData?.[rowIndexes[rowIndex as number] as number], false);
                }
                updateHeaderSelectionState();
                // Trigger the onRowDeselect event
                triggerRowSelect(false, undefined, [rowIndex]);

                // Dispatch custom event for toolbar refresh after row deselection
                const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
                const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
                    detail: { selectedRowIndexes: selectedRowIndexes?.current }
                });
                gridElement?.dispatchEvent?.(selectionEvent);
            } else if (!isUnSelected) {
                // Create arguments for the selecting event
                const rowSelectArgs: RowSelectingEvent<T> = {
                    data: selectedData.length ? selectedData : rowObj.data as T,
                    selectedRowIndex: rowIndex,
                    isCtrlPressed: isMultiCtrlRequest?.current,
                    isShiftPressed: isMultiShiftRequest?.current,
                    row: selectedRows.length ? selectedRows : selectedRow,
                    event: activeEvent?.current,
                    selectedRowIndexes: indexes,
                    cancel: false
                };
                // Trigger the onRowSelecting event
                if (gridRef?.current.onRowSelecting) {
                    gridRef?.current.onRowSelecting(rowSelectArgs);
                    if (rowSelectArgs.cancel) { return; }
                }
                if (gridRef?.current.selectionSettings.mode === 'Single') {
                    clearSelection();
                }
                updateRowSelection(isVirtualHeaderSelectAll ? rowObj?.element : selectedRow, rowIndex);
                // Trigger the onRowSelect event
                triggerRowSelect(true);
                updateRowProps(rowIndex);
            }
        }
    }, [gridRef, getSelectedRowIndexes, selectedDataUpdate, clearSelection, currentViewData, virtualSettings,
        updateRowSelection, updatePersistCollection, triggerRowSelect, updateRowProps, updateHeaderSelectionState,
        filterSelectableIndices]);

    /**
     * Selects a row by the given index.
     * Non-selectable rows are silently ignored; no error is thrown and no events fire.
     *
     * @param  {number} rowIndex - Defines the row index.
     * @param  {boolean} isToggle - If set to true, then it toggles the selection.
     * @returns {void}
     */
    const selectRow: (rowIndex: number, isToggle?: boolean) => void = useCallback((rowIndex: number, isToggle?: boolean): void => {
        if (!gridRef?.current || rowIndex < 0 || !gridRef?.current?.selectionSettings?.enabled) { return; }
        if (isCaptionIndex(rowIndex)) {
            toggleCaptionSelection(rowIndex, true);
            return;
        }
        const clickedTarget: Element = activeEvent.current?.target as Element;
        const isPinnedRowClick: boolean = !!clickedTarget?.closest?.('.sf-pinned-rows-top-container') ||
            !!clickedTarget?.closest?.('.sf-pinned-rows-bottom-container');
        const selectedRow: HTMLTableRowElement = clickedTarget?.closest?.('.sf-pinned-rows-top-container') ?
            gridRef?.current?.pinnedTopTableRef?.getRowByIndex?.(rowIndex) :
            clickedTarget?.closest?.('.sf-pinned-rows-bottom-container') ?
                gridRef?.current?.pinnedBottomTableRef?.getRowByIndex?.(rowIndex) :
                gridRef?.current?.getContentRowByIndex?.(rowIndex);
        const selectedRowObject: IRow<ColumnProps<T>> = getRowObjFromElement(selectedRow, gridRef, virtualSettings);
        const primaryKey: string = gridRef?.current?.getPrimaryKeyFieldNames?.()?.[0];
        const topPinnedRowCount: number = gridRef?.current?.getPinnedTopTableRowsObject?.()?.length || 0;
        const contentRowIndex: number = isPinnedRowClick ?
            gridRef?.current?.getContentTableRowsObject?.()?.find((row: IRow<ColumnProps<T>>) =>
                primaryKey ? row.data?.[primaryKey as string] === selectedRowObject.data?.[primaryKey as string] :
                    row.data === selectedRowObject.data)?.rowIndex ?? rowIndex + topPinnedRowCount : rowIndex;
        const selectionRowIndex: number = contentRowIndex - topPinnedRowCount;
        const selectData: T = (getRowObjFromElement(rowIndex, gridRef, virtualSettings) as IRow<ColumnProps<T>>)?.data as T;
        let data: Object = isPinnedRowClick ? selectData : gridRef?.current?.currentViewData?.[parseInt(rowIndex.toString(), 10) -
            (gridRef.current?.getPinnedTopTableRowsObject?.()?.length || 0)];
        const isRemoteData: boolean = (gridRef?.current?.getDataModule() as UseDataResult)?.isRemote() ||
            'result' in gridRef.current?.dataSource;
        if (isRemoteData && virtualSettings.enableRow) {
            data = gridRef.current?.cachedRowObjects.current.get(rowIndex)?.data;
        }
        if (gridRef?.current?.selectionSettings?.type !== 'Row' || !selectedRow || !data) {
            return;
        }
        // Guard: skip non-selectable rows silently
        if (isRowSelectableProp) {
            const idx: number = parseInt(selectionRowIndex.toString(), 10);
            // eslint-disable-next-line security/detect-object-injection
            const rowData: T = (gridRef?.current?.currentViewData?.[idx] ?? currentViewData?.[idx]) as T;
            if (rowData && !isRowSelectableEval(rowData).selectable) { return; }
        }
        if ((!isToggle && gridRef?.current?.selectionSettings?.enableToggle) || !selectedRowIndexes?.current.length) {
            isToggle = false;
        }
        else {
            const rowObj: IRow<ColumnProps<T>> = getRowObjFromElement(rowIndex, gridRef, virtualSettings) as IRow<ColumnProps<T>>;
            const isRowPinnedAndSelected: boolean = !!rowObj?.isPinned && rowObj?.isSelected;
            const isSingleMode: boolean = gridRef?.current?.selectionSettings?.mode === 'Single';
            const isMultipleSingleSelection: boolean = (selectedRowIndexes?.current.length === 1 || isRowPinnedAndSelected) &&
                gridRef?.current?.selectionSettings?.mode === 'Multiple';
            if (isSingleMode || isMultipleSingleSelection) {
                if (isRowPinningEnabled(gridRef?.current?.pinningSettings) &&
                    isRowPinnedAndSelected) {
                    isToggle = selectedRowIndexes.current.includes(selectionRowIndex);
                } else {
                    selectedRowIndexes?.current.forEach((index: number) => {
                        isToggle = index === selectionRowIndex ? true : false;
                    });
                }
                if (!gridRef?.current?.selectionSettings?.enableToggle && !isMultiCtrlRequest.current && isToggle) {
                    return;
                }
            } else {
                isToggle = false;
            }
        }
        if (!isToggle) {
            if (selectedRowIndexes.current.indexOf(selectionRowIndex) === -1) {
                const args: RowSelectingEvent<T> = {
                    data: selectData,
                    selectedRowIndex: selectionRowIndex,
                    isCtrlPressed: isMultiCtrlRequest?.current,
                    isShiftPressed: isMultiShiftRequest?.current,
                    row: selectedRow,
                    event: activeEvent?.current,
                    cancel: false
                };
                if (gridRef?.current.onRowSelecting) {
                    gridRef?.current.onRowSelecting(args);
                    if (args.cancel) { return; }
                }
                if ((selectedRowIndexes?.current.length || (gridRef?.current?.selectionSettings?.persistSelection &&
                    getPersistSelectedData?.()?.length)) && !gridRef?.current?.selectionSettings?.checkboxOnly &&
                    (gridRef?.current?.selectionSettings?.mode === 'Single' || !isMultiCtrlRequest.current)) {
                    clearSelection();
                }
                updateRowSelection(selectedRow, selectionRowIndex);
                triggerRowSelect(true);

                // Dispatch custom event for toolbar refresh after single row selection
                const gridElement: HTMLDivElement | null | undefined = gridRef?.current?.element;
                const selectionEvent: CustomEvent = new CustomEvent('selectionChanged', {
                    detail: { selectedRowIndexes: selectedRowIndexes?.current }
                });
                gridElement?.dispatchEvent?.(selectionEvent);
            } else {
                const clearSelectedRowIndexes: number[] = selectedRowIndexes.current
                    .filter((index: number) => selectionRowIndex !== index);
                if (clearSelectedRowIndexes.length) {
                    clearRowSelection(clearSelectedRowIndexes);
                }
            }
        } else {
            const isRowSelected: boolean = selectedRow.getAttribute('aria-selected') === 'true';
            if (isRowSelected) {
                clearSelection();
            } else {
                updateRowSelection(selectedRow, selectionRowIndex);
            }
        }
        updateRowProps(selectionRowIndex);
        // Ensure header state is updated after programmatic selection
        updateHeaderSelectionState();
    }, [gridRef, clearSelection, clearRowSelection, updateRowSelection, virtualSettings,
        triggerRowSelect, updateRowProps, isRowSelectableProp, currentViewData, isRowSelectableEval, updateHeaderSelectionState]);

    const rowCellSelectionHandler: (rowIndex: number) => void = useCallback((rowIndex: number): void => {
        if (!gridRef?.current) { return; }
        if (isCaptionIndex(rowIndex)) {
            // A caption row click behaves like its checkbox; the checkbox handles its own change event.
            if (!(activeEvent.current?.target as Element)?.closest?.('.sf-checkbox-wrapper')) {
                const groupData: GroupedData<T> = gridRef.current.currentViewData?.[rowIndex as number] as GroupedData<T>;
                toggleCaptionSelection(rowIndex, !getCaptionCheckboxState(groupData).checked);
            }
            return;
        }
        if ((!isMultiCtrlRequest?.current && !isMultiShiftRequest?.current && !isCheckBoxColumn) ||
            gridRef?.current?.selectionSettings?.mode === 'Single') {
            selectRow(rowIndex, gridRef?.current?.selectionSettings?.enableToggle || isMultiCtrlRequest.current);
        } else if (isMultiShiftRequest?.current) {
            if (!closest((activeEvent.current?.target as Element), '.sf-grid-content-row .sf-cell').classList.contains('sf-chkbox')) {
                selectRowByRange(isNullOrUndefined(prevRowIndex?.current) ? rowIndex : prevRowIndex?.current, rowIndex);
            } else {
                addRowsToSelection([rowIndex]);
            }
        } else {
            addRowsToSelection([rowIndex]);
        }
    }, [gridRef, selectRow, addRowsToSelection, selectRowByRange]);

    /**
     * Handle grid-level click event
     *
     * @returns {void}
     */
    const handleGridClick: (event: React.MouseEvent) => void = useCallback((event: React.MouseEvent): void => {
        if (!gridRef?.current) { return; }
        activeEvent.current = event;
        isMultiShiftRequest.current = event.shiftKey;
        isMultiCtrlRequest.current = event.ctrlKey;
        const target: Element = !(activeEvent.current?.target as Element)?.classList?.contains('sf-cell') ?
            (activeEvent.current?.target as Element)?.closest('.sf-grid-content-row .sf-cell') : (activeEvent.current?.target as Element);
        if (gridRef?.current?.selectionSettings?.enabled && target && target.parentElement?.classList?.contains('sf-grid-content-row')) {
            const rowIndex: number = parseInt(target.parentElement.getAttribute('aria-rowindex'), 10) - 1;
            rowCellSelectionHandler(rowIndex);
        }
        isMultiCtrlRequest.current = false;
        isMultiShiftRequest.current = false;
        activeEvent.current = null;
    }, [gridRef, rowCellSelectionHandler]);

    const shiftDownUpKey: (rowIndex?: number) => void = (rowIndex?: number): void => {
        // Prevent unwanted multi-selection in Single mode
        if (gridRef?.current?.selectionSettings?.mode === SelectionMode.Single) {
            selectRow(rowIndex);
        } else {
            selectRowByRange(prevRowIndex.current, rowIndex);
        }
    };

    const ctrlPlusA: () => void = (): void => {
        if (gridRef?.current?.selectionSettings?.mode === 'Multiple' && gridRef?.current.selectionSettings.type === 'Row') {
            const rowObj: IRow<ColumnProps<T>>[] = gridRef?.current?.getContentTableRowsObject();
            selectRowByRange(virtualSettings.enableRow ? gridRef.current?.cachedRowObjects.current?.get(0)?.rowIndex : rowObj[0].rowIndex,
                             virtualSettings.enableRow ? (currentViewData.length - 1) : rowObj[rowObj.length - 1].rowIndex);
        }
    };

    const onCellFocus: (e: CellFocusEvent) => void = (e: CellFocusEvent): void => {
        activeEvent.current = e.event;
        const isHeader: boolean = (e.container as {isHeader?: boolean}).isHeader;
        const isHeaderCheckBox: boolean = e.element?.querySelector('.sf-grid-checkselectall') !== null;
        const headerAction: boolean = isHeader && e.byKey && !isHeaderCheckBox;
        if (!e.byKey || !gridRef?.current?.selectionSettings.enabled) {
            return;
        }
        isMultiShiftRequest.current = e.byKey && e.event.shiftKey;
        isMultiCtrlRequest.current = e.byKey && e.event.ctrlKey;
        const action: string = gridRef.current.focusModule.getNavigationDirection(e.keyArgs as KeyboardEvent);
        if (headerAction || ((action === 'shiftEnter' || action === 'enter') && e.rowIndex === prevRowIndex.current)) {
            return;
        }
        switch (action) {
        case 'space':
            if (gridRef?.current?.selectionSettings.mode === 'Multiple' && isMultiShiftRequest.current) {
                selectRowByRange(isNullOrUndefined(prevRowIndex?.current) ? e.rowIndex : prevRowIndex?.current, e.rowIndex);
            } else if (gridRef?.current?.selectionSettings.mode === 'Multiple'
                && isMultiCtrlRequest?.current
                && selectedRowIndexes.current.indexOf(e.rowIndex) > -1) {
                clearRowSelection([e.rowIndex]);
            } else if (isHeaderCheckBox) {
                headerCheckBoxOnChange();
            } else if (gridRef?.current?.selectionSettings.persistSelection) {
                addRowsToSelection([e.rowIndex]);
            } else {
                selectRow(e.rowIndex, true);
            }
            break;
        case 'shiftDown':
        case 'shiftUp':
            shiftDownUpKey(e.rowIndex);
            break;
        case 'escape':
            clearSelection();
            break;
        case 'ctrlPlusA':
            ctrlPlusA();
            break;
        }
        isMultiCtrlRequest.current = false;
        isMultiShiftRequest.current = false;
        activeEvent.current = null;
    };

    // Extracted helper to decide header checkbox select-all action
    const shouldHeaderSelectAll: (row?: IRow<ColumnProps>, event?: CheckboxChangeEvent,
        isRemoteData?: boolean) => boolean =
        useCallback((row?: IRow<ColumnProps>, event?: CheckboxChangeEvent,
                     isRemoteData?: boolean): boolean => {
            const isPersistSelection: boolean = gridRef.current?.selectionSettings.persistSelection;
            const selectedRecords: T[] = isPersistSelection ? getPersistSelectedData()
                : getSelectedRecords() as T[];
            let selectedRecordsCount: number = getSelectedRowIndexes().length;
            const autoSelectMode: boolean = gridRef.current?.selectionSettings.autoSelectMode
                === AutoSelectMode.Default;
            const currentViewNonSelectableCount: number = isRowSelectableProp
                ? currentViewNonSelectableRows.size : 0;
            const totalCount: number = groupModule?.groupSettings?.enabled && groupModule?.groupSettings?.columns?.length ?
                expandedGroupCountRef?.current ?? 0 :
                totalRecordsCount !== 0 ? totalRecordsCount : (gridRef?.current?.pageSettings?.totalRecordsCount ?? 0);
            let totalNonSelectableCount: number = isRowSelectableProp ? nonSelectableRows.size : 0;
            const isSpaceKeyWithAllSelected: boolean = activeEvent?.current && (activeEvent.current as KeyboardEvent)?.code === 'Space'
                && unselectedRowState.current?.size === 0 && selectedRowIndexes.current?.length > 0;
            const areAllSelectedByIndexes: boolean = gridRef.current?.pageSettings?.enabled
                ? selectedRowIndexes.current?.length + currentViewNonSelectableCount === currentViewData.length
                : selectedRowIndexes.current?.length + totalNonSelectableCount === currentViewData.length || isSpaceKeyWithAllSelected;
            if (getFilteringState()) {
                const filteredRecords: T[] = (gridRef.current?.getData?.(true, false, selectedRecords) as T[]);
                selectedRecordsCount = filteredRecords.length;
                totalNonSelectableCount = isRowSelectableProp
                    ? ((!autoSelectMode && gridRef.current?.pageSettings?.enabled) || virtualSettings?.enableRow
                        ? currentViewNonSelectableRowKeys.current.length
                        : totalCount - selectedRecordsCount)
                    : 0;
            }
            const isLocalData: () => boolean = () => {
                if (autoSelectMode) {
                    // Local data: always two-state (checked/unchecked)
                    if (event?.value) {
                        return event.value;
                    } else {
                        if (getFilteringState() && !gridRef.current?.pageSettings?.enabled) {
                            const recordsCountSum: number = selectedRecordsCount + totalNonSelectableCount;
                            const allGroupRecordsSelected: boolean = recordsCountSum === totalRecordsCount;
                            const allGroupExpandedSelected: boolean = recordsCountSum === expandedGroupCountRef.current;
                            return !(allGroupRecordsSelected || allGroupExpandedSelected);
                        } else if (gridRef.current?.pageSettings?.enabled) {
                            return !(selectedRowIndexes.current.length + currentViewNonSelectableCount === currentViewData.length);
                        }
                        const isPersistCondition: boolean = selectedRecordsCount + totalNonSelectableCount === totalRecordsCount ||
                            selectedRecordsCount + totalNonSelectableCount === expandedGroupCountRef.current;
                        return isPersistSelection ? !isPersistCondition :
                            !(selectedRecordsCount === currentViewData.length);
                    }
                } else {
                    // Local data with tri-state: legacy three-state behavior
                    if (!!event && !event?.value) {
                        return event?.value;
                    } else {
                        return !areAllSelectedByIndexes;
                    }
                }
            };

            const isRemoteDataFn: () => boolean = () => {
                if (autoSelectMode) {
                    // Remote data with dual-state: two-state behavior (checked/unchecked)
                    if (event?.value !== undefined) {
                        return event.value;
                    } else {
                        return !areAllSelectedByIndexes;
                    }
                } else {
                    // Remote data with tri-state: legacy three-state behavior
                    if (!!event && !event?.value) {
                        return event?.value;
                    } else {
                        return !areAllSelectedByIndexes;
                    }
                }
            };

            // Hierarchical group selection: the explicit checkbox value decides (captions are not selected indexes).
            if (getGroupSelectMode() !== GroupSelectType.Self && typeof event?.value === 'boolean') {
                return event.value;
            }
            return (
                (!row?.isSelected && !row?.isIntermediateState && !!event) || (isRemoteData ? isRemoteDataFn() : isLocalData())
            );
        }, [gridRef?.current, totalRecordsCount, currentViewData, selectedRowIndexes]);

    useMemo(() => {
        if (isHeaderSelectAllMode.current && gridRef.current?.selectionSettings.persistSelection
            && !isRemoteDataGrid) {
            const allLocal: T[] = currentViewData;
            for (let index: number = 0; index < allLocal.length; index++) {
                // Filter: only select selectable rows
                const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
                const rowKey: string = allLocal[parseInt(index.toString(), 10)]?.[primaryKeys[0]] ??
                    allLocal[parseInt(index.toString(), 10)]?.['flattedKey'];
                const isSelectable: boolean = isRowSelectableProp
                    ? selectableRows.get(rowKey)?.selectable ?? false : true;
                if (virtualSettings?.enableRow && index < currentViewData.length
                    && currentViewData.length > gridRef.current?.getContentTableRowsObject?.()?.length
                    && !unselectedRowState.current.has(rowKey)) {
                    if (isSelectable) { selectedRowIndexes.current.push(index); }
                    if (gridRef.current?.selectionSettings.persistSelection) {
                        updatePersistCollection(allLocal[index as number] as T, isSelectable);
                    }
                }
            }
        }
    }, [currentViewData]);

    const headerCheckBoxOnChange: (row?: IRow<ColumnProps>, event?: CheckboxChangeEvent) => void =
        useCallback(async (row?: IRow<ColumnProps>, event?: CheckboxChangeEvent) => {
            if (totalRecordsCount <= 0 && currentViewData?.length <= 0 && !gridRef.current) { return; }
            const autoSelectMode: string = gridRef.current?.selectionSettings.autoSelectMode ?? AutoSelectMode.Default;
            const isRemoteData: boolean = (gridRef?.current?.getDataModule() as UseDataResult)?.isRemote() ||
                'result' in gridRef.current?.dataSource;
            // Compute row indexes only once
            const gridRowObjects: IRow<ColumnProps<T>>[] = gridRef.current?.getContentTableRowsObject?.() ?? [];
            const currentViewRowIndexes: number[] =
                gridRowObjects.reduce<number[]>((acc: number[], rowObject: IRow<ColumnProps<T>>) => {
                    if (!rowObject.isSelected) { acc.push(rowObject.rowIndex); }
                    return acc;
                }, []) ?? [];
            let notSelectedRowIndexes: number[] = [];
            let nonSelectableRowIndexes: number[] = [];
            isheaderClicked.current = event?.value;
            if (isRowSelectableProp) {
                // To check the selectability of the rows when partial selection is enabled.
                const result: { selectable: number[]; nonSelectable: number[]; } = filterSelectableIndices(currentViewRowIndexes);
                notSelectedRowIndexes = result.selectable;
                nonSelectableRowIndexes = result.nonSelectable;
            } else {
                notSelectedRowIndexes = nonSelectableRowIndexes = currentViewRowIndexes;
            }
            const selectCurrentPage: () => void = () => {
                if (isRemoteDataGrid) {
                    selectRowByRange?.(gridRowObjects[0]?.rowIndex, gridRowObjects?.[gridRowObjects.length - 1]?.rowIndex);
                }
                else {
                    selectRowByRange?.(0, currentViewData?.length - 1);
                }
            };
            if (shouldHeaderSelectAll(row, event, isRemoteData)) {
                // SELECT ALL action based on AutoSelectMode
                if (gridRef.current?.selectionSettings.persistSelection) {
                    isHeaderSelectAllMode.current = true;
                }
                switch (autoSelectMode) {
                case AutoSelectMode.Default:
                    if (!isRemoteData) {
                        // Local data Default mode: select all local records
                        let allLocal: (T | GroupedData<T>)[] = (await (
                            gridRef.current?.getData?.(true) as unknown as Promise<T[]>
                        ));
                        type LocalDataChildInfo = {
                            count: number;
                            currentViewData: (GroupedData<T> | T)[];
                            expandedGroups: string[];
                            collapsedGroups: string[];
                        };
                        const childInfo: LocalDataChildInfo = getGroupLayoutFlattedData(
                            allLocal as GroupedData<T>[],
                            (event: ShouldExpandGroupEvent) => {
                                return groupModule?.expandedGroups.has(event.groupKey as string)
                                    && !groupModule?.collapsedGroups.has(event.groupKey as string);
                            },
                            gridRef.current?.groupSettings?.groupSummaryPosition,
                            groupCaptionAggregateType,
                            gridRef.current?.groupSettings,
                            groupModule?.collapsedGroups
                        );
                        // const before: (GroupedData<T> | T)[] = currentViewData.slice(0, row.ariaRowIndex + 1);
                        // const after: (GroupedData<T> | T)[] = currentViewData.slice(row.ariaRowIndex + 1);
                        // setCurrentViewData?.([...before, ...childInfo.currentViewData as GroupedData<T>[], ...after] as GroupedData<T>[]);
                        allLocal = childInfo.currentViewData;
                        if (gridRef.current?.selectionSettings.persistSelection || virtualSettings?.enableRow) {
                            if (virtualSettings?.enableRow) {
                                selectedRowIndexes.current.length = 0;
                            }
                            for (let index: number = 0; index < allLocal.length; index++) {
                                // Filter: only select selectable rows
                                const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
                                const rowKey: string = allLocal[parseInt(index.toString(), 10)]?.[primaryKeys[0]];
                                const isSelectable: boolean = isRowSelectableProp
                                    ? selectableRows.get(rowKey)?.selectable ?? false : true;
                                const isDisableRowPresent: boolean = isRowSelectableProp
                                    ? !nonSelectableRowIndexes.includes(index) : true;
                                if (virtualSettings?.enableRow && !notSelectedRowIndexes.includes(index)
                                    && isDisableRowPresent && index < currentViewData.length
                                    && currentViewData.length > gridRef.current?.getContentTableRowsObject?.()?.length) {
                                    if (isSelectable) { selectedRowIndexes.current.push(index); }
                                    if (gridRef.current?.selectionSettings.persistSelection) {
                                        updatePersistCollection(allLocal[index as number] as T, isSelectable);
                                    }
                                } else if (virtualSettings.enableRow && currentViewData.length
                                    <= gridRef.current?.getContentTableRowsObject?.()?.length
                                    && gridRef.current?.selectionSettings.persistSelection) {
                                    updatePersistCollection(allLocal[index as number] as T, isSelectable);
                                } else if (!virtualSettings?.enableRow) {
                                    updatePersistCollection(allLocal[index as number] as T, isSelectable);
                                }
                            }
                        }
                        const isAllVirtualRowSelected: boolean = virtualSettings?.enableRow
                            && !notSelectedRowIndexes.length;
                        if (isAllVirtualRowSelected) {
                            updateHeaderSelectionState();
                        } else if (virtualSettings?.enableRow
                            && currentViewData.length > gridRef.current?.getContentTableRowsObject?.()?.length) {
                            addRowsToSelection(notSelectedRowIndexes, true);
                        } else {
                            selectCurrentPage();
                        }
                    } else {
                        // Remote data Default mode: activate select-all meta
                        unselectedRowState.current.clear();
                        selectCurrentPage();
                    }
                    break;
                case AutoSelectMode.Intermediate:
                    // Intermediate mode: select current page only
                    unselectedRowState.current.clear();
                    selectCurrentPage();
                    break;
                }
            } else {
                isHeaderSelectAllMode.current = false;
                unselectedRowState.current.clear();
                selectedRowState.current.clear();
                persistSelectedData.current.clear();
                clearSelection?.();
                refreshCaptionStates();
            }
        }, [currentViewData, totalRecordsCount, gridRef.current, shouldHeaderSelectAll, filterSelectableIndices]);


    // ---- Hierarchical group selection (caption checkbox cascade) ----
    const isCaptionIndex: (rowIndex: number) => boolean = (rowIndex: number): boolean => {
        const item: GroupedData<T> = gridRef?.current?.currentViewData?.slice(rowIndex, rowIndex + 1)[0] as GroupedData<T>;
        return !!item && Array.isArray(item.items) && !isNullOrUndefined(item.key) && getGroupSelectMode() !== GroupSelectType.Self;
    };

    const getGroupSelectMode: () => GroupSelectType = (): GroupSelectType => {
        const settings: GridRef<T>['selectionSettings'] = gridRef?.current?.selectionSettings;
        const mode: string = settings?.groupSelects as string;
        if (!settings?.enabled || settings?.mode === 'Single' || !gridRef?.current?.groupSettings?.enabled ||
            !gridRef?.current?.groupSettings?.columns?.length) {
            return GroupSelectType.Self;
        }
        return mode === GroupSelectType.Descendants || mode === GroupSelectType.FilteredDescendants ?
            mode as GroupSelectType : GroupSelectType.Self;
    };

    // Row selection is mirrored into the persisted map when persistSelection is on or a group cascade is active.
    const shouldTrackPersistedRows: () => boolean = (): boolean =>
        Boolean(gridRef.current?.selectionSettings?.persistSelection) || getGroupSelectMode() !== GroupSelectType.Self;

    const collectLeafRecords: (items: (GroupedData<T> | T)[], result: T[]) => T[] =
        (items: (GroupedData<T> | T)[], result: T[]): T[] => {
            for (const item of items ?? []) {
                const nested: (GroupedData<T> | T)[] = (item as GroupedData<T>)?.items;
                if (nested && Array.isArray(nested) && !isNullOrUndefined((item as GroupedData<T>).key)) {
                    collectLeafRecords(nested, result);
                } else {
                    result.push(item as T);
                }
            }
            return result;
        };

    // Resolves the data records under a caption row for the active group selection mode.
    // `Self` yields no records, `FilteredDescendants` uses the grouped (filtered) subtree and
    // `Descendants` additionally includes records hidden by filtering when the data source is local.
    const resolveGroupDescendants: (groupData: GroupedData<T>, mode?: GroupSelectType) => T[] =
        (groupData: GroupedData<T>, mode: GroupSelectType = getGroupSelectMode()): T[] => {
            if (!groupData || mode === GroupSelectType.Self) { return []; }
            const filtered: T[] = collectLeafRecords(groupData.items, []);
            const rawSource: unknown = gridRef?.current?.dataSource;
            const manager: DataManager['dataSource'] = (rawSource as DataManager)?.dataSource;
            const isRemote: boolean = !Array.isArray(rawSource) && !!manager?.url;
            const source: unknown = Array.isArray(rawSource) ? rawSource : (isRemote ? undefined : manager?.json);
            // Remote data: only loaded rows are known, so Descendants resolves the group's loaded records.
            if (mode === GroupSelectType.FilteredDescendants || !Array.isArray(source) || !groupData.flattedKey) {
                return filtered;
            }
            const columns: string[] = gridRef.current.groupSettings.columns.slice(0, groupData.flattedLevel ?? 1);
            const sample: T = filtered[0];
            if (!sample) { return filtered; }
            // Match on the group's own column values, which avoids rebuilding the formatted group key.
            const matched: T[] = (source as T[]).filter((record: T): boolean =>
                columns.every((column: string) => Reflect.get(record ?? {}, column) === Reflect.get(sample ?? {}, column)));
            return matched.length ? matched : filtered;
        };

    const getRecordKey: (record: T) => string = (record: T): string =>
        Reflect.get(record ?? {}, gridRef?.current?.getPrimaryKeyFieldNames?.()?.[0]);

    const getSelectableDescendants: (groupData: GroupedData<T>, mode?: GroupSelectType) => T[] =
        (groupData: GroupedData<T>, mode?: GroupSelectType): T[] =>
            resolveGroupDescendants(groupData, mode).filter((record: T): boolean =>
                !isNullOrUndefined(getRecordKey(record)) && (!isRowSelectableProp || isRowSelectableEval(record).selectable));

    // Computes the tri-state of a caption checkbox from the selection state of its selectable descendants.
    const getCaptionCheckboxState: (groupData: GroupedData<T>) => { checked: boolean; indeterminate: boolean; disabled: boolean } =
        (groupData: GroupedData<T>): { checked: boolean; indeterminate: boolean; disabled: boolean } => {
            // State always reflects the whole group, so filtered-out unselected records keep the caption indeterminate.
            const records: T[] = getSelectableDescendants(groupData, GroupSelectType.Descendants);
            if (!records.length) { return { checked: false, indeterminate: false, disabled: true }; }
            const selectedCount: number = records.filter((record: T) => selectedRowState.current.has(getRecordKey(record))).length;
            return {
                checked: selectedCount === records.length,
                indeterminate: selectedCount > 0 && selectedCount < records.length,
                disabled: false
            };
        };

    const refreshCaptionStates: () => void = (): void => {
        if (getGroupSelectMode() === GroupSelectType.Self) { return; }
        for (const row of gridRef.current?.getContentTableRowsObject?.() ?? []) {
            if (!row?.isCaptionRow) { continue; }
            const state: { checked: boolean; indeterminate: boolean; disabled: boolean } =
                getCaptionCheckboxState(row.data as GroupedData<T>);
            if (row.isSelected === state.checked && row.isIntermediateState === state.indeterminate &&
                row.isDisabled === state.disabled) { continue; }
            row.isSelected = state.checked;
            row.isIntermediateState = state.indeterminate;
            row.isDisabled = state.disabled;
            row.setRowObject?.((previous: IRow<ColumnProps<T>>) => ({
                ...previous, isSelected: state.checked, isIntermediateState: state.indeterminate, isDisabled: state.disabled
            }));
        }
    };

    // Selects or clears every selectable descendant of a caption row in one batch (single selecting/select event).
    // Cancelling `onRowSelecting`/`onRowDeselecting` aborts the whole cascade.
    const toggleCaptionSelection: (rowIndex: number, isSelected: boolean) => void =
        (rowIndex: number, isSelected: boolean): void => {
            const groupData: GroupedData<T> = gridRef.current?.currentViewData?.slice(rowIndex, rowIndex + 1)[0] as GroupedData<T>;
            if (getGroupSelectMode() === GroupSelectType.Self || !groupData || !Array.isArray(groupData.items)) { return; }
            const records: T[] = getSelectableDescendants(groupData).filter((record: T): boolean =>
                selectedRowState.current.has(getRecordKey(record)) !== isSelected);
            if (!records.length) { return; }
            const keys: Set<string> = new Set(records.map(getRecordKey));
            const renderedRows: IRow<ColumnProps<T>>[] = (gridRef.current.getContentTableRowsObject?.() ?? [])
                .filter((row: IRow<ColumnProps<T>>) => !row.isCaptionRow && keys.has(getRecordKey(row.data as T)));
            const args: RowSelectingEvent<T> = {
                data: records, selectedRowIndexes: renderedRows.map((row: IRow<ColumnProps<T>>) => row.rowIndex),
                row: renderedRows.map((row: IRow<ColumnProps<T>>) => row.element), event: activeEvent?.current,
                isCtrlPressed: isMultiCtrlRequest?.current, isShiftPressed: isMultiShiftRequest?.current, cancel: false
            } as unknown as RowSelectingEvent<T>;
            const handler: ((e: RowSelectingEvent<T>) => void) | undefined = isSelected ?
                gridRef.current.onRowSelecting : gridRef.current.onRowDeselecting;
            handler?.(args);
            if (args.cancel) { return; }
            for (const record of records) { updatePersistCollection(record, isSelected); }
            const changedIndexes: number[] = [];
            for (const row of renderedRows) {
                updateRelatedRowObjectsSelection(row, isSelected);
                changedIndexes.push(row.rowIndex);
                if (row.element) {
                    const at: number = selectedRowsRef.current.indexOf(row.element);
                    if (isSelected && at < 0) { selectedRowsRef.current.push(row.element); }
                    if (!isSelected && at > -1) { selectedRowsRef.current.splice(at, 1); }
                }
            }
            selectedRowIndexes.current = isSelected ?
                Array.from(new Set([...selectedRowIndexes.current, ...changedIndexes])) :
                selectedRowIndexes.current.filter((index: number) => !changedIndexes.includes(index));
            isRowSelected.current = selectedRowState.current.size > 0;
            if (isSelected) {
                triggerRowSelect(true, changedIndexes);
            } else {
                triggerRowSelect(false, undefined, changedIndexes);
            }
            refreshCaptionStates();
            updateHeaderSelectionState();
            gridRef.current.element?.dispatchEvent?.(new CustomEvent('selectionChanged', {
                detail: { selectedRowIndexes: selectedRowIndexes.current }
            }));
        };

    return {
        clearSelection,
        clearRowSelection,
        getCaptionCheckboxState,
        toggleCaptionSelection,
        selectRow,
        getSelectedRowIndexes,
        getSelectedRecords,
        getPersistSelectedData,
        handleGridClick,
        selectRows,
        selectRowByRange,
        addRowsToSelection,
        onCellFocus,
        updatePersistCollection,
        isRowSelectableProp,
        updateHeaderSelectionState,
        headerCheckBoxOnChange,
        isRowSelectableEval,
        getHeaderCheckboxState,
        nonSelectableRows,
        selectableRows,
        currentViewSelectableRows,
        currentViewNonSelectableRows,
        get selectedRowIndexes(): number[] { return selectedRowIndexes.current; },
        get selectedRows(): HTMLTableRowElement[] { return selectedRowsRef.current; },
        get activeTarget(): Element | null { return (activeEvent.current?.target as Element); },
        // Expose persistent selection for external usage if needed
        get selectedRowState(): Set<string> { return selectedRowState.current; },
        get persistSelectedData(): Map<string, T> { return persistSelectedData.current; },
        // Header select-all mode helpers
        get isHeaderSelectAllMode(): boolean { return isHeaderSelectAllMode.current; },
        clearAllPersistedSelection: () => { selectedRowState.current.clear(); persistSelectedData.current.clear(); },
        clearDeletedSelections: (deletedRecords: T[]) => {
            // Only remove selections for the deleted records
            for (const record of deletedRecords) {
                const primaryKeys: string[] = gridRef?.current?.getPrimaryKeyFieldNames?.();
                const key: string = record?.[primaryKeys[0]] ?? record?.['flattedKey'];
                selectedRowState.current.delete(key);
                persistSelectedData.current.delete(key);
                unselectedRowState.current.delete(key);
            }
        },
        get unselectedRowState(): Set<string> { return unselectedRowState.current; }
    };
};
