import { forwardRef, ForwardRefExoticComponent, memo, ReactNode, Ref, RefAttributes, useImperativeHandle,
    useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryBuilder } from './use-query-builder';
import { QueryBuilderContext, ValidationProvider } from './context/query-builder-context';
import RuleGroup from './components/rule-group';
import { SummaryView } from './components/summary-view';
import { CSS_CLASSES, DEFAULT_SHOW_BUTTONS, ROOT_ID } from './constants';
import { resolveShowButtons } from './utils/show-buttons';
import { IQueryBuilder, QueryBuilderHandle, QueryBuilderHookReturn, QueryBuilderProps, RuleModel, SummaryViewState } from './types';
import { DropMarker, QueryBuilderContextValue, ValidationResult } from './internal-types';
import { DragDrop, useProviderContext } from '@syncfusion/react-base';
import { getQueryBuilderDraggedId, getQueryBuilderDropMarker, getQueryBuilderDropMarkerSetter, getQueryBuilderConnectorChanger } from './use-query-builder';
import { findColumnByField } from './utils/columns';
import { findRuleById } from './utils/rule-tree';

/**
 * Interface for QueryBuilder component instance.
 */
export interface IQueryBuilderComponent extends IQueryBuilder, QueryBuilderHandle {
    /**
     * Specifies the host element used by imperative APIs.
     */
    element?: HTMLElement | null;
}

/**
 * QueryBuilder is a React component for building structured queries through an interactive rule editor.
 * It supports field-based conditions and organizes them into nested groups with logical operators.
 *
 * ```tsx
 * import { useState } from "react";
 * import { QueryBuilder } from "@syncfusion/react-querybuilder";
 *
 * export default function App() {
 *     const [rule, setRule] = useState({
 *         condition: "and",
 *         rules: []
 *     });
 *
 *     return (
 *         <QueryBuilder
 *             columns={[
 *                 { field: "FirstName", label: "First Name", type: "string" },
 *                 { field: "Age", label: "Age", type: "number" }
 *             ]}
 *             rule={rule}
 *             onChange={setRule}
 *         />
 *     );
 * }
 * ```
 *
 */
