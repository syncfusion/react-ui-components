/**
 * Tree edit hook - Manages Normal-mode CRUD operations for TreeGrid data.
 *
 * The hook owns the tree specific part of a CRUD operation: locating the target
 * record, mutating the authoritative hierarchical source collection and rebuilding
 * the hierarchy afterwards. The generic editing pipeline stays in `useEdit`, which
 * calls into this hook through the tree module.
 *
 * The hook is deliberately free of the row drag-and-drop pipeline. It reads and
 * writes the same authoritative source collection the normalizer uses, but it never
 * computes drop zones, never reorders records and never renumbers a hierarchy on
 * its own. The expansion state is preserved through the identity keyed remap seam
 * that the tree data hook owns, so editing and reordering share one mechanism
 * instead of two competing ones.
 */

import { useCallback, RefObject } from 'react';
import {
    decodeTreeKeyPath,
    walkNestedSource,
    findByIdField,
    getRecordId,
    collectDescendantTreeKeys,
    findNormalizedTreeKey,
    buildNormalizedRecord,
    applyEditableFields,
    countRootRecords
} from '../utils/treeEditUtils';
import { NormalizedTreeRow } from '../utils/treeDataUtils';
import { ITreeAddOptions, ITreeAddResult, ITreeDeleteResult, TreeGridRow } from '../types/treeData.interfaces';
import { safeGet, safeSet } from '../utils/safeAccess';

/**
 * Configuration the tree edit hook needs to locate records inside the hierarchy.
 *
 * @private
 */
export interface TreeEditSettings {
    /** Enable tree data mode. */
    enabled: boolean;
    /** Field name for nested children (Mode 1). */
    treeDataChildrenField?: string;
    /** Field name for unique ID (Mode 2). */
    treeDataIdMapping?: string;
    /** Field name for parent ID reference (Mode 2). */
    treeDataParentIdField?: string;
    /** Removes every descendant together with a deleted parent. */
    cascadeDelete?: boolean;
}

/**
 * Collaborators the tree edit hook works with.
 *
 * Every collaborator is a narrow seam owned by the tree data hook. The edit module
 * never reaches into the drag-and-drop pipeline and never reimplements the
 * normalization routine.
 *
 * @private
 */
export interface TreeEditContext {
    /** Ref holding the authoritative source collection. */
    treeSourceDataRef: RefObject<TreeGridRow[]>;
    /** Ref holding the normalized rows keyed by tree key. */
    treeKeyCollectionRef: RefObject<{ [key: string]: TreeGridRow }>;
    /** Active tree configuration. */
    settings: TreeEditSettings;
    /**
     * Rebuilds the hierarchy from the mutated source collection and publishes the
     * refreshed view.
     */
    rebuildTree: () => void;
    /**
     * Captures the current expansion state by stable record identity and schedules a
     * remap for the next normalization cycle.
     *
     * @param {string[]} [forceExpandIds] - Identities that must be expanded afterwards.
     */
    captureExpansion: (forceExpandIds?: string[]) => void;
    /**
     * Resolves the stable identity of a record, or null when the hierarchy exposes
     * no identifier field.
     */
    identityAccessor: ((record: Record<string, unknown>) => string) | null;
}

/**
 * Result object returned by the internal tree edit hook.
 *
 * @private
 */
export interface UseTreeEditResult {
    /**
     * Update an existing tree record. Preserves the tree metadata of the record.
     */
    updateTreeRecord: (updatedData: Record<string, unknown>) => boolean;
    /**
     * Add a new tree record at the requested position.
     */
    addTreeRecord: (newRecord: Record<string, unknown>, options?: ITreeAddOptions) => ITreeAddResult | null;
    /**
     * Delete a single tree record, cascading over its descendants by default.
     */
    deleteTreeRecord: (target: string | Record<string, unknown>) => ITreeDeleteResult | null;
    /**
     * Delete multiple tree records in a single transaction.
     */
    deleteTreeRecordsBatch: (targets: Array<string | Record<string, unknown>>) => ITreeDeleteResult;
}

