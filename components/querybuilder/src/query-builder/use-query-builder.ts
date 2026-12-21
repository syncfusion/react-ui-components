import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useStableId } from '@syncfusion/react-base';
import type { QueryBuilderHookReturn, NamedParameterSQL, ParameterizedSQL, RuleGroup } from './types';
import { Column, FieldOption, FieldType, GroupCondition, OperatorModel, OperatorsByType,
    RuleItem, RuleModel, RuleModelValue, UseQueryBuilderProps,
    DragEventArgs, DropEventArgs, SummaryViewState } from './types';
import { flattenColumns, findColumnByField, findFieldOption } from './utils/columns';
import { findGroupInTree, findRuleById, isRuleGroup } from './utils/rule-tree';
import { CSS_CLASSES, defaultOperators, MAX_GROUP_COUNT_DEFAULT, ROOT_GROUP_PLACEHOLDER } from './constants';
import { mergeOperators, getOperatorsForColumn } from './utils/operators';
import { useControlledState } from './hooks/use-controlled-state';
import { addGroupToParent, addRuleToGroup, cloneGroupById, cloneRuleById,
    countGroups, deleteGroupById, deleteRuleById, getNextGroupId, lockGroupById, lockRuleById,
    canDrop as canDropHelper, moveGroupById, moveRuleById,
    normalizeRuleIds, normalizeValueForOperator, updateGroup as updateGroupHelper,
    updateRule as updateRuleHelper, updateRuleField as updateRuleFieldHelper,
    updateRuleOperator as updateRuleOperatorHelper, updateRuleValue as updateRuleValueHelper,
    updateItemConnector } from './utils/rule-tree';
import { resolveDataSource, inferColumnsFromDataSource } from './utils/data-source';
import { validateRuleTree, getValidRules as getValidRulesHelper } from './utils/validation';
import { toSQL, toParameterizedSQL as toParameterizedSQLHelper, toNamedParameterSQL as toNamedParameterSQLHelper,
    fromSql as fromSqlHelper, fromParameterizedSQL as fromParameterizedSQLHelper,
    fromNamedParameterSQL as fromNamedParameterSQLHelper } from './utils/sql';
import { toMongo as toMongoHelper, fromMongo as fromMongoHelper } from './utils/mongo';
import type { DragCallbacks, DragPayload, DropMarker, DropTarget, ValidationResult } from './internal-types';
import { useQueryDragDrop } from './hooks/use-query-drag-drop';

const SEED_RULE_ID: string = 'rule-seed';

const INTERNAL_SEED: RuleGroup = {
    id: ROOT_GROUP_PLACEHOLDER,
    condition: 'and',
    rules: [{
        id: SEED_RULE_ID,
        field: '',
        operator: '',
        value: null
    }]
};

const queryBuilderDropMarkers: WeakMap<QueryBuilderHookReturn, DropMarker | null> =
    new WeakMap<QueryBuilderHookReturn, DropMarker | null>();
const queryBuilderDropMarkerSetters: WeakMap<QueryBuilderHookReturn, (marker: DropMarker | null) => void> =
    new WeakMap<QueryBuilderHookReturn, (marker: DropMarker | null) => void>();

const queryBuilderDraggedIds: WeakMap<QueryBuilderHookReturn, string | null> =
    new WeakMap<QueryBuilderHookReturn, string | null>();

const queryBuilderConnectorChangers: WeakMap<QueryBuilderHookReturn, (itemId: string, condition: GroupCondition) => void> =
    new WeakMap<QueryBuilderHookReturn, (itemId: string, condition: GroupCondition) => void>();

export const getQueryBuilderDraggedId: (queryBuilder: QueryBuilderHookReturn) => string | null | undefined =
    (queryBuilder: QueryBuilderHookReturn): string | null | undefined => queryBuilderDraggedIds.get(queryBuilder);

export const getQueryBuilderDropMarker: (queryBuilder: QueryBuilderHookReturn) => DropMarker | null | undefined =
    (queryBuilder: QueryBuilderHookReturn): DropMarker | null | undefined => queryBuilderDropMarkers.get(queryBuilder);

export const getQueryBuilderDropMarkerSetter: (queryBuilder: QueryBuilderHookReturn) => ((marker: DropMarker | null) => void) | undefined =
    (queryBuilder: QueryBuilderHookReturn): ((marker: DropMarker | null) => void) | undefined =>
        queryBuilderDropMarkerSetters.get(queryBuilder);

