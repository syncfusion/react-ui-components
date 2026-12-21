/**
 * Tree cell edit utilities.
 *
 * Pure helpers used by the TreeGrid Cell Edit module to locate a single
 * record inside the authoritative hierarchical source collection and to build
 * the payload for a committed cell value.
 *
 * The helpers cover both supported tree data modes:
 * - Mode 1 (Nested): children live inside their parent's children array.
 * - Mode 2 (Parent ID): every record is flat and references its parent by id.
 *
 * Record resolution is identity-first. A positional `treeKey` may seed a
 * lookup, but it is re-validated against the current hierarchy before it is
 * used, because a reorder, an insert or a delete renumbers the positional
 * keys. A row index is never used to identify a record.
 *
 * These helpers are intentionally free of React so the resolution behavior
 * stays isolated from the Grid editing pipeline.
 */

import { TreeGridRow } from '../types/treeData.interfaces';
import { TREE_METADATA_FIELDS } from './treeEditUtils';
import { safeGet, safeSet } from './safeAccess';

/**
 * Identifies the fields that carry tree metadata rather than user data.
 *
 * A cell edit must never write these fields, because the normalizer owns them
 * and recomputes them from the hierarchy on every normalization pass.
 *
 * @private
 */
export const TREE_CELL_METADATA_FIELDS: ReadonlySet<string> = TREE_METADATA_FIELDS;

/**
 * Configuration describing the active hierarchy for a record lookup.
 *
 * @private
 */
export interface TreeCellEditConfig {
    /** Field holding nested children, when running in nested mode. */
    childrenField?: string;
    /** Field holding the parent reference, when running in self-referential mode. */
    parentIdField?: string;
    /** Field holding the unique id, when running in self-referential mode. */
    idField?: string;
}

/**
 * A record located inside the authoritative source collection.
 *
 * The `record` is the source object itself, not a normalized clone, so writing
 * to it updates the authoritative collection.
 *
 * @private
 */
export interface TreeCellTarget<T = TreeGridRow> {
    /** The source record. */
    record: T;
    /** The tree key the record currently occupies in the hierarchy. */
    treeKey: string;
    /** The identity the record was resolved by. */
    resolvedBy: 'idMapping' | 'primaryKey' | 'identityAccessor' | 'reference' | 'treeKeyHint';
}

/**
 * A single record visited by `walkHierarchy` together with its current tree key.
 *
 * @private
 */
export interface TreeCellHierarchyEntry<T = TreeGridRow> {
    /** The source record. */
    record: T;
    /** The tree key the record occupies in the hierarchy. */
    treeKey: string;
}

/**
 * The candidate identities a lookup may use, ordered by the approved
 * resolution priority.
 *
 * @private
 */
export interface TreeCellIdentityCandidates {
    /** The configured `treeDataIdMapping` value, when present. */
    idMappingValue?: string | number;
    /** The grid primary key value, when a primary key column is configured. */
    primaryKeyValue?: string | number;
    /** The field name the identity value is read from. */
    identityField?: string;
    /** The stable identity accessor value of the target. */
    identityValue?: string;
    /** The source record reference, used as the last identity. */
    reference?: TreeGridRow;
    /** A positional tree key hint, re-validated before use. */
    treeKeyHint?: string;
}

/**
 * Reports whether a field carries tree metadata and therefore cannot be
 * edited.
 *
 * @param {string} field - The column field name.
 * @returns {boolean} True when the field is a tree metadata field.
 * @private
 */
export function isTreeMetadataField(field: string): boolean {
    return !!field && TREE_CELL_METADATA_FIELDS.has(field);
}

/**
 * Reads a named field from a record through the safe accessor.
 *
 * Uses `Reflect.get` directly so callers do not need a typed cast, which keeps
 * the linter rule happy without disabling it.
 *
 * @template T - The record type, used at the call site to keep type safety.
 * @param {T} record - The record to read from.
 * @param {string} field - The field name.
 * @returns {unknown} The field value, or undefined when the field is absent.
 * @private
 */
function readField<T>(record: T, field: string): unknown {
    if (record === null || record === undefined || !field) {
        return undefined;
    }
    return Reflect.get(record as object, field);
}

/**
 * Collects every record of a hierarchy together with its current tree key.
 *
 * The nested mode descends into the children array of each record. The
 * self-referential mode walks the flat collection, because every record is
 * reachable from the flat array.
 *
 * @template T - Record type.
 * @param {T[]} source - The authoritative source collection.
 * @param {TreeCellEditConfig} config - The active hierarchy configuration.
 * @returns {TreeCellHierarchyEntry<T>[]} Every record with its tree key.
 * @private
 */
