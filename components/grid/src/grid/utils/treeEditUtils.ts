/**
 * Tree edit utilities.
 *
 * Pure helpers used by the TreeGrid editing module to locate, insert, update and
 * remove records inside the authoritative hierarchical source collection.
 *
 * The helpers cover both supported tree data modes:
 * - Mode 1 (Nested): children live inside their parent's children array.
 * - Mode 2 (Parent ID): every record is flat and references its parent by id.
 *
 * These helpers are intentionally free of React and of the drag-and-drop pipeline so
 * the editing behavior stays isolated from row reordering.
 */

import { NormalizedTreeRow } from './treeDataUtils';
import { TreeGridRow } from '../types/treeData.interfaces';
import { safeGet, safeSet } from './safeAccess';

/**
 * Fields that carry tree metadata rather than user data.
 *
 * A CRUD operation must never overwrite them, because the normalizer owns them and
 * recomputes them from the hierarchy on every normalization pass.
 *
 * @private
 */
export const TREE_METADATA_FIELDS: Set<string> = new Set<string>([
    'treeKey', 'treeLevel', 'treeParentKey', 'isTreeParent', 'isTreeExpanded', 'index', 'childRecords'
]);

/**
 * Decodes a hierarchical tree key into a zero-based index path.
 *
 * A tree key such as `"0_1_2"` describes the root at index 0, its second child and
 * that child's third child. Mode 1 uses the path to walk back into the nested source.
 *
 * @param {string} treeKey - The tree key to decode.
 * @returns {number[]} The index path, root first. Empty when the key is empty.
 * @private
 */
export function decodeTreeKeyPath(treeKey: string): number[] {
    if (!treeKey) {
        return [];
    }
    return treeKey.split('_').map((segment: string): number => parseInt(segment, 10));
}

/**
 * Walks a nested source collection along an index path.
 *
 * Descends the `childrenField` chain for every path segment after the first. The
 * walk stops at the first missing record or missing children array.
 *
 * @template T - Source record type.
 * @param {T[]} source - Root level source records.
 * @param {number[]} path - Index path, root first.
 * @param {string} childrenField - Field carrying the children array.
 * @returns {T | undefined} The referenced record, or undefined when the path does not resolve.
 * @private
 */
export function walkNestedSource<T extends Record<string, unknown> = Record<string, unknown>>(
    source: T[],
    path: number[],
    childrenField: string
): T | undefined {
    if (!source || !path.length) {
        return undefined;
    }
    let current: unknown = source[path[0]];
    if (!current) {
        return undefined;
    }
    for (let index: number = 1; index < path.length; index++) {
        const children: T[] | undefined = safeGet<T[]>(current as Record<string, unknown>, childrenField);
        if (!Array.isArray(children)) {
            return undefined;
        }
        current = children[safeGet<number>(path, index)];
        if (!current) {
            return undefined;
        }
    }
    return current as T;
}

/**
 * Finds a record in a flat source collection by its identifier field.
 *
 * @template T - Source record type.
 * @param {T[]} source - Flat source records.
 * @param {string | number} idValue - Identifier value to match.
 * @param {string} idField - Identifier field name.
 * @returns {T | undefined} The matching record, or undefined when the collection holds no match.
 * @private
 */
export function findByIdField<T extends Record<string, unknown> = Record<string, unknown>>(
    source: T[],
    idValue: string | number,
    idField: string
): T | undefined {
    if (!source || !idField) {
        return undefined;
    }
    for (let index: number = 0; index < source.length; index++) {
        const record: T = safeGet<T>(source, index);
        if (safeGet<unknown>(record as Record<string, unknown>, idField) === idValue) {
            return record;
        }
    }
    return undefined;
}

/**
 * Reads the identifier value of a record.
 *
 * @template T - Record type.
 * @param {T | undefined} record - The record to inspect.
 * @param {string} idField - Identifier field name.
 * @returns {string | number | undefined} The identifier value, or undefined when absent.
 * @private
 */
export function getRecordId<T extends Record<string, unknown> = Record<string, unknown>>(
    record: T | undefined,
    idField: string
): string | number | undefined {
    if (!record || !idField) {
        return undefined;
    }
    // eslint-disable-next-line security/detect-object-injection
    return (record as Record<string, unknown>)[idField] as string | number | undefined;
}

/**
 * Collects every descendant tree key of a parent key.
 *
 * A descendant key is any key that starts with the parent key followed by the path
 * separator, which encodes the parent-child relation in the key itself.
 *
 * @param {string} parentKey - The parent tree key.
 * @param {Object.<string, TreeGridRow>} treeKeyCollection - Lookup collection keyed by tree key.
 * @returns {string[]} The descendant tree keys.
 * @private
 */
