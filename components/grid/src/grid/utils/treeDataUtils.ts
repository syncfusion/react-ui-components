/**
 * TreeGrid Data Normalization Utilities.
 * Implements two-mode data transformation: nested children and self-referential parent IDs.
 * Both modes produce identical flat array output with tree metadata.
 */

import { isNullOrUndefined } from '@syncfusion/react-base';
import { TreeGridRow } from '../types/treeData.interfaces';

/**
 * Normalized row with tree metadata.
 *
 * @private
 */
export interface NormalizedTreeRow extends TreeGridRow {
    /** Depth level (0 = root). */
    treeLevel: number;
    /** Unique tree node identifier (e.g., '0', '0_0', '0_0_1'). */
    treeKey: string;
    /** Parent node's treeKey (null for root nodes). */
    treeParentKey: string | null;
    /** True if node has children. */
    isTreeParent: boolean;
    /** Initially true; managed by expansion state. */
    isTreeExpanded: boolean;
    /** Sequential position in flattened output array. */
    index: number;
    /** Original data preserved. */
    [key: string]: unknown;
}

/**
 * Mode 1: Normalize nested children array data.
 *
 * Recursively traverses a hierarchical data structure where children are nested
 * within parent objects via a specified field name. Produces flat array with
 * tree metadata (treeLevel, treeKey, treeParentKey, isTreeParent, index).
 *
 * @template T - Data row type.
 * @param {T[]} data - Root-level array of data rows (may contain children).
 * @param {TreeGridRow[]} parentTreeData - Parent rows for the current tree.
 * @param {TreeGridRow[]} flatTreeData - Flattened output rows for the current tree.
 * @param {Object.<string, TreeGridRow>} treeKeyCollection - Collection to store tree keys for quick lookup.
 * @param {string} childrenField - Field name containing children array.
 * @param {string | null} [parentKey] - Optional parent treeKey for recursion.
 * @param {number} [level=0] - Optional depth level for recursion.
 * @returns {NormalizedTreeRow[]} Flat array with normalized tree metadata.
 */
export function normalizeChildrenFieldData<T extends Record<string, unknown> = Record<string, unknown>>(
    data: T[],
    parentTreeData: TreeGridRow[],
    flatTreeData: TreeGridRow[],
    treeKeyCollection: { [key: string]: TreeGridRow },
    childrenField: string,
    parentKey?: string | null,
    level: number = 0
): NormalizedTreeRow[] {
    const result: NormalizedTreeRow[] = [];
    let outputIndex: number = 0;

    data.forEach((item: T, childIndex: number) => {
        const treeKey: string = parentKey !== undefined && parentKey !== null
            ? `${parentKey}_${childIndex}`
            : `${childIndex}`;

        const itemRecord: Record<string, unknown> = item as Record<string, unknown>;
        // eslint-disable-next-line security/detect-object-injection
        const children: T[] | undefined = itemRecord[childrenField] as T[] | undefined;
        const hasChildren: boolean = Array.isArray(children) && children.length > 0;

        const normalizedRow: NormalizedTreeRow = {
            ...item,
            treeLevel: level,
            treeKey,
            treeParentKey: parentKey !== undefined ? parentKey : null,
            isTreeParent: hasChildren,
            isTreeExpanded: true,
            index: outputIndex++
        };

        result.push(normalizedRow);
        flatTreeData.push(normalizedRow);
        treeKeyCollection[`${treeKey}`] = normalizedRow;

        if (isNullOrUndefined(normalizedRow.treeParentKey)) {
            parentTreeData.push(normalizedRow);
        }

        let childResults: NormalizedTreeRow[] = [];
        if (hasChildren) {
            childResults = normalizeChildrenFieldData(
                children,
                parentTreeData,
                flatTreeData,
                treeKeyCollection,
                childrenField,
                treeKey,
                level + 1
            );

            childResults.forEach((childRow: NormalizedTreeRow) => {
                childRow.index = outputIndex++;
            });
        }

        normalizedRow.childRecords = childResults;
    });

    return result;
}

/**
 * Mode 2: Normalize self-referential (parent ID) data.
 *
 * Builds a hierarchical structure from flat data using parent ID references.
 * First identifies root nodes (where parentId is null or undefined), then
 * recursively maps children. Produces flat array with identical metadata shape
 * to Mode 1 (treeLevel, treeKey, treeParentKey, isTreeParent, index).
 *
 * @template T - Data row type.
 * @param {T[]} data - Flat array of all data rows (with parent ID references).
 * @param {string} parentIdField - Field name containing parent ID reference.
 * @param {string} idField - Field name for unique ID.
 * @param {TreeGridRow[]} [parentTreeData] - Optional parent rows.
 * @param {TreeGridRow[]} [flatTreeData] - Optional flattened output rows.
 * @param {TreeGridRow[]} [treeKeyCollection] - Optional collection to store tree keys.
 * @returns {NormalizedTreeRow[]} Flat array with normalized tree metadata.
 */
