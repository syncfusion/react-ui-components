import type { HTMLAttributes, ReactNode, Ref, RefObject } from 'react';
import type { DataManager } from '@syncfusion/react-data';
import type { DragEvent } from '@syncfusion/react-base';
import { ValidationResult } from './internal-types';

/**
 * Specifies the data-source contract:
 * an inline array of rows, a single seed row, or a Syncfusion `DataManager`.
 */
export type QueryBuilderDataSource = object[] | object | DataManager;

/**
 * Specifies the supported field types that drive operator and value-input selection.
 */
export type FieldType = 'string' | 'number' | 'date' | 'datetime' | 'boolean' | 'object';

/**
 * Specifies the boolean connector applied across a group's rules.
 */
export type GroupCondition = 'and' | 'or';

/**
 * Specifies the primitive value accepted by a rule.
 */
export type RuleModelValue = | string | number | boolean | Date | string[] | number[] | Date[] | (Date | null)[] | null;

/**
 * Specifies a single leaf rule in the query tree.
 */
export interface RuleModel {
    /**
     * Specifies the stable identifier assigned at creation time.
     *
     * @default -
     */
    id?: string;

    /**
     * Specifies the bound column field name.
     */
    field: string;

    /**
     * Specifies the comparison operator applied to `value`.
     */
    operator: string;

    /**
     * Specifies the operand supplied with the operator.
     */
    value: RuleModelValue;

    /**
     * Specifies the optional human-readable label rendered in place of the field name.
     *
     * @default -
     */
    label?: string;

    /**
     * Specifies the resolved field type derived from the bound column.
     *
     * @default -
     */
    type?: FieldType;

    /**
     * Specifies whether the rule is locked from edits.
     *
     * @default false
     */
    locked?: boolean;

    /**
     * Specifies the optional connector applied to this rule within its parent group.
     *
     * @default -
     */
    connector?: GroupCondition;

    /**
     * Marker that disambiguates a rule from a group; always `never` when present.
     */
    rules?: never;
}

/**
 * Specifies a recursive grouping of rules and nested groups.
 */
export interface RuleGroup {
    /**
     * Specifies the stable identifier assigned at creation time.
     *
     * @default -
     */
    id?: string;

    /**
     * Specifies how sibling rules are combined.
     */
    condition: GroupCondition;

    /**
     * Specifies the ordered list of child rules or groups.
     */
    rules: RuleItem[];

    /**
     * Specifies whether to negate the group's combined result.
     *
     * @default false
     */
    not?: boolean;

    /**
     * Specifies whether the group is locked from edits.
     *
     * @default false
     */
    locked?: boolean;

    /**
     * Specifies the optional human-readable label rendered in place of the group header.
     *
     * @default -
     */
    label?: string;

    /**
     * Specifies the optional connector applied to this group within its parent group.
     *
     * @default -
     */
    connector?: GroupCondition;
}

/**
 * Specifies a discriminated member that may be a leaf rule or a nested group.
 */
export type RuleItem = RuleModel | RuleGroup;

/**
 * Specifies an operator descriptor rendered in the operator selector.
 */
export interface OperatorModel {
    /**
     * Specifies the display label shown to the user.
     */
    text: string;

    /**
     * Specifies the serialized operator value used inside the rule tree.
     */
    value: string;

    /**
     * Specifies the optional icon rendered next to the label.
     *
     * @default -
     */
    icon?: string;

    /**
     * Specifies the optional grouping label used in dropdown sections.
     *
     * @default -
     */
    category?: string;
}

/**
 * Specifies the operator catalogue indexed by field type.
 */
export type OperatorsByType = Record<FieldType, OperatorModel[]>;

/**
 * Specifies the props consumed by a custom value template renderer.
 */
export interface ValueTemplateProps {
    /**
     * Specifies the rule whose value is being rendered.
     */
    rule: RuleModel;

    /**
     * Specifies the bound column metadata.
     *
     * @default -
     */
    column: Column;

    /**
     * Specifies the stable identifier of the rule row the template is rendered into.
     */
    ruleId: string;

    /**
     * Specifies the callback fired when the rendered value mutates.
     *
     * @event onChange
     */
    onChange: (value: RuleModelValue) => void;
}

/**
 * Specifies the props consumed by a custom rule template renderer.
 */
export interface RuleTemplateProps {
    /**
     * Specifies the rule being rendered.
     */
    rule: RuleModel;

    /**
     * Specifies the bound column metadata.
     */
    column?: Column;