export const QueryBuilder: ForwardRefExoticComponent<QueryBuilderProps & RefAttributes<IQueryBuilderComponent>> =
    memo(forwardRef<IQueryBuilderComponent, QueryBuilderProps>((props: QueryBuilderProps, ref: Ref<IQueryBuilderComponent>): ReactNode => {
        const {
            rule,
            defaultRule,
            columns,
            dataSource,
            onChange,
            operators,
            maxGroupCount,
            readonly,
            unstyled,
            displayMode,
            showButtons,
            allowValidation,
            enableNotCondition,
            addRuleToNewGroups,
            draggable = false,
            autoSelectField,
            autoSelectOperator = true,
            summaryView = false,
            separatorConnector = false,
            children,
            onDragStart,
            onDragStop,
            ...rest
        } = props;
        const { dir } = useProviderContext();

        const [summaryViewActive, setSummaryViewActive] = useState<boolean>(summaryView);
        const [validationRuleIds, setValidationRuleIds] = useState<ReadonlySet<string> | null>(null);
        const validatedRules: React.MutableRefObject<Map<string, string>> = useRef<Map<string, string>>(new Map());

        useEffect((): void => {
            setSummaryViewActive(summaryView);
        }, [summaryView]);

        const queryBuilder: QueryBuilderHookReturn = useQueryBuilder({
            rule, defaultRule, columns, dataSource, onChange, operators, maxGroupCount, readonly,
            autoSelectField, autoSelectOperator, addRuleToNewGroups,
            displayMode, allowValidation, draggable, onDragStart, onDragStop, summaryView, separatorConnector
        });

        const trees: ValidationResult = queryBuilder.validateRuleTree();
        const isTooltipError: (error: ValidationResult['errors'][number]) => boolean = (
            error: ValidationResult['errors'][number]
        ): boolean => {
            if (error.type !== 'required') {
                return false;
            }
            const invalidRule: RuleModel | null = findRuleById(queryBuilder.rule, error.ruleId);
            if (!invalidRule?.field || invalidRule.operator) {
                return true;
            }
            return findColumnByField(queryBuilder.columns, invalidRule.field)?.validation?.isRequired === true;
        };
        const missingControl: (ruleId: string) => string = (ruleId: string): string => {
            const current: RuleModel | null = findRuleById(queryBuilder.rule, ruleId);
            return `${Boolean(current?.field)}|${Boolean(current?.operator)}`;
        };

        useEffect((): void => {
            if (!validationRuleIds) {
                return;
            }
            const stillInvalid: Set<string> = new Set(trees.errors.filter(isTooltipError).map(
                (error: ValidationResult['errors'][number]) => error.ruleId));
            const remaining: string[] = [];
            validationRuleIds.forEach((id: string): void => {
                if (stillInvalid.has(id) && missingControl(id) === validatedRules.current.get(id)) {
                    remaining.push(id);
                }
            });
            if (remaining.length !== validationRuleIds.size) {
                setValidationRuleIds(remaining.length ? new Set(remaining) : null);
            }
        }, [queryBuilder.rule]);

        const effectiveRootId: string = queryBuilder.rule.id ?? ROOT_ID;

        const validateRuleTree: QueryBuilderHookReturn['validateRuleTree'] = useCallback(
            (): ValidationResult => {
                const result: ValidationResult = queryBuilder.validateRuleTree();
                const eligible: string[] = result.errors.filter(isTooltipError)
                    .map((error: ValidationResult['errors'][number]) => error.ruleId);
                validatedRules.current = new Map(eligible.map((id: string): [string, string] => [id, missingControl(id)]));
                setValidationRuleIds(allowValidation ? new Set(eligible) : null);
                return result;
            },
            [allowValidation, queryBuilder.validateRuleTree, queryBuilder.rule, queryBuilder.columns]
        );

        const dropMarker: DropMarker | null = getQueryBuilderDropMarker(queryBuilder) ?? null;
        const setDropMarker: ((marker: DropMarker | null) => void) | undefined = getQueryBuilderDropMarkerSetter(queryBuilder);
        const draggedId: string | null = getQueryBuilderDraggedId(queryBuilder) ?? null;
        const changeConnector: QueryBuilderContextValue['changeConnector'] = getQueryBuilderConnectorChanger(queryBuilder);

        const wrappedSummaryView: SummaryViewState | undefined = useMemo(() => {
            if (!queryBuilder.summaryView) { return undefined; }
            return {
                content: queryBuilder.summaryView.content,
                toggle: () => {
                    queryBuilder.summaryView?.toggle();
                    setSummaryViewActive((prev: boolean) => !prev);
                }
            };
        }, [queryBuilder.summaryView]);

        const queryBuilderWithWrappedSummaryView: QueryBuilderHookReturn = useMemo(() => ({
            ...queryBuilder,
            validateRuleTree,
            summaryView: wrappedSummaryView
        }), [queryBuilder, validateRuleTree, wrappedSummaryView]);

        const ctxValue: QueryBuilderContextValue = useMemo(
            (): QueryBuilderContextValue => ({
                queryBuilder: queryBuilderWithWrappedSummaryView,
                dataSource,
                dragCallbacks: { onDragStart, onDragStop },
                dropMarker,
                setDropMarker,
                draggedId,
                changeConnector
            }),
            [
                queryBuilderWithWrappedSummaryView, dataSource, onDragStart, onDragStop, dropMarker, setDropMarker,
                draggedId, changeConnector
            ]
        );

        const shouldShowSummary: boolean = summaryView && summaryViewActive;

        const cls: string = useMemo((): string => [
            CSS_CLASSES.ROOT,
            dir === 'rtl' ? CSS_CLASSES.RTL : '',
            displayMode === 'Vertical' ? CSS_CLASSES.ROOT_VERTICAL : CSS_CLASSES.ROOT_HORIZONTAL,
            shouldShowSummary ? CSS_CLASSES.SUMMARY_ACTIVE : '',
            unstyled ? `${CSS_CLASSES.ROOT}--unstyled` : '',
            readonly ? CSS_CLASSES.READONLY : '',
            queryBuilder.rootProps.className ?? '',
            allowValidation && !trees.valid ? CSS_CLASSES.INVALID : '',
            rest.className ?? ''
        ].filter(Boolean).join(' '), [
            dir, displayMode, shouldShowSummary, unstyled, readonly, queryBuilder.rootProps.className,
            allowValidation, trees.valid, rest.className
        ]);

        useImperativeHandle(ref, (): IQueryBuilderComponent => ({
            ...queryBuilder,
            validateRuleTree,
            defaultRule, columns, dataSource, onChange, operators, maxGroupCount, readonly,
            unstyled, displayMode, showButtons, allowValidation,
            enableNotCondition, addRuleToNewGroups, draggable, onDragStart, onDragStop, autoSelectField, autoSelectOperator,
            summaryView, separatorConnector
        }), [
            defaultRule, columns, dataSource, onChange, operators, maxGroupCount, readonly,
            unstyled, displayMode, showButtons, allowValidation,
            enableNotCondition, addRuleToNewGroups, draggable, onDragStart, onDragStop, autoSelectField, autoSelectOperator,
            summaryView, separatorConnector, queryBuilder, validateRuleTree
        ]);

        return (
            <DragDrop>
                <ValidationProvider value={validationRuleIds}>
                    <QueryBuilderContext.Provider value={ctxValue}>
                        <div
                            {...rest}
                            {...queryBuilder.rootProps}
                            className={cls}
                        >
                            {shouldShowSummary && wrappedSummaryView ? (
                                <SummaryView
                                    content={wrappedSummaryView.content}
                                    onEdit={() => wrappedSummaryView.toggle()}
                                />
                            ) : children ? (
                                children
                            ) : (
                                <RuleGroup
                                    groupId={effectiveRootId}
                                    isRoot
                                    enableNotCondition={enableNotCondition ?? false}
                                    showButtons={resolveShowButtons(showButtons ?? DEFAULT_SHOW_BUTTONS)}
                                    separatorConnector={separatorConnector}
                                />
                            )}
                        </div>
                    </QueryBuilderContext.Provider>
                </ValidationProvider>
            </DragDrop>
        );
    }));

export default QueryBuilder;
