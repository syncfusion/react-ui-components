import { CellData, VisibleColumnCell } from '../types/internal-interface';

/**
 * Restricts grouped column levels to a window of last-level columns.
 * Parent cells keep only their mounted descendants; a parent without any mounted descendant is omitted,
 * and a parent whose descendants are partly mounted is shortened to the mounted part.
 *
 * @private
 * @param {Array<Array<CellData>>} levels Column levels; the last level holds one cell per logical column.
 * @param {number} startIndex First mounted last-level column.
 * @param {number} endIndex Last mounted last-level column (inclusive).
 * @returns {Array<Array<VisibleColumnCell>>} The windowed levels, one array per source level.
 */
export const getVisibleColumnLevels: (levels: CellData[][], startIndex: number, endIndex: number) => VisibleColumnCell[][] = (
    levels: CellData[][], startIndex: number, endIndex: number
): VisibleColumnCell[][] => {
    if (levels.length === 0) { return []; }
    const columnCount: number = levels[levels.length - 1].length;
    const coversAll: boolean = startIndex <= 0 && endIndex >= columnCount - 1;
    return levels.map((level: CellData[]): VisibleColumnCell[] => {
        if (coversAll) {
            return level.map((cell: CellData, cellIndex: number): VisibleColumnCell => ({
                cell, cellIndex, colSpan: cell.colSpan || 1, clipped: false
            }));
        }
        const totalSpan: number = level.reduce((sum: number, cell: CellData) => sum + (cell.colSpan || 1), 0);
        const result: VisibleColumnCell[] = [];
        let consumed: number = 0;
        let firstColumn: number = 0;
        level.forEach((cell: CellData, cellIndex: number): void => {
            consumed += cell.colSpan || 1;
            const lastColumn: number = Math.round(consumed * columnCount / totalSpan) - 1;
            const mountedFirst: number = Math.max(firstColumn, startIndex);
            const mountedLast: number = Math.min(lastColumn, endIndex);
            if (mountedLast >= mountedFirst) {
                result.push({ cell, cellIndex, colSpan: mountedLast - mountedFirst + 1, clipped: true });
            }
            firstColumn = lastColumn + 1;
        });
        return result;
    });
};
