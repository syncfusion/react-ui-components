import { normalizeOverscan } from './virtualizer-core';

/**
 * Fallback width in pixels of one last-level resource column before a mounted column can be measured.
 * It equals the Material work-cell width of the Day, Week, WorkWeek and Month views.
 *
 * @private
 */
export const DEFAULT_VERTICAL_COLUMN_SIZE: number = 50;

/**
 * Inputs for calculating the mounted column window.
 *
 * @private
 */
interface VerticalRangeInput {
    columnCount: number;
    columnSize: number;
    /** Absolute horizontal scroll offset, already normalized for RTL. */
    scrollOffset: number;
    /** Scroll viewport width without the frozen pane. */
    viewportWidth: number;
    overscan?: number;
}

/**
 * Mounted slice of last-level columns and the spacers that keep the full logical track width.
 *
 * @private
 */
export interface VerticalRange {
    startIndex: number;
    endIndex: number;
    totalWidth: number;
    paddingStart: number;
    paddingEnd: number;
    scrollOffset: number;
    viewportWidth: number;
    overscan: number;
}

const normalizeSize: (size: number) => number = (size: number): number =>
    Number.isFinite(size) && size > 0 ? size : DEFAULT_VERTICAL_COLUMN_SIZE;

/**
 * Calculates the contiguous mounted column range: the visible columns plus symmetric overscan.
 *
 * @private
 * @param {VerticalRangeInput} input Column count, size, scroll offset and viewport width.
 * @returns {VerticalRange} The mounted range and the spacer widths before and after it.
 */
export const calculateVerticalRange: (input: VerticalRangeInput) => VerticalRange = (
    input: VerticalRangeInput
): VerticalRange => {
    const size: number = normalizeSize(input.columnSize);
    const overscan: number = normalizeOverscan(input.overscan);
    const count: number = Math.max(0, Math.floor(input.columnCount));
    const viewportWidth: number = Math.max(0, Number.isFinite(input.viewportWidth) ? input.viewportWidth : 0);
    const totalWidth: number = count * size;
    const scrollOffset: number = Math.min(
        Math.max(0, totalWidth - viewportWidth),
        Math.max(0, Number.isFinite(input.scrollOffset) ? input.scrollOffset : 0)
    );
    if (count === 0) {
        return { startIndex: -1, endIndex: -1, totalWidth, paddingStart: 0, paddingEnd: 0, scrollOffset, viewportWidth, overscan };
    }
    const firstVisible: number = Math.min(count - 1, Math.floor(scrollOffset / size));
    const lastVisible: number = Math.min(count - 1, Math.max(firstVisible, Math.ceil((scrollOffset + viewportWidth) / size) - 1));
    const startIndex: number = Math.max(0, firstVisible - overscan);
    const endIndex: number = Math.min(count - 1, lastVisible + overscan);
    return {
        startIndex,
        endIndex,
        totalWidth,
        paddingStart: startIndex * size,
        paddingEnd: totalWidth - (endIndex + 1) * size,
        scrollOffset,
        viewportWidth,
        overscan
    };
};

/**
 * Inputs for the unbounded-width check.
 *
 * @private
 */
interface UnboundedTrackInput {
    containerWidth: number;
    frozenWidth: number;
    columnCount: number;
    columnSize: number;
    browserViewportWidth: number;
}

/**
 * Detects a horizontal scroll container that grows to the full logical track width instead of scrolling.
 * Windowing cannot help there: every column is mounted. It is not reported when the whole track
 * fits inside the browser viewport, because then nothing should have been windowed.
 *
 * @private
 * @param {UnboundedTrackInput} input Container, frozen pane and track measurements.
 * @returns {boolean} `true` when the container has no bounded width.
 */
export const isUnboundedColumnTrack: (input: UnboundedTrackInput) => boolean = (
    input: UnboundedTrackInput
): boolean => {
    const { containerWidth, frozenWidth, columnCount, columnSize, browserViewportWidth } = input;
    if (!(containerWidth > 0) || columnCount <= 0) { return false; }
    const trackWidth: number = columnCount * normalizeSize(columnSize);
    return containerWidth - frozenWidth >= trackWidth && trackWidth > browserViewportWidth;
};
