import { RefObject, ComponentType, ComponentProps, Dispatch, SetStateAction, ForwardRefExoticComponent, RefAttributes, JSX, FC } from 'react';
import { ColumnProps } from '../types/column.interfaces';
import { ActionType, EditType, NewRowPosition } from '../types/enum';
import { IRow, ValueType } from './interfaces';
import { FocusedCellInfo } from './focus.interfaces';
import { GridRef } from './grid.interfaces';
import { UseDataResult } from './interfaces';
import { IDatePicker, DatePickerProps } from '@syncfusion/react-calendars/src/datepicker/index';
import { IDropDownList, DropDownListProps } from '@syncfusion/react-dropdowns/src/drop-down-list/index';
import { Dialog, IDialog } from '@syncfusion/react-popups/src/dialog/index';
import { IFormValidator, FormState } from '@syncfusion/react-inputs/src/form-validator/index';
import { ITextBox, TextBoxProps } from '@syncfusion/react-inputs/src/textbox/index';
import { INumericTextBox, NumericTextBoxProps } from '@syncfusion/react-inputs/src/numeric-textbox/index';
import { ICheckbox, CheckboxProps } from '@syncfusion/react-buttons/src/check-box/index';
import { ToolbarAPI, ToolbarConfig } from './toolbar.interfaces';
import { SelectionModel, SelectionSettings } from './selection.interfaces';
import { UseCommandColumnResult } from './command.interfaces';
import { VirtualSettings } from './virtualization.interface';
import { PinningModuleResult } from './pinning.interfaces';
import { ActiveCellEditor, StagedRowData, UseBatchEditResult } from './batch-edit.interfaces';
import { UseUndoRedoResult } from './undoredo.interfaces';
import { ITreeAddOptions } from './treeData.interfaces';

/**
 * Defines the editing interaction mode for grid records.
 * ```props
 * * Normal :- Allows inline editing directly within grid cells.
 * * Popup :- Displays edit form in a modal dialog with auto-generated fields.
 * * PopupTemplate :- Displays edit form in a modal dialog using custom template.
 * * Cell :- Allows editing individual cells with field-based tracking.
 * * Batch :- Stages multiple cell changes locally until an update operation commits them.
 * ```
 */
export type EditMode = 'Normal' | 'Popup' | 'PopupTemplate' | 'Cell';

/**
 * Configuration settings for customizing the Syncfusion `Dialog` component used in popup edit mode.
 * Accepts any valid `Dialog` component props as partial properties for dialog customization.
 */
export type PopupSettings = Partial<ComponentProps<typeof Dialog>>;

/**
 * Represents the configuration options for enabling and customizing editing behavior in a grid component.
 *
 * This interface provides control over record-level operations such as adding, editing, and deleting,
 * as well as customization of edit modes, confirmation dialogs, and integration of custom templates.
 */
export interface EditSettings<T = unknown> {
    /**
     * Determines whether new records can be added to the grid.
     *
     * When this property is set to true, new rows can be inserted either through programmatic methods
     * or by using toolbar 'Add' action. To enable this functionality, at least one column must be defined
     * as a primary key using the `isPrimaryKey` property in the column configuration.
     *
     * @default false
     */
    allowAdd?: boolean;

    /**
     * Determines whether existing records in the grid can be edited.
     *
     * When this property is set to true, users can modify cell values in existing rows either through
     * programmatic updates or via toolbar 'Edit' interaction. Editing requires that at least one column
     * is marked as a primary key using the `isPrimaryKey` property.
     *
     * @default false
     */
    allowEdit?: boolean;

    /**
     * Determines whether records can be deleted from the grid.
     *
     * When this property is enabled, rows can be removed either programmatically or through toolbar 'Delete' action.
     * Deletion operations require that at least one column is configured as a primary key.
     *
     * @default false
     */
    allowDelete?: boolean;

    /**
     * Enables the buffered batch editing workflow for the grid.
     *
     * This is the supported public opt-in flag for batch save/cancel behavior and
     * does not require using `mode: 'Batch'`.
     *
     * @default false
     */
    allowBatchSave?: boolean;

    /**
     * Controls the batch save strategy when batch editing is enabled.
     *
     * `buffered` keeps all staged row changes in the pending batch until the user saves,
     * while `row-commit` keeps the existing row-by-row save flow for each staged row.
     *
     * @default 'buffered'
     */
    batchSaveMode?: 'buffered' | 'row-commit';

    /**
     * Custom label applied to the public bulk-save action when batch editing is active.
     *
     * @default 'Save'
     */
    batchSaveLabel?: string;

    /**
     * Fires before a value is staged into the pending batch.
     * Returning `false` cancels staging for that value.
     *
     * @private
     * @event onBatchEditStart
     */
    onBatchEditStart?: (editor: ActiveCellEditor) => boolean;

    /**
     * Fires after a field value is staged.
     *
     * @event onBatchEditRender
     */
    onBatchEditRender?: (stagedRow: StagedRowData<T>, fieldName: string) => void;

    /**
     * Fires when a row changes between clean and dirty batch state.
     *
     * @event onBatchStateChange
     */
    onBatchStateChange?: (rowKey: string | number, isDirty: boolean) => void;

    /**
     * Fires before the pending batch is committed.
     * Returning `false` cancels the commit.
     *
     * @event onBatchCommitStart
     */
    onBatchCommitStart?: (stagedRows: StagedRowData<T>[]) => boolean;

    /**
     * Fires after the pending batch is committed successfully.
     *
     * @event onBatchCommitSuccess
     */
    onBatchCommitSuccess?: (rowsCommitted: number) => void;

    /**
     * Fires when a batch commit fails.
     * Pending rows remain available for retry.
     *
     * @event onBatchCommitError
     */
    onBatchCommitError?: (error: Error, stagedRows: StagedRowData<T>[]) => void;

    /**
     * Specifies the editing mode used within the grid.
     *
     * The editing mode defines how users interact with editable cells.
     *
     * Supported modes include:
     * - `Normal` :- Inline editing directly within grid cells.
     * - `Popup` :- Modal dialog with auto-generated form fields.
     * - `PopupTemplate` :- Modal dialog with custom template.
     * - `Cell` :- Allows editing individual cells with field-based tracking.
     *
     * @default 'Normal'
     */
    mode?: EditMode;