export function normalizeParentIdData<T extends Record<string, unknown> = Record<string, unknown>>(
    data: T[],
    parentIdField: string,
    idField: string,
    parentTreeData?: TreeGridRow[],
    flatTreeData?: TreeGridRow[],
    treeKeyCollection?: { [key: string]: TreeGridRow }
): NormalizedTreeRow[] {

    const childrenMap: Map<string | number | null | undefined, T[]> = new Map<string | number | null | undefined, T[]>();

    data.forEach((item: T) => {
        const itemRecord: Record<string, unknown> = item as Record<string, unknown>;
        // eslint-disable-next-line security/detect-object-injection
        const parentId: unknown = itemRecord[parentIdField];
        const actualParentId: string | number | unknown = parentId === null || parentId === undefined ? '__root__' : parentId;
        const parentChildren: T[] | undefined = childrenMap.get(actualParentId as string | number);

        if (parentChildren) {
            parentChildren.push(item);
            return;
        }

        childrenMap.set(actualParentId as string | number, [item]);
    });

    const rootNodes: T[] = childrenMap.get('__root__') || [];

    const result: NormalizedTreeRow[] = [];
    let outputIndex: number = 0;

    const processNode: (
        node: T,
        treeKey: string,
        treeLevel: number,
        parentKey: string | null
    ) => NormalizedTreeRow[] | void = (
        node: T,
        treeKey: string,
        treeLevel: number,
        parentKey: string | null
    ): NormalizedTreeRow[] | void => {
        const nodeRecord: Record<string, unknown> = node as Record<string, unknown>;
        // eslint-disable-next-line security/detect-object-injection
        const nodeId: string | number | undefined = nodeRecord[idField] as string | number | undefined;
        const childrenOfNode: T[] = childrenMap.get(nodeId) || [];
        const hasChildren: boolean = childrenOfNode.length > 0;
        const localResult: NormalizedTreeRow[] = [];

        const normalizedRow: NormalizedTreeRow = {
            ...node,
            treeLevel,
            treeKey,
            treeParentKey: parentKey,
            isTreeParent: hasChildren,
            isTreeExpanded: true,
            index: outputIndex++,
            children: childrenOfNode
        };

        localResult.push(normalizedRow);
        flatTreeData.push(normalizedRow);
        treeKeyCollection[`${treeKey}`] = normalizedRow;

        if (parentTreeData && isNullOrUndefined(normalizedRow.treeParentKey)) {
            parentTreeData.push(normalizedRow);
        }

        const childRecord: NormalizedTreeRow[] = [];
        childrenOfNode.forEach((child: T, childIndex: number) => {
            const childTreeKey: string = `${treeKey}_${childIndex}`;
            const childData: NormalizedTreeRow[] = processNode(child, childTreeKey, treeLevel + 1, treeKey) as NormalizedTreeRow[];
            childRecord.push(...childData);
        });
        normalizedRow.childRecords = childRecord;
        return localResult;
    };

    rootNodes.forEach((rootNode: T, rootIndex: number) => {
        const rootTreeKey: string = `${rootIndex}`;
        processNode(rootNode, rootTreeKey, 0, null);
    });

    return result;
}

/**
 * Flatten tree by expansion state.
 *
 * Filters the normalized tree data based on expansion state, removing children
 * of collapsed parent nodes. Returns the final render-ready flat array.
 *
 * @template T - Normalized row type.
 * @param {T[]} normalizedData - Flat array of normalized rows.
 * @param {Set<string>} expandedKeys - Set of treeKeys currently expanded.
 * @returns {T[]} Render-ready flat array with only visible rows.
 */
export function flattenForRender<T extends NormalizedTreeRow = NormalizedTreeRow>(
    normalizedData: T[],
    expandedKeys: Set<string>
): T[] {
    if (!normalizedData || normalizedData.length === 0) {
        return [];
    }

    const result: T[] = [];

    normalizedData.forEach((row: T) => {
        if (row.treeLevel === 0) {
            result.push(row);
            return;
        }

        if (row.treeParentKey && expandedKeys.has(row.treeParentKey)) {
            result.push(row);
        }
    });

    return result;
}

/**
 * Validate tree data settings for mutual exclusivity.
 *
 * Ensures that only one tree data mode is active at a time.
 * Throws error if both nested and parent-ID modes are configured.
 *
 * @param {string} [childrenField] - Optional children field (Mode 1).
 * @param {string} [idMapping] - Optional ID field (Mode 2).
 * @param {string} [parentIdField] - Optional parent ID field (Mode 2).
 * @returns {void}
 * @throws {Error} If modes are mixed or incomplete.
 */
