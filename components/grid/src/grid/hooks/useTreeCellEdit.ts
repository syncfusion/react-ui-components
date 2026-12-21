/**
 * Tree cell edit hook - Owns the TreeGrid side of a Cell Edit Mode commit.
 *
 * This hook is the TreeGrid counterpart of `useCellEdit`. The Grid's Cell Edit
 * pipeline (`editCell`, `saveCellChanges`, `cancelCellChanges`, the
 * `CellEditForm`, validation, undo recording and event dispatch) lives in
 * `useCellEdit` and stays unchanged. The TreeGrid only owns the parts that the
 * flat Grid cannot express: writing into the authoritative hierarchical source,
 * preserving tree metadata, and rebuilding the view from the mutated source.
 *
 * The hook exports a `CellEditCommitStrategy` that `useCellEdit` calls through
 * an optional seam, so a flat grid still uses the existing flat path.
 */

import { useCallback, RefObject } from 'react';
import { TreeGridRow } from '../types/treeData.interfaces';
import {
    isTreeMetadataField,
    resolveCellTarget,
    buildCellCommitPayload,
    buildSourceSnapshot,
    TreeCellEditConfig,
    TreeCellIdentityCandidates,
    TreeCellTarget
} from '../utils/treeCellEditUtils';
import { safeGet, safeSet } from '../utils/safeAccess';

/**
 * The arguments a Cell Edit commit needs from the Grid's `saveCellChanges`.
 *
 * @private
 */
export interface TreeCellCommitArgs {
    /** The primary key of the edited record. */
    primaryKeyValue: string | number;
    /** The edited column field. */
    field: string;
    /** The new value being committed. */
    value: unknown;
    /** True when the edited field cannot affect active Grid queries. */
    skipTreeRefresh?: boolean;
    /** The index of the row in the rendered view at commit time. */
    rowIndex: number;
    /** The uid of the row in the rendered view, when available. */
    rowUid?: string;
    /** The previous cell value, used for the undo snapshot. */
    previousValue?: unknown;
}

/**
 * Result returned by a TreeCellEdit commit.
 *
 * @private
 */
export interface TreeCellCommitResult {
    /** True when the source was updated. */
    success: boolean;
    /** True when the field was rejected because it is a tree metadata field. */
    metadataRejected: boolean;
    /** True when no source record could be resolved for the commit. */
    unresolvable: boolean;
    /** The snapshot of the authoritative source record after the commit. */
    snapshot: Record<string, unknown>;
    /** The snapshot of the authoritative source record before the commit. */
    previousSnapshot: Record<string, unknown>;
}

/**
 * The strategy object `useCellEdit` invokes when a TreeGrid commits a cell edit.
 *
 * The strategy lives on the optional `treeModuleRef.current.cellEditStrategy`
 * seam, so a flat grid never sees this type.
 *
 * @private
 */
export interface TreeCellEditStrategy {
    /** Commits the cell edit to the authoritative hierarchical source. */
    commit: (args: TreeCellCommitArgs) => Promise<TreeCellCommitResult>;
    /** Waits for the TreeGrid view's next React layout commit. */
    waitForViewCommit?: () => Promise<void>;
    /** Restores the authoritative source record from a recorded snapshot. */
    restoreRow: (snapshot: Record<string, unknown>) => Promise<boolean>;
    /** Updates a single cell value programmatically without entering edit mode. */
    setCellValue: (primaryKeyValue: string | number, field: string, value: unknown) => Promise<boolean>;
}

/**
 * Collaborators the tree cell edit hook needs from the tree data hook.
 *
 * @private
 */
