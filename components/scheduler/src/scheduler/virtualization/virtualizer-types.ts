/**
 * Stable input used to build logical resource-row geometry.
 *
 * @private
 */
export interface VirtualRowInput {
    key: string;
    index: number;
}

/**
 * Logical geometry for one resource row.
 *
 * @private
 */
export interface VirtualRow extends VirtualRowInput {
    start: number;
    size: number;
    end: number;
}

/**
 * Shared virtual window consumed by timeline render layers.
 *
 * @private
 */
export interface VirtualWindow {
    rows: VirtualRow[];
    startIndex: number;
    endIndex: number;
    totalHeight: number;
    scrollOffset: number;
    viewportHeight: number;
    overscan: number;
}

/**
 * Inputs for calculating a virtual window.
 *
 * @private
 */
export interface VirtualWindowInput {
    scrollOffset: number;
    viewportHeight: number;
    rows: VirtualRowInput[];
    estimatedRowHeight: number;
    overscan?: number;
    rowSizeCache?: ReadonlyMap<string, number>;
    rowGeometry?: VirtualRow[];
}
