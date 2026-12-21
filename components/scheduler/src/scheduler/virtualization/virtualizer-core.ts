import { VirtualRow, VirtualRowInput, VirtualWindow, VirtualWindowInput } from './virtualizer-types';

/** Minimum overscan keeps a small row buffer on both sides of the viewport. */
export const MIN_VIRTUAL_OVERSCAN: number = 3;

const normalizePositiveNumber: (value: number, fallback: number) => number = (value: number, fallback: number): number =>
    Number.isFinite(value) && value > 0 ? value : fallback;

/**
 * Normalizes overscan without allowing directional or zero-buffer ranges.
 *
 * @private
 * @param {number} [overscan] - Requested number of rows to render beyond the viewport.
 * @returns {number} A normalized overscan value.
 */
export const normalizeOverscan: (overscan?: number) => number = (overscan?: number): number =>
    Math.max(MIN_VIRTUAL_OVERSCAN, Math.floor(Number.isFinite(overscan) ? overscan as number : MIN_VIRTUAL_OVERSCAN));

/**
 * Builds cumulative row geometry from stable row keys and measured sizes.
 *
 * @private
 * @param {VirtualRowInput[]} rows - Logical rows to measure.
 * @param {number} estimatedRowHeight - Fallback height for unmeasured rows.
 * @param {ReadonlyMap<string, number>} [rowSizeCache] - Optional measured row heights.
 * @returns {VirtualRow[]} Rows with cumulative start, size, and end values.
 */
export const buildVirtualRows: (
    rows: VirtualRowInput[], estimatedRowHeight: number, rowSizeCache?: ReadonlyMap<string, number>
) => VirtualRow[] = (
    rows: VirtualRowInput[], estimatedRowHeight: number, rowSizeCache?: ReadonlyMap<string, number>
): VirtualRow[] => {
    const fallbackSize: number = normalizePositiveNumber(estimatedRowHeight, 1);
    let start: number = 0;
    return rows.map((row: VirtualRowInput): VirtualRow => {
        const measuredSize: number | undefined = rowSizeCache?.get(row.key);
        const size: number = normalizePositiveNumber(measuredSize ?? fallbackSize, fallbackSize);
        const virtualRow: VirtualRow = { ...row, start, size, end: start + size };
        start = virtualRow.end;
        return virtualRow;
    });
};

const findFirstVisibleIndex: (rows: VirtualRow[], scrollOffset: number) => number = (
    rows: VirtualRow[], scrollOffset: number
): number => {
    let low: number = 0;
    let high: number = rows.length - 1;
    let result: number = rows.length - 1;
    while (low <= high) {
        const middle: number = Math.floor((low + high) / 2);
        if (rows[middle as number].end > scrollOffset) {
            result = middle;
            high = middle - 1;
        } else {
            low = middle + 1;
        }
    }
    return result;
};

/**
 * Calculates a complete contiguous virtual window. Overscan is always applied
 * symmetrically, regardless of scroll direction.
 *
 * @private
 * @param {VirtualWindowInput} input - Virtualization inputs and viewport state.
 * @returns {VirtualWindow} The visible rows plus the requested overscan range.
 */
export const calculateVirtualWindow: (input: VirtualWindowInput) => VirtualWindow = (
    input: VirtualWindowInput
): VirtualWindow => {
    const rows: VirtualRow[] = input.rowGeometry ?? buildVirtualRows(input.rows, input.estimatedRowHeight, input.rowSizeCache);
    const viewportHeight: number = Math.max(0, Number.isFinite(input.viewportHeight) ? input.viewportHeight : 0);
    const totalHeight: number = rows.length > 0 ? rows[rows.length - 1 as number].end : 0;
    const maxScrollOffset: number = Math.max(0, totalHeight - viewportHeight);
    const scrollOffset: number = Math.min(
        maxScrollOffset,
        Math.max(0, Number.isFinite(input.scrollOffset) ? input.scrollOffset : 0)
    );

    if (rows.length === 0) {
        return {
            rows: [], startIndex: -1, endIndex: -1, totalHeight, scrollOffset,
            viewportHeight, overscan: normalizeOverscan(input.overscan)
        };
    }

    const firstVisibleIndex: number = findFirstVisibleIndex(rows, scrollOffset);
    const viewportEnd: number = scrollOffset + viewportHeight;
    let lastVisibleIndex: number = firstVisibleIndex;
    while (lastVisibleIndex < rows.length - 1 && rows[lastVisibleIndex as number].end < viewportEnd) {
        lastVisibleIndex++;
    }

    const overscan: number = normalizeOverscan(input.overscan);
    const startIndex: number = Math.max(0, firstVisibleIndex - overscan);
    const endIndex: number = Math.min(rows.length - 1, lastVisibleIndex + overscan);

    return {
        rows: rows.slice(startIndex, endIndex + 1),
        startIndex,
        endIndex,
        totalHeight,
        scrollOffset,
        viewportHeight,
        overscan
    };
};
