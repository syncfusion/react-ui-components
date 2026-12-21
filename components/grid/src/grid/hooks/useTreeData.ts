/**
 * TreeData Hook - Manages hierarchical tree data for Grid component
 * Handles two modes: nested children arrays and self-referential parent IDs
 * Manages expansion state and provides render-ready filtered data
 */

import { useState, useCallback, useEffect, useLayoutEffect, useMemo, RefObject, Dispatch, SetStateAction, useRef } from 'react';
import {
    normalizeChildrenFieldData,
    normalizeParentIdData,
    flattenForRender,
    validateTreeDataModes,
    getAllTreeKeys,
    getRecordIdentityAccessor,
    collectAllRecords,
    getDirectChildren,
    indentNode,
    outdentNode,
    TreeHierarchyConfig,
    NormalizedTreeRow
} from '../utils/treeDataUtils';
import { ColumnProps, FilterSettings, GridRef, IRow, PageSettings, RowCollapseEvent, RowExpandEvent, SearchSettings, SortSettings } from '../types';
import { SortDescriptor } from '../types/sort.interfaces';
import { UseDataResult } from '../types/interfaces';
import { ITreeAddOptions, ITreeAddResult, ITreeDeleteResult, TreeGridRow } from '../types/treeData.interfaces';
import { useTreeEdit, UseTreeEditResult } from './useTreeEdit';
import { useTreeCellEdit, TreeCellEditStrategy } from './useTreeCellEdit';
import { DataManager, Query, QueryOptions } from '@syncfusion/react-data';
import { safeGet } from '../utils/safeAccess';


/**
 * Internal result shape returned by tree-data query processing.
 *
 * @private
 */
export type ReturnType = {
    result: Object[];
    count?: number;
    aggregates?: string;
    distinctCount?: number;
};

/**
 * Tree data configuration settings used by the internal tree-data hook.
 *
 * @private
 */
export interface TreeDataSettings {
    /** Enable tree data mode */
    enabled: boolean;
    /** Field name for nested children (Mode 1) */
    treeDataChildrenField?: string;
    /** Field name for unique ID (Mode 2) - used to identify nodes */
    treeDataIdMapping?: string;
    /** Field name for parent ID reference (Mode 2) */
    treeDataParentIdField?: string;
    /** Excludes child rows from filtered tree results */
    excludeChildrenWithFiltering?: boolean;
    /** Removes every descendant record together with a deleted parent record */
    cascadeDelete?: boolean;
}

/**
 * Result object from the internal useTreeData hook.
 *
 * @private
 */
export interface UseTreeDataResult {
    /** Render-ready flat data (filtered by expansion state) */
    renderData: NormalizedTreeRow[];
    /** All normalized data (before expansion filtering) */
    normalizedData: NormalizedTreeRow[];
    /** Set of currently expanded node keys */
    expandedKeys: Set<string>;
    /** Toggle expansion state of a node */
    toggleNodeExpansion: (treeKey: string, rowData: TreeGridRow) => void;
    /** Guarantee the node identified by `treeKey` is expanded (no-op when already expanded) */
    expandRow: (treeKey: string, rowData: TreeGridRow) => void;
    /** Guarantee the node identified by `treeKey` is collapsed (no-op when already collapsed) */
    collapseRow: (treeKey: string, rowData: TreeGridRow) => void;
    /** Expand every parent node in the hierarchy */
    expandAll: () => void;
    /** Collapse every parent node in the hierarchy */
    collapseAll: () => void;
    generateTreeData: (query: Query) => ReturnType;
    /**
     * Schedules an identity-keyed expansion remap so a tree reordering can preserve
     * collapsed and expanded state across positional `treeKey` renumbering. Optional
     * additive seam; consumers that do not use it see no behavior change.
     */
    queueExpansionRemap?: (
        identityExpansion: Map<string, boolean>,
        forceExpand: Set<string>,
        identityAccessor?: (record: Record<string, unknown>) => string
    ) => void;
    /**
     * Rebuilds the hierarchy from the authoritative datasource and republishes it.
     * Optional additive seam used by the tree row drag-and-drop flow after it commits a
     * structural change in place.
     */
    refreshTreeData?: () => void;
    /**
     * Replaces the authoritative source collection and schedules a rebuild.
     *
     * Optional additive seam used by the cross-grid row drag-and-drop flow, which
     * computes the next hierarchy for a grid and commits it as a single replacement.
     */
    setTreeSourceData?: (next: TreeGridRow[]) => void;
    /**
     * Reports whether the row at the given view index can be indented or outdented.
     * Indent targets the previous visible row of the current view.
     */
    canReparentRow?: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) => boolean;
    /**
     * Indents or outdent the row at the given view index, moving its complete subtree.
     * Returns the moved source record, or null when the move is not valid.
     */
    reparentRow?: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) => ITreeHierarchyMoveResult | null;
    /**
     * Updates an existing tree record and preserves its tree metadata.
     */
    updateTreeRecord: (updatedData: Record<string, unknown>) => boolean;
    /**
     * Adds a new tree record at the requested position.
     */
    addTreeRecord: (newRecord: Record<string, unknown>, options?: ITreeAddOptions) => ITreeAddResult | null;
    /**
     * Deletes a single tree record, cascading over its descendants by default.
     */
    deleteTreeRecord: (target: string | Record<string, unknown>) => ITreeDeleteResult | null;
    /**
     * Deletes multiple tree records in a single transaction.
     */
    deleteTreeRecordsBatch: (targets: Array<string | Record<string, unknown>>) => ITreeDeleteResult;
    /**
     * The Cell Edit commit strategy for a TreeGrid.
     *
     * Present only in tree mode. A flat grid has no strategy, so the flat Cell
     * Edit commit path stays unchanged.
     *
     * @private
     */
    cellEditStrategy?: TreeCellEditStrategy;
}

/**
 * Result of a committed toolbar Indent or Outdent.
 */
export interface ITreeHierarchyMoveResult {
    /** The moved source record. */
    record: TreeGridRow;
    /** Identifies the moved record among rebuilt view rows. */
    matches: (row: TreeGridRow) => boolean;
}

/**
 * Hook for managing hierarchical tree data in Grid component.
 *
 * Supports two data modes:
 * - Mode 1 (Nested): Children nested in parent via field (e.g., 'children', 'teams')
 * - Mode 2 (Parent ID): Flat data with parent ID references
 *
 * Maintains expansion state as Set<string> of treeKeys, initially all expanded.
 * Provides render-ready filtered data that respects expansion state.
 *
 * @template T - Data row type
 * @param {RefObject<GridRef<T>>} [_gridRef] - Grid reference used for paging, sorting, and expansion events.
 * @param {Dispatch<SetStateAction<(TreeGridRow | T[])>>} [setCurrentViewData] - State setter for the visible data collection.
 * @param {Array<TreeGridRow | T>} [data] - Source data array in nested or parent-reference mode.
 * @param {TreeDataSettings} [settings] - Tree data configuration settings.
 * @param {PageSettings} [pageSettings] - Paging configuration for the grid.
 * @param {FilterSettings} [filterSettings] - Filter configuration for the grid.
 * @param {SortSettings} [sortSettings] - Sort configuration for the grid.
 * @param {SearchSettings} [searchSettings] - Search configuration for the grid.
 * @param {Dispatch<SetStateAction<number>>} [setTotalRecordsCount] - Total record count updater for paging.
 * @param {number} [currentPage] - Current page index used to compute visible tree pages.
 * @param {boolean} [isOffline] - Indicates whether tree data should skip normalization in offline mode.
 * @returns {UseTreeDataResult} Result object with render data, expansion methods, and utilities.
 * @private
 * @example
 * ```typescript
 * // Mode 1: Nested children
 * const data = [
 * {
 * id: 'dept-1',
 * name: 'Engineering',
 * teams: [
 * { id: 'team-1', name: 'Frontend', teams: [] }
 * ]
 * }
 * ];
 *
 * const result = useTreeData(data, {
 * enabled: true,
 * treeDataChildrenField: 'teams'
 * });
 *
 * // result.renderData contains all rows initially (all expanded)
 * // result.toggleNodeExpansion('0') collapses department, hides teams
 *
 * // Mode 2: Parent ID references
 * const flatData = [
 * { id: 1, name: 'Alice', parentId: null },
 * { id: 2, name: 'Bob', parentId: 1 }
 * ];
 *
 * const result = useTreeData(flatData, {
 * enabled: true,
 * treeDataIdMapping: 'id',
 * treeDataParentIdField: 'parentId'
 * });
 * ```
 */