    /**
     * Specifies the stable identifier of the rendered rule.
     */
    ruleId: string;

    /**
     * Specifies the available field options for the custom field editor.
     */
    fields: FieldOption[];

    /**
     * Specifies the callback fired when the rule field changes.
     *
     * @event onChangeField
     */
    onChangeField: (field: string) => void;

    /**
     * Specifies the callback fired when the rule operator changes.
     *
     * @event onChangeOperator
     */
    onChangeOperator: (operator: string) => void;

    /**
     * Specifies the callback fired when the rule value changes.
     *
     * @event onChange
     */
    onChange: (value: RuleModelValue) => void;

    /**
     * Specifies the callback that deletes the rendered rule.
     *
     * @event onDelete
     */
    onDelete: () => void;

    /**
     * Specifies whether the rendered rule is locked.
     */
    disabled: boolean;
}

/**
 * Specifies a column descriptor that binds fields to operators and value inputs.
 */
export interface Column {
    /**
     * Specifies the unique field name bound to the column.
     */
    field: string;

    /**
     * Specifies the display label shown in selectors and summaries.
     */
    label: string;

    /**
     * Specifies the resolved field type used for operator filtering.
     *
     * @default -
     */
    type?: FieldType;

    /**
     * Specifies the hierarchical children when the column is a parent node.
     *
     * @default -
     */
    columns?: Column[];

    /**
     * Specifies the predefined values offered in a dropdown value input.
     *
     * @default -
     */
    values?: Array<string | number | boolean>;

    /**
     * Specifies the operator overrides applied for this column only.
     *
     * @default -
     */
    operators?: OperatorModel[];

    /**
     * Specifies the optional grouping label used in dropdown sections.
     *
     * @default -
     */
    category?: string;

    /**
     * Specifies the optional format applied to date or number values.
     *
     * @default -
     */
    format?: string;

    /**
     * Specifies the optional increment for numeric value inputs.
     *
     * @default -
     */
    step?: number;

    /**
     * Specifies the optional custom value renderer.
     *
     * @default -
     */
    template?: ((props: ValueTemplateProps) => ReactNode);

    /**
     * Specifies the optional custom rule row renderer.
     *
     * @default -
     */
    ruleTemplate?: ((props: RuleTemplateProps) => ReactNode);

    /**
     * Specifies the validation constraints surfaced by `validateRuleTree`.
     *
     * @default -
     */
    validation?: ColumnValidation;
}

/**
 * Specifies validation constraints applied to a column's value.
 */
export interface ColumnValidation {
    /**
     * Specifies whether a non-null value is required.
     *
     * @default false
     */
    isRequired?: boolean;

    /**
     * Specifies the inclusive minimum for numeric values.
     *
     * @default -
     */
    min?: number;

    /**
     * Specifies the inclusive maximum for numeric values.
     *
     * @default -
     */
    max?: number;

    /**
     * Specifies the regex pattern the value must match.
     *
     * @default -
     */
    pattern?: string | RegExp;
}

/**
 * Specifies the flattened field descriptor surfaced to renderers.
 */
export interface FieldOption {
    /**
     * Specifies the unique field name.
     */
    field: string;

    /**
     * Specifies the display label shown to the user.
     */
    label: string;

    /**
     * Specifies the resolved field type.
     */
    type: FieldType;
}

/**
 * Specifies the shared query-builder configuration consumed by both the headless
 * `useQueryBuilder` hook and the `<QueryBuilder />` styled component.
 *
 * @private
 */
export interface QueryBuilderBaseProps {
    /**
     * Specifies the controlled rule tree. Pair with `onChange`.
     *
     * @default -
     */
    rule?: RuleGroup;

    /**
     * Specifies the initial tree consumed once at mount when `rule` is omitted.
     *
     * @default -
     */
    defaultRule?: RuleGroup;

    /**
     * Specifies the available flat or hierarchical columns.
     *
     * Derived from `dataSource` keys when omitted.
     *
     * @default -
     */
    columns?: Column[];

    /**
     * Specifies the data used for column inference when `columns` is empty.
     *
     * @default -
     */
    dataSource?: QueryBuilderDataSource;

    /**
     * Specifies the callback fired with the complete tree after every edit.
     *
     * @event onChange
     */
    onChange?: (rule: RuleGroup) => void;

    /**
     * Specifies the optional custom operators merged by field type.
     *
     * @default -
     */
    operators?: OperatorsByType;

    /**
     * Specifies the maximum nesting depth for groups.
     *
     * @default 5
     */
    maxGroupCount?: number;

