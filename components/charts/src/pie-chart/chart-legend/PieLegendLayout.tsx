/**
 * Pie-Chart Legend Layout Engine
 * Supports multi-column layouts, fixed width, and alignment for pie-chart legends.
 *
 * @private
 */

import { LegendLayout, LegendPosition } from '../../common';
import { PieChartSizeProps } from '../base/interfaces';

/**
 * Interface for legend item position and grid placement.
 *
 * @private
 */
export interface PieLegendItemPosition {
    x: number;
    y: number;
    row: number;
    column: number;
}

/**
 * Interface for a positioned legend item in the layout grid.
 *
 * @private
 */
export interface PieLegendLayoutItem {
    index: number;
    width: number;
    height: number;
    x: number;
    y: number;
    row: number;
    column: number;
    visible: boolean;
}

/**
 * Interface for the complete legend layout state.
 *
 * @private
 */
export interface PieLegendLayoutState {
    width: number;
    height: number;
    columns: number;
    rows: number;
    itemWidth: number;
    itemHeight: number;
    items: PieLegendLayoutItem[];
}

/**
 * Alignment options for legend items within the container.
 *
 * @private
 */
export type PieLegendAlignment = 'Near' | 'Center' | 'Far';

/**
 * Configuration settings for legend layout calculation.
 *
 * @private
 */
export interface PieLegendLayoutConfig {
    layout?: LegendLayout;
    maximumColumns?: number;
    fixedWidth?: boolean;
    itemPadding?: number;
    legendAlignment?: PieLegendAlignment;
    availableWidth?: number;
    availableHeight?: number;
}

/**
 * Calculates the number of legend columns that can fit in the available width.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {number} availableWidth - Available width in pixels.
 * @param {number} itemWidth - Width of a single item.
 * @param {number} [itemPadding=0] - Additional padding between items.
 * @param {number} [maximumColumns] - Optional upper bound for the column count.
 * @returns {number} The resolved number of columns.
 * @private
 */
export function calculatePieLegendColumns(
    itemCount: number,
    availableWidth: number,
    itemWidth: number,
    itemPadding: number = 0,
    maximumColumns?: number
): number {
    if (itemCount === 0) {
        return 0;
    }

    if (availableWidth <= 0) {
        return 1;
    }

    const effectiveItemWidth: number = itemWidth + itemPadding;

    // Calculate how many columns can fit in the available width
    const calculatedColumns: number = Math.max(
        1,
        Math.floor(availableWidth / effectiveItemWidth)
    );

    // Apply maximumColumns as an upper bound if specified
    let finalColumns: number = calculatedColumns;
    if (maximumColumns && maximumColumns > 0) {
        finalColumns = Math.min(calculatedColumns, Math.floor(maximumColumns));
    }

    // Ensure we don't exceed the number of items
    return Math.min(finalColumns, itemCount);
}

/**
 * Calculates the number of legend rows required for the given item count.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {number} columns - Number of columns in the layout.
 * @returns {number} The resolved number of rows.
 * @private
 */
export function calculatePieLegendRows(
    itemCount: number,
    columns: number
): number {
    if (itemCount === 0 || columns === 0) {
        return 0;
    }

    return Math.ceil(itemCount / columns);
}

/**
 * Gets the largest width among the measured legend items.
 *
 * @param {PieChartSizeProps[]} measuredItems - Measured legend item sizes.
 * @returns {number} The maximum item width.
 * @private
 */
export function getMaximumPieLegendItemWidth(measuredItems: PieChartSizeProps[]): number {
    if (measuredItems.length === 0) {
        return 0;
    }

    return Math.max(...measuredItems.map((item: PieChartSizeProps) => item.width));
}

/**
 * Gets the largest height among the measured legend items.
 *
 * @param {PieChartSizeProps[]} measuredItems - Measured legend item sizes.
 * @returns {number} The maximum item height.
 * @private
 */
export function getMaximumPieLegendItemHeight(measuredItems: PieChartSizeProps[]): number {
    if (measuredItems.length === 0) {
        return 0;
    }

    return Math.max(...measuredItems.map((item: PieChartSizeProps) => item.height));
}

/**
 * Calculates the position of a legend item within the layout grid.
 *
 * @param {number} index - Item index in the collection.
 * @param {number} columns - Number of columns in the layout.
 * @param {number} itemWidth - Width of each grid cell.
 * @param {number} itemHeight - Height of each grid cell.
 * @param {number} [startX=0] - Horizontal starting offset.
 * @param {number} [startY=0] - Vertical starting offset.
 * @returns {PieLegendItemPosition} The computed position.
 * @private
 */
export function calculatePieLegendItemPosition(
    index: number,
    columns: number,
    itemWidth: number,
    itemHeight: number,
    startX: number = 0,
    startY: number = 0
): PieLegendItemPosition {
    const column: number = index % columns;
    const row: number = Math.floor(index / columns);

    return {
        x: startX + column * itemWidth,
        y: startY + row * itemHeight,
        row,
        column
    };
}

