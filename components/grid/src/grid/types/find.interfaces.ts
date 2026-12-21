import { Dispatch, RefObject, SetStateAction } from 'react';
import { ColumnProps } from './column.interfaces';
import { GridRef } from './grid.interfaces';
import { PageSettings } from './page.interfaces';
import { ToolbarAPI, ToolbarConfig } from './toolbar.interfaces';

/**
 * Configures Find matching independently of row-filter Search.
 * Controls availability, case sensitivity, page scope, and detail-grid participation.
 *
 * @default { enabled: true, caseSensitive: false, currentPageOnly: false, searchDetail: true }
 */
export interface FindSettings {
    /**
     * Specifies whether Find is enabled. Disabling Find disables its toolbar
     * controls and makes its mutating operations no-ops while retaining the
     * current query and match results. Re-enabling restores interaction with
     * the retained state.
     *
     * @default true
     */
    enabled?: boolean;

    /**
     * Specifies whether Find compares text using case-sensitive matching.
     *
     * @default false
     */
    caseSensitive?: boolean;

    /**
     * Restricts Find matches to records on the current page.
     *
     * @default false
     */
    currentPageOnly?: boolean;

    /**
     * Includes detail-grid record values in Find matching.
     *
     * @default true
     */
    searchDetail?: boolean;
}

/**
 * Defines text rendered and explicitly reported by FindDetailText.
 * Accepts one string or number value from an expanded detail-row template.
 */
export interface FindDetailTextProps {
    /**
     * Text rendered by FindDetailText and included in Find when detail searching is enabled.
     */
    children: string | number;
}

/**
 * Identifies a Find match by its logical record and field.
 *
 * @private
 */
export interface FindMatch {
    /**
     * The logical record containing the match.
     */
    record: unknown;

    /**
     * The visible column field containing the match.
     */
    field: string;

    /**
     * The row-major index of the record in the searched data.
     */
    rowIndex: number;

    /**
     * Zero-based ordinal of the match occurrence within the formatted cell text.
     * For a query that appears N times in a cell, occurrences are numbered
     * 0..N-1 in left-to-right order. Use this to highlight a single occurrence
     * and to navigate occurrence-by-occurrence inside the same cell.
     */
    occurrenceIndex: number;

    /**
     * Total number of query occurrences within the same cell. Always >= 1.
     */
    occurrenceCount: number;

    /**
     * Indicates that the match belongs to detail-grid data.
     */
    isDetail?: boolean;

    /**
     * Stable detail-grid identity used to resolve rendered rows whose data objects are copied.
     */
    gridId?: string;

    /**
     * Reference to the detail grid containing the match.
     */
    gridRef?: RefObject<GridRef<unknown>>;

    /**
     * Paging configuration for the detail grid containing the match.
     */
    pageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>;
}

/**
 * Describes an expanded detail grid with data already loaded for Find.
 *
 * @private
 */
export interface FindDetailGrid {
    /**
     * Stable identity used to replace or remove the detail-grid registration.
     */
    id: string;

    /**
     * Parent row associated with the expanded detail grid.
     */
    parentRecord: unknown;

    /**
     * Child records already loaded by the detail-grid data binding.
     */
    records: unknown[];

    /**
     * Detail-grid columns in display order.
     */
    columns: ColumnProps<unknown>[];

    /**
     * Reference to the rendered detail grid.
     */
    gridRef: RefObject<GridRef<unknown>>;

    /**
     * Paging configuration for the detail grid.
     */
    pageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>;
}

/**
 * Identifies a text node rendered in an expanded detail-row template.
 *
 * @private
 */
export interface FindDetailTemplateText {
    /**
     * Stable location identity within the rendered detail row.
     */
    field: string;

    /**
     * Text rendered at the identified location.
     */
    text: string;
}

/**
 * Describes text rendered by an expanded detail-row template.
 *
 * @private
 */
export interface FindDetailTemplate {
    /**
     * Stable identity for the expanded detail-row template instance.
     */
    id: string;

    /**
     * Parent row associated with the expanded detail row.
     */
    parentRecord: unknown;

    /**
     * Row position in the grid that owns the expanded detail row.
     */
    rowIndex: number;

    /**
     * Reference to the grid that owns the expanded detail row.
     */
    gridRef: RefObject<GridRef<unknown>>;

    /**
     * Paging configuration for the grid that owns the expanded detail row.
     */
    pageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>;