    /**
     * Specifies whether all editing is disabled.
     *
     * @default false
     */
    readonly?: boolean;

    /**
     * Specifies whether rules and groups can be reordered by dragging.
     *
     * @default false
     */
    draggable?: boolean;

    /**
     * Specifies the callback invoked when a drag interaction starts.
     *
     * @event onDragStart
     */
    onDragStart?: (args: DragEventArgs) => void;

    /**
     * Specifies the callback invoked when a drag interaction ends.
     *
     * @event onDragStop
     */
    onDragStop?: (args: DropEventArgs) => void;

    /**
     * Specifies whether `addRule` pre-selects the first available field on a new rule row.
     *
     * @default false
     */
    autoSelectField?: boolean;

    /**
     * Specifies whether a field change auto-selects the first valid operator.
     *
     * @default true
     */
    autoSelectOperator?: boolean;

    /**
     * Specifies whether `addGroup` seeds the new group with an empty rule.
     *
     * @default true
     */
    addRuleToNewGroups?: boolean;

    /**
     * Specifies whether to render the SQL summary view initially and allow switching to the editor.
     *
     * @default false
     */
    summaryView?: boolean;

    /**
     * Specifies whether separator connectors render for each rule within its parent group.
     *
     * @default false
     */
    separatorConnector?: boolean;
}

/**
 * Specifies the configuration consumed by the headless `useQueryBuilder` hook.
 *
 * @private
 */
export type UseQueryBuilderProps = QueryBuilderBaseProps & {
    /**
     * Specifies the ref assigned to the query-builder root element.
     *
     * @private
     * @default -
     */
    rootRef?: RefObject<HTMLDivElement | null>;

    /**
     * Specifies the layout direction of the rule row.
     *
     * @default 'Horizontal'
     */
    displayMode?: DisplayMode;

    /**
     * Specifies whether the root exposes its validation state.
     *
     * @default false
     */
    allowValidation?: boolean;
};

/**
 * Specifies the resolved state surfaced by the hook.
 *
 * @private
 */
export interface UseQueryBuilderState {
    /**
     * Specifies the resolved rule tree.
     */
    rule: RuleGroup;

    /**
     * Specifies the resolved columns.
     */
    columns: Column[];

    /**
     * Specifies the resolved `dataSource`, or `undefined` when none was supplied.
     */
    dataSource?: QueryBuilderDataSource;

    /**
     * Specifies the resolved `maxGroupCount` after defaults are applied.
     */
    maxGroupCount: number;

    /**
     * Specifies the flattened field catalogue.
     */
    fields: FieldOption[];

    /**
     * Specifies the deduplicated field catalogue used by selectors.
     */
    fieldOptions: FieldOption[];

    /**
     * Specifies the operator catalogue indexed by field type.
     */
    operators: OperatorsByType;

    /**
     * Specifies whether rules and groups can be reordered by dragging.
     */
    draggable?: boolean;

    /**
     * Specifies whether summary view is enabled, allowing switching to SQL view.
     *
     * @default false
     */
    summaryView?: SummaryViewState;
}

/**
 * Specifies the imperative surface shared by `useQueryBuilder` and the
 * `<QueryBuilder ref={...} />` handle. Mutations return `void`; serializers
 * accept an optional tree and return the computed value.
 */