export const getQueryBuilderConnectorChanger: (queryBuilder: QueryBuilderHookReturn)
=> ((itemId: string, condition: GroupCondition) => void) | undefined =
    (queryBuilder: QueryBuilderHookReturn): ((itemId: string, condition: GroupCondition) => void) | undefined =>
        queryBuilderConnectorChangers.get(queryBuilder);

const normalizeConnectors: (tree: RuleGroup) => RuleGroup = (tree: RuleGroup): RuleGroup => {
    const visit: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => {
        const sourceRules: RuleItem[] = Array.isArray(group.rules) ? group.rules : [];
        const rules: RuleItem[] = sourceRules.map((item: RuleItem): RuleItem => (
            isRuleGroup(item) ? visit(item) : item
        ));
        return {
            ...group,
            rules: rules.map((item: RuleItem, index: number): RuleItem => {
                if (index === rules.length - 1) {
                    const lastItem: RuleItem = { ...item };
                    delete lastItem.connector;
                    return lastItem;
                }
                const connector: GroupCondition = item.connector === 'and' || item.connector === 'or'
                    ? item.connector
                    : group.condition;
                return { ...item, connector };
            })
        };
    };
    return visit(tree);
};

/**
 * Specifies the headless hook for building a query builder.
 * It returns the current rule tree, resolved fields, actions, and prop objects
 * needed to wire a custom UI. When `draggable` is enabled, rules and nested
 * groups carrying `data-rule-id` and `data-group-id` are handled automatically.
 *
 * ```tsx
 * import { useState } from 'react';
 * import { useQueryBuilder } from '@syncfusion/react-querybuilder';
 *
 * export function CustomQueryBuilder() {
 *     const [rule, setRule] = useState({ condition: 'and', rules: [] });
 *     const queryBuilder = useQueryBuilder({
 *         columns: [
 *             { field: 'Status', label: 'Status', type: 'string' },
 *             { field: 'Age', label: 'Age', type: 'number' }
 *         ],
 *         rule,
 *         onChange: setRule
 *     });
 *
 *     return (
 *         <div {...queryBuilder.rootProps}>
 *             {JSON.stringify(queryBuilder.rule)}
 *         </div>
 *     );
 * }
 * ```
 *
 * @param {UseQueryBuilderProps} props - Configuration for the query builder.
 * @returns {QueryBuilderHookReturn} The rule state, actions, and root props for a custom UI.
 */