    /**
     * Indicates whether double-clicking a row should activate edit mode in the Data Grid.
     *
     * When set to true, users can initiate editing by double-clicking a row.
     * If set to false, double-click interactions will not trigger edit mode.
     * This property is useful for controlling interaction behavior in editable grids.
     *
     * @default true
     */
    editOnDoubleClick?: boolean;

    /**
     * Controls whether a confirmation dialog is displayed when saving or discarding changes.
     *
     * When enabled, the grid prompts users to confirm actions such as saving edits, cancelling changes,
     * or navigating away from an edited row. If disabled, these actions proceed without confirmation.
     *
     * @default true
     */
    confirmOnEdit?: boolean;

    /**
     * Controls whether a confirmation dialog is displayed before deleting a record.
     *
     * When enabled, users are prompted to confirm the deletion action to prevent accidental data loss.
     * If disabled, records are deleted immediately without confirmation.
     *
     * @default false
     */
    confirmOnDelete?: boolean;

    /**
     * Determines whether the grid should automatically display a persistent "Add New Row" form when initialized.
     *
     * When this property is enabled, the grid enters an edit state by default, allowing to add new records
     * without interacting with an explicit add toolbar button. This feature requires that `allowAdd` is set to `true`.
     *
     * @default false
     * @private
     */
    showAddNewRow?: boolean;

    /**
     * Specifies a custom React component to be used as the edit template for grid rows.
     *
     * This component replaces the default editing interface and receives the current row data as props.
     * It can be used to implement advanced form layouts, validation logic, or custom component integrations.
     *
     * @default null
     * @example
     * ```tsx
     * const CustomForm = (props: EditFormTemplate<T>) => (
     *   <table>
     *     <colgroup><col style={{width: `${props.columns.filter((column) => column.field === 'name')[0].width}`}}/></colgroup>
     *     <tbody role='rowgroup'>
     *         <tr role='row' style={{ height: `${rowHeight}px` }} >
     *             <FormField name={props.columns.filter((column) => column.field === 'name')[0]}>
     *                 <input value={props.data.name} onChange={(e) => {
     *                     props.setInternalData({...editedData});
     *                     props.formState?.onChange?.('name', { value: value as FormValueType });
     *                     props.onFieldChange('name', e.target.value);
     *                 }} />
     *             </FormField>
     *         </tr>
     *     </tbody>
     *     <button onClick={() => props.onSave()}>Save</button>
     *     <button onClick={props.onCancel}>Cancel</button>
     *   </table>
     * );
     * <Grid editSettings={{ template: CustomForm }} />
     * ```
     */
    template?: ComponentType<EditFormTemplate<T>>;

    /**
     * Specifies the position at which a new row is inserted into the grid.
     *
     * Supported values include:
     * - `Top`: Inserts the new row at the beginning of the grid.
     * - `Bottom`: Inserts the new row at the end of the grid.
     *
     * @default 'Top' | NewRowPosition.Top
     */
    newRowPosition?: string | NewRowPosition;

    /**
     * Configuration settings for customizing the Syncfusion `Dialog` component used in popup edit mode.
     *
     * Accepts any valid `Dialog` component props for popup styling, positioning, and behavior customization.
     *
     * @default null
     */
    popupSettings?: PopupSettings;

    /**
     * Custom React component template for rendering the popup edit form.
     *
     * Used with `PopupTemplate` mode to display custom form layouts in the modal dialog.
     *
     * @default null
     */
    popupTemplate?: ComponentType<PopupTemplateProps<T>>;

    /**
     * Enables undo and redo functionality for grid editing operations.
     *
     * When enabled, users can undo and redo edit, add, delete, paste, cut, autofill, and batch-save operations
     * through toolbar buttons, keyboard shortcuts (Ctrl+Z for undo, Ctrl+Y for redo), or programmatic API calls.
     * History is maintained up to the limit specified by `undoRedoLimit`.
     *
     * @default false
     */
    allowUndoRedo?: boolean;

    /**
     * Enables undo and redo of unsaved staged cell changes during batch editing.
     *
     * When enabled, individual cell edits are recorded as separate undo actions while in batch editing mode,
     * allowing users to undo/redo staged changes before committing the batch. Each cell edit can be individually
     * reverted or reapplied without affecting the batch save workflow.
     * Only effective when `allowBatchSave=true` and `allowUndoRedo=true`.
     * When `allowBatchSave=false`, this setting is ignored and only committed batch saves create undo actions.
     *
     * @default false
     */
    allowBatchUndoRedo?: boolean;

    /**
     * Maximum number of undo actions to maintain in the history stack.
     *
     * When the history exceeds this limit, the oldest action is automatically removed.
     * Non-positive, non-finite, or undefined values default to 5.
     * Valid range: 1 to any positive finite integer.
     *
     * @default 5
     */
    undoRedoLimit?: number;
}

/**
 * Props interface for custom popup template component used in `PopupTemplate` edit mode.
 * Provides row data and operation context to the template component.
 */
export interface PopupTemplateProps<T = unknown> {
    /**
     * The current data object for the row being edited or added.
     *
     * @default -
     */
    data: T;

    /**
     * Indicates whether the operation is for adding a new row.
     *
     * @default false
     */
    isAdd: boolean;
}

/**
 * Edit state interface for managing edit operations
 *
 * @private
 */
export interface EditState<T = unknown> {
    isEdit: boolean;
    editRowIndex: number;
    editCellField: string | null;
    editData: T;
    originalData: T;
    validationErrors: { [field in keyof T]: string } | {};
    showAddNewRowData: T; // Data for the persistent add new row
    isShowAddNewRowActive: boolean; // Whether the add new row is currently active
    isShowAddNewRowDisabled: boolean; // Whether the add new row inputs should be disabled (but still visible)
    rowObject: IRow<ColumnProps<T>>;
    editCellIndex?: { primaryKeyValue: string | number; field: string; rowUid?: string; };
}

/**
 * Interface for the useEdit hook return type
 *
 * @private
 */
export interface BatchState<T = unknown> {
    isBatchEditing: boolean;
    pendingChanges: StagedRowData<T>[];
    hasPendingChanges: boolean;
    dirtyFieldCount: number;
    validationErrors: Record<string, string>;
}

