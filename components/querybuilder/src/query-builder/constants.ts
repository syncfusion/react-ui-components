import type { OperatorsByType, ShowButton } from './types';

export const DRAG_DROP_THRESHOLD_PX: number = 20;
export const DRAG_START_DISTANCE_PX: number = 1;

export const CSS_CLASSES: Record<string, string> = {
    ROOT: 'sf-querybuilder',
    RTL: 'sf-rtl',
    ROOT_VERTICAL: 'sf-qb-vertical',
    ROOT_HORIZONTAL: 'sf-qb-horizontal',
    GROUP: 'sf-qb-group',
    GROUP_HEADER: 'sf-qb-group-header',
    GROUP_BODY: 'sf-qb-group-body',
    GROUP_RULES: 'sf-qb-group-rules',
    GROUP_RULES_NOT: 'sf-qb-group-rules-not',
    NESTED_GROUP: 'sf-qb-nested-group',
    NESTED_GROUP_HAS_NEXT: 'sf-qb-nested-group-has-next',
    DEFAULT_CONNECTOR_GROUP: 'sf-qb-default-connector-group',
    DEFAULT_CONNECTOR_GROUP_AFTER: 'sf-qb-default-connector-group-after',
    SEPARATOR_CONNECTOR_GROUP: 'sf-qb-separator-connector-group',
    SEPARATOR_CONNECTOR_GROUP_AFTER: 'sf-qb-separator-connector-group-after',
    SEPARATOR_GROUP_AFTER_CONNECTOR: 'sf-qb-separator-group-after-connector',
    SEPARATOR_CONNECTOR_GROUP_LAST: 'sf-qb-separator-connector-group-last',
    CONDITION_BTN_GROUP: 'sf-qb-condition',
    SEPARATE_CONNECTOR: 'sf-qb-separate-connector',
    SEPARATOR_NOT: 'sf-qb-separator-not',
    CONNECTOR: 'sf-qb-connector',
    CONNECTOR_TO_GROUP: 'sf-qb-connector-to-group',
    NOT_TOGGLE: 'sf-qb-not',
    NOT_ACTIVE: 'sf-active',
    GROUP_ACTIONS: 'sf-qb-group-actions',
    RULE: 'sf-qb-rule',
    RULE_HAS_NEXT: 'sf-qb-rule-has-next',
    RULE_CONNECTED_BEFORE: 'sf-qb-rule-connected-before',
    RULE_CONNECTED_AFTER: 'sf-qb-rule-connected-after',
    RULE_FIELDS: 'sf-qb-rule-fields',
    RULE_FILTER: 'sf-qb-rule-filter',
    RULE_OPERATOR: 'sf-qb-rule-operator',
    RULE_VALUE: 'sf-qb-rule-value',
    RULE_DELETE: 'sf-qb-rule-delete',
    FIELD: 'sf-querybuilder-field',
    OPERATOR: 'sf-querybuilder-operator',
    VALUE: 'sf-querybuilder-value',
    VALUE_TEMPLATE: 'sf-qb-value-template',
    VALUE_ARRAY: 'sf-qb-value-array',
    VALUE_BETWEEN: 'sf-qb-value-between',
    VALUE_BETWEEN_NO_SEPARATOR: 'sf-qb-value-between--no-separator',
    VALUE_BETWEEN_NUMERIC: 'sf-qb-value-between-numeric',
    VALUE_BETWEEN_DATE: 'sf-qb-value-between-date',
    VALUE_DATE: 'sf-qb-value-date',
    VALUE_DATETIME: 'sf-qb-value-datetime',
    VALUE_BOOLEAN: 'sf-qb-boolean',
    CONDITION_SEGMENT: 'sf-qb-condition-segment',
    AND: 'sf-and',
    OR: 'sf-or',
    DISABLED: 'sf-disabled',
    ADD_DROPDOWN: 'sf-qb-add-dropdown',
    ACTION_BTN: 'sf-qb-action',
    CLONE_BTN: 'sf-qb-clone',
    LOCK_BTN: 'sf-qb-lock',
    LOCKED: 'sf-locked',
    READONLY: 'sf-readonly',
    INVALID: 'sf-invalid',
    DRAG_HANDLE: 'sf-qb-drag-handle',
    DRAGGED: 'sf-qb-dragged',
    DRAG_HELPER: 'sf-qb-drag-helper',
    DROP_BEFORE: 'sf-qb-drop-before',
    DROP_AFTER: 'sf-qb-drop-after',
    DROP_INSIDE: 'sf-qb-drop-inside',
    DROP_DISABLED: 'sf-qb-drop-disabled',
    SUMMARY_ACTIVE: 'sf-qb-summary-active',
    SUMMARY_VIEW: 'sf-qb-summary-view',
    SUMMARY_CONTENT: 'sf-qb-summary-content',
    SUMMARY_EDIT_BTN: 'sf-qb-summary-edit-btn',
    CODE_VIEW: 'sf-qb-code-view',
    ERROR: 'sf-qb-error'
};