export function validateTreeDataModes(
    childrenField?: string,
    idMapping?: string,
    parentIdField?: string
): void {
    const hasMode1: boolean = !!childrenField;
    const hasMode2Part1: boolean = !!idMapping;
    const hasMode2Part2: boolean = !!parentIdField;

    if (hasMode1 && (hasMode2Part1 || hasMode2Part2)) {
        throw new Error(
            'Cannot mix tree data modes. Use either treeDataChildrenField (nested) OR treeDataIdMapping + treeDataParentIdField (parent ID), not both.'
        );
    }

    if ((hasMode2Part1 && !hasMode2Part2) || (!hasMode2Part1 && hasMode2Part2)) {
        throw new Error(
            'Mode 2 (parent ID) requires both treeDataIdMapping and treeDataParentIdField to be set.'
        );
    }
}

/**
 * Get all tree keys from normalized data.
 *
 * Extracts all unique treeKey values from a normalized data array.
 * Useful for initializing expansion state to all nodes expanded.
 *
 * @template T - Normalized row type.
 * @param {T[]} normalizedData - Flat array of normalized rows.
 * @returns {Set<string>} Set containing all treeKey values.
 */
export function getAllTreeKeys<T extends NormalizedTreeRow = NormalizedTreeRow>(
    normalizedData: T[]
): Set<string> {
    const keys: Set<string> = new Set<string>();

    normalizedData.forEach((row: T) => {
        keys.add(row.treeKey);
    });

    return keys;
}

/**
 * Describes how a record should be positioned relative to its drop target.
 *
 * @private
 */
export type TreeDropPosition = 'above' | 'below' | 'child';

/**
 * Resolved configuration and root collection used by the tree drag-and-drop helpers.
 *
 * @template T - Data row type.
 * @private
 */
export interface TreeHierarchyConfig<T> {
    /** Field holding nested children, when running in nested mode. */
    childrenField?: string;
    /** Field holding the parent reference, when running in self-referential mode. */
    parentIdField?: string;
    /** Field holding the unique id, when running in self-referential mode. */
    idField?: string;
    /** Root level records. */
    roots: T[];
    /** Flat record collection, used by self-referential mode. */
    records: T[];
}

/**
 * Identifies the field used to establish stable record identity.
 *
 * Positional `treeKey` values change whenever a tree is reordered, so drag-and-drop
 * prefers the configured id mapping and otherwise infers a primary-key-like field.
 * When the schema exposes no stable id, null is returned and callers fall back to
 * reference identity.
 *
 * @template T - Data row type.
 * @param {T[]} data - The source records.
 * @param {string} [idField] - Configured `treeDataIdMapping` field, when present.
 * @returns {Function} Identity accessor, or null when no stable id exists.
 */
export function getRecordIdentityAccessor<T extends Record<string, unknown>>(
    data: T[],
    idField?: string
): ((record: T) => string) | null {
    if (idField) {
        return (record: T): string => {
            // eslint-disable-next-line security/detect-object-injection
            const value: unknown = (record as Record<string, unknown>)[idField];
            return value === null || value === undefined ? '' : String(value);
        };
    }
    const candidateField: string | undefined = Object.keys((data[0] ?? {}) as Record<string, unknown>)
        .find((key: string): boolean => /(id)$/i.test(key));
    if (candidateField) {
        return (record: T): string => {
            // eslint-disable-next-line security/detect-object-injection
            const value: unknown = (record as Record<string, unknown>)[candidateField];
            return value === null || value === undefined ? '' : String(value);
        };
    }
    return null;
}

/**
 * Reads the direct children of a record for either supported tree data mode.
 *
 * @template T - Data row type.
 * @param {T} record - Record whose children are required.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T[]} Direct children of the record, or an empty array for a leaf.
 */
export function getDirectChildren<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): T[] {
    if (!record) {
        return [];
    }
    const childrenField: string | undefined = config.childrenField;
    if (childrenField) {
        // eslint-disable-next-line security/detect-object-injection
        const nested: unknown = (record as Record<string, unknown>)[childrenField];
        return Array.isArray(nested) ? nested as T[] : [];
    }
    const children: T[] = [];
    const parentIdField: string = config.parentIdField;
    const idField: string = config.idField;
    // eslint-disable-next-line security/detect-object-injection
    const recordId: unknown = (record as Record<string, unknown>)[idField];
    for (const candidate of config.records) {
        // eslint-disable-next-line security/detect-object-injection
        const candidateParentId: unknown = (candidate as Record<string, unknown>)[parentIdField];
        if (candidate !== record && candidateParentId === recordId) {
            children.push(candidate);
        }
    }
    return children;
}

/**
 * Resolves the authoritative hierarchical source array from a grid's datasource value.
 *
 * A grid's datasource is either a plain array or a `DataManager`. The `DataManager` wraps
 * the caller's array as `dataSource.json`, and the grid's row drag-and-drop commits a move
 * by replacing that array. Reading the `DataManager`'s `json` first therefore keeps
 * normalization, the rendered view and the drag-and-drop flow pointed at the same
 * collection, even after a previous move replaced it.
 *
 * @template T - Data row type.
 * @param {unknown} dataSource - The grid's datasource value.
 * @returns {T[] | null} The authoritative source array, or null when unavailable.
 * @private
 */