export function useTreeData<T = unknown>(
    _gridRef?: RefObject<GridRef<T>>,
    setCurrentViewData?: Dispatch<SetStateAction<(TreeGridRow | T[])>>,
    data?: TreeGridRow[] | T[],
    settings?: TreeDataSettings,
    pageSettings?: PageSettings,
    filterSettings?: FilterSettings,
    sortSettings?: SortSettings,
    searchSettings?: SearchSettings,
    setTotalRecordsCount?: Dispatch<SetStateAction<number>>,
    currentPage?: number,
    isOffline?: boolean
): UseTreeDataResult {

    if (settings.enabled) {
        validateTreeDataModes(
            settings.treeDataChildrenField,
            settings.treeDataIdMapping,
            settings.treeDataParentIdField
        );
    }

    const treeKeyCollpaseCollection: RefObject<{ [key: string]: TreeGridRow[] }> = useRef<{ [key: string]: TreeGridRow[] }>({});
    const treeKeyFilterCollection: RefObject<{ [key: string]: TreeGridRow }> = useRef<{ [key: string]: TreeGridRow }>({});
    const treeKeyCollection: RefObject<{ [key: string]: TreeGridRow }> = useRef<{ [key: string]: TreeGridRow }>({});
    const parentTreeData: RefObject<TreeGridRow[]> = useRef<TreeGridRow[]>([]);
    const flatTreeData: RefObject<NormalizedTreeRow[]> = useRef<NormalizedTreeRow[]>([]);
    // A caller (row drag-and-drop) mutates the datasource array in place and then calls
    // refreshTreeData. Because the array reference is unchanged, the normalization memo
    // above would not re-run and treeModule.normalizedData — and therefore
    // gridRef.treeNormalizedData — would keep serving the pre-drop snapshot. Bumping this
    // counter re-runs the memo with the mutated data so every exposed tree view stays
    // in sync with the rendered rows after a drop.
    const [normalizedVersion, setNormalizedVersion] = useState<number>(0);
    const [expansionRemapVersion, setExpansionRemapVersion] = useState<number>(0);

    // The hierarchy the normalizer last produced.
    //
    // The normalization memo fills this collection and the exposed
    // `normalizedData` reads from it. The rebuild below writes the rebuilt
    // hierarchy into the same collection, so a committed change is visible
    // through `gridRef.treeNormalizedData` on the same call instead of one
    // render later. Without this the first record added to an empty grid was
    // visible in the rendered rows but missing from the published tree, because
    // the empty snapshot was still served until the version bump re-ran the memo.
    //
    // The collection is updated in place so the reference stays stable. A consumer
    // that captured `gridRef.treeNormalizedData` before a CRUD operation observes
    // the committed hierarchy instead of holding the previous snapshot.
    const normalizedDataRef: RefObject<NormalizedTreeRow[]> = useRef<NormalizedTreeRow[]>([]);

    // The authoritative source collection the normalizer reads from.
    //
    // The grid seeds this from the datasource, and the row drag-and-drop flow replaces
    // it wholesale when it commits a cross-grid move. Holding it in a ref lets the
    // normalization memo follow the replacement without depending on the caller's
    // React state.
    const treeSourceDataRef: RefObject<TreeGridRow[]> = useRef<TreeGridRow[]>(data as TreeGridRow[]);
    treeSourceDataRef.current = data as TreeGridRow[];

    const [viewCommitRevision, setViewCommitRevision] = useState<number>(0);
    const pendingViewCommitWaitersRef: RefObject<Array<() => void>> = useRef<Array<() => void>>([]);
    const waitForViewCommit: () => Promise<void> = useCallback((): Promise<void> => new Promise(
        (resolve: () => void): void => {
            pendingViewCommitWaitersRef.current.push(resolve);
            setViewCommitRevision((revision: number): number => revision + 1);
        }
    ), []);

    useLayoutEffect((): void => {
        const waiters: Array<() => void> = pendingViewCommitWaitersRef.current.splice(0);
        waiters.forEach((resolve: () => void): void => resolve());
    }, [viewCommitRevision]);

    const isQuerySensitiveField: (field: string) => boolean = useCallback((field: string): boolean => {
        if (sortSettings?.enabled && sortSettings.columns?.some(
            (column: SortDescriptor): boolean => column.field === field
        )) {
            return true;
        }
        if (filterSettings?.enabled && filterSettings.columns?.some(
            (column: { field?: string }): boolean => column.field === field
        )) {
            return true;
        }
        if (searchSettings?.enabled && searchSettings.value?.length) {
            if (searchSettings.fields?.length) {
                return searchSettings.fields.includes(field);
            }
            const columns: ColumnProps<T>[] | undefined = _gridRef?.current?.columns as ColumnProps<T>[] | undefined;
            if (!columns) {
                // The default search field set is not known, so refresh conservatively.
                return true;
            }
            return columns.some((column: ColumnProps<T>): boolean => column.allowSearch && column.field === field);
        }
        return false;
    }, [sortSettings?.enabled, sortSettings?.columns, filterSettings?.enabled, filterSettings?.columns,
        searchSettings?.enabled, searchSettings?.value, searchSettings?.fields, _gridRef]);

    // Normalize data based on mode. The memo body resets the working collections before
    // each run so that re-normalization after an in-place mutation produces a fresh
    // flatTreeData rather than appending to stale entries.
    const normalizedData: NormalizedTreeRow[] = useMemo((): NormalizedTreeRow[] => {
        const source: TreeGridRow[] = treeSourceDataRef.current;
        if (isOffline || !settings.enabled || !source || source.length === 0) {
            parentTreeData.current = [];
            flatTreeData.current = [];
            treeKeyCollection.current = {};
            normalizedDataRef.current.splice(0, normalizedDataRef.current.length);
            return normalizedDataRef.current;
        }
        parentTreeData.current = [];
        flatTreeData.current = [];
        treeKeyCollection.current = {};
        if (settings.treeDataChildrenField) {
            normalizeChildrenFieldData(
                source as TreeGridRow[],
                parentTreeData.current,
                flatTreeData.current,
                treeKeyCollection.current,
                settings.treeDataChildrenField
            );
        } else if (settings.treeDataIdMapping && settings.treeDataParentIdField) {
            normalizeParentIdData(
                source as TreeGridRow[],
                settings.treeDataParentIdField,
                settings.treeDataIdMapping,
                parentTreeData.current,
                flatTreeData.current,
                treeKeyCollection.current
            );
        }
        normalizedDataRef.current.splice(0, normalizedDataRef.current.length, ...flatTreeData.current);
        return normalizedDataRef.current;
    }, [data, settings, normalizedVersion]);

    // Initialize expansion state: all nodes expanded initially
    const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
        return getAllTreeKeys(normalizedData);
    });

    // A ref that mirrors the authoritative expansion state.
    //
    // The tree edit module reads and writes the expansion state from outside the
    // React state setter, because a CRUD operation has to adjust the expanded keys
    // and publish the refreshed view within the same call. The ref is kept in sync
    // with the state on every render, so the module always observes the current set.
    const expandedKeysRef: RefObject<Set<string>> = useRef<Set<string>>(expandedKeys);
    expandedKeysRef.current = expandedKeys;

    // Optional additive seam used by the tree row drag-and-drop flow to suppress the
    // default "expand everything" reset and restore expansion by stable record identity.
    // The remap is intentionally off by default: when no remap is pending, the hook
    // behaves exactly as it does today.
    const pendingExpansionIdentityRef: RefObject<Map<string, boolean>> = useRef<Map<string, boolean>>(new Map<string, boolean>());
    const pendingExpansionForceRef: RefObject<Set<string>> = useRef<Set<string>>(new Set<string>());
    const pendingIdentityAccessorRef: RefObject<((record: Record<string, unknown>) => string) | null> =
        useRef<((record: Record<string, unknown>) => string) | null>(null);
    const hasPendingExpansionRemapRef: RefObject<boolean> = useRef<boolean>(false);

    // Update expanded keys when normalized data changes.
    //
    // When the drag flow has queued an identity-keyed remap, this effect applies
    // it by resolving each post-normalization row back to its stable identity
    // and re-attaching it to the new treeKey. The remap is consumed exactly
    // once here, so the rest of the hook behaves as if no drag ever happened.
    //
    // Without a queued remap the hook keeps the historical default: expand
    // every row. Filter, sort, search and pagination therefore keep working
    // unchanged, and the remap branch stays an additive seam that only the
    // drag flow opts into.
    useEffect(() => {
        if (!hasPendingExpansionRemapRef.current) {
            setExpandedKeys(getAllTreeKeys(normalizedData));
            return;
        }
        const accessor: ((record: Record<string, unknown>) => string) | null =
            pendingIdentityAccessorRef.current;
        const identityExpansion: Map<string, boolean> = pendingExpansionIdentityRef.current;
        const identityForce: Set<string> = pendingExpansionForceRef.current;
        const nextExpanded: Set<string> = new Set<string>();
        const visibleRows: NormalizedTreeRow[] = [];
        const expandedVisibleKeys: Set<string> = new Set<string>();
        normalizedData.forEach((row: NormalizedTreeRow): void => {
            const id: string = accessor
                ? accessor(row as Record<string, unknown>)
                : String((row as Record<string, unknown>)[settings.treeDataIdMapping as string]
                    ?? (row as Record<string, unknown>).id
                    ?? row.treeKey);
            const wasExpanded: boolean | undefined = identityExpansion.get(id);
            const shouldExpand: boolean = wasExpanded === true || identityForce.has(id);
            if (shouldExpand) {
                nextExpanded.add(row.treeKey);
            }
            if (row.treeLevel !== 0 &&
                (!row.treeParentKey || !expandedVisibleKeys.has(row.treeParentKey))) {
                return;
            }
            visibleRows.push(row);
            if (shouldExpand) {
                expandedVisibleKeys.add(row.treeKey);
            }
        });
        flatTreeData.current = visibleRows;
        setExpandedKeys(nextExpanded);
        // Consume the remap so subsequent normalizations keep their default
        // behaviour. The drag flow bumps the normalization version exactly
        // once after the commit, so this effect runs exactly once with the
        // remap armed.
        pendingExpansionIdentityRef.current = new Map<string, boolean>();
        pendingExpansionForceRef.current = new Set<string>();
        pendingIdentityAccessorRef.current = null;
        hasPendingExpansionRemapRef.current = false;
    }, [normalizedData, expansionRemapVersion, settings.treeDataIdMapping]);

    // Compute render data based on expansion state
    const renderData: NormalizedTreeRow[] = useMemo((): NormalizedTreeRow[] => {
        return flattenForRender(normalizedData, expandedKeys);
    }, [normalizedData, expandedKeys]);

    const calculateChildCount: (startIndex: number, treeLevel: number, records: TreeGridRow[]) => number = useCallback(
        (startIndex: number, treeLevel: number, records: TreeGridRow[]): number => {
            let count: number = 0;
            for (let i: number = startIndex; i < records.length; i++) {
                // The collapsed span ends at the first row that is not a
                // descendant of the collapsed node. A descendant is a row on the
                // same level or on a deeper level, so the span ends at the first
                // row that is shallower than the collapsed node.
                //
                // The previous condition compared against `treeLevel + 1`, which
                // only excluded a row exactly one level deeper. A row that was
                // two or more levels shallower was swallowed into the collapsed
                // range, so collapsing a node also hid the following sibling
                // root and its subtree.
                if (
                    records[i + 1]
                    && (treeLevel === records[i + 1].treeLevel || treeLevel > records[i + 1].treeLevel)
                ) {
                    break;
                }
                count++;
            }
            return count;
        },
        []
    );

    const pageRootData: (treeDataResult: TreeGridRow[], pageData: TreeGridRow[], filterQuery?: QueryOptions[]) => void = useCallback(
        (treeDataResult: TreeGridRow[], pageData: TreeGridRow[], filterQuery?: QueryOptions[]): void => {
            for (let d: number = 0; d < pageData.length; d++) {
                const dataRow: TreeGridRow = pageData[parseInt(d.toString(), 10)];
                if ((filterQuery?.length > 0 || filterSettings?.columns.length > 0 || (searchSettings?.value && searchSettings?.value !== '')) &&
                    !treeKeyFilterCollection.current[dataRow.treeKey]) {
                    continue;
                }
                treeDataResult.push(dataRow);
                if (dataRow?.childRecords?.length && expandedKeysRef.current.has(dataRow.treeKey)) {
                    pageRootData(treeDataResult, dataRow.childRecords, filterQuery);
                }
            }
        }, [filterSettings, searchSettings]);

    /**
     * Shared post-mutation publish step for every expansion state change.
     * Republishes the visible page data (Root or All page size mode) from the
     * current `flatTreeData`, mirroring the original `toggleNodeExpansion`
     * publish block exactly.
     */
    const publishExpandedView: () => void = useCallback((): void => {
        const pageSize: number = pageSettings?.pageSize;
        if (_gridRef.current.pageSettings.enabled) {
            const skip: number = currentPage <= 1 ? 0 : (currentPage - 1) * pageSize;
            if (_gridRef.current.pageSettings.pageSizeMode === 'Root') {
                const parentQuery: Query = new Query().where('treeLevel', 'equal', 0);
                const parentPage: TreeGridRow[] = new DataManager(flatTreeData.current).executeLocal(parentQuery);
                const tempPage: TreeGridRow[] = parentPage.slice(skip, skip + pageSize);
                const treeDataResult: TreeGridRow[] = [];
                pageRootData(treeDataResult, tempPage);
                setCurrentViewData(treeDataResult);
                setTotalRecordsCount(parentPage.length);
            } else {
                setCurrentViewData(flatTreeData.current.slice(skip, skip + pageSize));
                setTotalRecordsCount(flatTreeData.current.length);
            }
        } else {
            setCurrentViewData([...flatTreeData.current]);
        }
    }, [flatTreeData, pageSettings, currentPage]);

    /**
     * Collapse branch of the expansion machinery. Collapses the node identified
     * by `treeKey`, splicing its descendants out of `flatTreeData` and storing
     * them in `treeKeyCollpaseCollection` for later restoration. Fires
     * `onRowCollapse` (honouring `cancel`) before mutating state.
     */
    const collapseNodeInternal: (treeKey: string, rowData: TreeGridRow) => void = useCallback(
        (treeKey: string, rowData: TreeGridRow): void => {
            const pageSize: number = pageSettings?.pageSize;
            const virtualIndex: number = _gridRef.current.scrollModule.virtualRowInfo.startIndex;
            const startIndex: number = (pageSettings?.enabled ? (currentPage - 1) * pageSize : 0) + virtualIndex;
            const expandCollapseArgs: RowExpandEvent<T> | RowCollapseEvent<T> = { rowIndex: virtualIndex, data: rowData };
            _gridRef.current.onRowCollapse?.(expandCollapseArgs);
            if (expandCollapseArgs.cancel) {
                return;
            }
            for (let i: number = startIndex; i < flatTreeData.current.length; i++) {
                const treeRowData: TreeGridRow = flatTreeData.current[parseInt(i.toString(), 10)];
                if (treeKey === treeRowData.treeKey) {
                    expandCollapseArgs.data = rowData;
                    treeRowData.isTreeExpanded = false;
                    rowData.isTreeExpanded = false;
                    const level: number = treeRowData.treeLevel as number;
                    const count: number = calculateChildCount(i, level, flatTreeData.current);
                    const collapsedRows: NormalizedTreeRow[] = flatTreeData.current.splice(i + 1, count);
                    // A row drag renumbers `treeKey`, so an entry stored under the
                    // pre-move key would linger and resurrect a stale subtree later.
                    // Drop any entry that does not belong to a currently known row.
                    const liveKeys: Set<string> = new Set<string>(
                        flatTreeData.current.map((flatRow: NormalizedTreeRow): string => flatRow.treeKey));
                    for (const storedKey of Object.keys(treeKeyCollpaseCollection.current)) {
                        if (!liveKeys.has(storedKey)) {
                            // eslint-disable-next-line security/detect-object-injection
                            delete treeKeyCollpaseCollection.current[storedKey];
                        }
                    }
                    treeKeyCollpaseCollection.current[`${treeKey}`] = collapsedRows;
                    _gridRef.current.cachedRowObjects.current = new Map<number, IRow<ColumnProps<T>>>();
                    break;
                }
            }
            const nextExpandedKeys: Set<string> = new Set<string>(expandedKeysRef.current);
            nextExpandedKeys.delete(treeKey);
            expandedKeysRef.current = nextExpandedKeys;
            publishExpandedView();
            setExpandedKeys(nextExpandedKeys);
        }, [flatTreeData, pageSettings, currentPage, publishExpandedView]);

    /**
     * Expand branch of the expansion machinery. Expands the node identified by
     * `treeKey`, restoring its reachable subtree into `flatTreeData` (subject
     * to the ancestor-chain visibility filter) and storing it in
     * `treeKeyCollpaseCollection`. Fires `onRowExpand` (honouring `cancel`)
     * before mutating state.
     */
    const expandNodeInternal: (treeKey: string, rowData: TreeGridRow) => void = useCallback(
        (treeKey: string, rowData: TreeGridRow): void => {
            const pageSize: number = pageSettings?.pageSize;
            const virtualIndex: number = _gridRef.current.scrollModule.virtualRowInfo.startIndex;
            const startIndex: number = (pageSettings?.enabled ? (currentPage - 1) * pageSize : 0) + virtualIndex;
            const expandCollapseArgs: RowExpandEvent<T> | RowCollapseEvent<T> = { rowIndex: virtualIndex, data: rowData };
            _gridRef.current.onRowExpand?.(expandCollapseArgs);
            if (expandCollapseArgs.cancel) {
                return;
            }
            for (let i: number = startIndex; i < flatTreeData.current.length; i++) {
                const treeRowData: TreeGridRow = flatTreeData.current[parseInt(i.toString(), 10)];
                if (treeKey === treeRowData.treeKey) {
                    expandCollapseArgs.data = rowData;
                    treeRowData.isTreeExpanded = true;
                    rowData.isTreeExpanded = true;
                    // Restore the collapsed subtree by stable record identity.
                    //
                    // The collapse collection is keyed by positional `treeKey`, and a
                    // row drag renumbers those keys, so an entry stored before the
                    // move can no longer be found under the row's current key.
                    // Re-deriving the children from `childRecords` alone is not
                    // enough either: the rebuilt `flatTreeData` already contains
                    // those same rows further down, so splicing them in again would
                    // render a flat duplicate of every child.
                    //
                    // A descendant is visible only when every ancestor in its chain
                    // is expanded. The just-clicked parent is implicitly expanded,
                    // but a collapsed intermediate ancestor must hide every row
                    // below it. Skipping those rows keeps `flatTreeData` in sync
                    // with `expandedKeys`, which is the authoritative source.
                    const subtree: NormalizedTreeRow[] = [];
                    const collectSubtreeRows: (rows: NormalizedTreeRow[]) => void =
                        (rows: NormalizedTreeRow[]): void => {
                            for (const childRow of rows) {
                                const ancestorKey: string | null | undefined = childRow.treeParentKey;
                                // A descendant whose immediate parent is the row
                                // being expanded is always visible. Every further
                                // ancestor must be expanded for the row to render.
                                if (ancestorKey && ancestorKey !== treeKey &&
                                    !expandedKeysRef.current.has(ancestorKey)) {
                                    continue;
                                }
                                subtree.push(childRow);
                                const childSubRows: NormalizedTreeRow[] = (childRow.childRecords ??
                                    []) as NormalizedTreeRow[];
                                if (childSubRows.length) {
                                    collectSubtreeRows(childSubRows);
                                }
                            }
                        };
                    collectSubtreeRows((treeRowData.childRecords ?? []) as NormalizedTreeRow[]);
                    const subtreeKeys: Set<string> = new Set<string>(
                        subtree.map((childRow: NormalizedTreeRow): string => childRow.treeKey));
                    // Remove the already-present copies so the subtree is rendered once.
                    flatTreeData.current = flatTreeData.current.filter(
                        (flatRow: NormalizedTreeRow): boolean => !subtreeKeys.has(flatRow.treeKey));
                    treeKeyCollpaseCollection.current[`${treeKey}`] = subtree;
                    flatTreeData.current.splice(
                        i + 1,
                        0,
                        ...subtree
                    );
                    _gridRef.current.cachedRowObjects.current = new Map<number, IRow<ColumnProps<T>>>();
                    break;
                }
            }
            const nextExpandedKeys: Set<string> = new Set<string>(expandedKeysRef.current);
            nextExpandedKeys.add(treeKey);
            expandedKeysRef.current = nextExpandedKeys;
            publishExpandedView();
            setExpandedKeys(nextExpandedKeys);
        }, [flatTreeData, pageSettings, currentPage, publishExpandedView]);

    /**
     * Toggle expansion state of a node.
     * Does not affect children's expansion state (children maintain their own state).
     *
     * Retained as the flip primitive: the chevron click path and existing
     * consumers depend on the flip semantics, where the resulting event
     * direction follows the node's prior state. Intent-expressing commands
     * (`expandRow` / `collapseRow`) are implemented directly over the shared
     * single-direction internals instead of over this toggle.
     */
    const toggleNodeExpansion: (treeKey: string, rowData: TreeGridRow) => void = useCallback(
        (treeKey: string, rowData: TreeGridRow): void => {
            // The authoritative expanded state lives in `expandedKeys`. The per-record
            // `isTreeExpanded` flag is always true after normalization, so consulting it
            // here would make every click collapse instead of toggling.
            const isCurrentlyExpanded: boolean = expandedKeysRef.current.has(treeKey);
            if (isCurrentlyExpanded) {
                collapseNodeInternal(treeKey, rowData);
            } else {
                expandNodeInternal(treeKey, rowData);
            }
        }, [collapseNodeInternal, expandNodeInternal]);

    /**
     * Guarantee the node identified by `treeKey` is expanded (EJ2 TreeGrid
     * `expandRow` semantics). Idempotent: no-op when the node is already
     * expanded — no state mutation, no event.
     */
    const expandRow: (treeKey: string, rowData: TreeGridRow) => void = useCallback(
        (treeKey: string, rowData: TreeGridRow): void => {
            if (expandedKeysRef.current.has(treeKey)) {
                return;
            }
            expandNodeInternal(treeKey, rowData);
        }, [expandNodeInternal]);

    /**
     * Guarantee the node identified by `treeKey` is collapsed (EJ2 TreeGrid
     * `collapseRow` semantics). Idempotent: no-op when the node is already
     * collapsed — no state mutation, no event.
     */
    const collapseRow: (treeKey: string, rowData: TreeGridRow) => void = useCallback(
        (treeKey: string, rowData: TreeGridRow): void => {
            if (!expandedKeysRef.current.has(treeKey)) {
                return;
            }
            collapseNodeInternal(treeKey, rowData);
        }, [collapseNodeInternal]);

    /**
     * Expand every parent node in the hierarchy.
     * No-op on an empty hierarchy.
     */
    const expandAll: () => void = useCallback((): void => {
        if (!normalizedDataRef.current.length) {
            return;
        }
        // With every parent expanded the full normalized order is the visible order.
        treeKeyCollpaseCollection.current = {};
        flatTreeData.current = normalizedDataRef.current.slice();
        const parentKeys: Set<string> = new Set<string>();
        for (const row of flatTreeData.current) {
            if (row.isTreeParent) {
                parentKeys.add(row.treeKey);
                row.isTreeExpanded = true;
            }
        }
        const nextExpandedKeys: Set<string> = new Set<string>(expandedKeysRef.current);
        for (const key of parentKeys) {
            nextExpandedKeys.add(key);
        }
        expandedKeysRef.current = nextExpandedKeys;
        publishExpandedView();
        setExpandedKeys(nextExpandedKeys);
    }, [flatTreeData, publishExpandedView]);

    /**
     * Collapse every parent node in the hierarchy.
     * The collapsed descendant rows are stored by the collapse path in
     * `treeKeyCollpaseCollection`. No-op on an empty hierarchy.
     */
    const collapseAll: () => void = useCallback((): void => {
        if (!flatTreeData.current.length) {
            return;
        }
        treeKeyCollpaseCollection.current = {};
        const visibleRows: NormalizedTreeRow[] = [];
        for (let i: number = 0; i < flatTreeData.current.length; i++) {
            // `i` is a local integer loop index; the value it reads is irrelevant
            // to any user input.
            // eslint-disable-next-line security/detect-object-injection
            const currentRow: NormalizedTreeRow = flatTreeData.current[parseInt(i.toString(), 10)];
            visibleRows.push(currentRow);
            if (currentRow.isTreeParent) {
                const level: number = currentRow.treeLevel as number;
                const count: number = calculateChildCount(i, level, flatTreeData.current);
                const collapsed: NormalizedTreeRow[] = flatTreeData.current.splice(i + 1, count);
                currentRow.isTreeExpanded = false;
                treeKeyCollpaseCollection.current[`${currentRow.treeKey}`] = collapsed;
            }
        }
        const collapsedKeys: Set<string> = new Set<string>();
        expandedKeysRef.current = collapsedKeys;
        publishExpandedView();
        setExpandedKeys(collapsedKeys);
    }, [flatTreeData, publishExpandedView]);

    const iterateChildSort: (treeDataResult: TreeGridRow[], children: TreeGridRow[], query: Query, filterQuery: QueryOptions[]) => void =
        useCallback((treeDataResult: TreeGridRow[], children: TreeGridRow[], query: Query, filterQuery: QueryOptions[]): void => {
            for (let d: number = 0; d < children.length; d++) {
                if ((filterQuery.length > 0 || filterSettings?.columns.length > 0 || (searchSettings?.value && searchSettings?.value !== '')) &&
                    !treeKeyFilterCollection.current[children[parseInt(d.toString(), 10)].treeKey]) {
                    continue;
                }
                treeDataResult.push(children[parseInt(d.toString(), 10)]);
                if ((children[parseInt(d.toString(), 10)] as TreeGridRow).childRecords?.length) {
                    const childSort: TreeGridRow[] = new DataManager(
                        (children[parseInt(d.toString(), 10)] as TreeGridRow).childRecords).executeLocal(query);
                    iterateChildSort(treeDataResult, childSort, query, filterQuery);
                }
            }
        }, [filterSettings, searchSettings]);

    const addChildRecords: (filteredRowData: TreeGridRow, treeDataResult: TreeGridRow[]) => void = useCallback(
        (filteredRowData: TreeGridRow, treeDataResult: TreeGridRow[]): void => {
            for (let c: number = 0; c < filteredRowData.childRecords?.length; c++) {
                const childRowData: TreeGridRow = filteredRowData.childRecords[parseInt(c.toString(), 10)];
                if (treeDataResult.indexOf(childRowData) === -1) {
                    if (childRowData.isTreeParent || (!childRowData.isTreeParent && !_gridRef.current.excludeChildrenWithFiltering)) {
                        treeDataResult.push(childRowData);
                        treeKeyFilterCollection.current[childRowData.treeKey] = childRowData;
                    }
                    if (childRowData.isTreeParent) {
                        addChildRecords(childRowData, treeDataResult);
                    }
                }
            }
        }, []);

    const addParentRecord: (filteredRowData: TreeGridRow, treeDataResult: TreeGridRow[]) => void = useCallback(
        (filteredRowData: TreeGridRow, treeDataResult: TreeGridRow[]): void => {
            if (filteredRowData.treeParentKey) {
                const rowData: TreeGridRow = treeKeyCollection.current[filteredRowData.treeParentKey];
                addParentRecord(rowData, treeDataResult);
            }
            if (treeDataResult.indexOf(filteredRowData) === -1) {
                treeDataResult.push(filteredRowData);
                treeKeyFilterCollection.current[filteredRowData.treeKey] = filteredRowData;
            }
        }, []);

    const generateTreeData: (query: Query) => ReturnType = useCallback((query: Query): ReturnType => {
        let treeDataResult: Object[] = normalizedDataRef.current.slice();
        let parentData: TreeGridRow[] = parentTreeData.current;
        let count: number = 0;
        let sortQuery: QueryOptions[] = query.queries.filter((q: QueryOptions) => q.fn === 'onSortBy');
        if (sortQuery.length === 0 && sortSettings?.columns?.length) {
            const sortQueryBuilder: Query = new Query();
            const sortColumns: ColumnProps[] = _gridRef.current?.isStackedHeader
                ? _gridRef.current.stackedFlattedColumnProps ?? []
                : _gridRef.current?.columns ?? [];
            const dataModule: UseDataResult | undefined =
                _gridRef.current?.getDataModule?.() as UseDataResult | undefined;
            for (let i: number = sortSettings.columns.length - 1; i >= 0; i--) {
                const descriptor: SortDescriptor = safeGet<SortDescriptor>(sortSettings.columns, i) as SortDescriptor;
                if (!descriptor.field || !descriptor.direction) {
                    continue;
                }
                const column: ColumnProps | undefined = sortColumns.find(
                    (item: ColumnProps): boolean => item.field === descriptor.field);
                if (column?.sortComparer) {
                    const comparer: Function | string = dataModule?.isRemote()
                        ? descriptor.direction
                        : column.sortComparer.bind(column);
                    sortQueryBuilder.sortByForeignKey(
                        descriptor.field, comparer, undefined, descriptor.direction.toLowerCase());
                } else {
                    sortQueryBuilder.sortBy(descriptor.field, descriptor.direction);
                }
            }
            sortQuery = sortQueryBuilder.queries.filter((q: QueryOptions) => q.fn === 'onSortBy');
        }
        const filterQuery: QueryOptions[] = query.queries.filter((q: QueryOptions) => q.fn === 'onWhere');
        const searchQuery: QueryOptions[] = query.queries.filter((q: QueryOptions) => q.fn === 'onSearch');

        if ((filterSettings?.enabled && filterSettings?.columns.length) ||
            (searchSettings?.enabled && searchSettings?.value.length > 0)
            || ((filterQuery && filterQuery.length > 0) || (searchQuery && searchQuery.length > 0))) {
            treeKeyCollpaseCollection.current = {};
            treeKeyFilterCollection.current = {};
            const queryTemp: Query = new Query();
            queryTemp.queries = filterQuery.concat(searchQuery);
            const filteredData: Object[] = new DataManager(treeDataResult).executeLocal(queryTemp);
            treeDataResult = [];
            for (let f: number = 0; f < filteredData.length; f++) {
                const filteredRowData: TreeGridRow = filteredData[parseInt(f.toString(), 10)];
                addParentRecord(filteredRowData, treeDataResult);
                if (filteredRowData.isTreeParent && !settings.excludeChildrenWithFiltering) {
                    addChildRecords(filteredRowData, treeDataResult);
                }
            }
        }
        if (sortSettings?.columns.length > 0 || sortQuery.length) {
            treeKeyCollpaseCollection.current = {};
            const queryTemp: Query = new Query();
            queryTemp.queries = sortQuery;
            treeDataResult = [];
            parentData = new DataManager(parentTreeData.current).executeLocal(queryTemp);
            iterateChildSort(treeDataResult, parentData, queryTemp, filterQuery);
        }

        const visualData: TreeGridRow[] = [];
        for (let i: number = 0; i < treeDataResult.length; i++) {
            const currentRow: TreeGridRow = treeDataResult[parseInt(i.toString(), 10)];
            visualData.push(currentRow);
            // `expandedKeys` is the authoritative expansion state. The per-row
            // `isTreeExpanded` flag can be stale after a row drag, because the
            // hierarchy is rebuilt with fresh rows while the expansion Set is
            // remapped by record identity. Consulting the Set keeps the rendered
            // subtree, the collapse collection and the gridRef view in agreement.
            if (!expandedKeysRef.current.has(currentRow.treeKey)) {
                const level: number = currentRow.treeLevel as number;
                const count: number = calculateChildCount(i, level, treeDataResult);
                treeKeyCollpaseCollection.current[currentRow.treeKey] = treeDataResult.splice(i + 1, count);
            }
        }
        treeDataResult = visualData;
        count = visualData.length;
        const pageQuery: QueryOptions[] = query.queries.filter((q: QueryOptions) => q.fn === 'onPage');
        if (pageSettings.enabled && pageQuery.length) {
            const queryTemp: Query = new Query();
            queryTemp.queries = pageQuery;
            let pageData: Object[] = [];
            if (pageSettings.pageSizeMode === 'Root') {
                const parentQuery: Query = new Query().where('treeLevel', 'equal', 0);
                const tempPage: TreeGridRow[] =  new DataManager(visualData).executeLocal(parentQuery);
                count = tempPage.length;
                pageData = new DataManager(tempPage).executeLocal(queryTemp);
                treeDataResult = [];
                pageRootData(treeDataResult, pageData, filterQuery);
            } else {
                treeDataResult = new DataManager(visualData).executeLocal(queryTemp);
            }
        }
        flatTreeData.current = visualData as NormalizedTreeRow[];
        return { result: treeDataResult, count: count } as ReturnType;

    }, [_gridRef, flatTreeData, normalizedDataRef, parentTreeData, filterSettings, sortSettings, pageSettings]);

    /**
     * Schedules an identity-keyed expansion remap for the next normalization cycle.
     *
     * The drag-and-drop flow calls this with the current `expandedKeys` (resolved by
     * stable record identity) plus any treeKeys that must be force-expanded afterwards
     * (for example, the new parent of a `Child` drop). The next time the source
     * `data` changes the remap is applied and the seam resets, leaving the hook in its
     * default state. Calling this with no active remap is a no-op.
     *
     * @param {Map<string, boolean>} identityExpansion - Identity-keyed expansion state.
     * @param {Set<string>} forceExpand - TreeKeys that must be expanded in the next cycle.
     * @param {Function} [identityAccessor] - Resolves the stable identity of a record.
     * @returns {void}
     */
    const queueExpansionRemap: (
        identityExpansion: Map<string, boolean>,
        forceExpand: Set<string>,
        identityAccessor?: (record: Record<string, unknown>) => string
    ) => void =
        (identityExpansion: Map<string, boolean>, forceExpand: Set<string>,
         identityAccessor?: (record: Record<string, unknown>) => string): void => {
            pendingExpansionIdentityRef.current = new Map<string, boolean>(identityExpansion);
            pendingExpansionForceRef.current = new Set<string>(forceExpand);
            pendingIdentityAccessorRef.current = identityAccessor ?? null;
            hasPendingExpansionRemapRef.current = true;
        };

    /**
     * Replaces the authoritative source collection and schedules a rebuild.
     *
     * The cross-grid row drag-and-drop flow computes the next hierarchy for a grid and
     * hands it over through this seam. The collection is stored in the source ref the
     * normalization memo reads from, so the memo, `refreshTreeData`, the published
     * `currentViewData` and `gridRef.treeNormalizedData` all follow the replacement
     * instead of the previous snapshot.
     *
     * @param {TreeGridRow[]} next - The next authoritative source collection.
     */
    const setTreeSourceData: (next: TreeGridRow[]) => void = useCallback((next: TreeGridRow[]): void => {
        if (!Array.isArray(next)) {
            return;
        }
        const current: TreeGridRow[] | undefined = treeSourceDataRef.current;
        if (Array.isArray(current) && current !== next) {
            // Update the existing collection in place so the array the grid was seeded
            // from keeps pointing at the committed hierarchy.
            current.splice(0, current.length, ...next);
            treeSourceDataRef.current = current;
        } else {
            treeSourceDataRef.current = next;
        }
        setNormalizedVersion((version: number): number => version + 1);
    }, []);

    /**
     * Rebuilds the hierarchy from the authoritative datasource and republishes it.
     *
     * Row drag-and-drop commits its structural change directly onto the datasource
     * array, which keeps the array reference stable. Without an explicit rebuild the
     * normalization memo would keep serving the pre-drop snapshot, so the grid would
     * render the moved record twice, lose its descendants, and expose stale tree metadata
     * through `gridRef.treeNormalizedData`. Bumping the normalization version re-runs the
     * memo against the already-mutated datasource, so `normalizedData`, `flatTreeData` and
     * the subsequently published view data all match the committed hierarchy.
     */
    const refreshTreeData: () => void = useCallback((): void => {
        if (!settings.enabled) {
            return;
        }
        const source: TreeGridRow[] = treeSourceDataRef.current;
        const currentExpandedKeys: Set<string> = expandedKeysRef.current;
        // Re-normalize in place so flatTreeData and parentTreeData reflect the
        // mutated datasource, then publish the new view data so the content rows
        // re-render with the committed hierarchy. The state bump below then re-runs
        // the memo so treeModule.normalizedData and gridRef.treeNormalizedData
        // expose the new hierarchy too.
        parentTreeData.current = [];
        flatTreeData.current = [];
        treeKeyCollection.current = {};
        if (settings.treeDataChildrenField) {
            normalizeChildrenFieldData(
                source as TreeGridRow[],
                parentTreeData.current,
                flatTreeData.current,
                treeKeyCollection.current,
                settings.treeDataChildrenField
            );
        } else if (settings.treeDataIdMapping && settings.treeDataParentIdField) {
            normalizeParentIdData(
                source as TreeGridRow[],
                settings.treeDataParentIdField,
                settings.treeDataIdMapping,
                parentTreeData.current,
                flatTreeData.current,
                treeKeyCollection.current
            );
        }
        // The collapse collection is keyed by positional `treeKey`, and a row drag
        // renumbers those keys. Rebuild it from the current expansion state so a
        // collapsed node keeps hiding its subtree after the move, and so stale
        // entries keyed by the pre-move treeKeys cannot resurrect a subtree.
        treeKeyCollpaseCollection.current = {};
        // Publish the rebuilt hierarchy right away.
        //
        // The memo that fills `normalizedData` only re-runs after the version
        // bump below, so without this the published tree would keep serving the
        // pre-change snapshot for one render. On an empty grid that snapshot is
        // empty, so the record the caller had just added was missing from
        // `gridRef.treeNormalizedData` even though it was rendered.
        normalizedDataRef.current.splice(0, normalizedDataRef.current.length, ...flatTreeData.current);
        // Apply the queued identity-keyed remap *here*, before computing the
        // visible rows. The remap effect cannot run until the bump at the bottom
        // of this function commits, but `currentViewData` is published now and
        // must reflect the post-move expansion state on this same pass.
        let activeExpandedKeys: Set<string> = currentExpandedKeys;
        if (hasPendingExpansionRemapRef.current) {
            const accessor: ((record: Record<string, unknown>) => string) | null =
                pendingIdentityAccessorRef.current;
            const identityExpansion: Map<string, boolean> = pendingExpansionIdentityRef.current;
            const identityForce: Set<string> = pendingExpansionForceRef.current;
            const remapped: Set<string> = new Set<string>();
            for (const flatRow of flatTreeData.current) {
                const id: string = accessor
                    ? accessor(flatRow as Record<string, unknown>)
                    : String((flatRow as Record<string, unknown>)[settings.treeDataIdMapping as string]
                        ?? (flatRow as Record<string, unknown>).id
                        ?? flatRow.treeKey);
                const wasExpanded: boolean | undefined = identityExpansion.get(id);
                const shouldExpand: boolean = wasExpanded === true || identityForce.has(id);
                if (shouldExpand) {
                    remapped.add(flatRow.treeKey);
                }
            }
            activeExpandedKeys = remapped;
        }
        expandedKeysRef.current = activeExpandedKeys;
        const dataModule: UseDataResult | undefined = _gridRef.current?.getDataModule?.() as UseDataResult | undefined;
        if (!dataModule?.generateQuery) {
            throw new Error('TreeGrid refresh requires the Grid data module.');
        }
        const query: Query = dataModule.generateQuery();
        query.queries = query.queries.filter((queryOption: QueryOptions) => queryOption.fn !== 'onPage');
        generateTreeData(query);
        const visibleRows: TreeGridRow[] = [];
        for (let i: number = 0; i < flatTreeData.current.length; i++) {
            // `i` is a local integer loop index; the value it reads is irrelevant
            // to any user input.
            // eslint-disable-next-line security/detect-object-injection
            const currentRow: TreeGridRow = flatTreeData.current[i] as TreeGridRow;
            visibleRows.push(currentRow);
            if (!activeExpandedKeys.has(currentRow.treeKey)) {
                const level: number = currentRow.treeLevel as number;
                const count: number = calculateChildCount(i, level, flatTreeData.current);
                const collapsed: TreeGridRow[] = flatTreeData.current.splice(i + 1, count);
                treeKeyCollpaseCollection.current[`${currentRow.treeKey}`] = collapsed;
            }
        }
        setCurrentViewData?.(
            pageSettings.enabled
                ? (() => {
                    if (pageSettings.pageSizeMode === 'Root') {
                        // Root pageSizeMode counts only root rows against the
                        // page size. Slice the root rows by the current page
                        // and walk their expanded subtree so the published
                        // view stays on the page the user is looking at.
                        const parentQuery: Query = new Query().where('treeLevel', 'equal', 0);
                        const parentPage: TreeGridRow[] = new DataManager(visibleRows).executeLocal(parentQuery);
                        const currentPage: number = _gridRef?.current?.pageSettings?.currentPage ?? 1;
                        const pageSize: number = pageSettings.pageSize ?? parentPage.length;
                        const skip: number = currentPage <= 1 ? 0 : (currentPage - 1) * pageSize;
                        const tempPage: TreeGridRow[] = parentPage.slice(skip, skip + pageSize);
                        const treeDataResult: TreeGridRow[] = [];
                        pageRootData(treeDataResult, tempPage);
                        return treeDataResult;
                    }
                    // All pageSizeMode: every flat row counts toward the page
                    // size, so apply the same skip against `visibleRows`.
                    const currentPage: number = _gridRef?.current?.pageSettings?.currentPage ?? 1;
                    const pageSize: number = pageSettings.pageSize ?? visibleRows.length;
                    const skip: number = currentPage <= 1 ? 0 : (currentPage - 1) * pageSize;
                    return visibleRows.slice(skip, skip + pageSize);
                })()
                : visibleRows);
        if (hasPendingExpansionRemapRef.current) {
            // Publish the inline-remapped expansion state now so the remap effect
            // that runs after the version bump below can consume the queue and
            // arrive at the same set. Leaving the flag set keeps the effect on
            // the consume branch instead of letting it fall back to the default
            // "expand everything" reset that would lose the preserved state.
            setExpandedKeys(activeExpandedKeys);
            setExpansionRemapVersion((version: number): number => version + 1);
        }
        setNormalizedVersion((version: number): number => version + 1);
    }, [data, settings, pageSettings, generateTreeData, _gridRef]);

    // Stable identity accessor for the hierarchy records.
    //
    // The drag-and-drop flow uses the same accessor to keep the expansion state
    // attached to the records when a move renumbers the positional tree keys. The
    // editing module reuses it, so both features agree on what identifies a record.
    const identityAccessor: ((record: Record<string, unknown>) => string) | null = useMemo(
        (): ((record: Record<string, unknown>) => string) | null => {
            const accessor: ((record: TreeGridRow) => string) | null =
                getRecordIdentityAccessor<TreeGridRow>(treeSourceDataRef.current ?? [], settings.treeDataIdMapping);
            if (!accessor) {
                return null;
            }
            return (record: Record<string, unknown>): string => accessor(record as TreeGridRow);
        }, [settings.treeDataIdMapping, normalizedVersion]);

    /**
     * Captures the current expansion state by stable record identity.
     *
     * A CRUD operation renumbers the positional tree keys of the records that follow
     * the edited one, so the expansion state has to follow the records instead of
     * their positions. The captured state is applied by the remap effect once the
     * rebuilt hierarchy is normalized.
     *
     * @param {string[]} [forceExpandIds] - Identities that must be expanded afterwards.
     */
    const captureExpansion: (forceExpandIds?: string[]) => void = useCallback((forceExpandIds?: string[]): void => {
        const identityExpansion: Map<string, boolean> = new Map<string, boolean>();
        // Capture every normalized row, including descendants hidden by collapsed ancestors.
        const currentRows: NormalizedTreeRow[] = normalizedDataRef.current;
        const currentExpandedKeys: Set<string> = expandedKeysRef.current;
        for (let index: number = 0; index < currentRows.length; index++) {
            const row: NormalizedTreeRow = safeGet<NormalizedTreeRow>(currentRows, index) as NormalizedTreeRow;
            const id: string = identityAccessor
                ? identityAccessor(row as Record<string, unknown>)
                : String(row.treeKey);
            identityExpansion.set(id, currentExpandedKeys.has(row.treeKey as string));
        }
        const forceExpand: Set<string> = new Set<string>(forceExpandIds ?? []);
        queueExpansionRemap(identityExpansion, forceExpand, identityAccessor ?? undefined);
    }, [identityAccessor, queueExpansionRemap]);

    const buildHierarchyConfig: () => TreeHierarchyConfig<TreeGridRow> | null = (): TreeHierarchyConfig<TreeGridRow> | null => {
        const source: TreeGridRow[] = treeSourceDataRef.current;
        if (!settings.enabled || !Array.isArray(source)) {
            return null;
        }
        if (settings.treeDataChildrenField) {
            return { childrenField: settings.treeDataChildrenField, roots: source, records: source };
        }
        if (settings.treeDataIdMapping && settings.treeDataParentIdField) {
            return {
                parentIdField: settings.treeDataParentIdField,
                idField: settings.treeDataIdMapping,
                roots: source,
                records: source
            };
        }
        return null;
    };

    // Resolves a rendered row to its source record. Nested rows are copies, so the
    // positional treeKey path is walked; self-referential rows use the configured id.
    const resolveSourceRecord: (row: TreeGridRow, config: TreeHierarchyConfig<TreeGridRow>) => TreeGridRow | null =
        (row: TreeGridRow, config: TreeHierarchyConfig<TreeGridRow>): TreeGridRow | null => {
            if (config.childrenField) {
                let list: TreeGridRow[] = config.roots;
                let record: TreeGridRow | null = null;
                for (const part of String(row.treeKey).split('_')) {
                    record = safeGet<TreeGridRow>(list, Number(part)) ?? null;
                    if (!record) {
                        return null;
                    }
                    list = getDirectChildren(record, config);
                }
                return record;
            }
            const id: unknown = (row as Record<string, unknown>)[config.idField as string];
            return collectAllRecords(config.roots, config).find(
                (candidate: TreeGridRow): boolean => (candidate as Record<string, unknown>)[config.idField as string] === id) ?? null;
        };

    const canReparentRow: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) => boolean =
        (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]): boolean => {
            const row: TreeGridRow | undefined = viewRows?.[viewIndex as number];
            if (!settings.enabled || !row || !buildHierarchyConfig()) {
                return false;
            }
            if (action === 'outdent') {
                return (row.treeLevel as number) > 0;
            }
            const previous: TreeGridRow | undefined = viewIndex > 0 ? viewRows[viewIndex - 1] : undefined;
            return !!previous && row.treeParentKey !== previous.treeKey;
        };

    const reparentRow: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) => ITreeHierarchyMoveResult | null =
        (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]): ITreeHierarchyMoveResult | null => {
            const config: TreeHierarchyConfig<TreeGridRow> | null = buildHierarchyConfig();
            if (!config || !canReparentRow(action, viewIndex, viewRows)) {
                return null;
            }
            const record: TreeGridRow | null = resolveSourceRecord(viewRows[viewIndex as number], config);
            const target: TreeGridRow | null = action === 'indent'
                ? resolveSourceRecord(viewRows[viewIndex - 1], config) : null;
            if (!record || (action === 'indent' && !target)) {
                return null;
            }
            const targetId: string[] = target && identityAccessor ? [identityAccessor(target as Record<string, unknown>)] : [];
            captureExpansion(targetId);
            const moved: boolean = action === 'indent'
                ? indentNode(record, target as TreeGridRow, config) : outdentNode(record, config);
            if (!moved) {
                return null;
            }
            refreshTreeData();
            // Re-run the grid's normal query pipeline against the rebuilt tree so
            // filtering, sorting, and the current page remain applied after a move.
            _gridRef.current?.refresh?.();
            const childrenField: string | undefined = settings.treeDataChildrenField;
            const matches: (row: TreeGridRow) => boolean = (row: TreeGridRow): boolean => identityAccessor
                ? identityAccessor(row as Record<string, unknown>) === identityAccessor(record as Record<string, unknown>)
                : Object.keys(record).every((key: string): boolean =>
                    key === childrenField ||
                    (row as Record<string, unknown>)[key as string] === (record as Record<string, unknown>)[key as string]);
            return { record, matches };
        };

    // The tree editing module. It owns the tree specific part of a CRUD operation
    // and shares the normalization routine, the source collection and the expansion
    // remap seam with this hook.
    const treeEditModule: UseTreeEditResult = useTreeEdit({
        treeSourceDataRef,
        treeKeyCollectionRef: treeKeyCollection,
        settings: {
            enabled: settings.enabled,
            treeDataChildrenField: settings.treeDataChildrenField,
            treeDataIdMapping: settings.treeDataIdMapping,
            treeDataParentIdField: settings.treeDataParentIdField,
            cascadeDelete: settings.cascadeDelete
        },
        rebuildTree: refreshTreeData,
        captureExpansion,
        identityAccessor
    });

    // The tree cell edit module. It owns the TreeGrid side of a Cell Edit Mode
    // commit: writing the value into the authoritative hierarchical source and
    // rebuilding the view from the mutated source.
    //
    // The strategy is created only in tree mode, so a flat grid never exposes it
    // and the flat Cell Edit commit path stays unchanged.
    const treeCellEditModule: TreeCellEditStrategy = useTreeCellEdit({
        treeSourceDataRef,
        treeKeyCollectionRef: treeKeyCollection,
        identityAccessor,
        settings: {
            treeDataChildrenField: settings.treeDataChildrenField,
            treeDataIdMapping: settings.treeDataIdMapping,
            treeDataParentIdField: settings.treeDataParentIdField
        },
        rebuildTree: refreshTreeData,
        captureExpansion,
        isQuerySensitiveField,
        waitForViewCommit,
        getRowsObject: _gridRef?.current?.getRowsObject
            ? (): Array<{ uid: string; data: Record<string, unknown>; setRowObject?: (next: object) => void }> =>
                (_gridRef.current.getRowsObject() ?? []) as unknown as Array<{
                    uid: string;
                    data: Record<string, unknown>;
                    setRowObject?: (next: object) => void;
                }>
            : undefined,
        primaryKeyField: _gridRef?.current?.getPrimaryKeyFieldNames?.()?.[0]
    });

    return {
        renderData,
        normalizedData,
        expandedKeys,
        toggleNodeExpansion,
        expandRow,
        collapseRow,
        expandAll,
        collapseAll,
        generateTreeData,
        queueExpansionRemap,
        refreshTreeData,
        setTreeSourceData,
        canReparentRow,
        reparentRow,
        updateTreeRecord: treeEditModule.updateTreeRecord,
        addTreeRecord: treeEditModule.addTreeRecord,
        deleteTreeRecord: treeEditModule.deleteTreeRecord,
        deleteTreeRecordsBatch: treeEditModule.deleteTreeRecordsBatch,
        cellEditStrategy: settings.enabled ? treeCellEditModule : undefined
    };
}

export { useTreeData as TreeDataModule };
