import type { FieldType, RuleGroup, RuleModel } from '@syncfusion/react-querybuilder';
import type { CustomOperators } from './filter.interfaces';
import type { ColumnProps } from './column.interfaces';
import type { AdvancedFilterModuleType } from './advanced-filter.interfaces';

/**
 * Supported inline Advanced Filter action button identifiers.
 *
 * Case-sensitive action values for the inline filter surface. The Builder is
 * rendered separately when inline filtering and Advanced Filter are enabled.
 *
 * @public
 */
export type AdvancedFilterButton = 'Apply' | 'Reset' | 'Clear' | 'Cancel';

/**
 * Configuration for the inline Advanced Filter surface.
 *
 * @public
 */
export interface InlineFilterSettings {
    /**
     * Enables the inline Advanced Filter surface.
     *
     * @default false
     */
    enabled?: boolean;

    /**
     * Ordered list of action buttons to render on the inline surface.
     * Supported values (case-sensitive): `'Apply' | 'Reset' | 'Clear' | 'Cancel'`.
     * Buttons are displayed in the configured order with Title Case labels.
     *
     * @default ['Apply', 'Reset']
     */
    buttons?: AdvancedFilterButton[];

    /**
     * Whether to include hidden columns in inline field suggestions.
     * This setting does not affect the Advanced Filter dialog.
     *
     * @default false
     */
    showHiddenFields?: boolean;

    /**
     * Optional external DOM parent. When set, the inline builder is moved
     * under this element. When `null` or omitted, the builder is placed
     * in the default Grid location.
     *
     * @default null
     */
    inlineFilterParent?: HTMLElement | null;
}

/** Inline editor stage discriminator. */
export type InlineStage =
    | 'field'
    | 'operator'
    | 'value'
    | 'connector';

/** Connector token between sibling conditions. */
export type InlineConnector = 'And' | 'Or';

/** A single typed condition stage (field/operator/value) ready for grouping. */
export interface InlineConditionToken {
    /** Column field name. */
    field: string;
    /** Resolved Query Builder FieldType. */
    type: FieldType;
    /** Query Builder operator value. */
    operator: string;
    /** Typed parsed value. */
    value: RuleModel['value'];
    /** True when the operator requires no value (e.g. `isnull`). */
    isNoValue: boolean;
}

/** Connector between two consecutive conditions. */
export interface InlineConnectorToken {
    connector: InlineConnector;
    /** True when restored from a committed rule rather than chosen manually. */
    isRestored?: boolean;
}

/** Discriminated union of all tokens kept in the inline expression draft. */
export type InlineToken = InlineConditionToken | InlineConnectorToken;

/** Validation message kinds raised by the parser/validators. */
export interface InlineValidationMessage {
    stage: InlineStage;
    message: string;
}

/** Operator suggestion for the operator stage. */
export interface InlineOperatorSuggestion {
    value: string;
    text: string;
}

/** Field suggestion for the field stage. */
export interface InlineFieldSuggestion {
    field: string;
    label: string;
    type: string;
}

/** Validation result for a typed value entry. */
export interface InlineTypedValueValidation {
    valid: boolean;
    parsed: RuleModel['value'];
    message?: string;
}
/** Arguments passed to `useInlineAdvancedFilter`. */
export interface UseInlineAdvancedFilterArgs {
    /** Whether inline filtering is enabled. */
    enabled: boolean;
    /** Whether hidden columns are offered in inline field suggestions. */
    showHiddenFields: boolean;
    /** Prepared Grid columns. */
    columns: ColumnProps[];
    /** Operators returned by the Grid FilterModule. */
    customOperators: CustomOperators;
    /** Committed advanced rule owned by `useAdvancedFilter`. */
    committedRule: RuleGroup | null;
    /**
     * Commit the supplied rule through the Advanced Filter pipeline, which fires the shared apply events.
     * When `emitBeforeFirst` is true, `onAdvancedFilterBeforeApply` precedes Grid validation (UI Apply order).
     */
    applyRule: (rule: RuleGroup, emitBeforeFirst?: boolean) => boolean;
    /** Remove the committed rule through the Advanced Filter pipeline, which fires the shared reset events. */
    resetRule: () => boolean;
}