export interface UseEditResult<T = unknown> {
    isEdit: boolean;
    editSettings: EditSettings<T>;
    editRowIndex: number;
    editData: T;
    validationErrors: { [field in keyof T]: string } | {};
    originalData: T;
    showAddNewRowData: T;
    isShowAddNewRowActive: boolean;
    isShowAddNewRowDisabled: boolean;
    editCellIndex?: { primaryKeyValue: string | number; field: string; rowUid?: string; };
    editRecord: (rowElement?: HTMLTableRowElement, initialField?: string, initialValue?: ValueType) => Promise<void>;
    saveDataChanges: () => Promise<boolean>;
    cancelDataChanges: () => Promise<void>;
    addRecord: (data?: T | null, index?: number, options?: ITreeAddOptions) => void;
    deleteRecord: (fieldName?: string, data?: T) => Promise<void>;
    updateRecord: (index: number, data: T) => void;
    addRecordAsync: (data?: T | null, index?: number, options?: ITreeAddOptions) => Promise<void>;
    addRecordAtIndexAsync: (data?: T | null, index?: number, options?: ITreeAddOptions) => Promise<void>;
    deleteRecordAsync: (fieldName?: string, data?: T) => Promise<void>;
    updateRecordAsync: (index: number, data: T) => Promise<void>;
    validateEditForm: () => boolean;
    validateField: (field: string) => boolean;
    updateEditData: (field: string, value: ValueType | Object | null, rowObject?: IRow<ColumnProps<T>>) => void;
    getCurrentEditData: () => T;
    getCurrentFormState: () => FormState;
    handleGridClick: (event: React.MouseEvent) => void;
    handleGridDoubleClick: (event: React.MouseEvent, rowElement?: HTMLTableRowElement) => void;
    checkUnsavedChanges: () => Promise<boolean>;
    /**
     * Commits an active regular Cell Edit through the existing `saveCellChanges`
     * path, so a data operation runs against a clean edit state.
     *
     * @returns `true` when the operation may proceed, `false` when the staged
     * value failed validation and the cell editor stays open.
     */
    closeActiveCellEdit?: () => Promise<boolean>;
    /**
     * Synchronous predicate that returns true when an active Cell Edit is open
     * and the data operation must wait for it to close. Used by the common data
     * operation gate to keep the data fetch synchronous when no edit is open,
     * preserving the original behavior for every non-editing data operation.
     */
    hasActiveCellEdit?: boolean;
    confirmUndoRedoClear?: () => Promise<boolean>;
    editCell: (primaryKeyValue: string | number, field: string, rowUid?: string, initialValue?: ValueType) => void;
    saveCellChanges: () => Promise<boolean>;
    cancelCellChanges: () => Promise<void>;
    editFocusedCell: () => void;
    deleteCell: () => void;
    updateValidationErrors: (errors: Record<string, string>) => void;
    handleCellEditKeyDown: (
        e: React.KeyboardEvent,
        navigateToNextCell?: (direction: 'nextCell' | 'prevCell') => void
    ) => Promise<void>;

    /** Commits all staged Batch mode changes. */
    saveBatchChanges?: () => Promise<boolean>;

    /** Discards all staged Batch mode changes. */
    cancelBatchChanges?: () => Promise<void>;

    /** Returns all pending staged Batch mode rows. */
    getBatchQueue?: () => StagedRowData<T>[];

    /** Checks whether a Batch mode save should be blocked because there are unsaved pending changes. */
    getConfirmBatch?: () => Promise<boolean>;

    /** Indicates whether Batch mode contains staged changes. @private */
    hasBatchChanges?: () => boolean;

    /** Returns whether a Batch mode cell has a staged change. @private */
    isBatchCellDirty?: (rowKey: string | number, fieldName: string) => boolean;

    /** Returns whether a Batch mode row has any staged changes. @private */
    isBatchRowDirty?: (rowKey: string | number) => boolean;

    /** Exposes the batch staging module to virtualized row rendering. @private */
    batchEditModule?: UseBatchEditResult<T>;

    /** Public batch state snapshot for consumers. */
    batchState?: BatchState<T>;

    // Dialog state and methods for confirmation dialogs
    isDialogOpen: boolean;
    dialogConfig: ConfirmDialogConfig;
    onDialogConfirm: (() => void) | null;
    onDialogCancel: (() => void) | null;