export function resolveTreeSourceArray<T>(dataSource: unknown): T[] | null {
    const nested: unknown = (dataSource as { dataSource?: { json?: unknown } })?.dataSource?.json;
    if (Array.isArray(nested)) {
        return nested as T[];
    }
    if (Array.isArray(dataSource)) {
        return dataSource as T[];
    }
    return null;
}

/**
 * Internal hooks a TreeGrid exposes so a sibling TreeGrid can perform a cross-grid
 * hierarchy move against it.
 *
 * Every member is read-only except `replaceSourceData`, which replaces the grid's
 * authoritative source array with a newly computed hierarchy. The registry holds no
 * hierarchy semantics of its own — it only lets two TreeGrids find each other.
 *
 * @template T - Data row type.
 * @private
 */
export interface ITreeDragHooks<T> {
    /** The grid's authoritative source array — the one normalization and rendering read from. */
    getSource: () => T[];
    /** Stable identity accessor for this grid's records, or null when no id field is configured. */
    identityOf: ((record: T) => string) | null;
    /** Builds the hierarchy descriptor for the supplied source array. */
    buildConfig: (source: T[]) => TreeHierarchyConfig<T> | null;
    /** Republishes normalized data and the rendered view after the source changed. */
    refreshTreeData: () => void;
    /** Schedules an identity-keyed expansion remap for the next normalization cycle. */
    queueExpansionRemap: (
        identityExpansion: Map<string, boolean>,
        forceExpand: Set<string>,
        identityAccessor?: (record: Record<string, unknown>) => string
    ) => void;
    /** The grid's current expanded tree keys. */
    getExpandedKeys: () => Set<string>;
    /** The grid's current normalized rows, used to map identity to expansion state. */
    getNormalizedData: () => NormalizedTreeRow[];
    /** Replaces the authoritative source array with a newly computed hierarchy. */
    replaceSourceData: (next: T[]) => void;
    /** Resolves the grid's own target record from one of its own rendered rows. */
    resolveTargetRecord: (row: Element, index: number) => T | null;
    /** Resolves the target's hierarchy level from this grid's rendered row. */
    resolveTargetLevel?: (row: Element, index: number) => number | null;
    /** Resolves trailing whitespace to the final root row when the pointer is below rendered rows. */
    resolveTrailingRootTarget?: (
        grid: Element,
        clientY: number
    ) => { row: HTMLTableRowElement; index: number } | null;
}

/**
 * Registry of TreeGrid drag hooks, keyed by grid id.
 *
 * @private
 */
const treeDragEndpoints: Map<string, ITreeDragHooks<unknown>> = new Map<string, ITreeDragHooks<unknown>>();

/**
 * Registers a TreeGrid's drag hooks and returns a disposer that unregisters them.
 *
 * The disposer only removes the entry when it still points at the supplied hooks, so a
 * remount that replaces the registration cannot be undone by the previous mount's cleanup.
 *
 * @template T - Data row type.
 * @param {string} id - Grid id.
 * @param {ITreeDragHooks<T>} hooks - Hooks exposed by the grid.
 * @returns {Function} Disposer that unregisters the hooks.
 * @private
 */
export function registerTreeDragEndpoint<T>(id: string, hooks: ITreeDragHooks<T>): () => void {
    treeDragEndpoints.set(id, hooks as ITreeDragHooks<unknown>);
    return (): void => {
        if (treeDragEndpoints.get(id) === hooks as ITreeDragHooks<unknown>) {
            treeDragEndpoints.delete(id);
        }
    };
}

/**
 * Looks up the drag hooks registered by a TreeGrid.
 *
 * @template T - Data row type.
 * @param {string} id - Grid id.
 * @returns {ITreeDragHooks<T> | undefined} The registered hooks, or undefined when the grid is not registered.
 * @private
 */
export function getTreeDragEndpoint<T>(id: string): ITreeDragHooks<T> | undefined {
    return treeDragEndpoints.get(id) as ITreeDragHooks<T> | undefined;
}

/**
 * Collects a record together with every descendant in pre-order.
 *
 * Treats a dragged parent and its complete subtree as one movable unit. A visited set
 * guards against cycles introduced by malformed data.
 *
 * @template T - Data row type.
 * @param {T} root - Root of the subtree to collect.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T[]} The root followed by all of its descendants.
 */
export function collectSubtree<T extends Record<string, unknown>>(
    root: T,
    config: TreeHierarchyConfig<T>
): T[] {
    const collected: T[] = [];
    const visited: Set<T> = new Set<T>();
    const visit: (record: T) => void = (record: T): void => {
        if (!record || visited.has(record)) {
            return;
        }
        visited.add(record);
        collected.push(record);
        getDirectChildren(record, config).forEach(visit);
    };
    visit(root);
    return collected;
}

