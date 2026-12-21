import { Query } from '@syncfusion/react-data';
import { NormalizedTreeRow } from '../utils/treeDataUtils';
import { TreeCellEditStrategy } from '../hooks/useTreeCellEdit';

/**
 * Settings for configuring tree data behavior
 *
 * Supports two modes:
 * - Mode 1 (Nested): Set treeDataChildrenField to specify field with children array
 * - Mode 2 (Parent ID): Set both treeDataIdMapping and treeDataParentIdField
 *
 * Both modes are mutually exclusive; using both will throw an error.
 */
export interface ITreeDataSettings {
    /**
     * Enable or disable tree data mode
     *
     * @default false
     */
    enabled: boolean;

    /**
     * Column index where tree expand/collapse UI should render
     *
     * Specifies which column (by index position) displays the expand/collapse buttons
     * and indentation for tree nodes. Index is 0-based.
     *
     * @default 0
     * @example
     * ```typescript
     * // Render tree UI in column at index 1 (second column)
     * treeDataSettings={{
     *   enabled: true,
     *   treeColumnIndex: 1,
     *   treeDataChildrenField: 'children'
     * }}
     * ```
     *
     * @example
     * ```typescript
     * // With parent ID mode - tree UI in first column (index 0)
     * treeDataSettings={{
     *   enabled: true,
     *   treeColumnIndex: 0,
     *   treeDataIdMapping: 'id',
     *   treeDataParentIdField: 'parentId'
     * }}
     * ```
     */
    treeColumnIndex?: number;

    /**
     * Field name containing children array (Mode 1: Nested data)
     * Example: 'children', 'teams', 'employees'
     *
     * When set, data is expected as nested objects where children
     * are stored in the specified field as an array.
     *
     * @example
     * ```typescript
     * // Data structure
     * {
     *   name: 'Engineering',
     *   teams: [
     *     { name: 'Frontend', teams: [] },
     *     { name: 'Backend', teams: [] }
     *   ]
     * }
     *
     * // Configuration
     * { treeDataChildrenField: 'teams' }
     * ```
     */
    treeDataChildrenField?: string;

    /**
     * Field name for unique ID (Mode 2: Parent ID references)
     * Example: 'id', 'employeeId', 'nodeId'
     *
     * Used to identify nodes when using parent ID mapping mode.
     * Required when treeDataParentIdField is set.
     *
     * @example
     * ```typescript
     * { treeDataIdMapping: 'id' }
     * ```
     */
    treeDataIdMapping?: string;

    /**
     * Field name containing parent ID reference (Mode 2: Parent ID references)
     * Example: 'parentId', 'managerId', 'parentNodeId'
     *
     * Nodes with null or undefined parent ID are treated as root nodes.
     * Required when treeDataIdMapping is set.
     *
     * @example
     * ```typescript
     * // Data structure
     * [
     *   { id: 1, name: 'Alice', parentId: null },
     *   { id: 2, name: 'Bob', parentId: 1 },
     *   { id: 3, name: 'Charlie', parentId: 1 }
     * ]
     *
     * // Configuration
     * {
     *   treeDataIdMapping: 'id',
     *   treeDataParentIdField: 'parentId'
     * }
     * ```
     */
    treeDataParentIdField?: string;

    /**
     * Excludes child rows from a filtered tree result when the parent row matches the active filter.
     *
     * @default false
     */
    excludeChildrenWithFiltering?: boolean;

    /**
     * Removes every descendant record together with a deleted parent record.
     *
     * @default true
     */
    cascadeDelete?: boolean;
}

/**
 * Tree data state and operations
 * Manages normalized data and expansion state
 */
export interface ITreeDataState {
    /** Normalized hierarchical data (before expansion filtering) */
    data: NormalizedTreeRow[];
    /** Currently expanded node keys */
    expandedKeys: Set<string>;
}

/**
 * @hidden
 */
export type ReturnType = {
    result: Object[];
    count?: number;
    aggregates?: string;
    distinctCount?: number;
};

/**
 * Tree node expansion operations
 * Methods for controlling tree node visibility
 */
export interface ITreeDataOperations {
    /**
     * Toggle expansion state of a node
     * If expanded, collapse it; if collapsed, expand it.
     */
    toggleNodeExpansion(treeKey: string, treeRowData: TreeGridRow): void;
    /**
     * Guarantee the node identified by `treeKey` is expanded.
     */
    expandRow(treeKey: string, treeRowData: TreeGridRow): void;
    /**
     * Guarantee the node identified by `treeKey` is collapsed.
     */
    collapseRow(treeKey: string, treeRowData: TreeGridRow): void;


    generateTreeData(query: Query): ReturnType;
}

/**
 * Options that describe where a new record is inserted into a tree hierarchy.
 *
 * @private
 */
