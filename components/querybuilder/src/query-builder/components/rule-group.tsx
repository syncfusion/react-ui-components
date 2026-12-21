import { forwardRef, ForwardRefExoticComponent, Fragment, memo, ReactNode, RefAttributes, useCallback, useImperativeHandle, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Button, IButton, Checkbox, Color, Variant } from '@syncfusion/react-buttons';
import { DropDownButton, ItemModel } from '@syncfusion/react-splitbuttons';
import { useQueryBuilderContext } from '../context/query-builder-context';
import Rule from './rule';
import { CSS_CLASSES, DEFAULT_SHOW_BUTTONS } from '../constants';
import { computeDepth, countGroups, findGroupInTree, isRuleGroup } from '../utils/rule-tree';
import { hasAnyButton } from '../utils/show-buttons';
import { GroupCondition, RuleGroup as RuleGroupType, RuleItem, ShowButton } from '../types';
import { IQueryBuilderContext, RuleGroupProps } from '../internal-types';
import { CloseIcon, CodeViewIcon, CopyIcon, GripVerticalIcon, LockIcon, PlusIcon, UnlockIcon } from '@syncfusion/react-icons';
import { getQueryBuilderL10n } from '../utils/localization';
import { IL10n, Position, useProviderContext } from '@syncfusion/react-base';