    // Selection delete dialog state and handlers
    isDeleteDialogOpen: boolean;
    onSelectionDeleteConfirm: (deleteOption: 'page' | 'all') => Promise<void>;
    onSelectionDeleteCancel: () => void;
    nextPrevEditRowInfo: RefObject<KeyboardEvent>;
    focusLastField: RefObject<boolean>;
    escEnterIndex: RefObject<number>;
    rowObject: IRow<ColumnProps<T>>;
    popupEditFormRef: RefObject<InlineEditFormRef<T>>;
    InlineEditForm: ForwardRefExoticComponent<InlineEditFormProps<unknown> & RefAttributes<InlineEditFormRef<unknown>>>;
    PopupEditForm: ForwardRefExoticComponent<RefAttributes<InlineEditFormRef<Record<string, unknown>>>>;
    CellEditForm: <T>(props: CellEditFormProps<T> & RefAttributes<CellEditFormRef>) => JSX.Element;
    ConfirmDialog: FC<ConfirmDialogProps>;
    DeleteDialog: FC<DeleteDialogProps>;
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
 * Interface for the CellContext helper function type
 *
 * @private
 */
export type CellContext<T> = {
    row: IRow<ColumnProps<T>>;
    column: ColumnProps<T>;
    primaryKeyValue: string;
    focusInfo: FocusedCellInfo;
};

/**
 * Interface for the handleCellEditKeyDown function type
 *
 * @private
 */
export type HandleCellEditKeyDown = (
    e: React.KeyboardEvent,
    navigateToNextCell?: (direction: 'nextCell' | 'prevCell') => void,
    getFocusInfo?: () => FocusedCellInfo
) => Promise<void>;

/**
 * Type definition for cell edit module that represents the return type of the useCellEdit hook.
 * Provides cell-level editing functionality including edit, save, cancel, and keyboard handling.
 *
 * @private
 */
export type CellEditModule = {
    /**
     * Initiates cell edit mode for a specific cell.
     *
     * @param primaryKeyValue - The primary key value of the row containing the cell
     * @param field - The field name of the column
     */
    editCell: (primaryKeyValue: string | number, field: string, rowUid?: string, initialValue?: ValueType) => Promise<void>;
    /**
     * Saves changes made in cell edit mode.
     *
     * @returns true if changes were saved successfully, false otherwise
     */
    saveCellChanges: () => Promise<boolean>;
    /**
     * Cancels cell edit mode and discards changes.
     */
    cancelCellChanges: () => Promise<void>;
    /**
     * Updates validation errors in the edit state.
     *
     * @param errors - Record of validation errors
     */
    updateValidationErrors: (errors: Record<string, string>) => void;
    /**
     * Consolidated keyboard handler for cell edit mode.
     */
    handleCellEditKeyDown: HandleCellEditKeyDown;
    /**
     * Handles Delete key action - clears cell value and triggers save.
     */
    handleDeleteCell: () => void;
    editFocusedCell: () => void;
};

/**
 * The arguments a cell edit commit strategy receives.
 *
 * The strategy owns the write to the underlying collection. The Grid owns the
 * validation, the events, the undo recording and the focus restoration, and
 * passes the commit arguments to the strategy.
 *
 * @private
 */
export interface CellEditCommitArgs {
    /** The primary key value of the edited record. */
    primaryKeyValue: string | number;
    /** The edited column field. */
    field: string;
    /** The new value being committed. */
    value: ValueType | Object | null;
    /** The index of the row in the rendered view at commit time. */
    rowIndex: number;
    /** The uid of the row in the rendered view, when available. */
    rowUid?: string;
    /** The previous cell value, used to build the undo snapshot. */
    previousValue?: ValueType | Object | null;
}

/**
 * The result a cell edit commit strategy returns.
 *
 * @private
 */
export interface CellEditCommitResult {
    /** True when the underlying collection was updated. */
    success: boolean;
    /** The authoritative record snapshot after the commit, used by the undo history. */
    snapshot?: Object;
    /**
     * The authoritative record snapshot before the commit, used by the undo
     * history to restore the previous value.
     */
    previousSnapshot?: Object;
}

/**
 * An optional strategy that replaces the flat cell edit commit.
 *
 * A TreeGrid supplies a strategy that writes the value into the authoritative
 * hierarchical source collection, because the flat data manager only knows the
 * flat root array. A grid without a strategy keeps the existing flat path
 * unchanged.
 *
 * @private
 */
export interface CellEditCommitStrategy {
    /**
     * Commits the cell edit to the underlying collection.
     *
     * @param args - The commit arguments.
     * @returns The commit result.
     */
    commit: (args: CellEditCommitArgs) => Promise<CellEditCommitResult>;
    /**
     * Waits for the strategy-owned view to finish its next React commit.
     *
     * @returns A promise that resolves after the view commit.
     */
    waitForViewCommit?: () => Promise<void>;
}

/**
 * Type definition for the useCellEdit hook function.
 * Manages cell-level editing functionality.
 *
 * @private
 */
export type UseCellEditHook = <T>(
    gridRef: RefObject<GridRef<T>>,
    currentViewData: T[],
    dataOperations: UseDataResult<T>,
    editSettings: EditSettings<T>,
    editState: EditState<T>,
    setEditState: Dispatch<SetStateAction<EditState<T>>>,
    setGridAction: Dispatch<SetStateAction<Object>>,
    editDataRef: RefObject<T>,
    getPrimaryKeyField: () => string,
    updateEditData: (field: string, value: ValueType, rowObject?: IRow<ColumnProps<T>>) => void,
    setResponseData?: Dispatch<SetStateAction<Object>>,
    pinningModule?: PinningModuleResult<T>,
    batchEditModule?: UseBatchEditResult<T>,
    undoRedoModule?: UseUndoRedoResult,
    commitStrategy?: CellEditCommitStrategy
) => CellEditModule;

/**
 * Type definition for edit strategy module that represents the return type of the useEdit hook.
 *
 * @private
 */
export type editModule<T = unknown> = UseEditResult<T>;

/**
 * Props interface for custom edit template components used in grid.
 *
 * This interface defines the structure of data and callbacks passed to a custom
 * React component used for editing grid rows.
 */
export interface EditTemplateProps<T = unknown> {
    /**
     * The initial value for the field being edited.
     *
     * This value is typically used to populate the input control within the template.
     *
     * @default -
     */
    defaultValue: ValueType | Object;

    /**
     * Configuration object for the current column being edited.
     *
     * Includes metadata such as field name, data type, validation rules, and display settings.
     *
     * @default -
     */
    column: ColumnProps;

    /**
     * Complete data object for the row currently being edited.
     *
     * Useful for accessing other field values or performing conditional logic within the template.
     *
     * @default -
     */
    data: T;

    /**
     * Validation error message associated with the current field.
     *
     * If present, this message should be displayed to the user to indicate input issues.
     *
     * @private
     * @default -
     */
    error: string;

    /**
     * Specifies the current editing context in which the template is being rendered.
     *
     * This property indicates whether the template is used for adding a new record or editing an existing one.
     * It helps differentiate between create and update operations, allowing conditional rendering or logic
     * based on the editing mode.
     *
     * Supported values:
     * - `Add`: The template is used to create a new record.
     * - `Edit`: The template is used to modify an existing record.
     *
     * @default -
     */
    action: string | ActionType;

    /**
     * Callback function triggered when the field value changes.
     *
     * @param value - The updated value from the input control.
     * @returns void
     */
    onChange(value: ValueType | Object): void;
}

/**
 * Props interface for custom row-level edit form templates in the grid.
 * Provides row data, column configurations, validation state, and action callbacks for implementing full editing forms.
 * Enables dynamic field updates, error display, and control over save/cancel operations during add or edit modes.
 */
export interface EditFormTemplate<T = unknown> {
    /**
     * Complete data object for the row being edited or added.
     * Contains current field values updates via `onFieldChange` reflect here for form state management.
     *
     * @default {}
     */
    data: T;

    /**
     * Array of column configurations for the grid.
     * Used to render fields matching editable columns, including types and validation rules.
     *
     * @default []
     */
    columns: ColumnProps[];