export interface ITreeAddOptions {
    /**
     * Insertion position relative to the anchor.
     *
     * - `Top` / `Bottom`: root level positions.
     * - `Above` / `Below`: sibling level positions relative to `anchorKey`.
     * - `Child`: child position under `anchorKey`.
     */
    position?: 'Top' | 'Bottom' | 'Above' | 'Below' | 'Child';
    /**
     * Anchor tree key used by the `Above`, `Below` and `Child` positions.
     * Ignored by the `Top` and `Bottom` positions.
     */
    anchorKey?: string | null;
    /**
     * Explicit root level insert index. Overrides the `Top` and `Bottom` positions.
     * Ignored by the `Above`, `Below` and `Child` positions.
     */
    insertIndex?: number;
}

/**
 * Result returned by a tree record insertion.
 *
 * @private
 */
export interface ITreeAddResult {
    /** Tree key assigned to the inserted record. */
    treeKey: string;
    /** The normalized tree row of the inserted record. */
    record: NormalizedTreeRow;
}

/**
 * Result returned by a tree record deletion.
 *
 * @private
 */
export interface ITreeDeleteResult {
    /** Every removed tree key, including the descendants of a cascading deletion. */
    removedKeys: string[];
    /** Every removed normalized record. */
    removedRecords: NormalizedTreeRow[];
}

/**
 * Complete tree data result including render data and CRUD operations
 */
export interface ITreeDataResult extends ITreeDataOperations {
    /** Render-ready data filtered by expansion state */
    renderData: NormalizedTreeRow[];
    /** All normalized data (unfiltered) */
    normalizedData: NormalizedTreeRow[];
    /** Current expansion state */
    expandedKeys: Set<string>;
    generateTreeData(query: Query): ReturnType;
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
    /** Reports whether Indent or Outdent is valid for the row at the given view index. */
    canReparentRow?: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) => boolean;
    /** Indents or outdent the row at the given view index with its subtree. */
    reparentRow?: (action: 'indent' | 'outdent', viewIndex: number, viewRows: TreeGridRow[]) =>
    { record: TreeGridRow; matches: (row: TreeGridRow) => boolean } | null;
    /**
     * Updates an existing tree record and preserves its tree metadata.
     *
     * @param {Record<string, unknown>} updatedData - Edited fields with the `treeKey` set.
     * @returns {boolean} True when a record was updated, false otherwise.
     */
    updateTreeRecord(updatedData: Record<string, unknown>): boolean;
    /**
     * Adds a new tree record at the requested position.
     *
     * @param {Record<string, unknown>} newRecord - Record to insert.
     * @param {ITreeAddOptions} [options] - Position and anchor options.
     * @returns {ITreeAddResult | null} The insertion result, or null when the record was not inserted.
     */
    addTreeRecord(newRecord: Record<string, unknown>, options?: ITreeAddOptions): ITreeAddResult | null;
    /**
     * Deletes a single tree record.
     *
     * @param {string | Record<string, unknown>} target - Tree key or record identity.
     * @returns {ITreeDeleteResult | null} The deletion result, or null when the record was not found.
     */
    deleteTreeRecord(target: string | Record<string, unknown>): ITreeDeleteResult | null;
    /**
     * Deletes multiple tree records in a single transaction.
     *
     * @param {Array<string | Record<string, unknown>>} targets - Tree keys or record identities.
     * @returns {ITreeDeleteResult} The aggregated deletion result.
     */
    deleteTreeRecordsBatch(targets: Array<string | Record<string, unknown>>): ITreeDeleteResult;
    /**
     * The Cell Edit commit strategy for a TreeGrid.
     *
     * Present only in tree mode. A flat grid has no strategy, so the flat Cell
     * Edit commit path stays unchanged.
     *
     * @private
     */
    cellEditStrategy?: TreeCellEditStrategy;
    /**
     * Expand every parent node in the hierarchy.
     */
    expandAll(): void;
    /**
     * Collapse every parent node in the hierarchy.
     */
    collapseAll(): void;
}

/**
 * Grid row with optional tree metadata
 * Extends base row interface with tree-specific properties
 */

/**
 * Grid row with optional tree metadata
 * Extends base row interface with tree-specific properties
 *
 * @private
 */
export interface TreeGridRow {
    // Tree properties (optional, present only when tree data is enabled)
    treeLevel?: number;
    treeKey?: string;
    treeParentKey?: string | null;
    isTreeParent?: boolean;
    isTreeExpanded?: boolean;
    index?: number;
    // Original data fields preserved
    [key: string]: any;
}


/**
 * Tree cell renderer context
 * Information provided to custom tree cell renderers
 */
export interface ITreeCellContext {
    /** The row data */
    row: NormalizedTreeRow;
    /** Column index */
    columnIndex: number;
    /** Row index in render data */
    rowIndex: number;
    /** Handler to toggle expansion */
    onToggleExpand: (treeKey: string) => void;
    /** Indentation level (treeLevel * indent pixels) */
    indentLevel: number;
}
