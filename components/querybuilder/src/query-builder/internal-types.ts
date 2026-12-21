import type { HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import type { SelectHTMLAttributes } from 'react';
import type { Column, DragEventArgs, DropEventArgs, DropPosition, GroupCondition, QueryBuilderDataSource, QueryBuilderHookReturn, ShowButton } from './types';

/**
 * Specifies the props accepted by the internal rule-group renderer.
 *
 * @private
 */
export interface RuleGroupProps extends HTMLAttributes<HTMLDivElement> {
    /**
     * Specifies the stable identifier of the rendered group.
     */
    groupId: string;

    /**
     * Specifies whether the group is rendered as the implicit root.
     *
     * @default false
     */
    isRoot?: boolean;

    /**
     * Specifies whether the NOT toggle renders in the group header.
     *
     * @default false
     */
    enableNotCondition?: boolean;

    /**
     * Specifies whether an ancestor group prevents drag-and-drop edits.
     *
     * @default false
     */
    parentLocked?: boolean;

    /**
     * Specifies the per-action button visibility contract.
     *
     * @default -
     */
    showButtons?: ShowButton;

    /**
     * Specifies the optional composition children.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies whether to render separator connector rows below each rule and group.
     *
     * @default false
     */
    separatorConnector?: boolean;
}

/**
 * Specifies the props accepted by the internal rule renderer.
 *
 * @private
 */
export interface RuleProps extends HTMLAttributes<HTMLDivElement> {
    /**
     * Specifies the stable identifier of the rendered rule.
     */
    ruleId: string;

    /**
     * Specifies whether the containing group is locked.
     */
    groupLocked?: boolean;

    /**
     * Specifies the per-action button visibility contract.
     *
     * @default -
     */
    showButtons?: ShowButton;

    /**
     * Specifies the optional composition children.
     *
     * @default -
     */
    children?: ReactNode;
}

/**
 * Specifies the report returned by `validateRuleTree`.
 *
 * @private
 */
export interface ValidationResult {
    /**
     * Specifies whether every rule satisfied its constraints.
     */
    valid: boolean;

    /**
     * Specifies the first invalid rule's identifier, when present.
     *
     * @default -
     */
    firstInvalidRuleId?: string;

    /**
     * Specifies the collected validation messages.
     */
    errors: Array<{
        /**
         * Specifies the rule the validation message applies to.
         */
        ruleId: string;
        /**
         * Specifies the rendered human-readable message.
         */
        message: string;
        /**
         * Specifies the constraint category that failed.
         */
        type: 'required' | 'min' | 'max' | 'pattern' | 'type';
    }>;
}

/**
 * @private
 */
export type ValueInputProps = InputHTMLAttributes<HTMLInputElement> & {
    ruleId: string;
};

export interface IQueryBuilderContext {
    /**
     * Specifies the resolved hook return, or `null` outside the provider.
     *
     * @default -
     */
    queryBuilder: QueryBuilderHookReturn | null;
    /**
     * Specifies the original data source used to populate operator value options.
     */
    dataSource?: QueryBuilderDataSource;
    /**
     * Specifies the drag/drop event callbacks forwarded by child rules and groups.
     *
     * @default -
     */
    dragCallbacks?: DragCallbacks;
    /**
     * Specifies the current drop marker rendered by the query builder.
     *
     * @default -
     */
    dropMarker?: DropMarker | null;
    /**
     * Specifies the state setter used to update the current drop marker.
     *
     * @default -
     */
    setDropMarker?: (marker: DropMarker | null) => void;
    /**
     * Specifies the ID of the rule or group currently being dragged.
     *
     * @default -
     */
    draggedId?: string | null;
    /**
     * Specifies the callback to change a connector between rules.
     *
     * @default -
     */
    changeConnector?: (itemId: string, condition: GroupCondition) => void;
}

/**
 * Specifies the destination of a drag operation.
 *
 * @private
 */
export interface DropTarget {
    /**
     * Specifies the ID of the target item.
     *
     * @default -
     */
    targetId: string;

    /**
     * Specifies the ID of the group receiving the dragged item.
     *
     * @default -
     */
    groupId: string;

    /**
     * Specifies where the dragged item is inserted relative to the target.
     *
     * @default -
     */
    position: DropPosition;
}

export interface DropMarker {
    owner: string;
    id: string;
    position: DropPosition;
    target: DropTarget;
}

/**
 * Specifies the rule or group currently being dragged.
 *
 * @private
 */
export interface DragPayload {
    /**
     * Specifies the ID of the dragged rule or group.
     *
     * @default -
     */
    id: string;

    /**
     * Specifies whether the dragged item is a rule or a group.
     *
     * @default -
     */
    kind: 'rule' | 'group';
}

/**
 * @private
 */
export type DragCallbacks = {
    onDragStart?: (args: DragEventArgs) => void;
    onDragStop?: (args: DropEventArgs) => void;
};

export interface SelectorItem {
    text: string;
    value: string;
}

export interface SelectorProps extends SelectHTMLAttributes<HTMLSelectElement> {
    ruleId: string;
}

/**
 * @private
 */
export type QueryBuilderContextValue = {
    queryBuilder: QueryBuilderHookReturn;
    dataSource?: QueryBuilderDataSource;
    dragCallbacks: DragCallbacks;
    dropMarker?: DropMarker | null;
    setDropMarker?: (marker: DropMarker | null) => void;
    draggedId?: string | null;
    changeConnector?: (itemId: string, condition: GroupCondition) => void;
};

/**
 * @private
 */
export interface SqlRules {
    columns: Column[];
    allowEscape?: boolean;
    sqlLocale?: boolean;
}

/**
 * @private
 */
export type SqlToken = { type: 'lparen' | 'rparen' | 'and' | 'or' | 'not' | 'word' | 'string' | 'number'; value: string; raw: string };