export function collectDescendantTreeKeys(
    parentKey: string,
    treeKeyCollection: { [key: string]: TreeGridRow }
): string[] {
    const descendants: string[] = [];
    if (!parentKey) {
        return descendants;
    }
    const prefix: string = parentKey + '_';
    const collectionKeys: string[] = Object.keys(treeKeyCollection);
    for (let index: number = 0; index < collectionKeys.length; index++) {
        const key: string = safeGet<string>(collectionKeys, index);
        if (key !== parentKey && key.indexOf(prefix) === 0) {
            descendants.push(key);
        }
    }
    return descendants;
}

/**
 * Resolves the tree key of a normalized row by its identifier value.
 *
 * @param {string | number} idValue - Identifier value to match.
 * @param {string} idField - Identifier field name.
 * @param {Object.<string, TreeGridRow>} treeKeyCollection - Lookup collection keyed by tree key.
 * @returns {string | undefined} The matching tree key, or undefined when no row matches.
 * @private
 */
export function findNormalizedTreeKey(
    idValue: string | number,
    idField: string,
    treeKeyCollection: { [key: string]: TreeGridRow }
): string | undefined {
    if (!idField) {
        return undefined;
    }
    const collectionKeys: string[] = Object.keys(treeKeyCollection);
    for (let index: number = 0; index < collectionKeys.length; index++) {
        const key: string = safeGet<string>(collectionKeys, index);
        const row: TreeGridRow | undefined = safeGet<TreeGridRow>(treeKeyCollection, key);
        if (!row) {
            continue;
        }
        if (safeGet<unknown>(row as Record<string, unknown>, idField) === idValue) {
            return row.treeKey as string;
        }
    }
    return undefined;
}

/**
 * Builds a normalized record that carries the new scalar fields over the previous tree metadata.
 *
 * The tree metadata fields are re-applied after the scalar copy, so an edit that
 * touches a field named like tree metadata never corrupts the hierarchy.
 *
 * @param {NormalizedTreeRow} previous - The normalized row before the edit.
 * @param {Record<string, unknown>} updated - The edited fields.
 * @returns {NormalizedTreeRow} The rebuilt normalized row.
 * @private
 */
export function buildNormalizedRecord(
    previous: NormalizedTreeRow,
    updated: Record<string, unknown>
): NormalizedTreeRow {
    const next: Record<string, unknown> = { ...previous };
    const updatedKeys: string[] = Object.keys(updated);
    for (let index: number = 0; index < updatedKeys.length; index++) {
        const key: string = safeGet<string>(updatedKeys, index);
        if (TREE_METADATA_FIELDS.has(key)) {
            continue;
        }
        safeSet(next, key, safeGet<unknown>(updated, key));
    }
    next['treeKey'] = previous.treeKey;
    next['treeLevel'] = previous.treeLevel;
    next['treeParentKey'] = previous.treeParentKey;
    next['isTreeParent'] = previous.isTreeParent;
    next['isTreeExpanded'] = previous.isTreeExpanded;
    next['index'] = previous.index;
    next['childRecords'] = previous.childRecords;
    return next as NormalizedTreeRow;
}

/**
 * Copies the editable fields of a record onto a source record.
 *
 * Tree metadata fields are skipped so the source collection keeps only user data.
 *
 * @param {Record<string, unknown>} target - The source record to write into.
 * @param {Record<string, unknown>} source - The edited fields.
 * @returns {void}
 * @private
 */
export function applyEditableFields(
    target: Record<string, unknown>,
    source: Record<string, unknown>
): void {
    const sourceKeys: string[] = Object.keys(source);
    for (let index: number = 0; index < sourceKeys.length; index++) {
        const key: string = safeGet<string>(sourceKeys, index);
        if (TREE_METADATA_FIELDS.has(key)) {
            continue;
        }
        safeSet(target, key, safeGet<unknown>(source, key));
    }
}

/**
 * Counts the root level records of a source collection.
 *
 * Mode 2 keeps every record flat, so a root record is one whose parent reference is
 * empty. Mode 1 keeps only roots at the top level of the array.
 *
 * @param {TreeGridRow[]} source - The authoritative source collection.
 * @param {string | undefined} parentIdField - Parent reference field for Mode 2.
 * @returns {number} The number of root records.
 * @private
 */
export function countRootRecords(source: TreeGridRow[], parentIdField?: string): number {
    if (!source) {
        return 0;
    }
    if (!parentIdField) {
        return source.length;
    }
    let count: number = 0;
    for (let index: number = 0; index < source.length; index++) {
        const record: TreeGridRow = safeGet<TreeGridRow>(source, index);
        const parentId: unknown = safeGet<unknown>(record as Record<string, unknown>, parentIdField);
        if (parentId === null || parentId === undefined) {
            count++;
        }
    }
    return count;
}