/**
 * Calculates the offset required to align the legend grid within its container.
 *
 * @param {number} gridWidth - Width of the legend grid.
 * @param {number} containerWidth - Width of the available container.
 * @param {PieLegendAlignment} [alignment='Center'] - Legend alignment preference.
 * @returns {number} The horizontal alignment offset.
 * @private
 */
export function calculatePieLegendAlignmentOffset(
    gridWidth: number,
    containerWidth: number,
    alignment: PieLegendAlignment = 'Center'
): number {
    if (alignment === 'Near') {
        return 0;
    }

    if (alignment === 'Far') {
        return Math.max(0, containerWidth - gridWidth);
    }

    // Center (default)
    return Math.max(0, (containerWidth - gridWidth) / 2);
}

/**
 * Resolves the effective legend layout mode from position and explicit layout settings.
 *
 * @param {LegendPosition | undefined} position - Legend position.
 * @param {LegendLayout | undefined} layout - Explicit layout mode.
 * @returns {LegendLayout} The resolved layout mode.
 * @private
 */
export function resolvePieLegendLayoutMode(
    position: LegendPosition | undefined,
    layout: LegendLayout | undefined
): LegendLayout {
    // If layout is explicitly set to Horizontal or Vertical, use it
    if (layout === 'Horizontal' || layout === 'Vertical') {
        return layout;
    }

    // If position implies a layout, use it
    if (position === 'Top' || position === 'Bottom') {
        return 'Horizontal';
    }

    if (position === 'Left' || position === 'Right') {
        return 'Vertical';
    }

    // Default to Auto
    return 'Auto';
}

/**
 * Normalizes the maximum column count into a positive whole number.
 *
 * @param {number | undefined} maximumColumns - Maximum number of columns.
 * @returns {number | undefined} The normalized maximum column count, or undefined.
 * @private
 */
export function normalizePieLegendMaximumColumns(maximumColumns: number | undefined): number | undefined {
    if (!maximumColumns) {
        return undefined;
    }

    const normalized: number = Math.floor(maximumColumns);
    return normalized > 0 ? normalized : undefined;
}

/**
 * Calculates the complete legend layout state.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {number} availableWidth - Width available for the legend.
 * @param {number} _availableHeight - Height available for the legend.
 * @param {PieChartSizeProps[]} measuredItems - Measured item sizes.
 * @param {PieLegendLayoutConfig} [settings={}] - Legend layout configuration.
 * @returns {PieLegendLayoutState} The calculated legend layout state.
 * @private
 */
export function calculatePieLegendLayout(
    itemCount: number,
    availableWidth: number,
    _availableHeight: number,
    measuredItems: PieChartSizeProps[],
    settings: PieLegendLayoutConfig = {}
): PieLegendLayoutState {
    // Resolve the effective layout mode
    const layoutMode: LegendLayout = resolvePieLegendLayoutMode(
        undefined,
        settings.layout
    );
    const itemPadding: number = settings.itemPadding || 0;
    const alignment: PieLegendAlignment = settings.legendAlignment || 'Center';

    // Determine item dimensions
    let itemWidth: number;
    const itemHeight: number = getMaximumPieLegendItemHeight(measuredItems);

    if (settings.fixedWidth) {
        itemWidth = getMaximumPieLegendItemWidth(measuredItems);
    } else {
        itemWidth = measuredItems.length > 0 ? getMaximumPieLegendItemWidth(measuredItems) : 0;
    }

    // Calculate columns and rows based on layout mode
    let columns: number;
    let rows: number;

    if (layoutMode === 'Horizontal') {
        columns = itemCount;
        rows = 1;
    } else if (layoutMode === 'Vertical') {
        columns = 1;
        rows = itemCount;
    } else {
        // Auto layout
        columns = calculatePieLegendColumns(
            itemCount,
            availableWidth,
            itemWidth + itemPadding,
            0,
            settings.maximumColumns
        );
        rows = calculatePieLegendRows(itemCount, columns);
    }

    // Calculate total grid dimensions
    const gridWidth: number = columns * (itemWidth + itemPadding);
    const gridHeight: number = rows * (itemHeight + itemPadding);

    // Calculate alignment offset
    const alignmentOffset: number = calculatePieLegendAlignmentOffset(
        gridWidth,
        availableWidth,
        alignment
    );

    // Create layout items with positions
    const items: PieLegendLayoutItem[] = [];
    for (let i: number = 0; i < itemCount; i++) {
        const pos: PieLegendItemPosition = calculatePieLegendItemPosition(
            i,
            columns,
            itemWidth + itemPadding,
            itemHeight + itemPadding,
            alignmentOffset,
            0
        );

        items.push({
            index: i,
            width: itemWidth,
            height: itemHeight,
            x: pos.x,
            y: pos.y,
            row: pos.row,
            column: pos.column,
            visible: true
        });
    }

    return {
        width: gridWidth,
        height: gridHeight,
        columns,
        rows,
        itemWidth,
        itemHeight,
        items
    };
}
