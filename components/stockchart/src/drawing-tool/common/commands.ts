import type { StockChartDrawing, StockChartDrawingPoint } from '../base/interfaces';
import { createId } from './model';

/** Z-order operations. */
export type LayerCommand = 'BringToFront' | 'SendToBack' | 'BringForward' | 'SendBackward';

/**
 * Ids of a selection expanded with the members of the selected groups.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {string[]} ids - Selected ids.
 * @returns {string[]} Expanded ids.
 */
export function expandGroups(drawings: StockChartDrawing[], ids: string[]): string[] {
    const groups: Set<string> = new Set<string>(drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1 && !!d.groupId)
        .map((d: StockChartDrawing): string => d.groupId as string));
    return drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1 || !!d.groupId && groups.has(d.groupId))
        .map((d: StockChartDrawing): string => d.id);
}

/**
 * Applies a change to the drawings of a selection.
 *
 * @param {StockChartDrawing[]} drawings - Drawings to update.
 * @param {string[]} ids - Ids of the drawings to update.
 * @param {Function} change - Change to apply to each selected drawing.
 * @returns {StockChartDrawing[]} The updated collection.
 */
export function updateDrawings(
    drawings: StockChartDrawing[],
    ids: string[],
    change: (d: StockChartDrawing) => StockChartDrawing
): StockChartDrawing[] {
    return drawings.map((d: StockChartDrawing): StockChartDrawing => (ids.indexOf(d.id) > -1 ? change(d) : d));
}

/**
 * Removes drawings.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {string[]} ids - Ids to remove.
 * @returns {StockChartDrawing[]} Remaining drawings.
 */
export function removeDrawings(drawings: StockChartDrawing[], ids: string[]): StockChartDrawing[] {
    return drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) < 0);
}

/**
 * Clones drawings, offsetting the copies by a data offset and keeping group relations among the copies.
 *
 * @param {StockChartDrawing[]} drawings - Drawings to clone from.
 * @param {string[]} ids - Ids of the drawings to clone.
 * @param {Function} shift - Offsets each copied anchor.
 * @returns {Object} The original drawings with the clones and the clones.
 */
export function cloneDrawings(
    drawings: StockChartDrawing[],
    ids: string[],
    shift: (p: StockChartDrawingPoint, d: StockChartDrawing) => StockChartDrawingPoint
): { drawings: StockChartDrawing[]; clones: StockChartDrawing[] } {
    const top: number = Math.max(0, ...drawings.map((d: StockChartDrawing): number => d.zIndex));
    const groupMap: Map<string, string> = new Map<string, string>();
    const clones: StockChartDrawing[] = drawings
        .filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1)
        .map((d: StockChartDrawing, i: number): StockChartDrawing => {
            let groupId: string | null = null;
            if (d.groupId) {
                groupId = groupMap.get(d.groupId) ?? createId('group');
                groupMap.set(d.groupId, groupId);
            }
            return { ...structuredClone(d), id: createId(), zIndex: top + 1 + i, groupId, locked: false,
                anchors: d.anchors.map((p: StockChartDrawingPoint): StockChartDrawingPoint => shift(p, d)) };
        });
    return { drawings: [...drawings, ...clones], clones };
}

/**
 * Changes the paint order of drawings; z-indexes are renumbered from 0.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {string[]} ids - Ids to move.
 * @param {LayerCommand} command - Operation.
 * @returns {StockChartDrawing[]} The updated collection (same order as the input).
 */
export function reorderDrawings(drawings: StockChartDrawing[], ids: string[], command: LayerCommand): StockChartDrawing[] {
    const order: StockChartDrawing[] = drawings.map((d: StockChartDrawing, i: number): [StockChartDrawing, number] => [d, i])
        .sort((a: [StockChartDrawing, number], b: [StockChartDrawing, number]): number => a[0].zIndex - b[0].zIndex || a[1] - b[1])
        .map((e: [StockChartDrawing, number]): StockChartDrawing => e[0]);
    const selected: (d: StockChartDrawing) => boolean = (d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1;
    let next: StockChartDrawing[] = order;
    if (command === 'BringToFront') {
        next = [...order.filter((d: StockChartDrawing): boolean => !selected(d)), ...order.filter(selected)];
    } else if (command === 'SendToBack') {
        next = [...order.filter(selected), ...order.filter((d: StockChartDrawing): boolean => !selected(d))];
    } else {
        next = [...order];
        const forward: boolean = command === 'BringForward';
        const indexes: number[] = next.map((d: StockChartDrawing, i: number): number => (selected(d) ? i : -1))
            .filter((i: number): boolean => i > -1);
        for (const i of forward ? indexes.reverse() : indexes) {
            const j: number = forward ? i + 1 : i - 1;
            const other: StockChartDrawing | undefined = next.slice(j, j + 1)[0];
            if (j >= 0 && other && !selected(other)) {
                const current: StockChartDrawing = next.slice(i, i + 1)[0] as StockChartDrawing;
                next.splice(Math.min(i, j), 2, ...(forward ? [other, current] : [current, other]));
            }
        }
    }
    const rank: Map<string, number> = new Map<string, number>(next.map((d: StockChartDrawing, i: number): [string, number] => [d.id, i]));
    return drawings.map((d: StockChartDrawing): StockChartDrawing => ({ ...d, zIndex: rank.get(d.id) ?? d.zIndex }));
}

/**
 * Groups drawings.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {string[]} ids - Ids to group (at least two).
 * @returns {StockChartDrawing[]} The updated collection.
 */
export function groupDrawings(drawings: StockChartDrawing[], ids: string[]): StockChartDrawing[] {
    if (ids.length < 2) {
        return drawings;
    }
    const groupId: string = createId('group');
    return updateDrawings(drawings, ids, (d: StockChartDrawing): StockChartDrawing => ({ ...d, groupId }));
}

/**
 * Ungroups drawings.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {string[]} ids - Ids to ungroup.
 * @returns {StockChartDrawing[]} The updated collection.
 */
export function ungroupDrawings(drawings: StockChartDrawing[], ids: string[]): StockChartDrawing[] {
    return updateDrawings(drawings, ids, (d: StockChartDrawing): StockChartDrawing => ({ ...d, groupId: null }));
}
