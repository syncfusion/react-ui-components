import type { Column, OperatorModel, RuleGroup } from '@syncfusion/react-querybuilder';
import type { IQueryBuilderComponent } from '@syncfusion/react-querybuilder';
import type { RefObject } from 'react';
import type { editModule } from './edit.interfaces';
import type { GridProps, GridRef } from './grid.interfaces';
import type { ColumnProps } from './column.interfaces';
import type { UseCommandColumnResult } from './command.interfaces';
import type { SelectionModel, SelectionSettings } from './selection.interfaces';
import type { ToolbarAPI, ToolbarConfig } from './toolbar.interfaces';
import type { VirtualSettings } from './virtualization.interface';
import { buildFieldCatalogue, translateRuleToPredicate } from '../utils/inlineAdvancedFilterUtils';

/**
 * Reference to the Advanced Filter dialog component instance.
 * Exposes imperative methods used by consumers and the event system.
 *
 * @public
 */
export interface AdvancedFilterDialogInstance {
    /**
     * Opens the Advanced Filter dialog without changing the applied rule.
     *
     * @returns {void}
     */
    show(): void;

    /**
     * Closes the Advanced Filter dialog.
     * If the user has unapplied edits, the draft is discarded.
     *
     * @returns {void}
     */
    hide(): void;
}

/**
 * Settings object for Advanced Filter configuration.
 *
 * @public
 */
export interface AdvancedFilterSettings {
    /**
     * Initial or current advanced-rule tree in Query Builder `RuleGroup` format.
     * `null` or empty rule means no advanced filter is applied.
     *
     * @default null
     */
    rule?: RuleGroup | null;

    /**
     * When true, hidden columns may appear in the Query Builder field catalogue
     * (only if `allowFilter` is also true).
     *
     * @default false
     */
    showHiddenFields?: boolean;

    /**
     * Whether the Advanced Filter dialog is currently open.
     * Managed internally; not typically set by consumers.
     *
     * @private
     */
    isOpen?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterOpen`.
 *
 * Fired BEFORE the dialog is displayed and BEFORE the Query Builder instance
 * is fully initialized. Provides dialog and Query Builder references so
 * consumers can perform setup or attach event listeners.
 *
 * @public
 */
export interface AdvancedFilterOpenEventArgs {
    /**
     * The Advanced Filter dialog instance.
     */
    dialog: AdvancedFilterDialogInstance;

    /**
     * The Query Builder component instance (when available).
     */
    queryBuilder: IQueryBuilderComponent | null;

    /**
     * Set to `true` to cancel the dialog open.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterClose`.
 *
 * Fired when the dialog is closing (close button, Cancel, Escape, overlay).
 * Consumers can prevent close by setting `cancel` to `true`.
 *
 * @public
 */
export interface AdvancedFilterCloseEventArgs {
    /**
     * The Advanced Filter dialog instance.
     */
    dialog: AdvancedFilterDialogInstance;

    /**
     * The Query Builder component instance.
     */
    queryBuilder: IQueryBuilderComponent | null;

    /**
     * Set to `true` to prevent the dialog from closing.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterBeforeApply`.
 *
 * Fired before a rule from Advanced Filter or Inline Filter is committed.
 * Consumers can cancel the operation by setting `cancel` to `true`.
 *
 * @public
 */
export interface FilterBeforeApplyEventArgs {
    /**
     * The rule about to be applied.
     */
    rule: RuleGroup;

    /**
     * The Advanced Filter dialog instance. `null` when the dialog is not open.
     */
    dialog: AdvancedFilterDialogInstance | null;

    /**
     * The Query Builder component instance, when available.
     */
    queryBuilder: IQueryBuilderComponent | null;

    /**
     * Set to `true` to cancel the apply operation.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterAfterApply`.
 *
 * Fired after a rule has been committed successfully.
 * Consumers can keep the Advanced Filter dialog open by setting `cancel` to `true`.
 * The committed rule is not undone.
 *
 * @public
 */
export interface FilterAfterApplyEventArgs {
    /**
     * The rule that was applied.
     */
    rule: RuleGroup;

    /**
     * The Advanced Filter dialog instance. `null` when the dialog is not open.
     */
    dialog: AdvancedFilterDialogInstance | null;

    /**
     * The Query Builder component instance, when available.
     */
    queryBuilder: IQueryBuilderComponent | null;

    /**
     * Set to `true` to keep the dialog open after the operation.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterBeforeReset`.
 *
 * Fired before the committed rule is removed. Set `cancel` to `true` to reject the reset.
 *
 * @public
 */
export interface FilterBeforeResetEventArgs {
    /**
     * The proposed result; always `null` for a reset.
     */
    rule: null;