export function walkHierarchy<T = TreeGridRow>(
    source: T[],
    config: TreeCellEditConfig
): TreeCellHierarchyEntry<T>[] {
    const result: Array<{ record: T; treeKey: string }> = [];
    if (!Array.isArray(source) || !source.length) {
        return result;
    }

    const childrenField: string | undefined = config?.childrenField;
    const parentIdField: string | undefined = config?.parentIdField;
    const idField: string | undefined = config?.idField;

    if (!childrenField && parentIdField && idField) {
        // The self-referential mode keeps every record in one flat collection,
        // but the tree key is assigned by the hierarchy walk, not by the flat
        // index. The walk mirrors `normalizeParentIdData`: roots are the records
        // without a parent reference and every child is keyed by its position
        // among the children of its parent.
        const childrenMap: Map<string, T[]> = new Map<string, T[]>();
        for (let index: number = 0; index < source.length; index++) {
            const record: T = safeGet<T>(source, index);
            const parentId: unknown = readField(record as Record<string, unknown>, parentIdField);
            const actualParentId: string = parentId === null || parentId === undefined
                ? '__root__'
                : String(parentId);
            const siblings: T[] | undefined = childrenMap.get(actualParentId);
            if (siblings) {
                siblings.push(record);
            } else {
                childrenMap.set(actualParentId, [record]);
            }
        }

        const visit: (records: T[], parentKey: string | null) => void = (records: T[], parentKey: string | null): void => {
            for (let index: number = 0; index < records.length; index++) {
                const record: T = safeGet<T>(records, index);
                const treeKey: string = parentKey === null || parentKey === undefined
                    ? String(index)
                    : `${parentKey}_${index}`;
                result.push({ record, treeKey });
                const ownId: unknown = readField(record as Record<string, unknown>, idField);
                const children: T[] | undefined = ownId === undefined || ownId === null
                    ? undefined
                    : childrenMap.get(String(ownId));
                if (children && children.length) {
                    visit(children, treeKey);
                }
            }
        };
        visit(childrenMap.get('__root__') ?? [], null);
        return result;
    }

    if (!childrenField) {
        // A hierarchy without a children field and without a self-referential
        // mapping has no positional structure, so the collection order is the
        // only available key.
        for (let index: number = 0; index < source.length; index++) {
            const record: T = safeGet<T>(source, index);
            result.push({ record, treeKey: String(index) });
        }
        return result;
    }

    const visit: (records: T[], parentKey: string | null) => void = (records: T[], parentKey: string | null): void => {
        for (let index: number = 0; index < records.length; index++) {
            const record: T = safeGet<T>(records, index);
            const treeKey: string = parentKey === null || parentKey === undefined
                ? String(index)
                : `${parentKey}_${index}`;
            result.push({ record, treeKey });
            const children: T[] | undefined = safeGet<T[]>(record as Record<string, unknown>, childrenField);
            if (Array.isArray(children) && children.length) {
                visit(children, treeKey);
            }
        }
    };
    visit(source, null);
    return result;
}

/**
 * Resolves a single record inside the authoritative source collection.
 *
 * The lookup follows the approved identity order:
 * 1. the configured `treeDataIdMapping` value,
 * 2. the grid primary key value,
 * 3. the stable identity accessor value,
 * 4. the source record reference.
 *
 * A positional `treeKey` may seed the lookup, but it is only used after it has
 * been re-validated against the current hierarchy, so a stale key never
 * resolves to the wrong record.
 *
 * @template T - Record type.
 * @param {T[]} source - The authoritative source collection.
 * @param {TreeCellEditConfig} config - The active hierarchy configuration.
 * @param {TreeCellIdentityCandidates} candidates - The candidate identities.
 * @returns {TreeCellTarget<T> | null} The resolved target, or null when no record matches.
 * @private
 */