/**
 * Collects every record in the hierarchy, including nested descendants.
 *
 * In nested mode children live inside their parent's children collection, so a lookup
 * restricted to the root array would never resolve a dragged child. Self-referential
 * mode already stores every record flat, so this returns that collection unchanged.
 * A visited set guards against cycles introduced by malformed data.
 *
 * @template T - Data row type.
 * @param {T[]} roots - Root level records.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T[]} Every record reachable from the roots, in pre-order.
 */
export function collectAllRecords<T extends Record<string, unknown>>(
    roots: T[],
    config: TreeHierarchyConfig<T>
): T[] {
    const collected: T[] = [];
    const visited: Set<T> = new Set<T>();
    const visit: (record: T) => void = (record: T): void => {
        if (!record || visited.has(record)) {
            return;
        }
        visited.add(record);
        collected.push(record);
        getDirectChildren(record, config).forEach(visit);
    };
    roots.forEach(visit);
    return collected;
}

/**
 * Locates a record and returns the sibling list that contains it.
 *
 * For nested mode this is the children array (or the root array) that directly holds the
 * record. For self-referential mode this is the flat record array.
 *
 * @template T - Data row type.
 * @param {T} record - Record to locate.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {{ list: T[], index: number } | null} Container and index, or null when not found.
 */
export function findRecordContainer<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): { list: T[]; index: number } | null {
    const childrenField: string | undefined = config.childrenField;
    if (childrenField) {
        const search: (list: T[]) => { list: T[]; index: number } | null =
            (list: T[]): { list: T[]; index: number } | null => {
                const index: number = list.indexOf(record);
                if (index !== -1) {
                    return { list, index };
                }
                for (const child of list) {
                    const found: { list: T[]; index: number } | null = search(getDirectChildren(child, config));
                    if (found) {
                        return found;
                    }
                }
                return null;
            };
        return search(config.roots);
    }
    const index: number = config.records.indexOf(record);
    return index === -1 ? null : { list: config.records, index };
}

/**
 * Produces a structural clone of a record, including its children when nested.
 *
 * Descendants are cloned so that an invalid drop can be discarded without having
 * mutated caller-owned data.
 *
 * @template T - Data row type.
 * @param {T} record - Record to clone.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T} Structural clone of the record.
 */
export function cloneTreeNode<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): T {
    const childrenField: string | undefined = config.childrenField;
    if (!childrenField) {
        return { ...record };
    }
    const clone: Record<string, unknown> = { ...record };
    // eslint-disable-next-line security/detect-object-injection
    clone[childrenField] = getDirectChildren(record, config)
        .map((child: T): T => cloneTreeNode(child, config));
    return clone as T;
}

/**
 * Detaches a record, together with its complete subtree, from the hierarchy in place.
 *
 * Nested mode removes the record from the sibling array that currently holds it, which
 * removes its whole nested subtree with it. Self-referential mode removes the record from
 * the flat collection so its descendants are no longer reachable.
 *
 * @template T - Data row type.
 * @param {T} record - Record to detach.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {boolean} True when the record was found and detached.
 */
export function detachNode<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): boolean {
    const container: { list: T[]; index: number } | null = findRecordContainer(record, config);
    if (!container) {
        return false;
    }
    container.list.splice(container.index, 1);
    return true;
}

/**
 * Inserts records relative to a target according to the requested drop position.
 *
 * Nested mode splices into the target's own sibling list for `above` and `below`, and
 * appends into the target's children collection for `child`. Self-referential mode
 * rewrites only the moved root's parent reference so nested descendants travel intact.
 *
 * @template T - Data row type.
 * @param {T[]} recordsToInsert - Moving roots, already detached, in the order they should be placed.
 * @param {T} target - Target record.
 * @param {TreeDropPosition} position - Requested placement relative to the target.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {boolean} True when the records were inserted.
 */