/** Result returned by `useInlineAdvancedFilter`. */
export interface UseInlineAdvancedFilterResult {
    /** Current stage of the inline editor. */
    stage: InlineStage;
    /** Sequential draft tokens. */
    tokens: InlineToken[];
    /** Latest field suggestions for the field stage. */
    fieldSuggestions: Array<{ field: string; label: string; type: string }>;
    /** Latest operator suggestions for the selected field. */
    operatorSuggestions: Array<{ value: string; text: string }>;
    /** Latest connector suggestions for after a complete condition. */
    connectorSuggestions: InlineConnector[];
    /** Operator display text keyed by operator value. */
    operatorTextByValue: Record<string, string>;
    /** Current draft expression text for rendering. */
    expressionText: string;
    /** Text of the selected operator while it is being edited backwards. */
    operatorEditText: string | null;
    /** Text of the selected field while it is being edited backwards. */
    fieldEditText: string | null;
    /** Current expression text before the operator being edited. */
    operatorInputPrefix: string;
    /** Current expression text before the field being edited. */
    fieldInputPrefix: string;
    /** Current expression text before the operand being edited. */
    valueInputPrefix: string;
    /** Validation messages (empty when complete and valid). */
    validationMessages: Array<{ stage: InlineStage; message: string }>;
    /** Whether Clear is enabled (input has user-entered or draft value). */
    canClear: boolean;
    /** Whether the inline editor has a complete and valid expression ready to Apply. */
    canApply: boolean;
    /** Changes each time the draft is cleared. */
    clearRevision: number;
    /** Select a field token from the field stage. */
    selectField: (fieldName: string, fieldType?: FieldType | null) => void;
    /** Replace the field in the current condition without changing its operator or value. */
    replaceCurrentField: (fieldName: string, fieldType?: FieldType | null) => void;
    /** Select an operator token from the operator stage. */
    selectOperator: (operatorValue: string) => void;
    /** Update the typed value for the current value stage. */
    updateValue: (value: RuleModel['value']) => void;
    /** Apply a raw typed value entry with per-type rules applied. */
    applyTypedValue: (raw: string) => void;
    /** Confirm a valid value entry and advance to connector suggestions. */
    confirmValue: () => void;
    /** Edit the draft backward without changing the committed rule. */
    backspace: () => void;
    /** Update the operator search text while editing the expression. */
    updateOperatorEditText: (text: string) => void;
    /** Update the field search text while editing the expression. */
    updateFieldEditText: (text: string) => void;
    /** Commit a connector token (advances from value stage to field stage). */
    selectConnector: (connector: InlineConnector) => void;
    /** Clear the inline draft only (does not change applied rule). */
    clear: () => void;
    /** Cancel: discard the in-progress draft and restore applied expression. */
    cancel: () => void;
    /** Apply: commit the inline expression through useAdvancedFilter (shared apply events). */
    apply: () => void;
    /** Apply a supplied rule through Grid validation and the shared apply events. */
    applyInlineFilter: (rule: RuleGroup) => void;
    /** Reset: clear the committed rule and inline draft through useAdvancedFilter (shared reset events). */
    reset: () => void;
    /** Restore the draft from the supplied rule (used when opening inline). */
    loadFromRule: (rule: RuleGroup | null) => void;
}

/**
 * Module contract injected through the Grid `modules` prop to render the inline filter surface.
 * It carries its Advanced Filter dependency so injecting it also provides `AdvancedFilterModule`.
 *
 * @private
 */
export interface InlineFilterModuleType {
    /** Inline filter view. */
    View: React.FC<InlineAdvancedFilterProps>;
    /** Advanced Filter module required by the inline filter. */
    AdvancedFilterModule: AdvancedFilterModuleType;
    /** Inline filter state hook. */
    useInlineAdvancedFilter: (args: UseInlineAdvancedFilterArgs) => UseInlineAdvancedFilterResult;
}

/**
 * Props for `InlineAdvancedFilter`.
 *
 * @private
 */
export interface InlineAdvancedFilterProps {
    /** Whether inline filtering is enabled. */
    enabled: boolean;
    /** Inline settings (controls action buttons and the parent target). */
    settings: InlineFilterSettings;
    /** Controller result from `useInlineAdvancedFilter`. */
    controller: UseInlineAdvancedFilterResult;
    /** Whether inline filtering and the Advanced Filter dialog are both enabled. */
    builderEnabled: boolean;
    /** Opens the existing Advanced Filter dialog. */
    onOpenDialog: () => void;
    /** Ref to the stable inline host element, used for layout measurement. */
    hostRef?: React.RefObject<HTMLDivElement>;
}