    /**
     * Object mapping field keys to validation error messages.
     * Displays per-field errors when present empty for valid states.
     *
     * @default {}
     */
    validationErrors: {} | { [field in keyof T]: string; };

    /**
     * Callback to save the current form state and commit changes.
     *
     * @param isForwardTab - Optional. Indicates if save is triggered by tab navigation.
     * @returns void
     * @private
     */
    onSave: (isForwardTab?: boolean) => void;

    /**
     * Callback to cancel the edit operation and discard changes.
     *
     * @returns void
     * @private
     */
    onCancel: () => void;

    /**
     * Callback to update a specific field value in the row data.
     * Triggers validation and form re-render on change.
     *
     * @param field - The field key to update.
     * @param value - The new value for the field.
     * @returns void
     */
    onFieldChange: (field: string, value: ValueType | null) => void;

    /**
     * Current state of the form, including validity and dirty flags.
     * Used for conditional rendering or disabling controls.
     *
     * @default {}
     */
    formState: FormState;

    /**
     * Boolean indicating if the operation is for adding a new row.
     * True for add mode, false for edit mode—enables conditional logic.
     *
     * @default false
     */
    isAddOperation: boolean;

    /**
     * Boolean to disable form controls during processing.
     * Set true during save operations to prevent concurrent edits.
     *
     * @default false
     */
    disabled: boolean;

    /**
     * State setter for internal form data updates.
     * Allows manual synchronization of data beyond `onFieldChange`.
     *
     * @default {}
     */
    setInternalData: React.Dispatch<React.SetStateAction<T>>;
}

/**
 * Represents the event triggered when a form is initialized for editing or adding a row.
 *
 * This interface provides access to the form validator and the associated row data,
 * allowing configuration of validation logic and dynamic form behavior during rendering.
 */
export interface FormRenderEvent<T = unknown> {
    /**
     * Holds a reference to the form validator instance used for validating input fields.
     *
     * Enables access to validation methods and state, allowing programmatic control
     * over form validation during initialization or interaction.
     *
     * @default null
     */
    formRef: RefObject<IFormValidator>;

    /**
     * Specifies the index of the row for which the form is rendered.
     *
     * Identifies the row's position in the grid's data source, supporting both
     * edit and insert operations within the grid component.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Contains the complete data object for the row being edited or added.
     *
     * Provides access to field values required for conditional rendering,
     * dynamic validation, or logic execution during form setup.
     *
     * @default -
     */
    data: T;
}


/**
 * Event structure triggered during a row edit operation.
 *
 * This interface allows access to the row data and index, and supports cancellation
 * of the edit operation based on custom conditions.
 */
export interface RowEditEvent<T = unknown> {
    /**
     * Data object containing the current values of the row being edited.
     *
     * @default -
     */
    data: T;

    /**
     * Index of the row being edited in the grid's data source.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Flag indicating whether to cancel the edit operation.
     *
     * Set to true to prevent the row from entering edit mode.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event structure triggered during a cell edit operation in Cell edit mode.
 *
 * This interface provides access to the cell data, field, and row index,
 * and supports cancellation of the cell edit operation.
 */
export interface CellEditEvent<T = unknown> {
    /**
     * Data object containing the current values of the row being edited.
     *
     * @default -
     */
    data: T;

    /**
     * Index of the row being edited in the grid's data source.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Field name of the cell being edited.
     *
     * @default -
     */
    field: string;

    /**
     * Flag indicating whether to cancel the cell edit operation.
     *
     * Set to true to prevent the cell from entering edit mode.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Describes the structure of the event triggered during a row add operation in the grid.
 *
 * Provides access to the new row's data and index, and supports conditional cancellation
 * of the insertion process based on custom logic or validation requirements.
 */
export interface RowAddEvent<T = unknown> {
    /**
     * The initial data object for the row being added.
     *
     * Represents the field values intended for insertion, allowing transformation,
     * validation, or enrichment prior to committing the row to the grid.
     *
     * @default -
     */
    data: T;

    /**
     * The zero-based index at which the new row will be inserted in the grid's data source.
     *
     * Indicates the target position for the new entry, which can be used to determine
     * placement logic or enforce ordering constraints.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Indicates whether the add operation should be cancelled.
     *
     * When set to true, the row insertion is prevented, allowing conditional control
     * over grid updates based on business rules or validation outcomes.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event triggered at the start of a delete operation.
 *
 * It provides access to the records targeted for deletion and
 * supports cancellation of the operation based on custom logic.
 */
export interface DeleteEvent<T = unknown> {
    /**
     * Array of record objects that are about to be deleted from the grid.
     *
     * Each object represents a row in the grid's data source.
     *
     * @default -
     */
    data: T[];

    /**
     * Specifies whether to cancel the delete operation.
     * If true, the deletion is aborted and no changes are made.
     *
     * @default false
     */
    cancel?: boolean;

    /**
     * Specifies the type of action being performed, such as add, edit, or delete.
     *
     * @default -
     */
    action: string | ActionType;
}

/**
 * Event triggered at the start of a save operation.
 *
 * It provides access to the current and previous row data,
 * and supports cancellation of the save based on validation or business rules.
 */
export interface SaveEvent<T = unknown> {
    /**
     * Data object containing the latest values for the row being saved.
     *
     * Includes all fields that were modified or added during the edit session.
     *
     * @default -
     */
    data: T;

    /**
     * Index of the row being saved within the grid's data source.
     *
     * Useful for identifying the row position during update operations.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Data object representing the row's state before the current changes were applied.
     *
     * Useful for comparing values or implementing conditional save logic.
     *
     * @default -
     */
    previousData: T;

    /**
     * Flag indicating whether to cancel the save operation.
     *
     * Set to true to prevent the row from being saved.
     *
     * @default false
     */
    cancel?: boolean;

    /**
     * Specifies the type of action being performed, such as add, edit, or delete.
     *
     * @default -
     */
    action: string | ActionType;
}

/**
 * Event triggered when an edit or add form is cancelled.
 *
 * It provides access to the form state and row context,
 * allowing cleanup or rollback logic to be executed.
 */
export interface FormCancelEvent<T = unknown> {
    /**
     * Data object containing the current form state for the row.
     *
     * Includes field values at the time of cancellation.
     *
     * @default -
     */
    data: T;