export const useQueryBuilder: (props: UseQueryBuilderProps)
=> QueryBuilderHookReturn = (props: UseQueryBuilderProps): QueryBuilderHookReturn => {
    const {
        rule: controlledRule,
        defaultRule,
        columns,
        dataSource,
        onChange,
        operators,
        maxGroupCount = MAX_GROUP_COUNT_DEFAULT,
        readonly = false,
        autoSelectField = false,
        autoSelectOperator = true,
        addRuleToNewGroups = true,
        draggable = false,
        onDragStart,
        onDragStop,
        rootRef,
        displayMode = 'Horizontal',
        allowValidation = false,
        summaryView = false,
        separatorConnector = false
    } = props;

    const queryBuilderId: string = useStableId('qb');
    const idCounterRef: { current: number } = useRef<number>(0);
    const idFactory: (prefix: string) => string = useCallback((prefix: string): string => {
        idCounterRef.current += 1;
        return `${prefix}${queryBuilderId}-${idCounterRef.current.toString(36)}`;
    }, [queryBuilderId]);

    const normalizedDefaultRule: RuleGroup | undefined = useMemo(
        (): RuleGroup | undefined => defaultRule
            ? normalizeConnectorsIfEnabled(normalizeRuleIds(defaultRule, idFactory), separatorConnector)
            : undefined,
        [defaultRule, idFactory, separatorConnector]
    );
    const normalizedControlledRule: RuleGroup | undefined = useMemo(
        (): RuleGroup | undefined => controlledRule
            ? normalizeConnectorsIfEnabled(normalizeRuleIds(controlledRule, idFactory), separatorConnector)
            : undefined,
        [controlledRule, idFactory, separatorConnector]
    );

    const controlledState: ReturnType<typeof useControlledState<RuleGroup>> = useControlledState<RuleGroup>({
        value: normalizedControlledRule,
        defaultValue: normalizedDefaultRule,
        onChange
    });
    const rule: RuleGroup = controlledState.value ?? INTERNAL_SEED;
    const setRule: (next: RuleGroup) => void = controlledState.set;
    const ruleRef: { current: RuleGroup } = useRef<RuleGroup>(rule);
    ruleRef.current = rule;

    const readonlyRef: { current: boolean } = useRef<boolean>(readonly);
    readonlyRef.current = readonly;
    const dragCallbacksRef: { current: { onDragStart?: (args: DragEventArgs) => void;
        onDragStop?: (args: DropEventArgs) => void } } =
    useRef({ onDragStart, onDragStop });
    dragCallbacksRef.current = { onDragStart, onDragStop };
    const rootElementRef: { current: HTMLDivElement | null } = useRef<HTMLDivElement | null>(null);
    const setRootElement: (element: HTMLDivElement | null) => void = useCallback((element: HTMLDivElement | null): void => {
        rootElementRef.current = element;
        if (rootRef) {
            rootRef.current = element;
        }
    }, [rootRef]);
    const [dropMarker, setDropMarker] = useState<DropMarker | null>(null);

    const [summaryViewActive, setSummaryViewActive] = useState<boolean>(summaryView);

    useEffect(() => {
        setSummaryViewActive(summaryView);
    }, [summaryView]);
    const maxGroupCountRef: { current: number } = useRef<number>(maxGroupCount);
    maxGroupCountRef.current = maxGroupCount;
    const resolvedColumns: Column[] = useMemo<Column[]>((): Column[] => {
        if (Array.isArray(columns) && columns.length > 0) {
            return columns;
        }
        const rows: object[] | undefined = resolveDataSource(dataSource);
        if (rows && rows.length > 0) {
            return inferColumnsFromDataSource(rows);
        }
        return [];
    }, [columns, dataSource]);

    const flatFields: FieldOption[] = useMemo<FieldOption[]>((): FieldOption[] => {
        return flattenColumns(resolvedColumns, '', '.');
    }, [resolvedColumns]);

    const resolvedOperators: OperatorsByType = useMemo(() => mergeOperators(defaultOperators, operators), [operators]);

    const emit: (next: RuleGroup) => void = useCallback((next: RuleGroup): void => {
        if (readonlyRef.current) {
            return;
        }
        setRule(normalizeConnectorsIfEnabled(next, separatorConnector));
    }, [setRule, separatorConnector]);

    const setFromParsed: (parsed: RuleGroup) => void = useCallback(
        (parsed: RuleGroup): void => {
            emit(normalizeRuleIds(parsed, idFactory));
        },
        [emit, idFactory]
    );

    const addRule: QueryBuilderHookReturn['addRule'] = useCallback((groupId: string, newRule?: RuleModel): void => {
        const group: RuleGroup | null = findGroupInTree(ruleRef.current, groupId);
        if (!group) { return; }
        let next: RuleGroup = addRuleToGroup(ruleRef.current, groupId, newRule, idFactory);
        if (!newRule?.field && autoSelectField && flatFields.length > 0) {
            let lastItemId: string | undefined;
            const items: RuleItem[] = Array.isArray(next.rules) ? next.rules : [];
            for (let i: number = items.length - 1; i >= 0; i--) {
                const r: RuleItem = items[i as number];
                if (!('rules' in r)) { lastItemId = r.id; break; }
            }
            if (lastItemId) {
                next = updateRuleFieldHelper(next, lastItemId, flatFields[0].field);
            }
        }
        emit(next);
    }, [autoSelectField, flatFields, emit, idFactory]);

    const deleteRule: QueryBuilderHookReturn['deleteRule'] = useCallback((ruleId: string): void => {
        emit(deleteRuleById(ruleRef.current, ruleId));
    }, [emit]);

    const cloneRule: QueryBuilderHookReturn['cloneRule'] = useCallback((ruleId: string): void => {
        emit(cloneRuleById(ruleRef.current, ruleId, idFactory));
    }, [emit, idFactory]);

    const lockRule: QueryBuilderHookReturn['lockRule'] = useCallback((ruleId: string, locked?: boolean): void => {
        emit(lockRuleById(ruleRef.current, ruleId, locked));
    }, [emit]);

    const addGroup: QueryBuilderHookReturn['addGroup'] = useCallback((parentGroupId: string, group?: RuleGroup): void => {
        if (countGroups(ruleRef.current) >= maxGroupCountRef.current + 1) {
            return;
        }
        const newGroupId: string = group?.id ?? getNextGroupId(ruleRef.current);
        let next: RuleGroup = addGroupToParent(ruleRef.current, parentGroupId, { ...group, id: newGroupId }, idFactory);
        const callerSuppliedRules: boolean = group?.rules !== undefined && group.rules.length > 0;
        if (addRuleToNewGroups && !callerSuppliedRules) {
            const seeded: RuleGroup = addRuleToGroup(next, newGroupId, {}, idFactory);
            if (autoSelectField && flatFields.length > 0) {
                const insertedGroup: RuleGroup | null = findGroupInTree(seeded, newGroupId);
                const items: RuleItem[] = insertedGroup ? (Array.isArray(insertedGroup.rules) ? insertedGroup.rules : []) : [];
                const lastRule: RuleItem | null = items.length > 0 ? items[items.length - 1] : null;
                if (lastRule && !isRuleGroup(lastRule) && lastRule.id) {
                    next = updateRuleFieldHelper(seeded, lastRule.id, flatFields[0].field);
                } else {
                    next = seeded;
                }
            } else {
                next = seeded;
            }
        }
        emit(next);
    }, [emit, addRuleToNewGroups, autoSelectField, flatFields, idFactory]);

    const deleteGroup: QueryBuilderHookReturn['deleteGroup'] = useCallback((groupId: string): void => {
        emit(deleteGroupById(ruleRef.current, groupId));
    }, [emit]);

    const cloneGroup: QueryBuilderHookReturn['cloneGroup'] = useCallback((groupId: string): void => {
        if (countGroups(ruleRef.current) >= maxGroupCountRef.current + 1) {
            return;
        }
        emit(cloneGroupById(ruleRef.current, groupId, idFactory));
    }, [emit, idFactory]);

    const lockGroup: QueryBuilderHookReturn['lockGroup'] = useCallback((groupId: string, locked?: boolean): void => {
        emit(lockGroupById(ruleRef.current, groupId, locked));
    }, [emit]);

    const changeCondition: QueryBuilderHookReturn['changeCondition'] = useCallback((groupId: string, condition: GroupCondition): void => {
        emit(updateGroupHelper(ruleRef.current, groupId, { condition }));
    }, [emit]);

    const changeNot: QueryBuilderHookReturn['changeNot'] = useCallback((groupId: string, not: boolean): void => {
        emit(updateGroupHelper(ruleRef.current, groupId, { not }));
    }, [emit]);

    const changeField: QueryBuilderHookReturn['changeField'] = useCallback((ruleId: string, field: string): void => {
        const current: RuleGroup = ruleRef.current;
        const existing: RuleModel | null = findRuleById(current, ruleId);
        const option: FieldOption | undefined = findFieldOption(flatFields, field);
        const column: Column | undefined = findColumnByField(resolvedColumns, field);
        let operator: string = existing?.operator ?? '';
        if (autoSelectOperator && column && option) {
            const ops: OperatorModel[] = getOperatorsForColumn(column, resolvedOperators);
            const stillValid: boolean = ops.some((op: OperatorModel) => op.value === operator);
            if (!stillValid) {
                operator = ops[0]?.value ?? '';
            }
        }
        const next: RuleGroup = updateRuleFieldHelper(current, ruleId, field);
        const fieldType: FieldType = option?.type ?? column?.type ?? 'string';
        const initialValue: RuleModelValue = fieldType === 'boolean'
            ? (column?.values?.[0] ?? true)
            : null;
        const withMetadata: RuleGroup = updateRuleHelper(next, ruleId, {
            label: option?.label ?? column?.label ?? '',
            type: fieldType,
            value: initialValue
        });
        const after: RuleGroup = updateRuleOperatorHelper(withMetadata, ruleId, operator);
        emit(after);
    }, [resolvedColumns, flatFields, resolvedOperators, autoSelectOperator, emit]);

    const changeOperator: QueryBuilderHookReturn['changeOperator'] = useCallback((ruleId: string, operator: string): void => {
        emit(updateRuleOperatorHelper(ruleRef.current, ruleId, operator));
    }, [emit]);

    const changeValue: QueryBuilderHookReturn['changeValue'] = useCallback((ruleId: string, value: RuleModelValue): void => {
        const current: RuleGroup = ruleRef.current;
        const target: RuleModel | null = findRuleById(current, ruleId);
        const nextValue: RuleModelValue = target ? normalizeValueForOperator(value, target.operator) : value;
        emit(updateRuleValueHelper(current, ruleId, nextValue));
    }, [emit]);

    const changeConnector: (itemId: string, condition: GroupCondition)
    => void = useCallback((itemId: string, condition: GroupCondition): void => {
        emit(updateItemConnector(ruleRef.current, itemId, condition));
    }, [emit]);
    const handleConnectorClick: (event: ReactMouseEvent<HTMLDivElement>) => void = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>): void => {
            if (!separatorConnector || readonlyRef.current || !rootElementRef.current) { return; }
            const target: Element | null = event.target instanceof Element ? event.target : null;
            const control: HTMLElement | null = target?.closest<HTMLElement>(
                'button[data-connector-item][data-connector-value]'
            ) ?? null;
            if (!control || !rootElementRef.current.contains(control)) { return; }
            if (control.closest('[data-query-builder]') !== rootElementRef.current) { return; }
            const itemId: string | undefined = control.dataset.connectorItem;
            const value: string | undefined = control.dataset.connectorValue;
            if (!itemId || (value !== 'and' && value !== 'or')) { return; }
            const connectorState: { connector: GroupCondition; disabled: boolean } | null =
                findConnectorState(ruleRef.current, itemId);
            if (!connectorState || connectorState.disabled || connectorState.connector === value) { return; }
            changeConnector(itemId, value);
        },
        [changeConnector, separatorConnector]
    );

    const validateResult: ValidationResult = useMemo(
        () => validateRuleTree(rule, resolvedColumns),
        [rule, resolvedColumns]
    );
    const validate: QueryBuilderHookReturn['validateRuleTree'] = useCallback(
        () => validateRuleTree(ruleRef.current, resolvedColumns),
        [resolvedColumns]
    );
    const toSql: QueryBuilderHookReturn['toSql'] = useCallback(
        (tree?: RuleGroup, allowEscape?: boolean, sqlLocale?: boolean): string => (
            toSQL(tree ?? ruleRef.current, resolvedColumns, { allowEscape, sqlLocale })
        ),
        [resolvedColumns]
    );
    const toParameterizedSQL: QueryBuilderHookReturn['toParameterizedSQL'] = useCallback(
        (tree?: RuleGroup): ParameterizedSQL => toParameterizedSQLHelper(tree ?? ruleRef.current),
        []
    );
    const toNamedParameterSQL: QueryBuilderHookReturn['toNamedParameterSQL'] = useCallback(
        (tree?: RuleGroup): NamedParameterSQL => toNamedParameterSQLHelper(tree ?? ruleRef.current, resolvedColumns),
        [resolvedColumns]
    );
    const toMongo: QueryBuilderHookReturn['toMongo'] = useCallback(
        (tree?: RuleGroup): string => toMongoHelper(tree ?? ruleRef.current),
        []
    );

    const setRulesFromSql: QueryBuilderHookReturn['setRulesFromSql'] = useCallback(
        (sqlString: string): void => {
            setFromParsed(fromSqlHelper(sqlString));
        },
        [setFromParsed]
    );

    const setParameterizedSql: QueryBuilderHookReturn['setParameterizedSql'] = useCallback(
        (sqlQuery: ParameterizedSQL): void => {
            setFromParsed(fromParameterizedSQLHelper(sqlQuery.sql, sqlQuery.values));
        },
        [setFromParsed]
    );

    const setParameterizedNamedSql: QueryBuilderHookReturn['setParameterizedNamedSql'] = useCallback(
        (sqlQuery: NamedParameterSQL): void => {
            setFromParsed(fromNamedParameterSQLHelper(sqlQuery.sql, sqlQuery.values));
        },
        [setFromParsed]
    );

    const setMongoQuery: QueryBuilderHookReturn['setMongoQuery'] = useCallback(
        (mongoQuery: string | Record<string, unknown>): void => {
            setFromParsed(fromMongoHelper(mongoQuery));
        },
        [setFromParsed]
    );

    const getDataSource: QueryBuilderHookReturn['getDataSource'] = useCallback(
        () => resolveDataSource(dataSource),
        [dataSource]
    );
    const getValidRules: QueryBuilderHookReturn['getValidRules'] = useCallback(
        (tree?: RuleGroup): RuleGroup => getValidRulesHelper(tree ?? ruleRef.current, resolvedColumns),
        [resolvedColumns]
    );

    const moveItem: (payload: DragPayload, target: DropTarget) => boolean = useCallback(
        (payload: DragPayload, target: DropTarget): boolean => {
            const current: RuleGroup = ruleRef.current;
            if (!draggable || readonlyRef.current || !canDropHelper(current, payload, target)) { return false; }
            const updated: RuleGroup = payload.kind === 'rule'
                ? moveRuleById(current, payload.id, target)
                : moveGroupById(current, payload.id, target);
            if (updated === current) { return false; }
            emit(updated);
            return true;
        },
        [draggable, emit]
    );

    const rootProps: QueryBuilderHookReturn['rootProps'] = useMemo(() => ({
        'data-query-builder': 'true',
        'data-display-mode': displayMode,
        className: separatorConnector ? CSS_CLASSES.SEPARATE_CONNECTOR : undefined,
        'aria-invalid': allowValidation && !validateResult.valid ? 'true' : undefined,
        onClick: handleConnectorClick,
        ref: setRootElement
    }), [allowValidation, displayMode, handleConnectorClick, separatorConnector, setRootElement, validateResult.valid]);

    const summaryViewStateObj: SummaryViewState | undefined = useMemo(() => {
        if (!summaryView) { return undefined; }
        return {
            content: summaryViewActive ? toSql(rule) : '',
            toggle: () => setSummaryViewActive((active: boolean): boolean => !active)
        };
    }, [summaryView, summaryViewActive, rule, toSql]);

    const queryBuilder: QueryBuilderHookReturn = useMemo<QueryBuilderHookReturn>(() => ({
        rule,
        columns: resolvedColumns,
        dataSource,
        maxGroupCount,
        draggable: draggable && !readonly,
        summaryView: summaryViewStateObj,
        fields: flatFields,
        fieldOptions: flatFields,
        operators: resolvedOperators,
        addRule,
        deleteRule,
        cloneRule,
        lockRule,
        addGroup,
        deleteGroup,
        cloneGroup,
        lockGroup,
        changeCondition,
        changeNot,
        changeField,
        changeOperator,
        changeValue,
        validateRuleTree: validate,
        toSql,
        toParameterizedSQL,
        toNamedParameterSQL,
        toMongo,
        setRulesFromSql,
        setParameterizedSql,
        setParameterizedNamedSql,
        setMongoQuery,
        getDataSource,
        getValidRules,
        rootProps
    }), [
        rule, resolvedColumns, dataSource, maxGroupCount, draggable, readonly, summaryViewStateObj, flatFields, resolvedOperators,
        addRule, deleteRule, cloneRule, lockRule, addGroup, deleteGroup,
        cloneGroup, lockGroup, changeCondition, changeNot, changeField, changeOperator,
        changeValue, validate, toSql, toParameterizedSQL, toNamedParameterSQL, toMongo,
        setRulesFromSql, setParameterizedSql, setParameterizedNamedSql, setMongoQuery,
        getDataSource, getValidRules, rootProps
    ]);

    const dragCallbacks: DragCallbacks = useMemo(
        (): DragCallbacks => ({ onDragStart, onDragStop }),
        [onDragStart, onDragStop]
    );
    const { draggedId } = useQueryDragDrop({
        elementRef: rootElementRef,
        queryBuilder,
        enabled: Boolean(draggable && !readonly),
        dragCallbacks,
        moveItem,
        dropMarker,
        setDropMarker
    });
    queryBuilderDropMarkers.set(queryBuilder, dropMarker);
    queryBuilderDropMarkerSetters.set(queryBuilder, setDropMarker);
    queryBuilderDraggedIds.set(queryBuilder, draggedId);
    queryBuilderConnectorChangers.set(queryBuilder, changeConnector);
    return queryBuilder;
};

const normalizeConnectorsIfEnabled: (tree: RuleGroup, enabled: boolean) => RuleGroup = (
    tree: RuleGroup,
    enabled: boolean
): RuleGroup => enabled ? normalizeConnectors(tree) : tree;

const findConnectorState: (
    group: RuleGroup,
    itemId: string,
    parentLocked?: boolean
) => { connector: GroupCondition; disabled: boolean } | null = (
    group: RuleGroup,
    itemId: string,
    parentLocked: boolean = false
): { connector: GroupCondition; disabled: boolean } | null => {
    const groupLocked: boolean = parentLocked || Boolean(group.locked);
    for (const item of Array.isArray(group.rules) ? group.rules : []) {
        if (item.id === itemId) {
            return {
                connector: item.connector ?? group.condition,
                disabled: groupLocked || Boolean(item.locked)
            };
        }
        if (isRuleGroup(item)) {
            const nestedState: { connector: GroupCondition; disabled: boolean } | null =
                findConnectorState(item, itemId, groupLocked);
            if (nestedState) { return nestedState; }
        }
    }
    return null;
};
