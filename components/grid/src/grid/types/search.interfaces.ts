import { Dispatch, SetStateAction, RefObject } from 'react';
import { GridActionEvent, GridRef } from '../types/grid.interfaces';
import { ToolbarAPI, ToolbarConfig } from './toolbar.interfaces';
import { SelectionModel, SelectionSettings } from './selection.interfaces';
import { UseCommandColumnResult } from './command.interfaces';
import { VirtualSettings } from './virtualization.interface';
import { editModule } from './edit.interfaces';

/**
 * Describes a searchable date column passed with search metadata.
 */
export interface DateColumnMetadata {
    /** Column field name. */
    field: string;

    /** Grid column type normalized for date search. */
    type: 'date' | 'datetime';

    /** Configured column format, or `default` when no format is configured. */
    format: string;

    /** Locale used to interpret the column format. */
    locale?: string;
}

/**
 * Serializable date-search context attached to a Grid search operation.
 */
export interface DateSearchMetadata {
    /** Search input entered in the Grid search UI. */
    searchKey: string;

    /** Fields included in the search, including non-date fields. */
    fieldNames: string[];

    /** Date columns indexed by their field names. */
    dateColumns?: Record<string, DateColumnMetadata>;

    /** Search matching operator. */
    operator?: string;

    /** Whether matching distinguishes character case. */
    caseSensitive?: boolean;

    /** Whether matching ignores accent marks. */
    ignoreAccent?: boolean;
}

/**
 * Return value of the immediate-search hook.
 * Exposes toolbar input handlers and pending-search state to Grid internals.
 *
 * @private
 */
export interface UseImmediateSearchResult {
    /**
     * Updates the pending search when toolbar input changes.
     *
     * @param {string} value - Current toolbar input.
     * @returns {void}
     */
    handleInputChange: (value: string) => void;

    /**
     * Submits the current toolbar input immediately.
     *
     * @param {string} value - Search value to submit.
     * @returns {void}
     */
    handleExplicitSubmit: (value: string) => void;

    /**
     * Cancels pending input and clears the search.
     *
     * @returns {void}
     */
    handleEscape: () => void;

    /**
     * Clears the search and cancels its pending submission.
     *
     * @returns {void}
     */
    clearSearch: () => void;

    /**
     * Cancels the pending timer and submits the value.
     *
     * @param {string} value - Search value to submit.
     * @returns {void}
     */
    submitImmediate: (value: string) => void;

    /**
     * Indicates whether a debounced search is pending.
     *
     * @returns {boolean}
     */
    isPending: () => boolean;

    /**
     * Returns the input value scheduled for submission.
     *
     * @returns {string}
     */
    getPendingValue: () => string;

    /**
     * Indicates whether immediate submission mode is enabled.
     */
    isImmediateMode: boolean;
}

/**
 * Stores the pending immediate-search timer and value.
 *
 * @private
 */
export interface DebounceState {
    /** Active debounce timer, when scheduled. */
    timerId: NodeJS.Timeout | null;

    /** Most recent input value scheduled for submission. */
    lastValue: string;

    /** Indicates whether a debounce timer is active. */
    isPending: boolean;
}

/**
 * Configures search functionality for the Data Grid component.
 * Defines settings for enabling search, specifying search fields, and controlling search behavior.
 * Manages how data is filtered based on user search input across grid columns.
 */
export interface SearchSettings {
    /**
     * Determines whether the search bar is enabled for the grid.
     * When set to true, displays the search bar and allows to filter grid data. when false, disables search functionality.
     * Affects the visibility and usability of the search UI in the grid.
     *
     * @default false
     */
    enabled?: boolean;

    /**
     * Specifies an array of column field names to include in search operations.
     * By default, includes all bounded columns in the grid. An empty array means no fields are searched.
     * Allows targeting specific columns for search to optimize performance or relevance.
     *
     * @default []
     */
    fields?: string[];

    /**
     * Defines the initial search value to filter grid records at rendering or the current search value.
     * Used to pre-apply a search query on grid initialization or to retrieve the active search string.
     * Supports dynamic updates to reflect user input in the search bar.
     *
     * @default -
     */
    value?: string;

    /**
     * Specifies the operator used for search operations, such as 'contains', 'startsWith', 'endsWith', 'equal', or 'notEqual'.
     * Determines how the search value is matched against column data, affecting search precision.
     * Must be compatible with the data types of the searched fields.
     *
     * @default 'contains'
     */
    operator?: string;

