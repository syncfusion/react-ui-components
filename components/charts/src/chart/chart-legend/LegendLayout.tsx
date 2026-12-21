import {
    LegendLayoutState,
    LegendLayoutItem,
    ChartLegendAlignment
} from '../base/interfaces';
import { ChartSizeProps } from '../chart-area/chart-interfaces';
import { LegendLayout, LegendPosition } from '../../common';

interface LegendMeasureItem {
    text: string;
    seriesName?: string;
    seriesIndex?: number;
}

interface LegendItemPosition {
    x: number;
    y: number;
    row: number;
    column: number;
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
 *
 */
export function calculateLegendColumns(
    itemCount: number,
    availableWidth: number,
    itemWidth: number,
    itemPadding: number = 0,
    maximumColumns?: number
): number {
    if (itemCount === 0) {
        return 0;
    }

    const effectiveItemWidth : number = itemWidth + itemPadding;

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
 *
 */
export function calculateLegendRows(
    itemCount: number,
    columns: number
): number {
    if (itemCount === 0 || columns === 0) {
        return 0;
    }

    return Math.ceil(itemCount / columns);
}


/**
 * Measures a set of legend items and returns placeholder sizes for layout calculations.
 *
 * @param {LegendMeasureItem[]} items - Legend items to measure.
 * @returns {ChartSizeProps[]} An array of measured legend item sizes.
 * @private
 *
 */
export function measureLegendItems(
    items: LegendMeasureItem[]
): ChartSizeProps[] {
    return items.map(() => ({
        width: 0,
        height: 0
    }));
}


/**
 * Gets the largest width among the measured legend items.
 *
 * @param {ChartSizeProps[]} measuredItems - Measured legend item sizes.
 * @returns {number} The maximum item width.
 * @private
 *
 */
export function getMaximumItemWidth(measuredItems: ChartSizeProps[]): number {
    if (measuredItems.length === 0) {
        return 0;
    }

    return Math.max(...measuredItems.map((item: ChartSizeProps) => item.width));
}


/**
 * Gets the largest height among the measured legend items.
 *
 * @param {ChartSizeProps[]} measuredItems - Measured legend item sizes.
 * @returns {number} The maximum item height.
 * @private
 */
export function getMaximumItemHeight(measuredItems: ChartSizeProps[]): number {
    if (measuredItems.length === 0) {
        return 0;
    }

    return Math.max(...measuredItems.map((item: ChartSizeProps) => item.height));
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
 * @returns {LegendItemPosition} The computed position.
 * @private
 */
export function calculateLegendItemPosition(
    index: number,
    columns: number,
    itemWidth: number,
    itemHeight: number,
    startX: number = 0,
    startY: number = 0
): LegendItemPosition {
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
 * @param {ChartLegendAlignment} [alignment='Center'] - Legend alignment preference.
 * @returns {number} The horizontal alignment offset.
 * @private
 *
 */
export function calculateAlignmentOffset(
    gridWidth: number,
    containerWidth: number,
    alignment: ChartLegendAlignment = 'Center'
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
 * @param {ChartLegendLayout | undefined} layout - Explicit layout mode.
 * @returns {ChartLegendLayout} The resolved layout mode.
 * @private
 *
 */
export function resolveLayoutMode(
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
export interface LegendLayoutSettings {
    layout?: LegendLayout;
    position?: LegendPosition;
    maximumColumns?: number;
    fixedWidth?: boolean;
    itemPadding?: number;
    legendAlignment?: ChartLegendAlignment;
}

/**
 * Calculates the complete legend layout state.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {number} availableWidth - Width available for the legend.
 * @param {number} _availableHeight - Height available for the legend.
 * @param {ChartSizeProps[]} measuredItems - Measured item sizes.
 * @param {LegendLayoutSettings} [settings={}] - Legend layout configuration.
 * @returns {LegendLayoutState} The calculated legend layout state.
 * @private
 *
 */
export function calculateLegendLayout(
    itemCount: number,
    availableWidth: number,
    _availableHeight: number,
    measuredItems: ChartSizeProps[],
    settings: LegendLayoutSettings = {}
): LegendLayoutState {
    // Resolve the effective layout mode
    const layoutMode: LegendLayout = resolveLayoutMode(settings.position, settings.layout);
    const itemPadding: number = settings.itemPadding || 0;
    const alignment : ChartLegendAlignment = settings.legendAlignment || 'Center';

    // Determine item dimensions
    let itemWidth: number;
    const itemHeight : number = getMaximumItemHeight(measuredItems);

    if (settings.fixedWidth) {
        itemWidth = getMaximumItemWidth(measuredItems);
    } else {
        itemWidth = measuredItems.length > 0 ? getMaximumItemWidth(measuredItems) : 0;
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
        columns = calculateLegendColumns(
            itemCount,
            availableWidth,
            itemWidth + itemPadding,
            0,
            settings.maximumColumns
        );
        rows = calculateLegendRows(itemCount, columns);
    }

    // Calculate total grid dimensions
    const gridWidth : number = columns * (itemWidth + itemPadding);
    const gridHeight: number = rows * (itemHeight + itemPadding);

    // Calculate alignment offset
    const alignmentOffset: number = calculateAlignmentOffset(gridWidth, availableWidth, alignment);

    // Create layout items with positions
    const items: LegendLayoutItem[] = [];
    for (let i: number = 0; i < itemCount; i++) {
        const pos: {x: number; y: number; row: number; column: number; } = calculateLegendItemPosition(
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


/**
 * Normalizes the maximum column count into a positive whole number.
 *
 * @param {number | undefined} maximumColumns - Maximum number of columns.
 * @returns {number | undefined} The normalized maximum column count, or undefined.
 * @private
 *
 */
export function normalizeMaximumColumns(maximumColumns: number | undefined): number | undefined {
    if (!maximumColumns) {
        return undefined;
    }

    const normalized : number = Math.floor(maximumColumns);
    return normalized > 0 ? normalized : undefined;
}