    /**
     * Rendered text nodes and their stable locations.
     */
    textNodes: FindDetailTemplateText[];
}

/**
 * Describes the Find state and operations provided to Grid components.
 *
 * @private
 */
export interface FindAPI {
    /**
     * The current Find query.
     */
    query: string;

    /**
     * The current Find settings.
     */
    findSettings: FindSettings;

    /**
     * The ordered logical matches for the current query.
     */
    matches: FindMatch[];

    /**
     * The active match index, or -1 when no match is active.
     */
    activeMatchIndex: number;

    /**
     * Sets the Find query and selects its first match.
     *
     * @param {string} query - The text to locate in visible grid values.
     * @returns {void}
     */
    find: (query: string) => void;

    /**
     * Selects the next Find match.
     *
     * @returns {void}
     */
    findNext: () => void;

    /**
     * Selects the previous Find match.
     *
     * @returns {void}
     */
    findPrevious: () => void;

    /**
     * Selects a Find match by its one-based position.
     *
     * @param {number} matchNumber - The one-based position of the match to activate.
     * @returns {void}
     */
    findGoTo: (matchNumber: number) => void;

    /**
     * Clears the active match while retaining the query and match highlights.
     *
     * @returns {void}
     */
    findClearActive: () => void;

    /**
     * Gets the number of matches for the current query.
     *
     * @returns {number} The total number of matches.
     */
    findGetTotalMatches: () => number;

    /**
     * Gets the one-based active match position, or zero when no match is active.
     *
     * @returns {number} The active match position, or zero.
     */
    findGetActiveMatch: () => number;

    /**
     * Updates Find settings.
     *
     * @param {SetStateAction<FindSettings>} value - Find settings or a settings updater.
     * @returns {void}
     */
    setFindSettings: Dispatch<SetStateAction<FindSettings>>;

    /**
     * Registers an expanded detail grid whose data is already loaded.
     *
     * @param {FindDetailGrid} detailGrid - Loaded detail-grid state to include in Find.
     * @returns {void}
     */
    registerDetailGrid: (detailGrid: FindDetailGrid) => void;

    /**
     * Removes a detail grid from Find when it is no longer expanded.
     *
     * @param {string} id - Stable detail-grid identity.
     * @returns {void}
     */
    unregisterDetailGrid: (id: string) => void;

    /**
     * Registers rendered text from an expanded detail-row template.
     *
     * @param {FindDetailTemplate} detailTemplate - Expanded detail-template text to include in Find.
     * @returns {void}
     */
    registerDetailTemplate: (detailTemplate: FindDetailTemplate) => void;

    /**
     * Removes a detail-row template from Find when it is no longer expanded.
     *
     * @param {string} id - Stable detail-template identity.
     * @returns {void}
     */
    unregisterDetailTemplate: (id: string) => void;

    /**
     * Removes loaded detail grids nested below a collapsed row.
     *
     * @param {unknown} parentRecord - The row whose expanded detail branch was collapsed.
     * @returns {void}
     */
    unregisterDetailGridsForParent: (parentRecord: unknown) => void;

    /**
     * Toolbar dependency provided by Find for Grids that use Find without an
     * explicit Toolbar module. Follows the feature-provided dependency pattern
     * of the Search module; explicit Toolbar modules remain preferred.
     *
     * @private
     */
    ToolbarModule: (config: ToolbarConfig, editModule?: unknown, selectionModule?: unknown,
        currentViewData?: unknown[], allowSearching?: boolean, commandColumnModule?: unknown,
        selectionSettings?: unknown, showColumnChooser?: boolean, virtualSettings?: unknown,
        totalRecordsCount?: number, gridRef?: RefObject<GridRef>) => ToolbarAPI;

    /**
     * Gets the highlight state for a record field and rendered grid position.
     *
     * @param {unknown} record - The logical record rendered in a grid row.
     * @param {string} field - The visible column field rendered in a grid cell.
     * @param {string} [gridId] - Stable identity of the rendered grid.
     * @param {number} [rowIndex] - Row position within the rendered grid.
     * @returns {{ isMatch: boolean; isActive: boolean; activeOccurrence: number }} The match and
     * active-match state for the cell, plus the zero-based active occurrence ordinal within the
     * cell text, or -1 when no occurrence in the cell is active.
     */
    getMatchState: (record: unknown, field: string, gridId?: string, rowIndex?: number) =>
    { isMatch: boolean; isActive: boolean; activeOccurrence: number };
}