export interface QueryBuilderHandle {
    /**
     * Specifies the insert-action contract.
     *
     * @param groupId - ID of the group to receive the new rule.
     * @param rule - Optional rule properties to use when creating the rule.
     */
    addRule(groupId: string, rule?: RuleModel): void;
    /**
     * Specifies the delete-action contract.
     *
     * @param ruleId - ID of the rule to delete.
     */
    deleteRule(ruleId: string): void;
    /**
     * Specifies the clone-action contract.
     *
     * @param ruleId - ID of the rule to clone.
     */
    cloneRule(ruleId: string): void;
    /**
     * Specifies the lock-toggle rule action contract.
     *
     * @param ruleId - ID of the rule to lock or unlock.
     * @param locked - Whether to lock the rule; toggles its current state when omitted.
     */
    lockRule(ruleId: string, locked?: boolean): void;
    /**
     * Specifies the group-insert action contract.
     *
     * @param parentGroupId - ID of the group that will contain the new group.
     * @param group - Optional group properties to use when creating the group.
     */
    addGroup(parentGroupId: string, group?: RuleGroup): void;
    /**
     * Specifies the delete-group action contract.
     *
     * @param groupId - ID of the group to delete.
     */
    deleteGroup(groupId: string): void;
    /**
     * Specifies the clone-group action contract.
     *
     * @param groupId - ID of the group to clone.
     */
    cloneGroup(groupId: string): void;
    /**
     * Specifies the lock-toggle group action contract.
     *
     * @param groupId - ID of the group to lock or unlock.
     * @param locked - Whether to lock the group; toggles its current state when omitted.
     */
    lockGroup(groupId: string, locked?: boolean): void;
    /**
     * Specifies the change-condition action contract.
     *
     * @param groupId - ID of the group whose condition to change.
     * @param condition - The new logical condition for the group.
     */
    changeCondition(groupId: string, condition: GroupCondition): void;
    /**
     * Specifies the change-not action contract.
     *
     * @param groupId - ID of the group whose NOT state to change.
     * @param not - Whether the group should be negated.
     */
    changeNot(groupId: string, not: boolean): void;
    /**
     * Specifies the change-field action contract.
     *
     * @param ruleId - ID of the rule whose field to change.
     * @param field - Field identifier to assign to the rule.
     */
    changeField(ruleId: string, field: string): void;
    /**
     * Specifies the change-operator action contract.
     *
     * @param ruleId - ID of the rule whose operator to change.
     * @param operator - Operator identifier to assign to the rule.
     */
    changeOperator(ruleId: string, operator: string): void;
    /**
     * Specifies the change-value action contract.
     *
     * @param ruleId - ID of the rule whose value to change.
     * @param value - New rule value.
     */
    changeValue(ruleId: string, value: RuleModelValue): void;
    /**
     * Specifies the validation-report contract.
     */
    validateRuleTree(): ValidationResult;
    /**
     * Specifies the SQL serialization contract.
     *
     * @param rule - Optional rule tree to serialize.
     * @param allowEscape - Specifies whether SQL string values are escaped.
     * @param sqlLocale - Specifies whether SQL localization is applied.
     */
    toSql(rule?: RuleGroup, allowEscape?: boolean, sqlLocale?: boolean): string;
    /**
     * Specifies the positional-parameter SQL serialization contract.
     *
     * @param rule - Optional rule tree to serialize.
     */
    toParameterizedSQL(rule?: RuleGroup): ParameterizedSQL;
    /**
     * Specifies the named-parameter SQL serialization contract.
     *
     * @param rule - Optional rule tree to serialize.
     */
    toNamedParameterSQL(rule?: RuleGroup): NamedParameterSQL;
    /**
     * Specifies the MongoDB serialization contract.
     *
     * @param rule - Optional rule tree to serialize.
     */
    toMongo(rule?: RuleGroup): string;
    /**
     * Specifies the contract that parses a SQL string and replaces the current
     * rule tree.
     *
     * @param sqlString - SQL string to parse.
     * @param sqlLocale - Reserved for locale-specific token handling; ignored by the React parser.
     */
    setRulesFromSql(sqlString: string, sqlLocale?: boolean): void;
    /**
     * Specifies the contract that parses a `{ sql, values }` parameterized payload
     * (with `?` placeholders) and replaces the current rule tree.
     *
     * @param sqlQuery - The positional-parameter SQL payload.
     */
    setParameterizedSql(sqlQuery: ParameterizedSQL): void;
    /**
     * Specifies the contract that parses a `{ sql, values }` named-parameter payload
     * (with `:name` placeholders) and replaces the current rule tree.
     *
     * @param sqlQuery - The named-parameter SQL payload.
     */
    setParameterizedNamedSql(sqlQuery: NamedParameterSQL): void;
    /**
     * Specifies the contract that parses a MongoDB query (object or JSON string)
     * and replaces the current rule tree.
     *
     * @param mongoQuery - Mongo query object or JSON string.
     * @param mongoLocale - Reserved for locale-specific token handling; ignored by the React parser.
     */
    setMongoQuery(mongoQuery: string | Record<string, unknown>, mongoLocale?: boolean): void;
    /**
     * Specifies the contract that returns the resolved data source rows, or `undefined`.
     */
    getDataSource?(): object[] | undefined;
    /**
     * Specifies the contract that returns the rule tree with all invalid leaf
     * rules removed.
     *
     * @param rule - Optional tree to prune. Defaults to the current rule tree.
     * @returns A new `RuleGroup` containing only rules that pass `validateRuleTree`.
     */
    getValidRules(rule?: RuleGroup): RuleGroup;

}

