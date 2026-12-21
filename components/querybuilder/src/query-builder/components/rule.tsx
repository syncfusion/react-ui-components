import { NO_VALUE_OPERATORS } from '../constants';
import { memo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Color, Variant } from '@syncfusion/react-buttons';
import { CloseIcon, CopyIcon, GripVerticalIcon, LockIcon, UnlockIcon } from '@syncfusion/react-icons';
import { useQueryBuilderContext, useValidationRuleIds } from '../context/query-builder-context';
import { findColumnByField, renderRuleTemplate } from '../utils/columns';
import { findRuleById } from '../utils/rule-tree';
import { hasAnyRuleButton } from '../utils/show-buttons';
import { CSS_CLASSES, DEFAULT_SHOW_BUTTONS } from '../constants';
import FieldSelector from './field-selector';
import  OperatorSelector from './operator-selector';
import ValueInput from './value-input';
import { Column, FieldOption, RuleModel, RuleModelValue, ShowButton } from '../types';
import { IQueryBuilderContext, RuleProps } from '../internal-types';
import { getQueryBuilderL10n } from '../utils/localization';
import { IL10n, useProviderContext } from '@syncfusion/react-base';
import { Tooltip } from '@syncfusion/react-popups';

const Rule: (props: RuleProps) => ReactNode = (props: RuleProps): ReactNode => {
    const { ruleId, showButtons, groupLocked = false, children, ...rest } = props;
    const buttons: ShowButton = showButtons ?? DEFAULT_SHOW_BUTTONS;
    const ctx: IQueryBuilderContext | undefined = useQueryBuilderContext();
    const { locale } = useProviderContext();
    const invalidRuleIds: ReadonlySet<string> | null = useValidationRuleIds();
    const l10n: IL10n = useMemo<IL10n>(
        () => getQueryBuilderL10n(locale),
        [locale]
    );

    const queryBuilder: IQueryBuilderContext['queryBuilder'] = ctx?.queryBuilder ?? null;
    const elementRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const fieldControlRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const operatorControlRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const valueControlRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const [hasValidationTooltip, setHasValidationTooltip] = useState<boolean>(false);
    const draggable: boolean = Boolean(queryBuilder?.draggable);
    const isInvalid: boolean = Boolean(invalidRuleIds?.has(ruleId));

    useEffect((): void => {
        if (isInvalid) {
            setHasValidationTooltip(true);
        }
    }, [isInvalid]);

    const target: RuleModel | null = useMemo(
        (): RuleModel | null => queryBuilder ? findRuleById(queryBuilder.rule, ruleId) : null,
        [queryBuilder, queryBuilder?.rule, ruleId]
    );

    const column: Column | undefined = useMemo(
        (): Column | undefined => (queryBuilder && target ? findColumnByField(queryBuilder.columns, target.field) : undefined),
        [queryBuilder, queryBuilder?.columns, target]
    );

    const onDelete: () => void = useCallback((): void => {
        queryBuilder?.deleteRule(ruleId);
    }, [queryBuilder, ruleId]);

    const onClone: () => void = useCallback((): void => {
        queryBuilder?.cloneRule(ruleId);
    }, [queryBuilder, ruleId]);

    const onLock: () => void = useCallback((): void => {
        if (!queryBuilder || !target) { return; }
        queryBuilder.lockRule(ruleId, !target.locked);
    }, [queryBuilder, target, ruleId]);

    const onChangeField: (field: string) => void = useCallback(
        (field: string): void => { queryBuilder?.changeField(ruleId, field); },
        [queryBuilder, ruleId]
    );

    const onChangeOperator: (operator: string) => void = useCallback(
        (operator: string): void => { queryBuilder?.changeOperator(ruleId, operator); },
        [queryBuilder, ruleId]
    );

    const onChange: (value: RuleModelValue) => void = useCallback(
        (value: RuleModelValue): void => { queryBuilder?.changeValue(ruleId, value); },
        [queryBuilder, ruleId]
    );

    const showDragHandle: boolean = draggable && !target?.locked && !groupLocked;
    const dropClass: string = ctx?.dropMarker?.id === ruleId
        ? ctx.dropMarker.position === 'before' ? CSS_CLASSES.DROP_BEFORE
            : ctx.dropMarker.position === 'after' ? CSS_CLASSES.DROP_AFTER : CSS_CLASSES.DROP_INSIDE
        : '';

    const isDragged: boolean = ctx?.draggedId === ruleId;

    const className: string = useMemo(
        (): string => `${CSS_CLASSES.RULE} ${rest.className ?? ''} ${target?.locked ? CSS_CLASSES.LOCKED : ''} ${draggable && (groupLocked || target?.locked) ? CSS_CLASSES.DROP_DISABLED : ''} ${dropClass} ${isDragged ? CSS_CLASSES.DRAGGED : ''}`,
        [rest.className, target?.locked, draggable, groupLocked, dropClass, isDragged]
    );

    if (!ctx?.queryBuilder || !target) { return null; }

    const customRule: ReactNode | null = renderRuleTemplate(column, {
        rule: target,
        column,
        ruleId,
        fields: (queryBuilder?.fields ?? []) as FieldOption[],
        onChangeField,
        onChangeOperator,
        onChange,
        onDelete,
        disabled: Boolean(target.locked)
    });
    const ariaLabel: string = `${l10n.getConstant('ruleFor')} ${target.label || target.field || l10n.getConstant('unselectedField')}`;
    const validationTarget: 'rule' | 'field' | 'operator' | 'value' = children || customRule ? 'rule' : !target.field
        ? 'field' : !target.operator || isNoValueOperator(target.operator) ? 'operator' : 'value';
    const validationTooltipTarget: React.RefObject<HTMLDivElement | null> = validationTarget === 'rule'
        ? elementRef : validationTarget === 'field' ? fieldControlRef : validationTarget === 'operator' ? operatorControlRef : valueControlRef;

    return (
        <div
            {...rest}
            ref={elementRef}
            className={className}
            data-rule-id={ruleId}
            data-field={target.field}
            data-operator={target.operator}
            data-field-type={column?.type ?? target.type ?? 'string'}
            data-locked={target.locked ? 'true' : 'false'}
            role="group"
            aria-label={ariaLabel}
        >
            {hasValidationTooltip && (
                <span hidden>
                    <Tooltip
                        key={validationTarget}
                        target={validationTooltipTarget as React.RefObject<HTMLElement>}
                        content={(): string => l10n.getConstant('validationMessage')}
                        position="BottomCenter"
                        windowCollision
                        opensOn="Custom"
                        open={isInvalid}
                        className={CSS_CLASSES.ERROR}
                    />
                </span>
            )}
            {showDragHandle && (
                <span
                    className={CSS_CLASSES.DRAG_HANDLE}
                    aria-hidden="true"
                    title={l10n.getConstant('dragHandle')}
                >
                    <GripVerticalIcon />
                </span>
            )}
            {children
                ? children
                : customRule
                    ? customRule
                    : (
                        <>
                            <div className={CSS_CLASSES.RULE_FIELDS}>
                                <div className={CSS_CLASSES.RULE_FILTER} ref={fieldControlRef}>
                                    <FieldSelector ruleId={ruleId} disabled={target.locked} />
                                </div>
                                {target.field && (
                                    <div className={CSS_CLASSES.RULE_OPERATOR} ref={operatorControlRef}>
                                        <OperatorSelector ruleId={ruleId} disabled={target.locked} />
                                    </div>
                                )}
                                {target.field && target.operator && !isNoValueOperator(target.operator) && (
                                    <div className={CSS_CLASSES.RULE_VALUE} ref={valueControlRef}>
                                        <ValueInput ruleId={ruleId} disabled={target.locked} aria-invalid={false} />
                                    </div>
                                )}
                            </div>
                            {hasAnyRuleButton(buttons) && (
                                <div className={`${CSS_CLASSES.GROUP_ACTIONS} ${CSS_CLASSES.RULE_DELETE}`}>
                                    {buttons.cloneRule && (
                                        <Button
                                            className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.CLONE_BTN}`}
                                            onClick={onClone}
                                            icon={<CopyIcon></CopyIcon>}
                                            aria-label={l10n.getConstant('cloneRule')}
                                            disabled={target.locked}
                                            variant={Variant.Standard}
                                            color={Color.Secondary}
                                            data-rule-id={ruleId}
                                        >
                                        </Button>
                                    )}
                                    {buttons.lockRule && (
                                        <Button
                                            className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.LOCK_BTN}`}
                                            onClick={onLock}
                                            aria-label={target.locked ? l10n.getConstant('unlockRule') : l10n.getConstant('lockRule')}
                                            aria-pressed={target.locked ? 'true' : 'false'}
                                            toggleable
                                            selected={target.locked}
                                            disabled={groupLocked}
                                            variant={Variant.Standard}
                                            color={Color.Secondary}
                                            data-rule-id={ruleId}
                                            icon={target.locked ? <LockIcon /> : <UnlockIcon />}
                                        >
                                        </Button>
                                    )}
                                    {buttons.ruleDelete && (
                                        <Button
                                            className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.RULE_DELETE}`}
                                            onClick={onDelete}
                                            aria-label={l10n.getConstant('deleteRule')}
                                            disabled={target.locked}
                                            variant={Variant.Standard}
                                            color={Color.Secondary}
                                            icon={<CloseIcon />}
                                            data-rule-id={ruleId}
                                        >
                                        </Button>
                                    )}
                                </div>
                            )}
                        </>
                    )
            }
        </div>
    );
};

const isNoValueOperator: (operator: string) => boolean = (operator: string): boolean => (
    NO_VALUE_OPERATORS.indexOf(operator) > -1
);

export default memo(Rule);