    /**
     * Index of the row being edited or added in the grid's data source.
     *
     * @default -
     */
    rowIndex: number;

    /**
     * Reference to the form component used for editing or adding the row.
     *
     * Can be used to reset validation or perform cleanup actions.
     *
     * @default -
     */
    formRef: RefObject<IFormValidator>;
}

/**
 * Union type for all possible component ref types that EditCell can handle
 *
 * @private
 */
export type EditCellInputRef = HTMLInputElement | HTMLSelectElement | ITextBox | INumericTextBox | ICheckbox | IDatePicker | IDropDownList;

/**
 * Union type for edit component parameters that combines all possible props from different edit input components.
 *
 * @private
 */
export type EditParams = Partial<TextBoxProps & NumericTextBoxProps & CheckboxProps & DatePickerProps & DropDownListProps>;

/**
 * Configuration interface for column-level edit settings in the grid.
 *
 * Defines the type of input component to render during editing and allows
 * passing component-specific configuration parameters.
 */
export interface ColumnEditParams {
    /**
     * Specifies the type of edit component to be rendered for the column.
     *
     * Determines the input control used during editing, such as a textbox, dropdown,
     * date picker, or checkbox. Custom string identifiers may also be used for
     * custom edit components.
     *
     * @default EditType.TextBox | 'StringEdit'
     */
    type?: EditType | string;

    /**
     * Configuration parameters passed to the edit component.
     *
     * These parameters vary depending on the selected edit type and may include
     * properties such as placeholder text, formatting options,
     * and dropdown data sources.
     *
     * Supports partial props from multiple component types including:
     * `TextBoxProps`, `NumericTextBoxProps`, `CheckboxProps`, `DatePickerProps`, and `DropDownListProps`.
     *
     * @default -
     */
    params?: Partial<TextBoxProps & NumericTextBoxProps & CheckboxProps & DatePickerProps & DropDownListProps>;
}

/**
 * Props interface for EditCell component
 *
 * @private
 */
export interface EditCellProps<T = unknown> {
    /**
     * Column configuration object containing properties and settings for the current column being edited.
     *
     * @default -
     */
    column: ColumnProps<T>;

    /**
     * The current value of the cell being edited.
     *
     * @default -
     */
    value: ValueType | Object | undefined;

    /**
     * The complete data object for the current row, providing context for the edit operation.
     *
     * @default -
     */
    data: T;

    /**
     * Validation error message to display for the current cell, if any validation fails.
     *
     * @default -
     */
    error?: string;

    /**
     * Specifies whether the input should automatically receive focus when the edit cell is rendered.
     *
     * @default false
     */
    autoFocus?: boolean;

    /**
     * Callback function triggered when the cell value changes during editing.
     *
     * @param value - The new value from the edit component
     * @returns {void}
     */
    onChange(value: unknown): void;

    /**
     * Callback function triggered when the input loses focus.
     *
     * @param value - The current value when focus is lost
     * @returns {void}
     */
    onBlur(value: ValueType | Object | undefined): void;

    /**
     * Callback function triggered when the input gains focus.
     *
     * @returns {void}
     */
    onFocus(): void;

    /**
     * Internal property indicating whether this is an add operation rather than an edit operation.
     *
     * @default false
     */
    isAdd?: boolean;

    /**
     * Specifies whether the input should be disabled. Used for showAddNewRow feature when editing another row.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Form validation state object from the FormValidator component.
     *
     * @default null
     */
    formState?: FormState;

    /**
     * Provides access to row data, row index, and row state information.
     *
     * @default -
     */
    rowObject?: IRow<ColumnProps<T>>;

    /**
     * Reference to the Dialog component instance for the edit popup.
     *
     * @default null
     */
    popupRef?: React.RefObject<IDialog>;
}

/**
 * Ref interface for EditCell component
 *
 * @private
 */
export interface EditCellRef {
    /**
     * Sets focus on the input element of the edit cell.
     *
     * @returns {void}
     */
    focus(): void;

    /**
     * Retrieves the current value from the edit cell input.
     *
     * @returns {ValueType | Object | null} The current value of the edit cell
     */
    getValue(): ValueType | Object | null;

    /**
     * Sets a new value for the edit cell input.
     *
     * @param value - The value to set in the edit cell
     * @returns {void}
     */
    setValue(value: ValueType | Object | null): void;

    /**
     * Reference to the underlying input element or Syncfusion component instance.
     *
     * @default null
     */
    inputRef: RefObject<EditCellInputRef>;
}

/**
 * Props interface for EditForm component
 *
 * @private
 */
export interface EditFormProps<T = unknown> {
    /**
     * Array of column configuration objects that define the structure and properties of the form fields.
     *
     * @default []
     */
    columns: ColumnProps<T>[];

    /**
     * The current data object containing the values being edited in the form.
     *
     * @default {}
     */
    editData: T;

    /**
     * Object containing validation error messages for each field, keyed by field name.
     *
     * @default {}
     */
    validationErrors: { [field in keyof T]: string } | {};

    /**
     * The index of the row being edited in the grid's data source.
     *
     * @default -
     */
    editRowIndex: number;

    /**
     * Unique identifier for the row being edited, used for tracking and validation purposes.
     *
     * @default -
     */
    rowUid: string;

    /**
     * Callback function triggered when a field value changes in the edit form.
     *
     * @param field - The field name that changed
     * @param value - The new value for the field
     * @returns {void}
     */
    onFieldChange?: (field: string, value: string | number | boolean | Record<string, unknown> | Date) => void;

    /**
     * Callback function triggered when the form should be saved.
     *
     * @param isForwardTab - Optional parameter indicating if save was triggered by tab navigation
     * @returns {void}
     */
    onSave?: (isForwardTab?: boolean) => void;

    /**
     * Callback function triggered when the form editing should be cancelled.
     *
     * @returns {void}
     */
    onCancel?: () => void;

    /**
     * Custom component to use as the edit template instead of the default form fields.
     *
     * @default null
     */
    template?: ComponentType<EditFormTemplate<T>>;