export const defaultOperators: OperatorsByType = {
    string: [
        { text: 'Starts With', value: 'startsWith' },
        { text: 'Does Not Start With', value: 'notStartsWith' },
        { text: 'Ends With', value: 'endsWith' },
        { text: 'Does Not End With', value: 'notEndsWith' },
        { text: 'Contains', value: 'contains' },
        { text: 'Does Not Contain', value: 'notContains' },
        { text: 'Equal', value: 'equal' },
        { text: 'Not Equal', value: 'notEqual' },
        { text: 'In', value: 'in' },
        { text: 'Not In', value: 'notIn' },
        { text: 'Is Empty', value: 'isempty' },
        { text: 'Is Not Empty', value: 'isnotempty' },
        { text: 'Is Null', value: 'isnull' },
        { text: 'Is Not Null', value: 'isnotnull' }
    ],
    number: [
        { text: 'Equal', value: 'equal' },
        { text: 'Greater Than or Equal', value: 'greaterThanOrEqual' },
        { text: 'Greater Than', value: 'greaterThan' },
        { text: 'Between', value: 'between' },
        { text: 'Less Than', value: 'lessThan' },
        { text: 'Not Between', value: 'notBetween' },
        { text: 'Less Than or Equal', value: 'lessThanOrEqual' },
        { text: 'Not Equal', value: 'notEqual' },
        { text: 'In', value: 'in' },
        { text: 'Not In', value: 'notIn' },
        { text: 'Is Null', value: 'isnull' },
        { text: 'Is Not Null', value: 'isnotnull' }
    ],
    date: [
        { text: 'Equal', value: 'equal' },
        { text: 'Greater Than', value: 'greaterThan' },
        { text: 'Greater Than or Equal', value: 'greaterThanOrEqual' },
        { text: 'Less Than', value: 'lessThan' },
        { text: 'Less Than or Equal', value: 'lessThanOrEqual' },
        { text: 'Not Equal', value: 'notEqual' },
        { text: 'Between', value: 'between' },
        { text: 'Not Between', value: 'notBetween' }
    ],
    datetime: [
        { text: 'Equal', value: 'equal' },
        { text: 'Greater Than', value: 'greaterThan' },
        { text: 'Greater Than or Equal', value: 'greaterThanOrEqual' },
        { text: 'Less Than', value: 'lessThan' },
        { text: 'Less Than or Equal', value: 'lessThanOrEqual' },
        { text: 'Not Equal', value: 'notEqual' },
        { text: 'Between', value: 'between' },
        { text: 'Not Between', value: 'notBetween' }
    ],
    boolean: [
        { text: 'Is', value: 'equal' },
        { text: 'Is Not', value: 'notEqual' }
    ],
    object: [
        { text: 'Equal', value: 'equal' },
        { text: 'Not Equal', value: 'notEqual' }
    ]
};

export const NO_VALUE_OPERATORS: readonly string[] = ['isnull', 'isnotnull', 'isempty', 'isnotempty'];


export const IN_FAMILY_OPERATORS: readonly string[] = ['in', 'notin', 'notIn'];

export const BETWEEN_FAMILY_OPERATORS: readonly string[] = ['between', 'notbetween', 'notBetween'];

export const MAX_GROUP_COUNT_DEFAULT: number = 5;

export const ROOT_GROUP_PLACEHOLDER: string = 'root-group';

export const DEFAULT_SHOW_BUTTONS: ShowButton = {
    cloneGroup: false,
    cloneRule: false,
    ruleDelete: true,
    groupInsert: true,
    groupDelete: true,
    lockGroup: false,
    lockRule: false
};

export const ROOT_ID: string = ROOT_GROUP_PLACEHOLDER;
