import { ComponentType, ReactElement, RefObject, ReactNode } from 'react';
import { GridRef, IGridBase } from './grid.interfaces';

/**
 * Defines the position of a status bar item within the status bar container.
 * Items are rendered in left-to-right order within each position group.
 *
 * * `Left` - Renders in the left-aligned section
 * * `Center` - Renders in the center-aligned section
 * * `Right` - Renders in the right-aligned section
 *
 * @default 'Right' when omitted
 */
export type StatusBarPosition = 'Left' | 'Center' | 'Right';

/**
 * Defines the type of status bar panel to render.
 *
 * * `TotalRowCount` - Displays the total number of records in the data source
 * * `FilteredRowCount` - Displays the number of records after applying active filters/search
 * * `TotalAndFilteredRowCount` - Displays both total and filtered row counts in combined format
 * * `SelectedRowCount` - Displays the number of currently selected rows
 * * `SelectionAggregates` - Displays aggregation of selected cell values (Sum, Average, Count, Min, Max)
 * * `Custom` - Renders a custom React template
 */
export type StatusBarItemType = 'TotalRowCount' | 'FilteredRowCount' | 'TotalAndFilteredRowCount' | 'SelectedRowCount' | 'SelectionAggregates' | 'Custom';

/**
 * Defines supported aggregate functions for selected cell values.
 */
export type SelectionAggregateFunction = 'Sum' | 'Average' | 'Count' | 'Min' | 'Max';

/**
 * Arguments passed to the value formatter callback for built-in numeric panel values.
 */
export interface StatusBarValueFormatterArgs<T = unknown> {
    /**
     * The numeric value to be formatted
     */
    value: number;

    /**
     * The type of status panel that is formatting this value
     */
    panelType: StatusBarItemType;

    /**
     * The current Grid locale code (e.g., 'en-US')
     */
    locale: string;

    /**
     * Reference to the Grid instance for context
     */
    gridRef: RefObject<GridRef<T>>;
}

/**
 * Parameters that can be passed to status bar panels for configuration and customization.
 */
export interface StatusBarPanelParams<T = unknown> {
    /**
     * Callback to format numeric values in built-in panels.
     * Called with the value, panel type, locale, and Grid context.
     * Should return a React node (string, number, or element).
     */
    valueFormatter?: (args: StatusBarValueFormatterArgs<T>) => ReactNode;

    /**
     * Restrict which aggregate functions are calculated and displayed for the SelectionAggregates panel.
     * When omitted, all five functions are available.
     * Ignored for other panel types.
     */
    aggregateFunctions?: SelectionAggregateFunction[];

    /**
     * Additional consumer-defined parameters passed unchanged to custom panel templates.
     */
    [key: string]: unknown;
}

/**
 * Instance handle for a mounted status bar panel.
 * Allows retrieval of panel-specific metadata and properties.
 */
export interface StatusBarPanelInstance {
    /**
     * The unique key assigned to this panel (if configured)
     */
    key?: string;

    /**
     * The type of this status panel
     */
    type: StatusBarItemType;
}

/**
 * Props passed to custom status bar panel templates via React render context.
 */
export interface StatusBarItemTemplateProps<T = unknown> {
    /**
     * Reference to the Grid instance
     */
    gridRef: RefObject<GridRef<T>>;

    /**
     * Total number of records in the data source before filtering.
     * Undefined if not available from the data source.
     */
    totalRowCount?: number;

    /**
     * Number of records after applying active filters/search.
     * Undefined if not available.
     */
    filteredRowCount?: number;

    /**
     * Number of currently selected rows
     */
    selectedRowCount: number;

    /**
     * Selected cell values for aggregation (when cell selection is enabled).
     * Array of numeric and non-numeric values from selected cells.
     */
    selectedCellValues: unknown[];

    /**
     * Panel-specific configuration parameters, including valueFormatter and aggregateFunctions
     */
    statusPanelParams?: StatusBarPanelParams<T>;

    /**
     * Forwarded ref to expose the panel instance handle
     */
    ref?: RefObject<StatusBarPanelInstance>;
}

/**
 * Configuration for a single status bar panel item.
 */
export interface StatusBarItem<T = unknown> {
    /**
     * The type of status panel to render
     */
    type: StatusBarItemType;

    /**
     * Optional unique identifier for this panel.
     * Used to retrieve the mounted panel via `getStatusPanel(key)` on the Grid ref.
     * Must be unique across all configured items; duplicate keys are rejected.
     */
    key?: string;

    /**
     * Optional position of this item within the status bar.
     * Left-positioned items, center-positioned items, and right-positioned items
     * are rendered in their respective groups in left-to-right order.
     * Items without a position default to 'Right'.
     *
     * @default 'Right'
     */
    position?: StatusBarPosition;

    /**
     * Parameters for this panel, including formatting, aggregate restrictions, and custom data
     */
    statusPanelParams?: StatusBarPanelParams<T>;

    /**
     * React component template for Custom-type panels.
     * Receives StatusBarItemTemplateProps and must forward a StatusBarPanelInstance ref.
     * Ignored for built-in panel types.
     */
    template?: ComponentType<StatusBarItemTemplateProps<T>> | ReactElement;
}

/**
 * Settings for the status bar feature.
 */
export interface StatusBarSettings<T = unknown> {
    /**
     * Enables or disables the status bar.
     * When false or omitted, the status bar is not rendered.
     *
     * @default false
     */
    enabled?: boolean;

    /**
     * Ordered list of status bar items to render.
     * Items are rendered in the order specified, grouped by position.
     * When omitted or undefined, a default set of useful panels is used:
     * combined total/filtered row count, selected row count, and selected-cell aggregates.
     * An empty array renders no status bar (same as enabled: false).
     *
     * @default [TotalAndFilteredRowCount, SelectedRowCount, SelectionAggregates]
     */
    items?: StatusBarItem<T>[];
}

/**
 * Result object returned by a StatusBarModule function.
 * Provides the View component and any related APIs.
 */
export interface StatusBarModuleResult<T = unknown> {
    /**
     * React component that renders the status bar view
     */
    View: ComponentType<StatusBarModuleProps<T>>;

    /**
     * Grid reference supplied to the injected status bar module.
     */
    gridRef: RefObject<GridRef<T>>;

    /**
     * Grid properties supplied to the injected status bar module.
     */
    gridProps: Partial<IGridBase<T>>;

    /**
     * Gets a mounted status bar panel by its configured key.
     *
     * @param {string} key - The panel key
     * @returns {StatusBarPanelInstance | undefined} The panel instance, or undefined when it is not mounted
     */
    getPanel: (key: string) => StatusBarPanelInstance | undefined;
}

/**
 * Props passed to the status bar View component from the Grid rendering context.
 */
export interface StatusBarModuleProps<T = unknown> {
    /**
     * Reference to the Grid instance
     */
    gridRef: RefObject<GridRef<T>>;

    /**
     * Status bar configuration settings
     */
    statusBarSettings?: StatusBarSettings<T>;

    /**
     * Current Grid instance properties
     */
    gridProps: Partial<IGridBase<T>>;
}

/**
 * Type definition for the StatusBarModule factory function.
 * Returns an object with a View component that renders the status bar.
 */
export type StatusBarModuleType<T = unknown> = (
    gridRef: RefObject<GridRef<T>>,
    statusBarSettings: StatusBarSettings<T> | undefined,
    gridProps: Partial<IGridBase<T>>
) => StatusBarModuleResult<T>;