    /**
     * The Advanced Filter dialog instance. `null` when the dialog is not open.
     */
    dialog: AdvancedFilterDialogInstance | null;

    /**
     * The Query Builder component instance, when available.
     */
    queryBuilder: IQueryBuilderComponent | null;

    /**
     * Set to `true` to cancel the reset operation.
     *
     * @default false
     */
    cancel?: boolean;
}

/**
 * Event arguments for `onAdvancedFilterAfterReset`.
 *
 * Fired only after a successful reset. Ordinary column filters are not affected.
 *
 * @public
 */
export interface FilterAfterResetEventArgs {
    /**
     * The result; always `null` for a reset.
     */
    rule: null;

    /**
     * The Advanced Filter dialog instance. `null` when the dialog is not open.
     */
    dialog: AdvancedFilterDialogInstance | null;

    /**
     * The Query Builder component instance, when available.
     */
    queryBuilder: IQueryBuilderComponent | null;
}

/**
 * The shape of the `AdvancedFilter` toolbar item config in the `toolbar` prop.
 *
 * @public
 */
export interface AdvancedFilterToolbarItem {
    /**
     * The toolbar item identifier.
     */
    id?: string;

    /**
     * The visible button text. Defaults to localized "Filter".
     */
    text?: string;
}

/** Arguments passed to `useAdvancedFilter`. */
export interface UseAdvancedFilterArgs {
    props: GridProps;
    columns: ColumnProps[];
}

/**
 * Result returned by `useAdvancedFilter`.
 *
 * @private
 */
export interface UseAdvancedFilterResult {
    /** Current committed rule (applied to Grid data). */
    advancedFilterRule: RuleGroup | null;

    /** Current draft rule (edited in dialog; may be incomplete). */
    advancedFilterDraft: RuleGroup | null;

    /** Whether the dialog is open. */
    isDialogOpen: boolean;

    /** Validation errors from the most recent validation attempt. */
    validationErrors: string[];

    /** Memoized field catalogue (built from columns). */
    fieldCatalogue: ReturnType<typeof buildFieldCatalogue>;

    /** Translated nested predicate for use by `useData`. */
    advancedPredicate: ReturnType<typeof translateRuleToPredicate>;

    /** Imperative surface for the dialog (open/close/apply/clear/get/set). */
    api: {
        openDialog: () => void;
        closeDialog: () => void;
        applyRule: (rule: RuleGroup, emitBeforeFirst?: boolean) => boolean;
        resetRule: () => boolean;
        getRule: () => RuleGroup | null;
        setRule: (rule: RuleGroup | null) => void;
        attachQueryBuilder: (qb: IQueryBuilderComponent | null) => void;
    };

    /** Dialog instance object passed to events. */
    dialogInstance: AdvancedFilterDialogInstance;
}

/**
 * Module contract injected through the Grid `modules` prop to render the Advanced Filter dialog.
 *
 * @private
 */
export interface AdvancedFilterModuleType {
    /** Advanced Filter dialog view. */
    Dialog: React.FC<AdvancedFilterDialogProps>;
    /** Advanced Filter state hook. */
    useAdvancedFilter: (args: UseAdvancedFilterArgs) => UseAdvancedFilterResult;
    /** Toolbar dependency provided when Advanced Filter is injected. */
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
 * Props for `AdvancedFilterDialog`.
 *
 * @private
 */
export interface AdvancedFilterDialogProps {
    /** Whether the dialog is open. */
    isOpen: boolean;

    /** Current draft rule (controlled by parent). */
    draftRule: RuleGroup | null;

    /** Callback fired when the Query Builder mutates the rule. */
    onRuleChange: (rule: RuleGroup) => void;

    /** Field catalogue (Query Builder Column[]) built from Grid columns. */
    fieldCatalogue: Column[];

    /** Operators by field type (passed to Query Builder `operators` prop). */
    operatorsByType: Record<string, OperatorModel[]>;

    /** Callback fired when Apply is clicked. Parent performs validation/commit. */
    onApply: () => void;

    /** Callback fired when Cancel or close is triggered. */
    onCancel: () => void;

    /** Callback to attach the Query Builder ref for use in events. */
    onAttachQueryBuilder: (qb: IQueryBuilderComponent | null) => void;

    /** Validation errors to display (if any). */
    validationErrors: string[];

    /** Dialog instance for event args. */
    dialogInstance: AdvancedFilterDialogInstance;

    /** Localized strings. */
    labels?: {
        title?: string;
        apply?: string;
        cancel?: string;
        close?: string;
        validationError?: string;
    };
}