    /**
     * Controls case sensitivity for string searches in the grid.
     * When true, searches are case-insensitive, treating uppercase and lowercase letters the same. When false, searches require exact case matching.
     * Only affects string fields and not numbers, dates, or booleans.
     *
     * @default true
     */
    caseSensitive?: boolean;

    /**
     * Enables accent-insensitive searching for string fields.
     * When true, diacritic characters (e.g., accents like é, ñ) are ignored, treating them as their base characters.
     * Enhances search usability for multilingual datasets.
     *
     * @default false
     */
    ignoreAccent?: boolean;

    /**
     * Specifies the toolbar search submission mode for the grid.
     * 'OnEnter' mode requires explicit submission (Enter key, button click, etc.); typing alone does not search.
     * 'Immediate' mode debounces toolbar input and submits after the configured delay without further input.
     * Allows opt-in automatic search while preserving backward-compatible explicit-submit behavior.
     *
     * @default 'OnEnter'
     */
    mode?: 'OnEnter' | 'Immediate';

    /**
     * Specifies the debounce delay in milliseconds for immediate toolbar search submission mode.
     * Only applies when mode is set to 'Immediate'; ignored in 'OnEnter' mode.
     * Controls how long the grid waits after the user stops typing before submitting the search.
     * Reduces the number of requests for remote data sources and improves performance.
     *
     * @default 1500
     */
    immediateModeDelay?: number;
}


/**
 * Represents the event triggered when a search operation completes in the Data Grid.
 * Provides details about the completed search, including the applied search string.
 * Used to handle post-search logic or UI updates.
 */
export interface SearchEvent extends GridActionEvent {
    /**
     * Specifies the string value used in the completed search operation.
     * Reflects the search input that was applied to filter the grid’s records.
     * Useful for logging or updating UI after a search.
     *
     * @default -
     */
    value?: string;

    /**
     * Allows cancellation of the search action before it is executed.
     * When set to true, prevents the search from being applied, useful for validation or conditional logic.
     * Typically used in event handlers to control search behavior.
     *
     * @private
     * @default false
     */
    cancel?: boolean;
}

/**
 * Defines the API for managing search operations in the Data Grid.
 * Provides methods and properties to control search behavior, state, and updates.
 * Used internally to handle search interactions and configuration.
 *
 * @private
 */
export interface SearchAPI {
    /**
     * Initiates a search operation with the specified key to filter grid records.
     * Applies the search value across the configured fields using the specified operator and settings.
     * Triggers a grid refresh to display the filtered results.
     *
     * @param {string} key - The search key to filter grid records.
     * @returns {void}
     */
    search: (key: string) => void;

    /**
     * Searches the grid and resolves once the grid's UI has committed the search results.
     * Resolves without rejecting when the search is vetoed by `onSearchStart` or is a no-op.
     *
     * @param {string} key - The search key to filter grid records.
     * @returns {Promise<void>} Resolves after the search completes.
     */
    searchAsync?: (key: string) => Promise<void>;

    /**
     * Stores the current search settings configuration for the grid.
     * Contains properties like enabled state, fields, operator, and case/accent sensitivity.
     * Used to access or update the grid’s search configuration.
     *
     * @default { enabled: false, caseSensitive: true, ignoreAccent: false, operator: 'contains' }
     */
    searchSettings: SearchSettings;

    /**
     * Provides a function to update the search settings state.
     * Used with React’s useState to programmatically modify search configurations.
     * Enables dynamic updates to search behavior or UI.
     *
     * @param {SetStateAction<SearchSettings>} value - The new search settings or a function to update them.
     * @returns {void}
     */
    setSearchSetting: Dispatch<SetStateAction<SearchSettings>>;
    ToolbarModule: (
        config: ToolbarConfig,
        editModule?: editModule,
        selectionModule?: SelectionModel,
        currentViewData?: unknown[],
        allowSearching?: boolean,
        commandColumnModule?: UseCommandColumnResult,
        selectionSettings?: SelectionSettings,
        showColumnChooser?: boolean,
        virtualSettings?: VirtualSettings,
        totalRecordsCount?: number,
        gridRef?: RefObject<GridRef>
    ) => ToolbarAPI;
}

/**
 * Defines the type for the search strategy module in the Data Grid.
 * Represents the return type of the useSearch hook for managing search operations.
 * Used internally to encapsulate search functionality.
 *
 * @private
 */
export type searchModule = SearchAPI;