export function insertNode<T extends Record<string, unknown>>(
    recordsToInsert: T[],
    target: T,
    position: TreeDropPosition,
    config: TreeHierarchyConfig<T>
): boolean {
    if (!recordsToInsert.length || !target) {
        return false;
    }
    const childrenField: string | undefined = config.childrenField;
    if (childrenField) {
        if (position === 'child') {
            // eslint-disable-next-line security/detect-object-injection
            const existing: unknown = (target as Record<string, unknown>)[childrenField];
            const childList: T[] = Array.isArray(existing) ? existing as T[] : [];
            childList.push(...recordsToInsert);
            // eslint-disable-next-line security/detect-object-injection
            (target as Record<string, unknown>)[childrenField] = childList;
            return true;
        }
        const targetContainer: { list: T[]; index: number } | null = findRecordContainer(target, config);
        if (!targetContainer) {
            return false;
        }
        const insertAt: number = position === 'above' ? targetContainer.index : targetContainer.index + 1;
        targetContainer.list.splice(insertAt, 0, ...recordsToInsert);
        return true;
    }
    const parentIdField: string = config.parentIdField;
    const idField: string = config.idField;
    const targetContainerSelfRef: { list: T[]; index: number } | null = findRecordContainer(target, config);
    if (!targetContainerSelfRef) {
        return false;
    }
    // Only the moving *roots* change their parentId. Their descendants travel
    // intact so the moved subtree's internal hierarchy survives the drag.
    if (position === 'child') {
        // eslint-disable-next-line security/detect-object-injection
        const targetId: unknown = (target as Record<string, unknown>)[idField];
        for (const root of recordsToInsert) {
            // eslint-disable-next-line security/detect-object-injection
            (root as Record<string, unknown>)[parentIdField] = targetId;
        }
        targetContainerSelfRef.list.splice(targetContainerSelfRef.index + 1, 0, ...recordsToInsert);
        return true;
    }
    // eslint-disable-next-line security/detect-object-injection
    const targetParentId: unknown = (target as Record<string, unknown>)[parentIdField];
    for (const root of recordsToInsert) {
        // eslint-disable-next-line security/detect-object-injection
        (root as Record<string, unknown>)[parentIdField] = targetParentId;
    }
    const insertAtSelfRef: number = position === 'above' ?
        targetContainerSelfRef.index : targetContainerSelfRef.index + 1;
    targetContainerSelfRef.list.splice(insertAtSelfRef, 0, ...recordsToInsert);
    return true;
}

/**
 * Determines whether moving a record set onto a target would be invalid.
 *
 * A drop is rejected when the target is one of the moving roots, when the target is any
 * descendant of a moving root, or when two moving roots overlap — one being a descendant of
 * the other — because the overlapping record would then be moved twice. These checks run
 * before any mutation, so a rejected drop leaves the hierarchy untouched. The validation is
 * position-agnostic: a self-drop, descendant drop, or duplicate drop is rejected for `Above`,
 * `Below` and `Child` alike.
 *
 * @template T - Data row type.
 * @param {T[]} movingRoots - The roots that are relocated. Each root travels with its
 * complete subtree, so the roots must not overlap.
 * @param {T} target - Candidate drop target.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {boolean} True when the drop is invalid and must be cancelled.
 */