/**
 * Hook that performs Normal-mode CRUD operations against a tree hierarchy.
 *
 * Every operation mutates the authoritative source collection in place, rebuilds the
 * hierarchy and publishes the refreshed view, so the grid renders the result in the
 * same render cycle as the call.
 *
 * @param {TreeEditContext} context - Collaborators owned by the tree data hook.
 * @returns {UseTreeEditResult} The tree CRUD operations.
 * @private
 */
export function useTreeEdit(context: TreeEditContext): UseTreeEditResult {
    const { treeSourceDataRef, treeKeyCollectionRef, settings, rebuildTree, captureExpansion, identityAccessor } = context;

    // The source collection the operations mutate. Read through the ref so an
    // in-place mutation stays visible to the caller that owns the collection.
    const getSource: () => TreeGridRow[] = useCallback((): TreeGridRow[] => {
        return treeSourceDataRef.current ?? [];
    }, [treeSourceDataRef]);

    /**
     * Resolves the tree key of a delete target.
     *
     * A string target is treated as a tree key. A record target is matched by its
     * identifier value when an identifier field is configured, and by its record
     * reference otherwise.
     *
     * The reference match matters for a multi record delete. The tree keys are
     * positional, so a removal renumbers the siblings and every key captured
     * before the delete goes stale. Matching the record by reference resolves the
     * target against the current hierarchy, so each record of the batch is
     * removed exactly once.
     */
    const resolveTargetKey: (target: string | Record<string, unknown>) => string | undefined =
        useCallback((target: string | Record<string, unknown>): string | undefined => {
            if (typeof target === 'string') {
                return safeGet<TreeGridRow>(treeKeyCollectionRef.current, target) ? target : undefined;
            }
            if (!target) {
                return undefined;
            }
            const idField: string = settings.treeDataIdMapping ?? '';
            if (idField) {
                const idValue: unknown = safeGet<unknown>(target, idField);
                if (idValue !== undefined && idValue !== null) {
                    const key: string | undefined =
                        findNormalizedTreeKey(idValue as string | number, idField, treeKeyCollectionRef.current);
                    if (key) {
                        return key;
                    }
                }
            }
            // The identity accessor resolves a stable identity for the record. It is
            // used when no identifier field is configured, and as the fallback when
            // the identifier lookup did not match.
            //
            // The identity is needed for a multi record delete. The tree keys are
            // positional, so a removal renumbers the siblings and every key captured
            // before the delete goes stale. The identity survives the renumbering, so
            // each record of the batch is resolved against the current hierarchy and
            // removed exactly once.
            if (identityAccessor) {
                const targetIdentity: string = identityAccessor(target);
                if (targetIdentity !== '') {
                    const collectionKeys: string[] = Object.keys(treeKeyCollectionRef.current);
                    for (let index: number = 0; index < collectionKeys.length; index++) {
                        const key: string = safeGet<string>(collectionKeys, index);
                        const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, key);
                        if (row && identityAccessor(row as Record<string, unknown>) === targetIdentity) {
                            return row.treeKey as string;
                        }
                    }
                }
            }
            // Without a stable identity the record reference identifies the row.
            const collectionKeys: string[] = Object.keys(treeKeyCollectionRef.current);
            for (let index: number = 0; index < collectionKeys.length; index++) {
                const key: string = safeGet<string>(collectionKeys, index);
                const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, key);
                if (row === target || (row && row === (target as unknown as TreeGridRow))) {
                    return row.treeKey as string;
                }
            }
            // A partial record that carries only a tree key names its target
            // directly. The key is only used when it still resolves, because a
            // removal renumbers the siblings.
            const recordTreeKey: unknown = safeGet<unknown>(target as Record<string, unknown>, 'treeKey');
            if (typeof recordTreeKey === 'string' &&
                safeGet<TreeGridRow>(treeKeyCollectionRef.current, recordTreeKey)) {
                return recordTreeKey;
            }
            return undefined;
        }, [settings.treeDataIdMapping, treeKeyCollectionRef, identityAccessor]);

    /**
     * Updates an existing tree record in place.
     *
     * The scalar fields of the update are written to the source record and to the
     * normalized row. The tree metadata stays untouched, so the hierarchy keeps its
     * shape across the edit.
     */
    const updateTreeRecord: (updatedData: Record<string, unknown>) => boolean =
        useCallback((updatedData: Record<string, unknown>): boolean => {
            if (!settings.enabled) {
                return false;
            }
            const treeKey: string | undefined = updatedData['treeKey'] as string | undefined;
            if (!treeKey) {
                return false;
            }
            const existing: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, treeKey);
            if (!existing) {
                return false;
            }
            const source: TreeGridRow[] = getSource();
            if (settings.treeDataChildrenField) {
                // Mode 1: walk the nested source along the tree key path.
                const path: number[] = decodeTreeKeyPath(treeKey);
                const sourceRecord: TreeGridRow | undefined =
                    walkNestedSource<TreeGridRow>(source, path, settings.treeDataChildrenField);
                if (sourceRecord) {
                    applyEditableFields(sourceRecord, updatedData);
                }
            } else if (settings.treeDataIdMapping) {
                // Mode 2: the source is flat, so the record is located by its id.
                const idValue: string | number | undefined =
                    getRecordId(existing as Record<string, unknown>, settings.treeDataIdMapping);
                const sourceRecord: TreeGridRow | undefined = idValue === undefined ? undefined :
                    findByIdField<TreeGridRow>(source, idValue, settings.treeDataIdMapping);
                if (sourceRecord) {
                    applyEditableFields(sourceRecord, updatedData);
                }
            }
            // Rebuild the normalized row so the tree metadata of the edited record
            // stays consistent with the new scalar values.
            const rebuilt: NormalizedTreeRow = buildNormalizedRecord(
                existing as NormalizedTreeRow,
                updatedData
            );
            safeSet(treeKeyCollectionRef.current, treeKey, rebuilt);
            // An edit does not change the shape of the hierarchy, but the rebuild
            // renumbers the tree keys of the records that follow the edited one.
            // The identity keyed remap keeps the expansion state attached to the
            // records rather than to their positions.
            captureExpansion();
            rebuildTree();
            return true;
        }, [settings.enabled, settings.treeDataChildrenField, settings.treeDataIdMapping,
            getSource, treeKeyCollectionRef, captureExpansion, rebuildTree]);

    /**
     * Resolves the parent tree key and the sibling index of an insertion position.
     */
    const resolveInsertion: (
        position: string, anchorKey?: string | null
    ) => { parentTreeKey: string | null; childIndex: number } =
        useCallback((position: string, anchorKey?: string | null): { parentTreeKey: string | null; childIndex: number } => {
            const source: TreeGridRow[] = getSource();
            if (position === 'Bottom') {
                return { parentTreeKey: null, childIndex: countRootRecords(source, settings.treeDataParentIdField) };
            }
            if (position === 'Top') {
                return { parentTreeKey: null, childIndex: 0 };
            }
            // Above, Below and Child require an anchor. A missing anchor falls back to Top.
            const anchor: TreeGridRow | undefined = anchorKey ?
                safeGet<TreeGridRow>(treeKeyCollectionRef.current, anchorKey) :
                undefined;
            if (!anchor) {
                return { parentTreeKey: null, childIndex: 0 };
            }
            const anchorPath: number[] = decodeTreeKeyPath(anchor.treeKey as string);
            const anchorChildIndex: number = anchorPath.length ? anchorPath[anchorPath.length - 1] : 0;
            const anchorParentKey: string | null = (anchor.treeParentKey as string | null) ?? null;
            if (position === 'Above') {
                return { parentTreeKey: anchorParentKey, childIndex: anchorChildIndex };
            }
            if (position === 'Below') {
                return { parentTreeKey: anchorParentKey, childIndex: anchorChildIndex + 1 };
            }
            // Child
            return {
                parentTreeKey: anchor.treeKey as string,
                childIndex: Array.isArray(anchor.childRecords) ? anchor.childRecords.length : 0
            };
        }, [getSource, settings.treeDataParentIdField, treeKeyCollectionRef]);

    /**
     * Adds a new tree record at the requested position.
     *
     * The record is inserted into the authoritative source collection, then the
     * hierarchy is rebuilt so the normalized row, the tree key collection and the
     * rendered view all expose the new record.
     */
    const addTreeRecord: (
        newRecord: Record<string, unknown>, options?: ITreeAddOptions
    ) => ITreeAddResult | null = useCallback((
        newRecord: Record<string, unknown>, options?: ITreeAddOptions
    ): ITreeAddResult | null => {
        if (!settings.enabled || !newRecord) {
            return null;
        }
        const source: TreeGridRow[] = getSource();
        const position: string = options?.position ?? 'Top';
        const anchorKey: string | null | undefined = options?.anchorKey;
        const insertion: { parentTreeKey: string | null; childIndex: number } =
            resolveInsertion(position, anchorKey);
        const parentTreeKey: string | null = insertion.parentTreeKey;
        const childIndex: number = options?.insertIndex !== undefined && !parentTreeKey
            ? options.insertIndex
            : insertion.childIndex;

        // The anchor of a child insertion must be expanded, otherwise the new record
        // stays hidden behind a collapsed parent.
        const forceExpandIds: string[] = [];
        const anchor: TreeGridRow | undefined = anchorKey ?
            safeGet<TreeGridRow>(treeKeyCollectionRef.current, anchorKey) :
            undefined;
        if (position === 'Child' && anchor && identityAccessor) {
            forceExpandIds.push(identityAccessor(anchor as Record<string, unknown>));
        }
        captureExpansion(forceExpandIds);

        if (settings.treeDataChildrenField) {
            // Mode 1: insert into the nested children array of the resolved parent.
            const childrenField: string = settings.treeDataChildrenField;
            if (!parentTreeKey) {
                source.splice(childIndex, 0, newRecord as TreeGridRow);
            } else {
                const path: number[] = decodeTreeKeyPath(parentTreeKey);
                const parentRecord: TreeGridRow | undefined =
                    walkNestedSource<TreeGridRow>(source, path, childrenField);
                if (parentRecord) {
                    const children: TreeGridRow[] | undefined =
                        safeGet<TreeGridRow[]>(parentRecord as Record<string, unknown>, childrenField);
                    if (Array.isArray(children)) {
                        children.splice(childIndex, 0, newRecord as TreeGridRow);
                    } else {
                        safeSet(parentRecord as Record<string, unknown>, childrenField, [newRecord as TreeGridRow]);
                    }
                } else {
                    // The resolved parent no longer exists, so the record becomes a root.
                    source.splice(childIndex, 0, newRecord as TreeGridRow);
                }
            }
        } else if (settings.treeDataParentIdField) {
            // Mode 2: insert into the flat source and point the record at its parent.
            if (position === 'Child' && anchor) {
                const parentIdValue: unknown = settings.treeDataIdMapping
                    ? safeGet<unknown>(anchor as Record<string, unknown>, settings.treeDataIdMapping)
                    : null;
                safeSet(newRecord as Record<string, unknown>, settings.treeDataParentIdField, parentIdValue);
            } else if (parentTreeKey) {
                // The insertion resolved a parent through the anchor (Above /
                // Below sibling of the anchor, or an explicit insertIndex under
                // a parent), so the record must point at that parent's id.
                // Writing null here used to drop the record at root level,
                // ignoring the paste target's hierarchy.
                const parentRecord: TreeGridRow | undefined =
                    safeGet<TreeGridRow>(treeKeyCollectionRef.current, parentTreeKey);
                const parentIdValue: unknown = parentRecord && settings.treeDataIdMapping
                    ? safeGet<unknown>(parentRecord as Record<string, unknown>, settings.treeDataIdMapping)
                    : null;
                safeSet(newRecord as Record<string, unknown>, settings.treeDataParentIdField, parentIdValue);
            } else {
                safeSet(newRecord as Record<string, unknown>, settings.treeDataParentIdField, null);
            }
            // The `childIndex` from resolveInsertion is the anchor's index among
            // its siblings in the normalized hierarchy, which is meaningless
            // against the flat source (records of different parents are
            // interleaved). Splicing at that index dropped the record before
            // the target hierarchy, so a Below paste appeared above the
            // target. The flat position is derived from the anchor's own
            // index instead: Below inserts right after the anchor, Above
            // right before it, so the rebuilt sibling order matches the
            // Nested-Children placement.
            let flatIndex: number = childIndex;
            const anchorIdentity: string | number | null = anchor && identityAccessor
                ? identityAccessor(anchor as Record<string, unknown>)
                : null;
            for (let index: number = 0; index < source.length; index++) {
                const sourceRecord: TreeGridRow = safeGet<TreeGridRow>(source, index) as TreeGridRow;
                if (!sourceRecord) {
                    continue;
                }
                const matchesAnchor: boolean = anchor === sourceRecord ||
                    (settings.treeDataIdMapping !== undefined && anchor !== undefined &&
                        Object.is(
                            safeGet<unknown>(sourceRecord as Record<string, unknown>, settings.treeDataIdMapping),
                            safeGet<unknown>(anchor as Record<string, unknown>, settings.treeDataIdMapping))) ||
                    (anchorIdentity !== null && identityAccessor !== undefined &&
                        identityAccessor(sourceRecord as Record<string, unknown>) === anchorIdentity);
                if (matchesAnchor) {
                    flatIndex = position === 'Above' ? index : index + 1;
                    break;
                }
            }
            source.splice(flatIndex, 0, newRecord as TreeGridRow);
        } else {
            source.splice(childIndex, 0, newRecord as TreeGridRow);
        }

        // Rebuild the hierarchy so the normalized rows expose the inserted record.
        rebuildTree();

        // Resolve the assigned tree key. The rebuild assigns it, so it is read back
        // from the tree key collection afterwards. When the caller did not pass an
        // id field, the rebuild relocates the record by reference, otherwise the id
        // field is used to look the record up after the rebuild.
        let assignedKey: string | undefined;
        if (settings.treeDataIdMapping) {
            const newId: unknown = safeGet<unknown>(newRecord as Record<string, unknown>, settings.treeDataIdMapping);
            if (newId !== undefined && newId !== null) {
                assignedKey = findNormalizedTreeKey(
                    newId as string | number,
                    settings.treeDataIdMapping,
                    treeKeyCollectionRef.current
                );
            }
        }
        if (!assignedKey) {
            // The tree key collection the hook owns may be stale across the
            // rebuild, because the rebuild writes into a different collection
            // the tree data hook owns. Walk the collection for the inserted
            // record by reference and trust the position it ended up at when
            // the rebuild wrote the normalized rows.
            const collectionKeys: string[] = Object.keys(treeKeyCollectionRef.current);
            for (let index: number = 0; index < collectionKeys.length; index++) {
                const key: string = safeGet<string>(collectionKeys, index);
                const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, key);
                if (row === newRecord) {
                    assignedKey = row.treeKey as string;
                    break;
                }
            }
        }
        if (!assignedKey) {
            // The collection held by the hook did not pick up the rebuilt tree, so
            // compute the assigned key from the insertion position alone.
            assignedKey = parentTreeKey ? `${parentTreeKey}_${childIndex}` : `${childIndex}`;
        }
        const addedRecord: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, assignedKey);
        return {
            treeKey: assignedKey,
            record: addedRecord as NormalizedTreeRow
        };
    }, [settings.enabled, settings.treeDataChildrenField, settings.treeDataIdMapping, settings.treeDataParentIdField,
        getSource, resolveInsertion, treeKeyCollectionRef, identityAccessor, captureExpansion, rebuildTree]);

    /**
     * Deletes a single tree record, cascading over its descendants by default.
     */
    const deleteTreeRecord: (target: string | Record<string, unknown>) => ITreeDeleteResult | null =
        useCallback((target: string | Record<string, unknown>): ITreeDeleteResult | null => {
            if (!settings.enabled) {
                return null;
            }
            const resolvedKey: string | undefined = resolveTargetKey(target);
            if (!resolvedKey) {
                return null;
            }
            const targetRecord: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, resolvedKey);
            if (!targetRecord) {
                return null;
            }
            const cascade: boolean = settings.cascadeDelete !== false;
            const removedKeys: string[] = [resolvedKey];
            if (cascade) {
                removedKeys.push(...collectDescendantTreeKeys(resolvedKey, treeKeyCollectionRef.current));
            }
            const removedRecords: NormalizedTreeRow[] = [];
            for (let index: number = 0; index < removedKeys.length; index++) {
                const removedKey: string = safeGet<string>(removedKeys, index);
                const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, removedKey);
                if (row) {
                    removedRecords.push(row as NormalizedTreeRow);
                }
            }

            const source: TreeGridRow[] = getSource();
            if (settings.treeDataChildrenField) {
                // Mode 1: remove each subtree from the nested source. The deepest
                // records are removed first, so a parent removal cannot orphan an index.
                for (let index: number = removedKeys.length - 1; index >= 0; index--) {
                    const removedKey: string = safeGet<string>(removedKeys, index);
                    const path: number[] = decodeTreeKeyPath(removedKey);
                    if (path.length <= 1) {
                        // A root record. When the cascade is off, its children take
                        // its place at the root level, so they are not lost with it.
                        if (!cascade) {
                            const rootRecord: TreeGridRow | undefined = source[path[0]];
                            const orphanedChildren: TreeGridRow[] | undefined = rootRecord
                                ? safeGet<TreeGridRow[]>(
                                    rootRecord as Record<string, unknown>,
                                    settings.treeDataChildrenField
                                )
                                : undefined;
                            if (Array.isArray(orphanedChildren) && orphanedChildren.length) {
                                source.splice(path[0], 1, ...orphanedChildren);
                                continue;
                            }
                        }
                        source.splice(path[0], 1);
                        continue;
                    }
                    const parentPath: number[] = path.slice(0, -1);
                    const parentRecord: TreeGridRow | undefined =
                        walkNestedSource<TreeGridRow>(source, parentPath, settings.treeDataChildrenField);
                    if (!parentRecord) {
                        continue;
                    }
                    const children: TreeGridRow[] | undefined =
                        safeGet<TreeGridRow[]>(parentRecord as Record<string, unknown>, settings.treeDataChildrenField);
                    if (Array.isArray(children)) {
                        const childIndex: number = path[path.length - 1];
                        if (!cascade) {
                            // The cascade is off, so the children of the removed record
                            // take its place among its siblings.
                            const removedRecord: TreeGridRow | undefined = safeGet<TreeGridRow>(children, childIndex);
                            const orphanedChildren: TreeGridRow[] | undefined = removedRecord
                                ? safeGet<TreeGridRow[]>(
                                    removedRecord as Record<string, unknown>,
                                    settings.treeDataChildrenField
                                )
                                : undefined;
                            if (Array.isArray(orphanedChildren) && orphanedChildren.length) {
                                children.splice(childIndex, 1, ...orphanedChildren);
                                continue;
                            }
                        }
                        children.splice(childIndex, 1);
                    }
                }
            } else if (settings.treeDataIdMapping) {
                // Mode 2: the source is flat, so the records are removed by id.
                const idField: string = settings.treeDataIdMapping;
                const idValues: Array<string | number> = [];
                for (let index: number = 0; index < removedRecords.length; index++) {
                    const removedRecord: NormalizedTreeRow = safeGet<NormalizedTreeRow>(removedRecords, index);
                    const idValue: string | number | undefined =
                        getRecordId(removedRecord as Record<string, unknown>, idField);
                    if (idValue !== undefined && idValue !== null) {
                        idValues.push(idValue);
                    }
                }
                for (let index: number = source.length - 1; index >= 0; index--) {
                    const sourceRecord: TreeGridRow = safeGet<TreeGridRow>(source, index);
                    const idValue: unknown = safeGet<unknown>(sourceRecord as Record<string, unknown>, idField);
                    if (idValues.indexOf(idValue as string | number) !== -1) {
                        source.splice(index, 1);
                    }
                }
                if (!cascade && settings.treeDataParentIdField) {
                    // The cascade is off, so the children of the removed record are
                    // re-parented to the removed record's own parent.
                    const parentIdField: string = settings.treeDataParentIdField;
                    const removedIdValues: Array<string | number> = idValues;
                    for (let index: number = 0; index < source.length; index++) {
                        const sourceRecord: TreeGridRow = safeGet<TreeGridRow>(source, index);
                        const parentId: unknown = safeGet<unknown>(sourceRecord as Record<string, unknown>, parentIdField);
                        if (parentId !== null && parentId !== undefined &&
                            removedIdValues.indexOf(parentId as string | number) !== -1) {
                            const removedRecord: TreeGridRow | undefined = removedRecords.find(
                                (record: NormalizedTreeRow): boolean =>
                                    safeGet<unknown>(record as Record<string, unknown>, idField) === parentId
                            );
                            safeSet(
                                sourceRecord as Record<string, unknown>,
                                parentIdField,
                                removedRecord
                                    ? safeGet<unknown>(removedRecord as Record<string, unknown>, parentIdField) ?? null
                                    : null
                            );
                        }
                    }
                }
            } else {
                const recordIndex: number = source.indexOf(targetRecord as TreeGridRow);
                if (recordIndex !== -1) {
                    source.splice(recordIndex, 1);
                }
            }

            // A deletion renumbers the tree keys of the records that follow the
            // removed one. The identity keyed remap keeps the expansion state
            // attached to the surviving records.
            captureExpansion();
            rebuildTree();
            return { removedKeys, removedRecords };
        }, [settings.enabled, settings.cascadeDelete, settings.treeDataChildrenField, settings.treeDataIdMapping,
            getSource, resolveTargetKey, treeKeyCollectionRef, captureExpansion, rebuildTree]);

    /**
     * Deletes multiple tree records in a single transaction.
     */
    const deleteTreeRecordsBatch: (
        targets: Array<string | Record<string, unknown>>
    ) => ITreeDeleteResult = useCallback((
        targets: Array<string | Record<string, unknown>>
    ): ITreeDeleteResult => {
        const removedKeys: string[] = [];
        const removedRecords: NormalizedTreeRow[] = [];
        // The tree keys are positional, so a removal renumbers the siblings and
        // every key captured before the delete goes stale. The targets are
        // therefore resolved to a stable identity up front, and each identity is
        // resolved against the current hierarchy when its turn comes. A target
        // that a previous removal already took resolves to nothing and is
        // skipped, so nothing is removed twice.
        const resolvedTargets: Array<string | Record<string, unknown>> = [];
        for (let index: number = 0; index < targets.length; index++) {
            const target: string | Record<string, unknown> = safeGet<string | Record<string, unknown>>(targets, index);
            if (typeof target === 'string') {
                // The key names a row of the current hierarchy. The row is captured
                // by reference, so the identity survives the renumbering.
                const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollectionRef.current, target);
                if (row) {
                    resolvedTargets.push(row as Record<string, unknown>);
                }
                continue;
            }
            resolvedTargets.push(target);
        }
        for (let index: number = 0; index < resolvedTargets.length; index++) {
            const target: string | Record<string, unknown> = safeGet<string | Record<string, unknown>>(resolvedTargets, index);
            const result: ITreeDeleteResult | null = deleteTreeRecord(target);
            if (result) {
                removedKeys.push(...result.removedKeys);
                removedRecords.push(...result.removedRecords);
            }
        }
        return { removedKeys, removedRecords };
    }, [deleteTreeRecord, treeKeyCollectionRef]);

    return {
        updateTreeRecord,
        addTreeRecord,
        deleteTreeRecord,
        deleteTreeRecordsBatch
    };
}

export { useTreeEdit as TreeEditModule };
