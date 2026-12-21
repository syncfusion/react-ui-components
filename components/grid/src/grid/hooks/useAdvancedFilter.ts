import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
    Column,
    IQueryBuilderComponent,
    RuleGroup,
    RuleModel
} from '@syncfusion/react-querybuilder';
import type { ColumnProps } from '../types/column.interfaces';
import type {
    AdvancedFilterDialogInstance,
    AdvancedFilterOpenEventArgs,
    AdvancedFilterCloseEventArgs,
    FilterBeforeApplyEventArgs,
    FilterAfterApplyEventArgs,
    FilterBeforeResetEventArgs,
    FilterAfterResetEventArgs,
    UseAdvancedFilterResult,
    UseAdvancedFilterArgs,
    AdvancedFilterModuleType
} from '../types/advanced-filter.interfaces';
import {
    buildFieldCatalogue,
    isRuleGroup,
    translateRuleToPredicate
} from '../utils/inlineAdvancedFilterUtils';
import { Predicate } from '@syncfusion/react-data';
import { AdvancedFilterDialog } from '../views/AdvancedFilterDialog';
import { ToolbarModule } from './useToolbar';

/**
 * Creates a detached snapshot of a Query Builder rule tree.
 *
 * @param {RuleGroup | null} rule - Rule tree to clone.
 * @returns {RuleGroup | null} Detached rule tree, or null.
 * @private
 */
const cloneRuleGroup: (rule: RuleGroup | null) => RuleGroup | null =
    (rule: RuleGroup | null): RuleGroup | null => {
        if (!rule) {
            return null;
        }
        return {
            ...rule,
            rules: rule.rules.map((item: RuleModel | RuleGroup) => {
                if (isRuleGroup(item)) {
                    return cloneRuleGroup(item as RuleGroup) as RuleGroup;
                }
                return { ...(item as RuleModel) };
            })
        };
    };


/**
 * Hook implementing Advanced Filter state and lifecycle.
 *
 * @param {object} args - Hook arguments.
 * @param {GridProps} args.props - Current Grid props.
 * @returns {UseAdvancedFilterResult} Hook result with state, API, and helpers.
 * @private
 */
