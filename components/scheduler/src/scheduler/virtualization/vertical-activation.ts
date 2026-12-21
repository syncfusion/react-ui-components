import { View } from '../types/enums';

/**
 * Inputs that decide whether resource-column virtualization is active for a vertical view.
 *
 * @private
 */
export interface VerticalVirtualizationGuardInput {
    /**
     * Active view type.
     */
    viewType: View;

    /**
     * Active view `allowVirtualScrolling` flag.
     */
    allowVirtualScrolling?: boolean;

    /**
     * Active view `enableLazyLoading` flag. It also activates column windowing.
     */
    enableLazyLoading?: boolean;

    /**
     * Whether resource grouping is configured.
     */
    isGroupingEnabled: boolean;

    /**
     * Number of last-level columns in the logical column model.
     */
    columnCount: number;

    /**
     * Whether the compact group view is active.
     */
    isCompact: boolean;
}

const VERTICAL_VIEWS: readonly View[] = ['Day', 'Week', 'WorkWeek', 'Month'];

/**
 * Decides whether the virtualization flags are honoured for a vertical view.
 * Agenda, Timeline views, ungrouped views, compact view and empty column lists ignore the flags.
 * `group.byDate` is supported and does not affect the result.
 *
 * @private
 * @param {VerticalVirtualizationGuardInput} input Active view, flags and grouping state.
 * @returns {boolean} `true` when resource columns are windowed.
 */
export const isVerticalVirtualizationActive: (input: VerticalVirtualizationGuardInput) => boolean = (
    input: VerticalVirtualizationGuardInput
): boolean => {
    const { viewType, allowVirtualScrolling, enableLazyLoading, isGroupingEnabled, columnCount, isCompact } = input;
    return VERTICAL_VIEWS.includes(viewType) &&
        !!(allowVirtualScrolling || enableLazyLoading) &&
        !!isGroupingEnabled &&
        !isCompact &&
        columnCount > 0;
};