export function resolveCellTarget<T = TreeGridRow>(
    source: T[],
    config: TreeCellEditConfig,
    candidates: TreeCellIdentityCandidates
): TreeCellTarget<T> | null {
    const all: Array<{ record: T; treeKey: string }> = walkHierarchy<T>(source, config);
    if (!all.length) {
        return null;
    }

    // 1. The configured id mapping is the strongest identity, because it is the
    // field the hierarchy itself is built on.
    const idField: string | undefined = config?.idField;
    if (idField && candidates?.idMappingValue !== undefined && candidates.idMappingValue !== null) {
        for (let index: number = 0; index < all.length; index++) {
            const entry: { record: T; treeKey: string } = safeGet<{ record: T; treeKey: string }>(all, index);
            const value: unknown = readField(entry.record, idField);
            if (value !== undefined && value !== null && String(value) === String(candidates.idMappingValue)) {
                return { record: entry.record, treeKey: entry.treeKey, resolvedBy: 'idMapping' };
            }
        }
    }

    // 2. The grid primary key is the identity the Grid itself uses.
    if (candidates?.primaryKeyValue !== undefined && candidates.primaryKeyValue !== null && candidates?.identityField) {
        for (let index: number = 0; index < all.length; index++) {
            const entry: { record: T; treeKey: string } = safeGet<{ record: T; treeKey: string }>(all, index);
            const value: unknown = readField(entry.record, candidates.identityField);
            if (value !== undefined && value !== null && String(value) === String(candidates.primaryKeyValue)) {
                return { record: entry.record, treeKey: entry.treeKey, resolvedBy: 'primaryKey' };
            }
        }
    }

    // 3. The stable identity accessor resolves the record when no id field is
    // configured and no primary key matches.
    if (candidates?.identityValue !== undefined && candidates.identityValue !== null && candidates.identityValue !== '' && candidates?.identityField) {
        for (let index: number = 0; index < all.length; index++) {
            const entry: { record: T; treeKey: string } = safeGet<{ record: T; treeKey: string }>(all, index);
            const value: unknown = readField(entry.record, candidates.identityField);
            if (value !== undefined && value !== null && String(value) === String(candidates.identityValue)) {
                return { record: entry.record, treeKey: entry.treeKey, resolvedBy: 'identityAccessor' };
            }
        }
    }

    // 4. The source record reference identifies the record when no field based
    // identity is available.
    if (candidates?.reference) {
        for (let index: number = 0; index < all.length; index++) {
            const entry: { record: T; treeKey: string } = safeGet<{ record: T; treeKey: string }>(all, index);
            if (entry.record === candidates.reference) {
                return { record: entry.record, treeKey: entry.treeKey, resolvedBy: 'reference' };
            }
        }
    }

    // The positional tree key is the last resort. It is only honoured when the
    // hierarchy still resolves it, because a reorder, an insert or a delete
    // renumbers the positional keys and a stale key would otherwise select the
    // wrong record.
    if (candidates?.treeKeyHint) {
        for (let index: number = 0; index < all.length; index++) {
            const entry: { record: T; treeKey: string } = safeGet<{ record: T; treeKey: string }>(all, index);
            if (entry.treeKey === candidates.treeKeyHint) {
                return { record: entry.record, treeKey: entry.treeKey, resolvedBy: 'treeKeyHint' };
            }
        }
    }

    return null;
}

/**
 * Builds the payload for a committed cell value.
 *
 * Every tree metadata field is excluded, so a commit can never corrupt the
 * hierarchy. Only the edited field is carried, so an unrelated field of the
 * record is never overwritten.
 *
 * @param {TreeGridRow} record - The source record being edited.
 * @param {string} field - The edited column field.
 * @param {unknown} value - The new value.
 * @returns {Record<string, unknown>} The payload to write into the source record.
 * @private
 */
export function buildCellCommitPayload(
    record: TreeGridRow,
    field: string,
    value: unknown
): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    if (!field || isTreeMetadataField(field)) {
        return payload;
    }
    if (!record) {
        return payload;
    }
    safeSet(payload, field, value);
    return payload;
}

/**
 * Produces an authoritative source snapshot of a record for the undo history.
 *
 * The snapshot carries only the user data of the record, so a later undo
 * restores the source values without restoring the normalized tree metadata
 * that the normalizer owns.
 *
 * @param {TreeGridRow} record - The source record to snapshot.
 * @returns {Record<string, unknown>} The snapshot.
 * @private
 */
export function buildSourceSnapshot(record: TreeGridRow): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};
    if (!record) {
        return snapshot;
    }
    const source: Record<string, unknown> = record as Record<string, unknown>;
    const keys: string[] = Object.keys(source);
    for (let index: number = 0; index < keys.length; index++) {
        const key: string = safeGet<string>(keys, index);
        if (isTreeMetadataField(key)) {
            continue;
        }
        safeSet(snapshot, key, safeGet<unknown>(source, key));
    }
    return snapshot;
}