    /**
     * Specifies whether the form inputs should be disabled. Used for showAddNewRow feature when editing an existing row.
     *
     * @default false
     */
    disabled?: boolean;
}

/**
 * Ref interface for EditForm component
 *
 * @private
 */
export interface InlineEditFormRef<T = unknown> {
    /**
     * Sets focus on the first editable field in the form.
     *
     * @param last - Optional parameter indicating whether to focus the last field.
     * @param edit - Optional parameter indicating whether to ignore the primary column.
     * @returns {void}
     */
    focusFirstField?: (last?: boolean, edit?: boolean) => void;

    /**
     * Validates all form fields and returns the validation result.
     *
     * @returns {boolean} True if validation passes, false otherwise
     */
    validateForm: () => boolean;

    /**
     * Retrieves an array of all edit cell references in the form.
     *
     * @returns {EditCellRef[]} Array of edit cell references
     */
    getEditCells: () => EditCellRef[];

    /**
     * Gets the HTML form element reference.
     *
     * @returns {HTMLFormElement | null} The form element or null if not available
     */
    getFormElement: () => HTMLFormElement | null;

    /**
     * Retrieves the current data from all form fields.
     *
     * @returns {Object} The current form data
     */
    getCurrentData: () => T;

    /**
     * Reference object containing all edit cell refs organized by field name.
     *
     * @default {}
     */
    editCellRefs: React.RefObject<{ [field in keyof T]?: EditCellRef }>;

    /**
     * Current state of the form validation from FormValidator.
     *
     * @default null
     */
    formState: FormState;

    /**
     * Reference to the FormValidator instance for the form.
     *
     * @default null
     */
    formRef: React.RefObject<IFormValidator>;

    /**
     * Reference to the row DOM element.
     *
     * @default null
     */
    readonly rowRef: RefObject<HTMLTableRowElement | null>;
}

/**
 * Ref interface for CellEditForm component.
 * Exposes the cell editor state and FormValidator for programmatic control.
 *
 * @private
 */
export interface CellEditFormRef {
    /**
     * Reference to the FormValidator instance for validation control.
     *
     * @default null
     */
    formRef: React.RefObject<IFormValidator>;

    /**
     * Reference to the EditCell component for accessing editor methods.
     * Provides focus(), getValue(), setValue(), and inputRef.
     *
     * @default null
     */
    editCellRef: React.RefObject<EditCellRef>;
}

/**
 * Ref interface for Cell EditForm component
 *
 * @private
 */
export interface CellEditFormProps<T = unknown> {
    /**
     * The field name of the cell being edited.
     */
    field: string;

    /**
     * Current value of the cell.
     */
    value: ValueType | Object | undefined;

    /**
     * Column configuration.
     */
    column: ColumnProps<T>;

    /**
     * Zero-based data row index used for spreadsheet-style formula references.
     */
    rowIndex: number;

    /** Stable primary-key value for the edited row. */
    rowKey?: string | number;

    /**
     * Full row data object.
     */
    rowData: T;

    /**
     * Callback when cell value changes.
     *
     * @param {string} field - The field name
     * @param {unknown} value - The new value
     */
    onFieldChange: (field: string, value: unknown) => void;

    /**
     * Callback to save cell changes.
     * Called when Enter is pressed or click outside occurs.
     */
    onSave: () => void;

    /**
     * Callback to cancel cell changes.
     * Called when Escape is pressed.
     */
    onCancel: () => void;

    /**
     * Optional validation error messages by field.
     */
    validationErrors?: Record<string, string>;

    /**
     * Optional callback to sync validation errors back to parent.
     *
     * @param {Record<string, string>} errors - Validation error messages by field
     */
    onValidationChange?: (errors: Record<string, string>) => void;
}

/**
 * Props interface for InlineEditForm component
 *
 * @private
 */
export interface InlineEditFormProps<T = unknown> extends EditFormProps<T> {
    /**
     * Stable key used for React memoization to prevent unnecessary re-renders.
     *
     * @default -
     */
    stableKey: string;

    /**
     * Specifies whether the form inputs should be disabled. Used for showAddNewRow feature when editing an existing row.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Indicates whether this form is being used for an add operation rather than an edit operation.
     *
     * @default false
     */
    isAddOperation: boolean;

    /**
     * Provides access to row data, row index, and row state information.
     *
     * @default -
     */
    rowObject?: IRow<ColumnProps<T>>;
}

/**
 * Props interface for ConfirmDialog component
 *
 * @private
 */
export interface ConfirmDialogProps {
    /**
     * Specifies whether the confirmation dialog is currently open and visible.
     *
     * @default false
     */
    isOpen?: boolean;

    /**
     * Configuration object containing the dialog's content, buttons, and styling information.
     *
     * @default null
     */
    config?: ConfirmDialogConfig | null;

    /**
     * Callback function triggered when the confirm button is clicked.
     *
     * @returns {void}
     */
    onConfirm?: () => void;

    /**
     * Callback function triggered when the cancel button is clicked.
     *
     * @returns {void}
     */
    onCancel?: () => void;
}

/**
 * Props interface for ValidationTooltips component that displays validation errors using React Tooltip.
 * This component properly integrates with the FormValidator and displays validation errors.
 *
 * @private
 */
export interface ValidationTooltipsProps {
    /**
     * Current validation state from the FormValidator component containing error information.
     *
     * @default null
     */
    formState: FormState | null;

    /**
     * Reference object containing all edit cell refs organized by field name for tooltip positioning.
     *
     * @default null
     */
    editCellRefs?: React.RefObject<{ [field: string]: EditCellRef }>;

    /**
     * Reference to the row DOM element.
     *
     * @default null
     */
    rowRef?: RefObject<HTMLTableRowElement>;
}

/**
 * Configuration interface for confirmation dialogs used in edit operations
 *
 * @private
 */
export interface ConfirmDialogConfig {
    /**
     * The title text displayed at the top of the confirmation dialog.
     *
     * @default -
     */
    title: string;

    /**
     * The main message content displayed in the dialog body.
     *
     * @default -
     */
    message: string;

    /**
     * Text displayed on the confirm button. If not specified, a default confirm text is used.
     *
     * @default 'Confirm'
     */
    confirmText?: string;

    /**
     * Text displayed on the cancel button. If not specified, a default cancel text is used.
     *
     * @default 'Cancel'
     */
    cancelText?: string;