export interface UseTreeCellEditContext {
    /** Ref holding the authoritative source collection. */
    treeSourceDataRef: RefObject<TreeGridRow[]>;
    /** Normalized rows indexed by their stable tree key. */
    treeKeyCollectionRef: RefObject<{ [key: string]: TreeGridRow }>;
    /** Resolves the stable identity of a record, or null when no id is configured. */
    identityAccessor: ((record: Record<string, unknown>) => string) | null;
    /** Active tree configuration. */
    settings: {
        treeDataChildrenField?: string;
        treeDataIdMapping?: string;
        treeDataParentIdField?: string;
    };
    /**
     * Rebuilds the hierarchy from the mutated source collection and publishes the
     * refreshed view.
     */
    rebuildTree: () => void;
    /**
     * Captures the current expansion state by stable record identity and
     * schedules a remap for the next normalization cycle.
     */
    captureExpansion: () => void;
    /**
     * Optional `getRowsObject` accessor so the commit can also patch the rendered
     * row object so the visible cell matches the source. The hook treats this as
     * an optional capability and never assumes it is present.
     */
    getRowsObject?: () => Array<{ uid: string; data: Record<string, unknown>; setRowObject?: (next: object) => void }>;
    /** Optional primary-key field name for the rendered-row patch. */
    primaryKeyField?: string;
    /** Returns whether the edited field participates in an active Grid query. */
    isQuerySensitiveField: (field: string) => boolean;
    /** Schedules and waits for a React commit of the TreeGrid view. */
    waitForViewCommit?: () => Promise<void>;
}

/**
 * Builds the strategy object the Grid `useCellEdit` calls into.
 *
 * The hook owns no React state, so it is safe to call repeatedly without
 * affecting render ordering.
 *
 * @param {UseTreeCellEditContext} context - Collaborators owned by the tree data hook.
 * @returns {TreeCellEditStrategy} The strategy object.
 * @private
 */