export const useAdvancedFilter: (args: UseAdvancedFilterArgs) => UseAdvancedFilterResult =
    ({ props, columns: preparedColumns }: UseAdvancedFilterArgs): UseAdvancedFilterResult => {
        const controlledCommittedRule: RuleGroup | null = useMemo(() =>
            cloneRuleGroup((props.advancedFilterRule as RuleGroup | null) || null), [props.advancedFilterRule]);
        const inlineEnabled: boolean = props.inlineFilterSettings?.enabled === true;
        const dialogEnabled: boolean = props.enableAdvancedFilter === true;
        const isEnabled: boolean = inlineEnabled || dialogEnabled;
        const showHiddenFields: boolean = props.advancedFilterShowHiddenFields === true;

        const [committedRule, setCommittedRule] = useState<RuleGroup | null>(controlledCommittedRule);
        const [draftRule, setDraftRule] = useState<RuleGroup | null>(cloneRuleGroup(committedRule));
        const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
        const [validationErrors, setValidationErrors] = useState<string[]>([]);
        const queryBuilderRef: React.RefObject<IQueryBuilderComponent | null> = useRef<IQueryBuilderComponent | null>(null);
        const invokingControlRef: React.RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);

        useEffect((): void => {
            setCommittedRule(cloneRuleGroup(controlledCommittedRule));
            setDraftRule(cloneRuleGroup(controlledCommittedRule));
        }, [controlledCommittedRule]);

        const restoreInvokingControlFocus: () => void = useCallback((): void => {
            const invokingControl: HTMLElement | null = invokingControlRef.current;
            invokingControlRef.current = null;
            if (!invokingControl?.isConnected) {
                return;
            }
            const restoreFocus: () => void = (): void => invokingControl.focus();
            if (typeof window.requestAnimationFrame === 'function') {
                window.requestAnimationFrame(restoreFocus);
            } else {
                window.setTimeout(restoreFocus, 0);
            }
        }, []);

        const columns: ColumnProps[] = preparedColumns && preparedColumns.length > 0
            ? preparedColumns
            : ((props.columns as ColumnProps[]) || []);

        const fieldCatalogue: Column[] = useMemo(() => {
            if (!isEnabled) { return []; }
            return buildFieldCatalogue(columns, showHiddenFields);
        }, [columns, showHiddenFields, isEnabled, isDialogOpen]);

        const advancedPredicate: Predicate | null = useMemo(() => {
            if (!isEnabled || !committedRule) { return null; }
            return translateRuleToPredicate(committedRule, columns);
        }, [committedRule, columns, isEnabled, isDialogOpen]);

        /**
         * Emit `onAdvancedFilterOpen` with the dialog instance.
         */
        const emitOpen: () => boolean = useCallback((): boolean => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: AdvancedFilterOpenEventArgs = {
                dialog: dialogInstance,
                queryBuilder: queryBuilderRef.current,
                cancel: false
            };
            props.onAdvancedFilterOpen?.(args);
            return args.cancel === true;
        }, [props]);

        /**
         * Emit `onAdvancedFilterClose`.
         */
        const emitClose: () => boolean = useCallback((): boolean => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: AdvancedFilterCloseEventArgs = {
                dialog: dialogInstance,
                queryBuilder: queryBuilderRef.current,
                cancel: false
            };
            props.onAdvancedFilterClose?.(args);
            return args.cancel === true;
        }, [props]);

        /**
         * Emit `onAdvancedFilterBeforeApply`.
         */
        const emitBeforeApply: (rule: RuleGroup) => boolean = useCallback((rule: RuleGroup): boolean => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: FilterBeforeApplyEventArgs = {
                rule,
                dialog: isDialogOpen ? dialogInstance : null,
                queryBuilder: queryBuilderRef.current,
                cancel: false
            };
            props.onAdvancedFilterBeforeApply?.(args);
            return args.cancel === true;
        }, [props, isDialogOpen]);

        /**
         * Emit `onAdvancedFilterAfterApply`. Returns true if the consumer wants the dialog to stay open.
         */
        const emitAfterApply: (rule: RuleGroup) => boolean = useCallback((rule: RuleGroup): boolean => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: FilterAfterApplyEventArgs = {
                rule,
                dialog: isDialogOpen ? dialogInstance : null,
                queryBuilder: queryBuilderRef.current,
                cancel: false
            };
            props.onAdvancedFilterAfterApply?.(args);
            return args.cancel === true;
        }, [props, isDialogOpen]);

        /**
         * Open the dialog. Fires `onAdvancedFilterOpen`.
         */
        const openDialog: () => void = useCallback((): void => {
            if (!dialogEnabled) { return; }
            if (!isDialogOpen && document.activeElement instanceof HTMLElement) {
                invokingControlRef.current = document.activeElement;
            }
            const cancelled: boolean = emitOpen();
            if (cancelled) { return; }
            setValidationErrors([]);
            setIsDialogOpen(true);
        }, [dialogEnabled, isDialogOpen, emitOpen]);

        /**
         * Close the dialog. Fires `onAdvancedFilterClose` (which may cancel).
         * Discards the draft on close.
         */
        const closeDialog: () => void = useCallback((): void => {
            const cancelled: boolean = emitClose();
            if (cancelled) { return; }
            setIsDialogOpen(false);
            setDraftRule(cloneRuleGroup(committedRule));
            setValidationErrors([]);
            restoreInvokingControlFocus();
        }, [emitClose, committedRule, restoreInvokingControlFocus]);

        /**
         * Validate a rule tree for completeness and Grid compatibility.
         * Returns an array of error messages (empty when valid).
         */
        const validateRule: (rule: RuleGroup | null) => string[] = useCallback((rule: RuleGroup | null): string[] => {
            const errors: string[] = [];
            if (!rule || !Array.isArray(rule.rules) || rule.rules.length === 0) {
                return errors;
            }
            const stack: Array<RuleGroup> = [rule];
            while (stack.length > 0) {
                const group: RuleGroup = stack.pop() as RuleGroup;
                for (const child of group.rules) {
                    if (isRuleGroup(child)) {
                        stack.push(child as RuleGroup);
                    } else {
                        const leaf: RuleModel = child as RuleModel;
                        if (!leaf.field) {
                            errors.push('Rule is missing a field.');
                        }
                        if (!leaf.operator) {
                            errors.push('Rule is missing an operator.');
                        }
                        const col: ColumnProps | undefined =
                            columns.find((c: ColumnProps) => c.field === leaf.field);
                        if (leaf.field && !col) {
                            errors.push(`Field "${leaf.field}" is not available in the current columns.`);
                        }
                    }
                }
            }
            return errors;
        }, [columns]);

        /**
         * Emit `onAdvancedFilterBeforeReset`. Returns true when the consumer cancels the reset.
         */
        const emitBeforeReset: () => boolean = useCallback((): boolean => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: FilterBeforeResetEventArgs = {
                rule: null,
                dialog: isDialogOpen ? dialogInstance : null,
                queryBuilder: queryBuilderRef.current,
                cancel: false
            };
            props.onAdvancedFilterBeforeReset?.(args);
            return args.cancel === true;
        }, [props, isDialogOpen]);

        /**
         * Emit `onAdvancedFilterAfterReset`.
         */
        const emitAfterReset: () => void = useCallback((): void => {
            const dialogInstance: AdvancedFilterDialogInstance = {
                show: (): void => setIsDialogOpen(true),
                hide: (): void => setIsDialogOpen(false)
            };
            const args: FilterAfterResetEventArgs = {
                rule: null,
                dialog: isDialogOpen ? dialogInstance : null,
                queryBuilder: queryBuilderRef.current
            };
            props.onAdvancedFilterAfterReset?.(args);
        }, [props, isDialogOpen]);

        /**
         * Apply a rule. Validates, fires `onAdvancedFilterBeforeApply`/`onAdvancedFilterAfterApply`, updates the
         * committed rule, and lets the memoized Grid query refresh Grid data.
         * With `emitBeforeFirst`, `onAdvancedFilterBeforeApply` precedes validation (inline UI Apply order).
         */
        const applyRule: (rule: RuleGroup, emitBeforeFirst?: boolean) => boolean =
            useCallback((rule: RuleGroup, emitBeforeFirst: boolean = false): boolean => {
                if (!isEnabled) { return false; }
                if (emitBeforeFirst && emitBeforeApply(rule)) { return false; }
                const errors: string[] = validateRule(rule);
                if (errors.length > 0) {
                    setValidationErrors(errors);
                    return false;
                }
                if (!emitBeforeFirst && emitBeforeApply(rule)) { return false; }
                const committedSnapshot: RuleGroup | null = cloneRuleGroup(rule);
                setCommittedRule(committedSnapshot);
                setDraftRule(cloneRuleGroup(committedSnapshot));
                const keepOpen: boolean = emitAfterApply(rule);
                setValidationErrors([]);
                if (!keepOpen) {
                    const closeCancelled: boolean = isDialogOpen && emitClose();
                    if (!closeCancelled) {
                        setIsDialogOpen(false);
                        setDraftRule(cloneRuleGroup(committedSnapshot));
                        restoreInvokingControlFocus();
                    }
                }
                return true;
            }, [
                isEnabled, isDialogOpen, validateRule, emitBeforeApply, emitAfterApply, emitClose, restoreInvokingControlFocus
            ]);

        /**
         * Remove the committed rule. Fires only `onAdvancedFilterBeforeReset`/`onAdvancedFilterAfterReset`.
         * Ordinary column filters are untouched because only the advanced rule state changes.
         */
        const resetRule: () => boolean = useCallback((): boolean => {
            if (!isEnabled) { return false; }
            if (emitBeforeReset()) { return false; }
            setCommittedRule(null);
            setDraftRule(null);
            setValidationErrors([]);
            emitAfterReset();
            setIsDialogOpen(false);
            restoreInvokingControlFocus();
            return true;
        }, [isEnabled, emitBeforeReset, emitAfterReset, restoreInvokingControlFocus]);

        /**
         * Return a snapshot of the current rule.
         * If the dialog is open, returns the draft; otherwise the committed rule.
         */
        const getRule: () => RuleGroup | null = useCallback((): RuleGroup | null => {
            return cloneRuleGroup(isDialogOpen ? draftRule : committedRule);
        }, [isDialogOpen, draftRule, committedRule]);

        /**
         * Set the draft rule without filtering Grid data.
         * The dialog displays the updated rule when opened.
         */
        const setRule: (rule: RuleGroup | null) => void = useCallback((rule: RuleGroup | null): void => {
            setDraftRule(cloneRuleGroup(rule));
        }, []);

        /**
         * Attach the Query Builder component instance so events can provide it.
         */
        const attachQueryBuilder: (qb: IQueryBuilderComponent | null) => void = useCallback((qb: IQueryBuilderComponent | null): void => {
            queryBuilderRef.current = qb;
        }, []);

        const dialogInstance: AdvancedFilterDialogInstance = useMemo(() => ({
            show: openDialog,
            hide: closeDialog
        }), [openDialog, closeDialog]);

        return {
            advancedFilterRule: committedRule,
            advancedFilterDraft: isDialogOpen ? draftRule : committedRule,
            isDialogOpen,
            validationErrors,
            fieldCatalogue,
            advancedPredicate,
            api: {
                openDialog,
                closeDialog,
                applyRule,
                resetRule,
                getRule,
                setRule,
                attachQueryBuilder
            },
            dialogInstance
        };
    };

export const AdvancedFilterModule: AdvancedFilterModuleType = {
    Dialog: AdvancedFilterDialog,
    useAdvancedFilter,
    ToolbarModule
};