    /**
     * The type of dialog which determines the styling, icons, and color scheme used.
     *
     * @default 'Confirm'
     */
    type?: 'Confirm' | 'Delete' | 'Warning' | 'Info';
}

/**
 * State interface for managing confirmation dialog state
 *
 * @private
 */
export interface DialogState {
    /**
     * Indicates whether the dialog is currently open and visible.
     *
     * @default false
     */
    isOpen: boolean;

    /**
     * Configuration object for the dialog content and appearance.
     *
     * @default null
     */
    config: ConfirmDialogConfig | null;

    /**
     * Callback function to execute when the confirm button is clicked.
     *
     * @default null
     */
    onConfirm: (() => void) | null;

    /**
     * Callback function to execute when the cancel button is clicked.
     *
     * @default null
     */
    onCancel: (() => void) | null;
}

/**
 * Return interface for the useConfirmDialog hook
 *
 * @private
 */
export interface UseConfirmDialogResult {
    /**
     * Shows a confirmation dialog for delete operations.
     *
     * @returns {Promise<boolean>} Promise resolving to true if confirmed, false if cancelled
     */
    confirmOnDelete: () => Promise<boolean>;

    /**
     * Shows a confirmation dialog with custom configuration for edit operations.
     *
     * @param config - Configuration object for the dialog
     * @returns {Promise<boolean>} Promise resolving to true if confirmed, false if cancelled
     */
    confirmOnEdit: (config: ConfirmDialogConfig) => Promise<boolean>;

    /**
     * Indicates whether any confirmation dialog is currently open.
     *
     * @default false
     */
    isDialogOpen: boolean;

    /**
     * Current configuration of the open dialog, or null if no dialog is open.
     *
     * @default null
     */
    dialogConfig: ConfirmDialogConfig | null;

    /**
     * Handler function for when the user confirms the dialog action.
     *
     * @returns {void}
     */
    onDialogConfirm: () => void;

    /**
     * Handler function for when the user cancels the dialog action.
     *
     * @returns {void}
     */
    onDialogCancel: () => void;
}

/**
 * Represents a single delete option in the DeleteDialog.
 *
 * @private
 */
export interface DeleteOption {
    /**
     * Unique identifier for the delete option (e.g., 'page', 'all', 'filtered').
     */
    value: string;

    /**
     * Display label for the option shown to the user.
     */
    label: string;

    /**
     * Optional description providing additional context about what this option does.
     */
    description?: string;

    /**
     * If true, this option is disabled and cannot be selected.
     */
    disabled?: boolean;

    /**
     * If true, this option is selected by default.
     */
    isDefault?: boolean;
}

/**
 * Event arguments for the DeleteDialog open event, providing information about the
 * current dialog state and allowing consumers to customize dialog options.
 *
 * @private
 */
export interface DeleteDialogEventArgs {
    /**
     * The number of selected records on the current page.
     *
     * @default -
     */
    selectedPageCount: number;

    /**
     * The total number of selected records across all pages.
     *
     * @default -
     */
    totalSelectedCount: number;

    /**
     * Indicates whether the autoSelectMode is set to Intermediate, affecting how selections
     * are counted and displayed across pages.
     *
     * @default false
     */
    isIntermediateMode: boolean;

    /**
     * The default delete option determined by the dialog logic ('page' or 'all').
     *
     * @default 'page'
     */
    defaultDeleteOption: string;

    /**
     * Optional customizations that allow consumers to override default dialog behavior.
     *
     * @default undefined
     */
    customizations?: {
        /**
         * If true, disables the "page" delete option.
         */
        pageOptionDisabled?: boolean;

        /**
         * If true, disables the "all" delete option.
         */
        allOptionDisabled?: boolean;

        /**
         * Override the default delete option.
         */
        defaultOption?: string;

        /**
         * Custom options to display. If provided, these will be used instead of the default options.
         * You can provide 1, 2, 3 or more options as needed.
         */
        options?: DeleteOption[];

        /**
         * If true, hides the 'page' option from the dialog.
         */
        hidePageOption?: boolean;

        /**
         * If true, hides the 'all' option from the dialog.
         */
        hideAllOption?: boolean;
    };
}

/**
 * Props interface for the DeleteDialog component, defining its visibility and user action
 * callbacks. The `isOpen` property controls the dialog state, while `onConfirm` and `onCancel`
 * capture user decisions during the delete flow.
 *
 * @private
 */
export interface DeleteDialogProps {
    /**
     * Controls whether the DeleteDialog is visible. When set to true, the dialog is rendered
     * and interactive; when false, it is hidden from view.
     *
     * @default -
     */
    isOpen: boolean;

    /**
     * Fires when the user confirms the delete action in the DeleteDialog. The `deleteOption`
     * parameter specifies the scope of deletion (e.g., 'page', 'all', 'filtered', or custom value).
     *
     * @param {string} deleteOption - Specifies the delete scope. Built-in values: 'page', 'all'. Custom values can be provided via customizations.
     * @event confirm
     * @returns {Promise<void>}
     */
    onConfirm: (deleteOption: string) => Promise<void>;

    /**
     * Fires when the user cancels the delete action in the DeleteDialog, allowing consumers
     * to revert pending UI states or dismiss the dialog without side effects.
     *
     * @event cancel
     * @returns {void}
     */
    onCancel: () => void;

    /**
     * Fires when the DeleteDialog opens, allowing consumers to customize dialog options
     * such as disabling specific delete options or changing the default selection.
     *
     * @param {DeleteDialogEventArgs} eventArgs - Event arguments containing dialog state and customization options.
     * @event dialogOpen
     * @returns {void}
     */
    onDialogOpen?: (eventArgs: DeleteDialogEventArgs) => void;
}

/**
 * Represents the payload arguments for a delete operation, providing flags and item keys used to
 * determine the scope and behavior of the delete process.
 *
 * @private
 */
export interface payload {
    /**
     * Indicates whether the header selection is controlled remotely. When true, the selection state is
     * synchronized with a remote source (e.g., server-side paging), and local header selection should
     * respect remote constraints.
     *
     * @default -
     */
    isHeaderSelectAllMode: boolean;

    /**
     * A list of item keys that must be toggled during the delete operation. Each key corresponds to a
     * unique item identifier and is used to compute the final set of items affected by deletion.
     *
     * @default -
     */
    toggleKeys: string[];
}