export function isInvalidTreeDrop<T extends Record<string, unknown>>(
    movingRoots: T[],
    target: T,
    config: TreeHierarchyConfig<T>
): boolean {
    if (!movingRoots.length || !target) {
        return true;
    }
    const movingSet: Set<T> = new Set<T>(movingRoots);
    if (movingSet.has(target)) {
        return true;
    }
    // A target that is a descendant of any moving root would create a cycle.
    for (const movingRoot of movingRoots) {
        const descendants: T[] = collectSubtree(movingRoot, config)
            .filter((record: T): boolean => record !== movingRoot);
        for (const descendant of descendants) {
            if (descendant === target) {
                return true;
            }
        }
    }
    // The target must not already sit inside one of the moving subtrees.
    for (const movingRoot of movingRoots) {
        const inSubtree: T[] = collectSubtree(movingRoot, config);
        for (const candidate of inSubtree) {
            if (candidate === target) {
                return true;
            }
        }
    }
    // Two moving roots must not overlap. A root that is a descendant of another root is
    // already carried by that root's subtree, so moving it as a root of its own would
    // insert the same record twice.
    for (const movingRoot of movingRoots) {
        for (const otherRoot of movingRoots) {
            if (otherRoot === movingRoot) {
                continue;
            }
            const descendants: T[] = collectSubtree(otherRoot, config)
                .filter((record: T): boolean => record !== otherRoot);
            if (descendants.includes(movingRoot)) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Produces the next hierarchy for a grid after moving a set of roots out of it.
 *
 * The computation is pure: it never mutates the supplied source. The caller can therefore
 * compute both the source's and the destination's next hierarchy first, validate them, and
 * only then commit both replacements. When the move is rejected or a commit fails, the
 * original collections are still intact.
 *
 * In nested mode the moved roots are removed from the sibling list that holds them, which
 * carries their complete subtree with them. In self-referential mode the roots are removed
 * from the flat collection so their descendants are no longer reachable through the parent
 * reference.
 *
 * @template T - Data row type.
 * @param {T[]} source - The grid's current authoritative source collection.
 * @param {T[]} rootsToRemove - The moving roots, already resolved against this hierarchy.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T[]} The next source collection, with the moving roots removed.
 * @private
 */
export function computeSourceAfterRemoval<T extends Record<string, unknown>>(
    source: T[],
    rootsToRemove: T[],
    config: TreeHierarchyConfig<T>
): T[] {
    const removalSet: Set<T> = new Set<T>(rootsToRemove);
    if (!removalSet.size) {
        return source.slice();
    }
    const next: T[] = [];
    const appendWithoutRemoved: (list: T[]) => T[] = (list: T[]): T[] => {
        const result: T[] = [];
        for (const item of list) {
            if (removalSet.has(item)) {
                continue;
            }
            result.push(item);
        }
        return result;
    };
    if (config.childrenField) {
        // Nested mode: rebuild the hierarchy with the removed roots filtered out of every
        // sibling list. Descendants of a removed root disappear with it because the root
        // itself is no longer reachable from any list.
        const rebuild: (list: T[]) => T[] = (list: T[]): T[] => {
            const result: T[] = [];
            for (const item of list) {
                if (removalSet.has(item)) {
                    continue;
                }
                const children: T[] = getDirectChildren(item, config);
                if (children.length) {
                    const clone: Record<string, unknown> = { ...item };
                    // eslint-disable-next-line security/detect-object-injection
                    clone[config.childrenField as string] = rebuild(children);
                    result.push(clone as T);
                    continue;
                }
                result.push(item);
            }
            return result;
        };
        next.push(...rebuild(source));
        return next;
    }
    // Self-referential mode: the collection is flat, so the roots are filtered out directly.
    // Their descendants are removed as well because they would otherwise be orphaned.
    const removedIdentities: Set<T> = new Set<T>(rootsToRemove);
    for (const root of rootsToRemove) {
        for (const descendant of collectSubtree(root, config)) {
            removedIdentities.add(descendant);
        }
    }
    next.push(...appendWithoutRemoved(source).filter((item: T): boolean => !removedIdentities.has(item)));
    return next;
}

/**
 * Produces the next hierarchy for a grid after inserting a set of roots into it.
 *
 * The computation is pure: it never mutates the supplied source, the target, or the
 * inserted records. The inserted records keep their identity and their complete subtree,
 * so the destination renders the same hierarchy the source held.
 *
 * @template T - Data row type.
 * @param {T[]} source - The destination grid's current authoritative source collection.
 * @param {T[]} rootsToInsert - The moving roots, in the order they must be placed.
 * @param {T} target - The destination's own target record.
 * @param {TreeDropPosition} position - Requested placement relative to the target.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration of the destination.
 * @param {TreeHierarchyConfig<T>} [sourceConfig] - Active hierarchy configuration of the origin
 * grid. Self-referential mode needs it to collect the moved roots' descendants, which live in
 * the origin grid's collection rather than the destination's.
 * @returns {T[] | null} The next source collection, or null when the target cannot be located.
 * @private
 */
export function computeDestinationAfterInsert<T extends Record<string, unknown>>(
    source: T[],
    rootsToInsert: T[],
    target: T,
    position: TreeDropPosition,
    config: TreeHierarchyConfig<T>,
    sourceConfig?: TreeHierarchyConfig<T>
): T[] | null {
    if (!target || !rootsToInsert.length) {
        return null;
    }
    const next: T[] = source.slice();
    const targetContainer: { list: T[]; index: number } | null = findRecordContainer(target, config);
    if (!targetContainer) {
        return null;
    }
    if (config.childrenField) {
        if (position === 'child') {
            // The target gains the moved roots as children. The target's own record is
            // reused so the destination keeps its identity, but its children collection is
            // replaced with the new one so the original array is not mutated.
            //
            // The target can sit at any depth, so the hierarchy is rebuilt rather than
            // patched in place — a root-only lookup would miss every nested target.
            const targetClone: Record<string, unknown> = { ...target };
            // eslint-disable-next-line security/detect-object-injection
            const existingChildren: unknown = targetClone[config.childrenField];
            const childList: T[] = Array.isArray(existingChildren) ? (existingChildren as T[]).slice() : [];
            childList.push(...rootsToInsert);
            // eslint-disable-next-line security/detect-object-injection
            targetClone[config.childrenField] = childList;
            let replaced: boolean = false;
            const rebuildWithNewChildren: (list: T[]) => T[] = (list: T[]): T[] => {
                const result: T[] = [];
                for (const item of list) {
                    if (item === target) {
                        result.push(targetClone as T);
                        replaced = true;
                        continue;
                    }
                    const children: T[] = getDirectChildren(item, config);
                    if (children.length) {
                        const clone: Record<string, unknown> = { ...item };
                        // eslint-disable-next-line security/detect-object-injection
                        clone[config.childrenField as string] = rebuildWithNewChildren(children);
                        result.push(clone as T);
                        continue;
                    }
                    result.push(item);
                }
                return result;
            };
            const rebuilt: T[] = rebuildWithNewChildren(next);
            return replaced ? rebuilt : null;
        }
        // `Above` and `Below` place the moved roots in the target's own sibling list.
        // `findRecordContainer` already resolved the exact list that holds the target, so
        // the hierarchy is rebuilt by replacing that one list with the new sibling list.
        const siblingList: T[] = targetContainer.list;
        const insertAt: number = position === 'above' ? targetContainer.index : targetContainer.index + 1;
        const nextSiblings: T[] = siblingList.slice();
        nextSiblings.splice(insertAt, 0, ...rootsToInsert);
        // The sibling list is either the root collection or a nested children collection.
        // Rebuild the hierarchy so the new sibling list replaces the old one in place.
        const rebuildWithSiblings: (list: T[]) => T[] = (list: T[]): T[] => {
            if (list === siblingList) {
                return nextSiblings;
            }
            const result: T[] = [];
            for (const item of list) {
                const children: T[] = getDirectChildren(item, config);
                if (children.length) {
                    const clone: Record<string, unknown> = { ...item };
                    // eslint-disable-next-line security/detect-object-injection
                    clone[config.childrenField as string] = rebuildWithSiblings(children);
                    result.push(clone as T);
                    continue;
                }
                result.push(item);
            }
            return result;
        };
        return rebuildWithSiblings(source);
    }
    // Self-referential mode: the moved roots change their parent reference and are spliced
    // into the flat collection next to the target. Their descendants are carried over as well,
    // because the flat collection is the only place the descendants live in this mode — the
    // moved root alone would arrive at the destination without its subtree.
    const parentIdField: string = config.parentIdField;
    const idField: string = config.idField;
    // eslint-disable-next-line security/detect-object-injection
    const targetId: unknown = (target as Record<string, unknown>)[idField];
    // eslint-disable-next-line security/detect-object-injection
    const targetParentId: unknown = (target as Record<string, unknown>)[parentIdField];
    const preparedRoots: T[] = rootsToInsert.map((root: T): T => {
        const clone: Record<string, unknown> = { ...root };
        // eslint-disable-next-line security/detect-object-injection
        clone[parentIdField] = position === 'child' ? targetId : targetParentId;
        return clone as T;
    });
    // The descendants keep their own parent references, so the moved subtree's internal
    // hierarchy survives the transfer unchanged. They are collected against the origin grid's
    // hierarchy, because that is where they live before the transfer.
    const movedDescendants: T[] = [];
    const originConfig: TreeHierarchyConfig<T> = sourceConfig ?? config;
    for (const root of rootsToInsert) {
        for (const descendant of collectSubtree(root, originConfig)) {
            if (descendant !== root && !movedDescendants.includes(descendant)) {
                movedDescendants.push(descendant);
            }
        }
    }
    const insertAt: number = position === 'above' ? targetContainer.index : targetContainer.index + 1;
    const result: T[] = next.slice();
    result.splice(insertAt, 0, ...preparedRoots, ...movedDescendants);
    return result;
}


/**
 * Finds the parent record of a record in either supported tree data mode.
 *
 * @template T - Data row type.
 * @param {T} record - Record whose parent is required.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {T | null} The parent record, or null for a root record.
 * @private
 */
export function findParentRecord<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): T | null {
    if (config.childrenField) {
        return collectAllRecords(config.roots, config)
            .find((candidate: T): boolean => getDirectChildren(candidate, config).includes(record)) ?? null;
    }
    // eslint-disable-next-line security/detect-object-injection
    const parentId: unknown = (record as Record<string, unknown>)[config.parentIdField];
    if (parentId === null || parentId === undefined) {
        return null;
    }
    return config.records.find((candidate: T): boolean =>
        // eslint-disable-next-line security/detect-object-injection
        candidate !== record && (candidate as Record<string, unknown>)[config.idField] === parentId) ?? null;
}

/**
 * Indents a record, with its complete subtree, as the last child of the target in place.
 *
 * @template T - Data row type.
 * @param {T} record - Record to indent.
 * @param {T} target - Record that becomes the new parent.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {boolean} True when the record was moved.
 * @private
 */
export function indentNode<T extends Record<string, unknown>>(
    record: T,
    target: T,
    config: TreeHierarchyConfig<T>
): boolean {
    if (!record || !target || record === target || isInvalidTreeDrop([record], target, config)) {
        return false;
    }
    if (!detachNode(record, config)) {
        return false;
    }
    return insertNode([record], target, 'child', config);
}

/**
 * Outdent a record, with its complete subtree, to sit immediately after its former parent.
 *
 * A record leaving a root parent gets a `null` parent reference in self-referential mode.
 *
 * @template T - Data row type.
 * @param {T} record - Record to outdent.
 * @param {TreeHierarchyConfig<T>} config - Active hierarchy configuration.
 * @returns {boolean} True when the record was moved.
 * @private
 */
export function outdentNode<T extends Record<string, unknown>>(
    record: T,
    config: TreeHierarchyConfig<T>
): boolean {
    const parent: T | null = findParentRecord(record, config);
    if (!record || !parent || !detachNode(record, config)) {
        return false;
    }
    const inserted: boolean = insertNode([record], parent, 'below', config);
    if (inserted && !config.childrenField && record[config.parentIdField] === undefined) {
        // eslint-disable-next-line security/detect-object-injection
        (record as Record<string, unknown>)[config.parentIdField] = null;
    }
    return inserted;
}
