/**
 * Placement of the tree-mode inline Add form.
 *
 * The `Above`, `Below` and `Child` insert positions share a single pure
 * resolver. The caller supplies the rendered rows in render order together with
 * the index of the anchor row, and the resolver returns the index the inline Add
 * form has to be spliced at.
 *
 * The rows are the rendered rows, so the returned index addresses the same
 * collection the form is spliced into. The tree level of a row is read from the
 * row data, because the DFS render order places every descendant of a row
 * directly after it with a deeper tree level.
 */

import { safeGet } from '../utils/safeAccess';

/**
 * A rendered row the resolver can read the tree metadata from.
 *
 * @private
 */
export interface IAddFormPlacementRow {
    /** The row data. The tree metadata is read from this object. */
    data?: unknown;
}

/**
 * The tree mode the grid is configured with.
 *
 * The two modes place a new child differently, so the resolver has to know
 * which one is active:
 *
 *  - Nested mode appends the new child to the parent's children array, so the
 *    record renders after the parent's complete visible subtree.
 *  - Parent id mode inserts the new child into the flat source, so the record
 *    renders as the parent's first child, before the parent's existing
 *    children.
 *
 * @private
 */
export interface IAddFormPlacementMode {
    /** True when the grid uses the nested children array mode. */
    isNestedMode: boolean;
}

/**
 * Reads the tree level of a row.
 *
 * @param {IAddFormPlacementRow} row - The rendered row.
 * @returns {number} The tree level, `0` when the row carries no tree metadata.
 * @private
 */
function getTreeLevel(row: IAddFormPlacementRow | undefined): number {
    const data: unknown = row?.data;
    if (!data || typeof data !== 'object') {
        return 0;
    }
    const level: unknown = (data as Record<string, unknown>)['treeLevel'];
    return typeof level === 'number' ? level : 0;
}

/**
 * Resolves the index the inline Add form has to be spliced at.
 *
 *  - `Above` : the row immediately before the anchor.
 *  - `Below` : the row immediately after the anchor.
 *  - `Child` : the row the saved record occupies. In nested mode the record is
 *               appended to the parent's children, so the form goes after the
 *               anchor's complete visible subtree. In parent id mode the
 *               record is inserted into the flat source as the parent's first
 *               child, so the form goes directly after the anchor and before
 *               the anchor's existing children.
 *
 * The unresolved anchor is reported as `-1`, which leaves the caller's
 * no-selection fallback in charge.
 *
 * @param {IAddFormPlacementRow[]} rows - The rendered rows, in render order.
 * @param {number} anchorIndex - The index of the anchor row, `-1` when unresolved.
 * @param {string} position - The configured insert position.
 * @param {IAddFormPlacementMode} mode - The active tree mode.
 * @returns {number} The index the Add form is spliced at, `-1` when unresolved.
 * @private
 */
export function resolveAddFormRenderIndex(
    rows: IAddFormPlacementRow[],
    anchorIndex: number,
    position: string,
    mode: IAddFormPlacementMode
): number {
    if (!rows || anchorIndex < 0 || anchorIndex >= rows.length) {
        return -1;
    }
    if (position === 'Above') {
        return anchorIndex;
    }
    if (position === 'Below') {
        return Math.min(anchorIndex + 1, rows.length);
    }
    if (position === 'Child') {
        if (!mode?.isNestedMode) {
            // The parent id mode inserts the record as the parent's first child.
            return Math.min(anchorIndex + 1, rows.length);
        }
        const anchorLevel: number = getTreeLevel(safeGet<IAddFormPlacementRow>(rows, anchorIndex));
        let endIndex: number = anchorIndex + 1;
        while (endIndex < rows.length && getTreeLevel(safeGet<IAddFormPlacementRow>(rows, endIndex)) > anchorLevel) {
            endIndex++;
        }
        return endIndex;
    }
    return -1;
}