const RuleGroup: ForwardRefExoticComponent<RuleGroupProps & RefAttributes<HTMLDivElement>> = (
    forwardRef<HTMLDivElement, RuleGroupProps>((props: RuleGroupProps, forwardedRef: React.ForwardedRef<HTMLDivElement>): ReactNode => {
        const {
            groupId,
            isRoot = false,
            enableNotCondition = false,
            parentLocked = false,
            showButtons,
            separatorConnector = false,
            ...rest
        } = props;

        const buttons: ShowButton = showButtons ?? DEFAULT_SHOW_BUTTONS;
        const ctx: IQueryBuilderContext | undefined = useQueryBuilderContext();
        const { locale } = useProviderContext();
        const l10n: IL10n = useMemo<IL10n>(
            () => getQueryBuilderL10n(locale),
            [locale]
        );

        const queryBuilder: IQueryBuilderContext['queryBuilder'] = ctx?.queryBuilder ?? null;
        const group: RuleGroupType | null = queryBuilder ? findGroupInTree(queryBuilder.rule, groupId) : null;
        const elementRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
        useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
            forwardedRef ?? undefined,
            (): HTMLDivElement | null => elementRef.current,
            [forwardedRef]
        );
        const draggable: boolean = Boolean(queryBuilder?.draggable);
        const depth: number = useMemo((): number => {
            if (!queryBuilder || !group) { return 1; }
            const computed: number = computeDepth(queryBuilder.rule, groupId);
            return computed > 0 ? computed : 1;
        }, [queryBuilder, group, groupId]);

        const totalGroups: number = useMemo(
            (): number => queryBuilder ? countGroups(queryBuilder.rule) : 0,
            [queryBuilder, queryBuilder?.rule]
        );
        const canAddGroup: boolean = queryBuilder ? totalGroups < queryBuilder.maxGroupCount + 1 : false;

        const onCondition: (next: GroupCondition) => void = useCallback((next: GroupCondition): void => {
            queryBuilder?.changeCondition(groupId, next);
        }, [queryBuilder, groupId]);

        const onNotToggle: () => void = useCallback((): void => {
            if (!queryBuilder || !group) { return; }
            queryBuilder.changeNot(groupId, !group.not);
        }, [queryBuilder, group, groupId]);

        const onAddRule: () => void = useCallback((): void => {
            queryBuilder?.addRule(groupId);
        }, [queryBuilder, groupId]);

        const onAddGroup: () => void = useCallback((): void => {
            queryBuilder?.addGroup(groupId);
        }, [queryBuilder, groupId]);

        const onDelete: () => void = useCallback((): void => {
            if (isRoot || !queryBuilder) { return; }
            queryBuilder.deleteGroup(groupId);
        }, [queryBuilder, groupId, isRoot]);

        const onClone: () => void = useCallback((): void => {
            queryBuilder?.cloneGroup(groupId);
        }, [queryBuilder, groupId]);

        const onLock: () => void = useCallback((): void => {
            if (!queryBuilder || !group) { return; }
            queryBuilder.lockGroup(groupId, !group.locked);
        }, [queryBuilder, group, groupId]);

        const onSummaryView: () => void = useCallback((): void => {
            queryBuilder?.summaryView?.toggle();
        }, [queryBuilder]);

        const showGroupDragHandle: boolean = draggable && !isRoot && !group?.locked && !parentLocked;

        const dropClass: string = ctx?.dropMarker?.id === groupId
            ? ctx.dropMarker.position === 'before' ? CSS_CLASSES.DROP_BEFORE
                : ctx.dropMarker.position === 'after' ? CSS_CLASSES.DROP_AFTER : CSS_CLASSES.DROP_INSIDE
            : '';

        const isDragged: boolean = ctx?.draggedId === groupId;

        const groupClassName: string = useMemo((): string => [
            CSS_CLASSES.GROUP,
            separatorConnector && enableNotCondition ? CSS_CLASSES.SEPARATOR_NOT : '',
            group?.locked ? CSS_CLASSES.LOCKED : '',
            draggable && parentLocked ? CSS_CLASSES.DROP_DISABLED : '',
            dropClass,
            isDragged ? CSS_CLASSES.DRAGGED : '',
            rest.className ?? ''
        ].filter(Boolean).join(' '), [draggable, enableNotCondition, group?.locked, dropClass, isDragged, parentLocked, rest.className, separatorConnector]);

        const addItems: ItemModel[] = useMemo((): ItemModel[] => {
            if (!group) { return []; }
            return [
                {
                    id: 'add-rule',
                    text: l10n.getConstant('addCondition'),
                    disabled: group.locked
                },
                buttons.groupInsert && canAddGroup
                    ? {
                        id: 'add-group',
                        text: l10n.getConstant('addGroup'),
                        disabled: group.locked
                    }
                    : null
            ].filter(Boolean) as ItemModel[];
        }, [buttons.groupInsert, canAddGroup, group, group?.locked, l10n]);

        const onSelect: (event: { item: ItemModel }) => void = useCallback(
            (event: { item: ItemModel }): void => {
                if (event.item.id === 'add-rule') { onAddRule(); }
                else if (event.item.id === 'add-group' && canAddGroup) { onAddGroup(); }
            }, [canAddGroup, onAddGroup, onAddRule]
        );

        const onAnd: () => void = useCallback((): void => { onCondition('and'); }, [onCondition]);
        const onOr: () => void = useCallback((): void => { onCondition('or'); }, [onCondition]);

        const connectorButtonRefs: React.RefObject<Map<string, Record<GroupCondition, IButton | null>>> = useRef(new Map());

        const setConnectorButtonRef: (connectorId: string, option: GroupCondition) => ((el: IButton | null) => void) = useCallback(
            (connectorId: string, option: GroupCondition): ((el: IButton | null) => void) => (el: IButton | null): void => {
                if (!connectorButtonRefs.current?.has(connectorId)) {
                    connectorButtonRefs.current?.set(connectorId, { and: null, or: null });
                }
                const buttonMap: Record<GroupCondition, IButton | null> | undefined = connectorButtonRefs.current?.get(connectorId);
                if (buttonMap !== undefined) {
                    if (option === 'and') {
                        buttonMap.and = el;
                    } else {
                        buttonMap.or = el;
                    }
                }
            },
            []
        );

        const handleConnectorChange: (connectorId: string) => (value: GroupCondition) => void = useCallback(
            (connectorId: string): ((value: GroupCondition) => void) => (value: GroupCondition): void => {
                ctx?.changeConnector?.(connectorId, value);
            },
            [ctx]
        );

        if (!queryBuilder || !group) { return null; }

        const rules: RuleItem[] = Array.isArray(group.rules) ? group.rules : [];

        const renderConnector: (item: RuleItem, index: number) => ReactNode = (
            item: RuleItem,
            index: number
        ): ReactNode => {
            if (!separatorConnector || index >= rules.length - 1 || !queryBuilder || !ctx?.changeConnector || !item.id) { return null; }
            const itemId: string = item.id;
            const connector: GroupCondition = item.connector ?? group.condition;
            const disabled: boolean = Boolean(parentLocked || group.locked || item.locked);
            const connectorClassName: string = [
                CSS_CLASSES.CONNECTOR,
                isRuleGroup(rules[index + 1]) ? CSS_CLASSES.CONNECTOR_TO_GROUP : ''
            ].filter(Boolean).join(' ');
            const onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void = (
                event: ReactKeyboardEvent<HTMLButtonElement>
            ): void => {
                const button: EventTarget & HTMLButtonElement = event.currentTarget;
                const currentValue: GroupCondition = connector;

                const isRtl: boolean = button.closest('[dir]')?.getAttribute('dir') === 'rtl';
                let delta: number;
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    delta = event.key === 'ArrowRight' ? 1 : -1;
                    if (isRtl) { delta *= -1; }
                } else if (event.key === 'ArrowUp') {
                    delta = -1;
                } else if (event.key === 'ArrowDown') {
                    delta = 1;
                } else {
                    return;
                }
                event.preventDefault();
                const currentIndex: number = currentValue === 'and' ? 0 : 1;
                const next: GroupCondition = (currentIndex + delta + 2) % 2 === 0 ? 'and' : 'or';
                ctx?.changeConnector?.(itemId, next);
                const buttonMap: Record<GroupCondition, IButton | null> | undefined = connectorButtonRefs.current?.get(itemId);
                (next === 'and' ? buttonMap?.and : buttonMap?.or)?.element?.focus();
            };
            const options: ReactNode[] = (['and', 'or'] as GroupCondition[]).map((option: GroupCondition): ReactNode => {
                const selected: boolean = connector === option;
                const isAnd: boolean = option === 'and';
                return (
                    <Button
                        key={option}
                        ref={setConnectorButtonRef(itemId, option)}
                        className={`${CSS_CLASSES.CONDITION_SEGMENT} ${isAnd ? CSS_CLASSES.AND : CSS_CLASSES.OR} ${selected ? 'sf-active' : ''}`}
                        color={selected ? Color.Primary : Color.Secondary}
                        variant={selected ? Variant.Filled : Variant.Standard}
                        aria-label={option === 'and' ? l10n.getConstant('matchAll') : l10n.getConstant('matchAny')}
                        aria-checked={selected}
                        role="radio"
                        tabIndex={selected ? 0 : -1}
                        disabled={disabled}
                        onClick={(): void => handleConnectorChange(itemId)(option)}
                        onKeyDown={onKeyDown}
                        data-connector-item={itemId}
                        data-connector-value={option}
                    >
                        {option.toUpperCase()}
                    </Button>
                );
            });
            return (
                <div
                    className={connectorClassName}
                    data-connector={itemId}
                    data-connector-value={connector}
                >
                    <div
                        className={CSS_CLASSES.CONDITION_BTN_GROUP}
                        role="radiogroup"
                        aria-label={`${l10n.getConstant('connector')}: ${connector.toUpperCase()}`}
                    >
                        {options}
                    </div>
                </div>
            );
        };
        const ruleNodes: ReactNode[] = rules.map((item: RuleItem, index: number): ReactNode => {
            const ruleClassName: string = [
                index < rules.length - 1 ? CSS_CLASSES.RULE_HAS_NEXT : '',
                index > 0 && !isRuleGroup(rules[index - 1]) ? CSS_CLASSES.RULE_CONNECTED_BEFORE : '',
                index < rules.length - 1 && !isRuleGroup(rules[index + 1]) ? CSS_CLASSES.RULE_CONNECTED_AFTER : ''
            ].filter(Boolean).join(' ');
            const nestedGroupClassName: string = [
                CSS_CLASSES.NESTED_GROUP,
                separatorConnector ? CSS_CLASSES.SEPARATOR_CONNECTOR_GROUP : CSS_CLASSES.DEFAULT_CONNECTOR_GROUP,
                index < rules.length - 1 ? CSS_CLASSES.NESTED_GROUP_HAS_NEXT : '',
                !separatorConnector && index < rules.length - 1 ? CSS_CLASSES.DEFAULT_CONNECTOR_GROUP_AFTER : '',
                separatorConnector && index > 0 ? CSS_CLASSES.SEPARATOR_GROUP_AFTER_CONNECTOR : '',
                separatorConnector && index < rules.length - 1 ? CSS_CLASSES.SEPARATOR_CONNECTOR_GROUP_AFTER : '',
                separatorConnector && index === rules.length - 1 ? CSS_CLASSES.SEPARATOR_CONNECTOR_GROUP_LAST : ''
            ].filter(Boolean).join(' ');
            const node: ReactNode = isRuleGroup(item) ? (
                <RuleGroup
                    groupId={item.id ?? ''}
                    isRoot={false}
                    enableNotCondition={enableNotCondition}
                    parentLocked={parentLocked || group.locked}
                    showButtons={buttons}
                    separatorConnector={separatorConnector}
                    className={nestedGroupClassName}
                />
            ) : (
                <Rule
                    ruleId={item.id ?? ''}
                    showButtons={buttons}
                    groupLocked={parentLocked || group.locked}
                    className={ruleClassName}
                />
            );
            return (
                <Fragment key={item.id}>
                    {node}
                    {separatorConnector && index < rules.length - 1
                        ? renderConnector(item, index)
                        : null}
                </Fragment>
            );
        });

        return (
            <div
                ref={elementRef}
                {...rest}
                className={groupClassName}
                data-group-id={groupId}
                data-condition={!separatorConnector ? group.condition : undefined}
                data-depth={depth}
                data-not={group.not ? 'true' : 'false'}
                data-locked={group.locked ? 'true' : 'false'}
                role="group"
                aria-label={`${l10n.getConstant('ruleGroup')} ${depth}`}
            >
                <div className={CSS_CLASSES.GROUP_HEADER}>
                    {showGroupDragHandle && (
                        <span
                            className={CSS_CLASSES.DRAG_HANDLE}
                            aria-hidden="true"
                            title={l10n.getConstant('dragHandle')}
                        >
                            <GripVerticalIcon />
                        </span>
                    )}
                    {(!separatorConnector || enableNotCondition) && (
                        <div
                            aria-label={l10n.getConstant('groupCondition')}
                            className={`${CSS_CLASSES.CONDITION_BTN_GROUP} ${enableNotCondition ? ` ${CSS_CLASSES.NOT_TOGGLE}` : ''}`}
                        >
                            {enableNotCondition && (
                                separatorConnector ? (
                                    <Checkbox
                                        label="NOT"
                                        labelPlacement={Position.Right}
                                        checked={group.not}
                                        disabled={parentLocked || group.locked}
                                        data-group-id={groupId}
                                        onChange={onNotToggle}
                                    />
                                ) : (
                                    <Button
                                        className={`${CSS_CLASSES.NOT_TOGGLE} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''} ${group.not ? 'sf-active' : ''}`}
                                        onClick={onNotToggle}
                                        aria-pressed={group.not ? 'true' : 'false'}
                                        aria-label={group.not ? l10n.getConstant('disableNot') : l10n.getConstant('enableNot')}
                                        toggleable
                                        selected={group.not}
                                        disabled={parentLocked || group.locked}
                                        data-group-id={groupId}
                                        variant={group.not ? Variant.Filled : Variant.Standard}
                                        color={group.not ? Color.Primary : Color.Secondary}
                                    >
                                        NOT
                                    </Button>
                                )
                            )}
                            {!separatorConnector && (
                                <>
                                    <Button
                                        aria-label={l10n.getConstant('matchAll')}
                                        tabIndex={group.condition === 'and' ? 0 : -1}
                                        className={`${CSS_CLASSES.CONDITION_SEGMENT} ${CSS_CLASSES.AND} ${group.condition === 'and' ? 'sf-active' : ''} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''}`}
                                        disabled={parentLocked || group.locked}
                                        data-group-id={groupId}
                                        variant={group.condition === 'and' ? Variant.Filled : Variant.Standard}
                                        color={group.condition === 'and' ? Color.Primary : Color.Secondary}
                                        onClick={onAnd}
                                    >
                                        AND
                                    </Button>
                                    <Button
                                        aria-label={l10n.getConstant('matchAny')}
                                        tabIndex={group.condition === 'or' ? 0 : -1}
                                        className={`${CSS_CLASSES.CONDITION_SEGMENT} ${CSS_CLASSES.OR} ${group.condition === 'or' ? 'sf-active' : ''} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''}`}
                                        disabled={parentLocked || group.locked}
                                        data-group-id={groupId}
                                        variant={group.condition === 'or' ? Variant.Filled : Variant.Standard}
                                        color={group.condition === 'or' ? Color.Primary : Color.Secondary}
                                        onClick={onOr}
                                    >
                                        OR
                                    </Button>
                                </>
                            )}
                        </div>
                    )}
                    {hasAnyButton(buttons) && (
                        <div className={CSS_CLASSES.GROUP_ACTIONS} aria-live="polite">
                            {!isRoot && buttons.cloneGroup && (
                                <Button
                                    className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.CLONE_BTN}`}
                                    onClick={onClone}
                                    aria-label={l10n.getConstant('cloneGroup')}
                                    disabled={parentLocked || group.locked}
                                    variant={Variant.Standard}
                                    icon={<CopyIcon />}
                                    color={Color.Secondary}
                                    data-group-id={groupId}
                                >
                                </Button>
                            )}
                            {buttons.lockGroup && (
                                <Button
                                    className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.LOCK_BTN}`}
                                    onClick={onLock}
                                    variant={Variant.Standard}
                                    color={Color.Secondary}
                                    aria-label={group.locked ? l10n.getConstant('unlockGroup') : l10n.getConstant('lockGroup')}
                                    aria-pressed={group.locked ? 'true' : 'false'}
                                    toggleable
                                    icon={group.locked ? <LockIcon /> : <UnlockIcon />}
                                    selected={group.locked}
                                    disabled={parentLocked}
                                    data-group-id={groupId}
                                >
                                </Button>
                            )}
                            {separatorConnector ? (
                                <>
                                    <Button
                                        className={`${CSS_CLASSES.ADD_DROPDOWN} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''}`}
                                        disabled={parentLocked || group.locked}
                                        color={Color.Secondary}
                                        data-group-id={groupId}
                                        onClick={onAddRule}
                                    >
                                        {l10n.getConstant('addCondition')}
                                    </Button>
                                    {buttons.groupInsert && canAddGroup && (
                                        <Button
                                            className={`${CSS_CLASSES.ADD_DROPDOWN} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''}`}
                                            disabled={parentLocked || group.locked}
                                            color={Color.Secondary}
                                            data-group-id={groupId}
                                            onClick={onAddGroup}
                                        >
                                            {l10n.getConstant('addGroup')}
                                        </Button>
                                    )}
                                </>
                            ) : (
                                <DropDownButton
                                    className={`${CSS_CLASSES.ADD_DROPDOWN} ${(parentLocked || group.locked) ? CSS_CLASSES.DISABLED : ''}`}
                                    aria-label={l10n.getConstant('addConditionOrGroup')}
                                    disabled={parentLocked || group.locked}
                                    items={addItems}
                                    variant={Variant.Standard}
                                    color={Color.Secondary}
                                    data-group-id={groupId}
                                    dropdownIcon={<PlusIcon/>}
                                    onSelect={onSelect}
                                >
                                </DropDownButton>
                            )}
                            {!isRoot && buttons.groupDelete && (
                                <Button
                                    className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.RULE_DELETE}`}
                                    onClick={onDelete}
                                    aria-label={l10n.getConstant('deleteGroup')}
                                    disabled={group.locked}
                                    variant={Variant.Standard}
                                    icon={<CloseIcon />}
                                    color={Color.Secondary}
                                    data-group-id={groupId}
                                >
                                </Button>
                            )}
                        </div>
                    )}
                    {isRoot && queryBuilder?.summaryView && (
                        <Button
                            className={`${CSS_CLASSES.ACTION_BTN} ${CSS_CLASSES.CODE_VIEW}`}
                            onClick={onSummaryView}
                            aria-label={l10n.getConstant('summaryView')}
                            title={l10n.getConstant('summaryView')}
                            variant={Variant.Standard}
                            color={Color.Secondary}
                        >
                            <CodeViewIcon />
                        </Button>
                    )}
                </div>
                <div className={CSS_CLASSES.GROUP_BODY}>
                    <div className={[
                        CSS_CLASSES.GROUP_RULES,
                        separatorConnector && enableNotCondition ? CSS_CLASSES.GROUP_RULES_NOT : ''
                    ].filter(Boolean).join(' ')}>{ruleNodes}</div>
                </div>
            </div>
        );
    })
);

export default memo(RuleGroup);