export function useTreeCellEdit(context: UseTreeCellEditContext): TreeCellEditStrategy {
    const {
        treeSourceDataRef,
        treeKeyCollectionRef,
        identityAccessor,
        settings,
        rebuildTree,
        captureExpansion,
        getRowsObject,
        primaryKeyField,
        isQuerySensitiveField,
        waitForViewCommit
    } = context;

    const buildConfig: () => TreeCellEditConfig = useCallback((): TreeCellEditConfig => ({
        childrenField: settings.treeDataChildrenField,
        parentIdField: settings.treeDataParentIdField,
        idField: settings.treeDataIdMapping
    }), [settings.treeDataChildrenField, settings.treeDataParentIdField, settings.treeDataIdMapping]);

    /**
     * Reads the authoritative source collection.
     */
    const getSource: () => TreeGridRow[] = useCallback((): TreeGridRow[] => {
        return treeSourceDataRef.current ?? [];
    }, [treeSourceDataRef]);

    /**
     * Resolves the authoritative source record for a Cell Edit commit.
     *
     * Identity resolution follows the order approved in D5:
     *   1. `treeDataIdMapping`
     *   2. The grid primary key
     *   3. The existing stable identity accessor
     *   4. The source-record reference supplied with the commit
     * A positional `treeKey` hint is honoured only when the hierarchy still
     * resolves it to the same record, so a stale tree key never wins over a
     * stable identity.
     */
    const resolveTarget: (primaryKeyValue: string | number, rowUid?: string) => TreeCellTarget | null =
        useCallback((primaryKeyValue: string | number, rowUid?: string): TreeCellTarget | null => {
            const source: TreeGridRow[] = getSource();
            if (!source || source.length === 0) {
                return null;
            }
            // Reference identity first - the rendered row object passed back from the Grid.
            const reference: Record<string, unknown> | undefined = (() => {
                if (!rowUid || !getRowsObject) {
                    return undefined;
                }
                const rows: Array<{ uid: string; data: Record<string, unknown> }> = getRowsObject();
                const found: { uid: string; data: Record<string, unknown> } | undefined = rows.find(
                    (row: { uid: string; data: Record<string, unknown> }): boolean => row.uid === rowUid
                );
                return found?.data;
            })();
            const candidates: TreeCellIdentityCandidates = {
                // 1. The configured id mapping value. It is read from the rendered
                // row when one is available. When the commit is programmatic and no
                // rendered row exists, the id mapping value is unknown, so the
                // candidate is left unset and the resolution falls through to the
                // primary key. Using the primary key value as the id mapping value
                // would match a different record whenever the two fields differ.
                idMappingValue: settings.treeDataIdMapping && reference
                    ? safeGet<string | number>(reference as Record<string, unknown>, settings.treeDataIdMapping) ?? null
                    : null,
                // 2. The grid primary key.
                primaryKeyValue,
                // 3. The stable identity accessor value.
                identityField: primaryKeyField,
                identityValue: identityAccessor && reference
                    ? identityAccessor(reference)
                    : undefined,
                // 4. The source record reference.
                reference,
                treeKeyHint: undefined
            };
            return resolveCellTarget<TreeGridRow>(source, buildConfig(), candidates);
        }, [getSource, getRowsObject, settings.treeDataIdMapping, primaryKeyField, identityAccessor, buildConfig]);

    /**
     * Patches the rendered row object so the visible cell matches the committed
     * source value. The patch is a best-effort UX touch; the authoritative
     * write is the source mutation, which the rebuildTree call below propagates
     * into the rendered view on the next render.
     */
    const patchRenderedRow: (sourceRecord: TreeGridRow, field: string, value: unknown) => void =
        useCallback((sourceRecord: TreeGridRow, field: string, value: unknown): void => {
            if (!getRowsObject) {
                return;
            }
            const rows: Array<{
                uid: string;
                data: Record<string, unknown>;
                setRowObject?: (next: object) => void;
            }> = getRowsObject();
            const matched: { uid: string; data: Record<string, unknown>; setRowObject?: (next: object) => void } | undefined =
                primaryKeyField
                    ? rows.find((row: { uid: string; data: Record<string, unknown> }): boolean =>
                        safeGet<unknown>(row.data as Record<string, unknown>, primaryKeyField) ===
                        safeGet<unknown>(sourceRecord as Record<string, unknown>, primaryKeyField))
                    : rows.find((row: { uid: string; data: Record<string, unknown> }): boolean =>
                        row.data === sourceRecord);
            if (!matched || !matched.setRowObject) {
                return;
            }
            safeSet(matched.data, field, value);
            matched.setRowObject({ ...matched, data: matched.data });
        }, [getRowsObject, primaryKeyField]);

    /**
     * Commits a cell edit to the authoritative hierarchical source.
     *
     * The commit writes the new value into the source record, captures the
     * expansion state by stable identity, then rebuilds the hierarchy only when
     * the edited field participates in an active query. Query-insensitive edits
     * update the normalized caches directly so Cell Edit can continue in place.
     */
    const commit: (args: TreeCellCommitArgs) => Promise<TreeCellCommitResult> =
        useCallback(async (args: TreeCellCommitArgs): Promise<TreeCellCommitResult> => {
            const { field, value, rowUid } = args;
            // 1. Metadata guard - the commit never writes a tree metadata field.
            if (isTreeMetadataField(field)) {
                return {
                    success: false,
                    metadataRejected: true,
                    unresolvable: false,
                    snapshot: {},
                    previousSnapshot: {}
                };
            }
            // 2. Locate the authoritative source record by stable identity.
            const target: TreeCellTarget | null = resolveTarget(args.primaryKeyValue, rowUid);
            if (!target) {
                return {
                    success: false,
                    metadataRejected: false,
                    unresolvable: true,
                    snapshot: {},
                    previousSnapshot: {}
                };
            }
            // 3. Build the payload and write the authoritative source.
            const payload: Record<string, unknown> = buildCellCommitPayload(target.record as TreeGridRow, field, value);
            if (Object.keys(payload).length === 0) {
                return {
                    success: false,
                    metadataRejected: false,
                    unresolvable: false,
                    snapshot: {},
                    previousSnapshot: {}
                };
            }
            // The previous authoritative source snapshot is taken before the write,
            // so the undo history restores the source value rather than a rendered
            // clone.
            const previousSnapshot: Record<string, unknown> =
                buildSourceSnapshot(target.record as TreeGridRow);
            // The source record is updated in place so the next rebuild sees the
            // new value. This is the single source of truth the rebuild step reads.
            safeSet(target.record as Record<string, unknown>, field, value);
            // 4. Rebuild only when this field can affect the active query. A
            // missing hint preserves the existing rebuild behavior for callers
            // outside the Grid Cell Edit pipeline.
            const shouldRebuild: boolean = args.skipTreeRefresh !== true &&
                (args.skipTreeRefresh === undefined || isQuerySensitiveField(field));
            if (shouldRebuild) {
                captureExpansion();
                rebuildTree();
            }
            // 5. Patch the current normalized row by its stable key. The tree
            // key collection points into normalizedData, flatTreeData, and the
            // render-data rows, so this also updates those caches without a scan.
            const normalizedRow: TreeGridRow | undefined =
                safeGet<TreeGridRow>(treeKeyCollectionRef.current, target.treeKey);
            if (normalizedRow) {
                safeSet(normalizedRow as Record<string, unknown>, field, value);
            }
            // Patch the visible row object so the cell reflects the source value.
            patchRenderedRow(target.record as TreeGridRow, field, value);
            // 6. Take the undo snapshot of the source record (post-commit).
            const snapshot: Record<string, unknown> = buildSourceSnapshot(target.record as TreeGridRow);
            return {
                success: true,
                metadataRejected: false,
                unresolvable: false,
                snapshot,
                previousSnapshot
            };
        }, [resolveTarget, captureExpansion, rebuildTree, patchRenderedRow, treeKeyCollectionRef, isQuerySensitiveField]);

    /**
     * Restores the authoritative source from a recorded snapshot.
     *
     * The undo recording lives in `useUndoRedo.ts` and is unchanged. This
     * function only writes the snapshot back through the same commit path the
     * normal save uses, so undo and redo reuse one hierarchical write.
     */
    const restoreRow: (snapshot: Record<string, unknown>) => Promise<boolean> =
        useCallback(async (snapshot: Record<string, unknown>): Promise<boolean> => {
            if (!snapshot) {
                return false;
            }
            const source: TreeGridRow[] = getSource();
            if (!source || source.length === 0) {
                return false;
            }
            // The snapshot identifies the record through the same stable identity
            // used by resolveCellTarget. The primary key is preferred because it
            // is the identity the Grid itself uses.
            const candidates: TreeCellIdentityCandidates = {
                idMappingValue: settings.treeDataIdMapping
                    ? safeGet<string | number>(snapshot, settings.treeDataIdMapping) ?? null
                    : null,
                primaryKeyValue: primaryKeyField
                    ? safeGet<string | number>(snapshot, primaryKeyField)
                    : undefined,
                identityField: primaryKeyField,
                identityValue: undefined,
                reference: undefined,
                treeKeyHint: safeGet<string>(snapshot, 'treeKey')
            };
            const target: TreeCellTarget | null = resolveCellTarget<TreeGridRow>(source, buildConfig(), candidates);
            if (!target) {
                return false;
            }
            // Write every user field of the snapshot back into the source record.
            const keys: string[] = Object.keys(snapshot);
            for (let index: number = 0; index < keys.length; index++) {
                const key: string = safeGet<string>(keys, index);
                if (isTreeMetadataField(key) || key === primaryKeyField) {
                    continue;
                }
                safeSet(target.record as Record<string, unknown>, key, safeGet<unknown>(snapshot, key));
            }
            captureExpansion();
            rebuildTree();
            return true;
        }, [getSource, settings.treeDataIdMapping, primaryKeyField, identityAccessor, buildConfig,
            captureExpansion, rebuildTree]);

    /**
     * Tree-aware programmatic cell value update.
     *
     * Resolution follows the D5 identity order. An unresolvable key follows the
     * existing `setCellValue` no-op contract.
     */
    const setCellValue: (primaryKeyValue: string | number, field: string, value: unknown) => Promise<boolean> =
        useCallback(async (primaryKeyValue: string | number, field: string, value: unknown): Promise<boolean> => {
            if (isTreeMetadataField(field)) {
                return false;
            }
            const result: TreeCellCommitResult = await commit({
                primaryKeyValue,
                field,
                value,
                rowIndex: -1,
                rowUid: undefined
            });
            return result.success;
        }, [commit]);

    return { commit, waitForViewCommit, restoreRow, setCellValue };
}