/**
 * Specifies the summary view state and actions exposed by the hook.
 *
 * @private
 */
export interface SummaryViewState {
    /**
     * Specifies the generated SQL content for the summary view.
     */
    content: string;

    /**
     * Specifies the action to toggle between summary view and editor mode.
     */
    toggle(): void;
}

/**
 * Specifies the combined return value of `useQueryBuilder`.
 *
 * @private
 */
export type QueryBuilderHookReturn = UseQueryBuilderState & QueryBuilderHandle & {
    /**
     * Specifies the props to spread onto the query-builder root container.
     */
    rootProps: HTMLAttributes<HTMLDivElement> & {
        ref?: Ref<HTMLDivElement>;
    };
};

/**
 * Specifies the layout direction of the rule row.
 */
export type DisplayMode = 'Horizontal' | 'Vertical';

/**
 * Specifies the props accepted by the `<QueryBuilder />` component.
 */
export interface QueryBuilderProps extends UseQueryBuilderProps, Omit<HTMLAttributes<HTMLDivElement>, keyof UseQueryBuilderProps> {
    /**
     * Specifies whether to suppress the default theme styling.
     *
     * @private
     * @default false
     */
    unstyled?: boolean;

    /**
     * Specifies the layout direction of the rule row.
     *
     * @default 'Horizontal'
     */
    displayMode?: DisplayMode;

    /**
     * Specifies the per-action button visibility contract.
     *
     * @default -
     */
    showButtons?: ShowButton;

    /**
     * Specifies whether inline validation feedback is enabled.
     *
     * @default false
     */
    allowValidation?: boolean;

    /**
     * Specifies whether the NOT toggle renders in the group header.
     *
     * @default false
     */
    enableNotCondition?: boolean;
}

/**
 * Specifies the public instance contract paired with the imperative handle.
 */
export interface IQueryBuilder extends QueryBuilderProps {
    /**
     * Specifies the host element used by imperative APIs.
     *
     * @default -
     */
    element?: HTMLElement | null;
}

/**
 * Specifies the positional-parameter SQL export shape.
 */
export interface ParameterizedSQL {
    /**
     * Specifies the SQL string with `?` placeholders.
     */
    sql: string;

    /**
     * Specifies the ordered positional values.
     */
    values: unknown[];
}

/**
 * Specifies the named-parameter SQL export shape.
 */
export interface NamedParameterSQL {
    /**
     * Specifies the SQL string with `:name` placeholders.
     */
    sql: string;

    /**
     * Specifies the named parameter values.
     */
    values: Record<string, unknown>;
}

/**
 * Specifies the per-action button visibility contract.
 */
export interface ShowButton {
    /**
     * Specifies the visibility of the clone-group action.
     *
     * @default false
     */
    cloneGroup?: boolean;
    /**
     * Specifies the visibility of the clone-rule action.
     *
     * @default false
     */
    cloneRule?: boolean;
    /**
     * Specifies the visibility of the rule-delete action.
     *
     * @default true
     */
    ruleDelete?: boolean;
    /**
     * Specifies the visibility of the group-insert action.
     *
     * @default true
     */
    groupInsert?: boolean;
    /**
     * Specifies the visibility of the group-delete action.
     *
     * @default true
     */
    groupDelete?: boolean;
    /**
     * Specifies the visibility of the lock-group action.
     *
     * @default false
     */
    lockGroup?: boolean;
    /**
     * Specifies the visibility of the lock-rule action.
     *
     * @default false
     */
    lockRule?: boolean;

}

/**
 *Specifies the position at which a dragged item is inserted.
 */
export type DropPosition = 'before' | 'after' | 'inside';

/**
 * Specifies the event details emitted when a drag interaction starts.
 */
export interface DragEventArgs {
    /**
     * Specifies the ID of the rule or group being dragged.
     *
     * @default -
     */
    source: string;
    /**
     * Specifies the rule or group being dragged when the drag operation starts.
     *
     * @default -
     */
    draggedItem: RuleItem;
}

/**
 * Specifies the event details emitted when a drag interaction ends.
 */
export interface DropEventArgs extends DragEventArgs {
    /**
     * Specifies the destination group ID, or `null` if cancelled.
     *
     * @default -
     */
    target: string | null;
    /**
     * Specifies the index inside `target.rules` where the item was inserted.
     *
     * @default -1
     */
    insertIndex: number;
    /**
     * Specifies the underlying drag event associated with the interaction.
     *
     * @default -
     */
    event: DragEvent | Event;
}
