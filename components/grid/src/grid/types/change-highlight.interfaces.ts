
export interface ChangeHighlightSettings {
    /**
     * Duration in milliseconds for the initial fully visible background flash.
     * After this time, the highlight transitions to the fade phase.
     *
     * @default 500
     */
    flashDuration?: number;

    /**
     * Duration in milliseconds for the background highlight fade, and also the
     * duration for `ShowChangeTemplate` difference fade and `SlideChangeTemplate`
     * transition animation.
     *
     * @default 3000
     */
    fadeDuration?: number;

    /**
     * Allows background highlighting of filter-field cells when a data update
     *
     * @default false
     */
    allowFilteredChangeHighlight?: boolean;
}

/**
 * Stores opted-in cell values for rendered rows, keyed by primary key and field.
 *
 * @internal
 */
export type DataSourceHighlightValues = Map<string | number, Map<string, unknown>>;

/**
 * Stores the prior rendered view and cell values while a data-source update is pending.
 *
 * @internal
 */
export interface PendingDataSourceHighlight<TData = unknown> {
    viewData: TData[];
    values: DataSourceHighlightValues;
}

/**
 * Tracks rendered cell values across data-source updates for change highlighting.
 *
 * @internal
 */
export interface DataSourceHighlightSnapshot<TData = unknown, TDataSource = unknown> {
    dataSource: TDataSource;
    viewData: TData[];
    values: DataSourceHighlightValues;
    pending: PendingDataSourceHighlight<TData> | null;
}

/**
 * Event arguments fired before a cell change highlight presentation starts.
 * This event is cancelable; set `cancel = true` to skip the presentation for this cell.
 */
export interface CellChangeHighlightStartEventArgs<TData> {
    /**
     * The primary key value of the data row containing the changed cell, or a synthetic key for an aggregate row.
     */
    rowKey: string | number;

    /**
     * The field name of the column containing the changed cell.
     */
    field: string;

    /**
     * The full row data object.
     */
    rowData: TData;

    /**
     * Set to `true` to cancel the presentation for this cell.
     * The underlying data update still occurs; only the visual highlight/animation is skipped.
     * Setting this to `true` also prevents `onCellChangeHighlightComplete` from firing.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments fired after a cell change highlight presentation completes.
 * This event is not cancelable; it is informational only.
 */
export interface CellChangeHighlightCompleteEventArgs<TData> {
    /**
     * The primary key value of the data row containing the changed cell, or a synthetic key for an aggregate row.
     */
    rowKey: string | number;

    /**
     * The field name of the column containing the changed cell.
     */
    field: string;

    /**
     * The full row data object.
     */
    rowData: TData;

    /**
     * The cell's displayed value before the change.
     */
    previousValue: unknown;

    /**
     * The cell's displayed value after the change.
     */
    currentValue: unknown;
}

/**
 * Options for the `highlightDataCells()` programmatic API.
 * Targets rendered data cells for background highlighting without changing their values.
 * At least one non-empty selector (`rowKeys` or `columns`) is required.
 * Explicit API targets do not require `enableCellChangeHighlight`.
 */
export interface HighlightDataCellsOptions {
    /**
     * Array of primary key values identifying rows to highlight. A Grid primary key column
     * is required when this array contains values.
     * When omitted, row selection is not applied.
     *
     * @default undefined
     */
    rowKeys?: Array<string | number>;

    /**
     * Array of column field names identifying columns to highlight.
     * When omitted, column selection is not applied.
     *
     * @default undefined
     */
    columns?: string[];

    /**
     * Override the Grid's `changeHighlightSettings.flashDuration` for this API call only.
     * If not provided, the Grid's setting is used.
     *
     * @default undefined
     */
    flashDuration?: number;

    /**
     * Override the Grid's `changeHighlightSettings.fadeDuration` for this API call only.
     * If not provided, the Grid's setting is used.
     *
     * @default undefined
     */
    fadeDuration?: number;
}

/**
 * Module interface for managing cell change highlighting operations.
 * Provides methods to schedule and control cell highlight presentations.
 *
 * @internal
 */
export interface ChangeHighlightModule<TData = unknown> {
    /**
     * Highlights selected rendered data cells without changing their values.
     * At least one non-empty row or column selector is required.
     * Explicit API targets do not require `enableCellChangeHighlight`.
     *
     * @param {HighlightDataCellsOptions} options - Configuration for which cells to highlight
     * and optional timing overrides.
     * @returns {void}
     */
    highlightDataCells(options: HighlightDataCellsOptions): void;

    /**
     * Highlights a rendered aggregate cell after its calculated value changes.
     *
     * @param {number} rowIndex - Aggregate row index
     * @param {string} field - Source field used by the aggregate
     * @param {unknown} previousValue - Previous aggregate value
     * @param {unknown} currentValue - Current aggregate value
     * @param {TData} rowData - Aggregate row data
     * @param {HTMLElement} cellElement - Rendered aggregate cell
     * @returns {void}
     * @internal
     */
    highlightAggregateCell(
        rowIndex: number,
        field: string,
        previousValue: unknown,
        currentValue: unknown,
        rowData: TData,
        cellElement: HTMLElement
    ): void;

    /**
     * Applies a pending aggregate highlight to its current rendered cell.
     *
     * @param {number} rowIndex - Aggregate row index
     * @param {string} field - Source field used by the aggregate
     * @param {HTMLElement} cellElement - Current rendered aggregate cell
     * @returns {void}
     * @internal
     */
    applyPendingHighlightToCell(rowIndex: number, field: string, cellElement: HTMLElement): void;
}

/**
 * Internal state for an active cell or aggregate change highlight.
 * Tracks the displayed values and DOM lifecycle of one presentation.
 *
 * @internal
 */
export interface PendingHighlight<TData = unknown> {
    /**
     * The primary key value of the affected row.
     */
    rowKey: string | number;

    /**
     * The field name of the affected column.
     */
    field: string;

    /**
     * The displayed value before the change.
     */
    previousValue: unknown;

    /**
     * The displayed value after the change.
     */
    currentValue: unknown;

    /**
     * The row or aggregate data associated with the highlight.
     */
    rowData: TData;

    /**
     * Indicates whether the highlight presentation completed.
     */
    hasCompleted: boolean;

    /**
     * The currently attached rendered cell element.
     */
    cellElement?: HTMLElement;

    /**
     * The cell background color restored after the highlight completes.
     */
    previousBackgroundColor?: string;

    /**
     * The cell transition restored after the highlight completes.
     */
    previousTransition?: string;

    /**
     * The duration used for the highlight fade phase.
     */
    fadeDuration: number;
}

/**
 * Internal state for an active built-in template value transition.
 * Preserves the previous values, remaining duration, and cleanup timer.
 *
 * @internal
 */
export interface TemplateTransition {
    /**
     * The displayed value before the active transition.
     */
    previousValue: unknown;

    /**
     * The displayed value after the active transition.
     */
    currentValue: unknown;

    /**
     * The formatted display value used for template rendering.
     */
    previousDisplayValue: unknown;

    /**
     * The timestamp when the active transition expires.
     */
    activeUntil: number;

    /**
     * The timer that cleans up the completed transition state.
     */
    timer: NodeJS.Timeout;
}
