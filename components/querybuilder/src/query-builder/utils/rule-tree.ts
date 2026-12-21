import { RuleGroup, RuleItem, RuleModel, RuleModelValue, GroupCondition } from '../types';
import { DragPayload, DropTarget } from '../internal-types';
import { BETWEEN_FAMILY_OPERATORS, IN_FAMILY_OPERATORS, ROOT_GROUP_PLACEHOLDER } from '../constants';
import { isSingleValueOperator } from './operators';

type ResolvedDestination = { group: RuleGroup; index: number };

type IdFactory = (prefix: string) => string;

export const isRuleGroup: (
    item: RuleItem | (Partial<RuleItem> & {})
) => item is RuleGroup = (
    item: RuleItem | (Partial<RuleItem> & {})
): item is RuleGroup => 'rules' in item && Array.isArray((item as RuleGroup).rules);

const isRootGroupId: (id: string | undefined | null) => boolean = (
    id: string | undefined | null
): boolean => !id || id === ROOT_GROUP_PLACEHOLDER || id === 'root' || id === 'group0';

export const safeRules: (group: RuleGroup | null | undefined) => RuleItem[] = (
    group: RuleGroup | null | undefined
): RuleItem[] => (group && Array.isArray(group.rules) ? group.rules : []);

export const findGroupInTree: (group: RuleGroup, groupId: string) => RuleGroup | null = (
    group: RuleGroup,
    groupId: string
): RuleGroup | null => {
    if (isRootGroupId(groupId)) { return group; }
    if (group.id === groupId) { return group; }
    for (const item of safeRules(group)) {
        if (isRuleGroup(item)) {
            const found: RuleGroup | null = findGroupInTree(item, groupId);
            if (found) { return found; }
        }
    }
    return null;
};

export const findItemInTree: (group: RuleGroup, itemId: string) => RuleItem | null = (
    group: RuleGroup,
    itemId: string
): RuleItem | null => {
    for (const item of safeRules(group)) {
        if (item.id === itemId) { return item; }
        if (isRuleGroup(item)) {
            const nested: RuleItem | null = findItemInTree(item, itemId);
            if (nested) { return nested; }
        }
    }
    return null;
};

export const getDropIndex: (target: DropTarget, tree: RuleGroup) => number = (
    target: DropTarget,
    tree: RuleGroup
): number => {
    const group: RuleGroup | null = findGroupInTree(tree, target.groupId);
    const siblings: RuleItem[] = safeRules(group);
    if (target.position === 'inside') { return siblings.length; }
    const targetIndex: number = siblings.findIndex((item: RuleItem): boolean => item.id === target.targetId);
    return targetIndex < 0 ? siblings.length : targetIndex + (target.position === 'after' ? 1 : 0);
};

export const computeDepth: (group: RuleGroup, targetId: string, current?: number) => number = (
    group: RuleGroup,
    targetId: string,
    current: number = 1
): number => {
    if (isRootGroupId(targetId)) { return current; }
    if (group.id === targetId) { return current; }
    for (const item of safeRules(group)) {
        if (isRuleGroup(item)) {
            const nested: number = computeDepth(item, targetId, current + 1);
            if (nested > 0) { return nested; }
        }
    }
    return -1;
};

const ROOT_ID_PLACEHOLDER: string = ROOT_GROUP_PLACEHOLDER;
const ROOT_ID_LEGACY: string = 'root';
const ROOT_NO: string = 'group0';
const ROOT_ID: string = ROOT_ID_PLACEHOLDER;

let generatedIdCounter: number = 0;

const createId: IdFactory = (prefix: string): string => {
    generatedIdCounter += 1;
    return `${prefix}${Date.now().toString(36)}-${generatedIdCounter.toString(36)}`;
};

const isRootId: (id: string | undefined | null) => boolean = (
    id: string | undefined | null
): boolean => id === ROOT_ID || id === ROOT_ID_LEGACY || id === ROOT_NO;

const cloneValue: (value: RuleModelValue) => RuleModelValue = (value: RuleModelValue): RuleModelValue => {
    if (value === null || value === undefined) {
        return null;
    }
    if (Array.isArray(value)) {
        const values: Array<string | number | Date | null> = value;
        return values.map((v: string | number | Date | null): string | number | Date | null =>
            v instanceof Date ? new Date(v.getTime()) : v) as RuleModelValue;
    }
    if (value instanceof Date) {
        return new Date(value.getTime());
    }
    return value;
};

const cloneRule: (rule: RuleModel) => RuleModel = (rule: RuleModel): RuleModel => ({
    ...rule,
    value: cloneValue(rule.value)
});

const cloneGroup: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => ({
    ...group,
    rules: safeRules(group).map((item: RuleItem): RuleItem => (
        isRuleGroup(item) ? cloneGroup(item) : cloneRule(item)
    ))
});

export const cloneRules: (tree: RuleGroup) => RuleGroup = (tree: RuleGroup): RuleGroup => cloneGroup(tree);

export const normalizeRuleIds: (tree: RuleGroup, idFactory?: IdFactory) => RuleGroup = (
    tree: RuleGroup,
    idFactory: IdFactory = createId
): RuleGroup => {
    const visitGroup: (group: RuleGroup, isRoot: boolean) => RuleGroup = (
        group: RuleGroup,
        isRoot: boolean
    ): RuleGroup => ({
        ...group,
        id: group.id ?? (isRoot ? ROOT_ID : idFactory('group-')),
        rules: safeRules(group).map((item: RuleItem): RuleItem => (
            isRuleGroup(item) ? visitGroup(item, false) : visitRule(item)
        ))
    });
    const visitRule: (rule: RuleModel) => RuleModel = (rule: RuleModel): RuleModel => ({
        ...rule,
        id: rule.id ?? idFactory('rule-')
    });
    return visitGroup(tree, true);
};

export const findRuleById: (
    tree: RuleGroup,
    ruleId: string
) => RuleModel | null = (tree: RuleGroup, ruleId: string): RuleModel | null => {
    const visit: (group: RuleGroup) => RuleModel | null = (group: RuleGroup): RuleModel | null => {
        for (const item of safeRules(group)) {
            if (!isRuleGroup(item)) {
                if (item.id === ruleId) {
                    return item;
                }
            } else {
                const found: RuleModel | null = visit(item);
                if (found) {
                    return found;
                }
            }
        }
        return null;
    };
    return visit(tree);
};

export const toTextValue: (value: unknown) => string = (value: unknown): string => {
    if (value === null || value === undefined) { return ''; }
    return String(value);
};

export const findGroupById: (
    tree: RuleGroup,
    groupId: string
) => RuleGroup | null = (tree: RuleGroup, groupId: string): RuleGroup | null => {
    if (!groupId || isRootId(groupId)) {
        return tree;
    }
    const visit: (group: RuleGroup) => RuleGroup | null = (group: RuleGroup): RuleGroup | null => {
        for (const item of safeRules(group)) {
            if (!isRuleGroup(item)) {
                continue;
            }
            if (item.id === groupId) {
                return item;
            }
            const nested: RuleGroup | null = visit(item);
            if (nested) {
                return nested;
            }
        }
        return null;
    };
    return visit(tree);
};

const updateNode: (
    tree: RuleGroup,
    id: string,
    updater: (item: RuleItem) => RuleItem
) => RuleGroup = (tree: RuleGroup, id: string, updater: (item: RuleItem) => RuleItem): RuleGroup => {
    if (isRootId(id)) {
        const updated: RuleItem = updater(tree);
        return isRuleGroup(updated) ? updated : tree;
    }
    return {
        ...tree,
        rules: safeRules(tree).map((item: RuleItem): RuleItem => {
            if (isRuleGroup(item)) {
                if (item.id === id) {
                    return updater(item);
                }
                return updateNode(item, id, updater);
            }
            if (item.id === id) {
                return updater(item);
            }
            return item;
        })
    };
};

export const addRuleToGroup: (
    tree: RuleGroup,
    groupId: string,
    rule?: Partial<RuleModel>,
    idFactory?: IdFactory
) => RuleGroup = (tree: RuleGroup, groupId: string, rule?: Partial<RuleModel>, idFactory: IdFactory = createId): RuleGroup => {
    const group: RuleGroup | null = findGroupById(tree, groupId);
    if (!group) {
        return tree;
    }
    const newRule: RuleModel = {
        id: rule?.id ?? idFactory('rule-'),
        field: rule?.field ?? '',
        operator: rule?.operator ?? '',
        value: rule?.value ?? null,
        label: rule?.label,
        type: rule?.type
    };
    return updateNode(tree, groupId, (item: RuleItem): RuleItem => {
        if (!isRuleGroup(item)) {
            return item;
        }
        return {
            ...item,
            rules: [...safeRules(item), newRule]
        };
    });
};

export const deleteRuleById: (
    tree: RuleGroup,
    ruleId: string
) => RuleGroup = (tree: RuleGroup, ruleId: string): RuleGroup => {
    const update: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => ({
        ...group,
        rules: safeRules(group)
            .filter((item: RuleItem): boolean => isRuleGroup(item) || item.id !== ruleId)
            .map((item: RuleItem): RuleItem => isRuleGroup(item) ? update(item) : item)
    });
    return update(tree);
};

export const cloneRuleById: (
    tree: RuleGroup,
    ruleId: string,
    idFactory?: IdFactory
) => RuleGroup = (tree: RuleGroup, ruleId: string, idFactory: IdFactory = createId): RuleGroup => {
    const source: RuleModel | null = findRuleById(tree, ruleId);
    if (!source) {
        return tree;
    }
    const parent: RuleGroup | null = findGroupContainingRule(tree, ruleId);
    if (!parent) {
        return tree;
    }
    const clone: RuleModel = {
        ...cloneRule(source),
        id: idFactory('rule-')
    };
    const newRules: RuleItem[] = [];
    for (const item of safeRules(parent)) {
        newRules.push(item);
        if (!isRuleGroup(item) && item.id === ruleId) {
            newRules.push(clone);
        }
    }
    return updateNode(tree, parent.id ?? ROOT_ID_PLACEHOLDER, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        return { ...node, rules: newRules };
    });
};

const findGroupContainingRule: (
    tree: RuleGroup,
    ruleId: string
) => RuleGroup | null = (tree: RuleGroup, ruleId: string): RuleGroup | null => {
    if (tree.id === ruleId) {
        return null;
    }
    const visit: (group: RuleGroup) => RuleGroup | null = (group: RuleGroup): RuleGroup | null => {
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                const nested: RuleGroup | null = visit(item);
                if (nested) {
                    return nested;
                }
            } else if (item.id === ruleId) {
                return group;
            }
        }
        return null;
    };
    return visit(tree);
};

const findGroupContainingGroup: (
    tree: RuleGroup,
    groupId: string
) => RuleGroup | null = (tree: RuleGroup, groupId: string): RuleGroup | null => {
    if (isRootId(groupId)) {
        return null;
    }
    const visit: (group: RuleGroup) => RuleGroup | null = (group: RuleGroup): RuleGroup | null => {
        for (const item of safeRules(group)) {
            if (!isRuleGroup(item)) {
                continue;
            }
            if (item.id === groupId) {
                return group;
            }
            const nested: RuleGroup | null = visit(item);
            if (nested) {
                return nested;
            }
        }
        return null;
    };
    return visit(tree);
};

export const lockRuleById: (
    tree: RuleGroup,
    ruleId: string,
    locked?: boolean
) => RuleGroup = (tree: RuleGroup, ruleId: string, locked?: boolean): RuleGroup => {
    const rule: RuleModel | null = findRuleById(tree, ruleId);
    if (!rule) {
        return tree;
    }
    const next: boolean = locked ?? !rule.locked;
    return updateNode(tree, ruleId, (item: RuleItem): RuleItem => {
        if (isRuleGroup(item)) {
            return item;
        }
        return { ...item, locked: next };
    });
};

export const unlockRuleById: (
    tree: RuleGroup,
    ruleId: string
) => RuleGroup = (tree: RuleGroup, ruleId: string): RuleGroup => lockRuleById(tree, ruleId, false);

export const addGroupToParent: (
    tree: RuleGroup,
    parentGroupId: string,
    group?: Partial<RuleGroup>,
    idFactory?: IdFactory
) => RuleGroup = (tree: RuleGroup, parentGroupId: string, group?: Partial<RuleGroup>, idFactory: IdFactory = createId): RuleGroup => {
    const parent: RuleGroup | null = findGroupById(tree, parentGroupId);
    if (!parent) {
        return tree;
    }
    const newGroup: RuleGroup = {
        id: group?.id ?? idFactory('group-'),
        condition: group?.condition ?? 'and',
        rules: normalizeInsertedRules(group?.rules ?? [], idFactory),
        not: group?.not ?? false,
        locked: group?.locked ?? false,
        label: group?.label
    };
    return updateNode(tree, parentGroupId, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        return { ...node, rules: [...safeRules(node), newGroup] };
    });
};

const normalizeInsertedRules: (rules: RuleItem[], idFactory: IdFactory) => RuleItem[] = (
    rules: RuleItem[],
    idFactory: IdFactory
): RuleItem[] => rules.map((item: RuleItem): RuleItem => {
    if (isRuleGroup(item)) {
        return {
            ...item,
            id: item.id ?? idFactory('group-'),
            rules: normalizeInsertedRules(safeRules(item), idFactory)
        };
    }
    return { ...item, id: item.id ?? idFactory('rule-') };
});

export const deleteGroupById: (
    tree: RuleGroup,
    groupId: string
) => RuleGroup = (tree: RuleGroup, groupId: string): RuleGroup => {
    if (!groupId || isRootId(groupId)) {
        return tree;
    }
    const target: RuleGroup | null = findGroupById(tree, groupId);
    if (!target) {
        return tree;
    }
    const targetId: string = target.id ?? groupId;
    const parent: RuleGroup | null = findGroupContainingGroup(tree, targetId) ?? tree;
    return updateNode(tree, parent.id ?? ROOT_ID_PLACEHOLDER, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        return {
            ...node,
            rules: safeRules(node).filter((item: RuleItem): boolean => !(isRuleGroup(item) && item.id === targetId))
        };
    });
};

export const cloneGroupById: (
    tree: RuleGroup,
    groupId: string,
    idFactory?: IdFactory
) => RuleGroup = (tree: RuleGroup, groupId: string, idFactory: IdFactory = createId): RuleGroup => {
    if (!groupId || isRootId(groupId)) {
        return tree;
    }
    const source: RuleGroup | null = findGroupById(tree, groupId);
    if (!source) {
        return tree;
    }
    const parent: RuleGroup | null = findGroupContainingGroup(tree, groupId) ?? tree;
    const clone: RuleGroup = {
        ...cloneGroup(source),
        id: idFactory('group-')
    };
    return updateNode(tree, parent.id ?? ROOT_ID_PLACEHOLDER, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        const newRules: RuleItem[] = [];
        let inserted: boolean = false;
        for (const item of safeRules(node)) {
            newRules.push(item);
            if (isRuleGroup(item) && item.id === groupId) {
                newRules.push(clone);
                inserted = true;
            }
        }
        if (!inserted) {
            newRules.push(clone);
        }
        return { ...node, rules: newRules };
    });
};

export const lockGroupById: (
    tree: RuleGroup,
    groupId: string,
    locked?: boolean
) => RuleGroup = (tree: RuleGroup, groupId: string, locked?: boolean): RuleGroup => {
    const target: RuleGroup | null = findGroupById(tree, groupId);
    if (!target) {
        return tree;
    }
    const next: boolean = locked ?? !target.locked;
    const lockAll: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => ({
        ...group,
        locked: next,
        rules: safeRules(group).map((item: RuleItem): RuleItem => {
            if (isRuleGroup(item)) {
                return lockAll(item);
            }
            return { ...item, locked: next };
        })
    });
    return updateNode(tree, groupId, (item: RuleItem): RuleItem => (
        isRuleGroup(item) ? lockAll(item) : item
    ));
};

export const unlockGroupById: (
    tree: RuleGroup,
    groupId: string
) => RuleGroup = (tree: RuleGroup, groupId: string): RuleGroup => lockGroupById(tree, groupId, false);

export const updateGroup: (
    tree: RuleGroup,
    groupId: string,
    update: Partial<RuleGroup>
) => RuleGroup = (tree: RuleGroup, groupId: string, update: Partial<RuleGroup>): RuleGroup => {
    return updateNode(tree, groupId ?? ROOT_ID_PLACEHOLDER, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        return { ...node, ...update };
    });
};

export const updateRule: (
    tree: RuleGroup,
    ruleId: string,
    update: Partial<RuleModel>
) => RuleGroup = (tree: RuleGroup, ruleId: string, update: Partial<RuleModel>): RuleGroup => {
    const rule: RuleModel | null = findRuleById(tree, ruleId);
    if (!rule) {
        return tree;
    }
    return updateNode(tree, ruleId, (node: RuleItem): RuleItem => {
        if (isRuleGroup(node)) {
            return node;
        }
        return { ...node, ...update };
    });
};

export const updateRuleField: (
    tree: RuleGroup,
    ruleId: string,
    field: string
) => RuleGroup = (tree: RuleGroup, ruleId: string, field: string): RuleGroup => {
    return updateRule(tree, ruleId, { field, value: null });
};

export const updateRuleOperator: (
    tree: RuleGroup,
    ruleId: string,
    operator: string,
    preferredOperatorForType?: string
) => RuleGroup = (tree: RuleGroup, ruleId: string, operator: string, preferredOperatorForType?: string): RuleGroup => {
    const rule: RuleModel | null = findRuleById(tree, ruleId);
    if (!rule) {
        return tree;
    }
    let nextValue: RuleModelValue = rule.value;
    const wasIn: boolean = IN_FAMILY_OPERATORS.indexOf(rule.operator) > -1;
    const wasBetween: boolean = BETWEEN_FAMILY_OPERATORS.indexOf(rule.operator) > -1;
    const nowIn: boolean = IN_FAMILY_OPERATORS.indexOf(operator) > -1;
    const nowBetween: boolean = BETWEEN_FAMILY_OPERATORS.indexOf(operator) > -1;

    if (nowBetween) {
        if (Array.isArray(nextValue)) {
            const start: RuleModelValue = (nextValue[0] ?? null) as RuleModelValue;
            const end: RuleModelValue = (nextValue[1] ?? null) as RuleModelValue;
            nextValue = [start, end] as unknown as RuleModelValue;
        } else {
            nextValue = [null, null] as unknown as RuleModelValue;
        }
    } else if (nowIn) {
        if (!Array.isArray(nextValue)) {
            nextValue = [] as unknown as RuleModelValue;
        }
    } else if (wasIn || wasBetween) {
        if (Array.isArray(nextValue)) {
            nextValue = (nextValue[0] ?? null) as RuleModelValue;
        }
    }
    const normalized: RuleModel = { ...rule, operator, value: nextValue };
    if (!operator && preferredOperatorForType) {
        normalized.operator = preferredOperatorForType;
    }
    return updateRule(tree, ruleId, normalized);
};

export const updateRuleValue: (
    tree: RuleGroup,
    ruleId: string,
    value: RuleModelValue
) => RuleGroup = (tree: RuleGroup, ruleId: string, value: RuleModelValue): RuleGroup => {
    return updateRule(tree, ruleId, { value });
};

export const updateItemConnector: (
    tree: RuleGroup,
    itemId: string,
    connector: GroupCondition
) => RuleGroup = (tree: RuleGroup, itemId: string, connector: GroupCondition): RuleGroup => {
    const item: RuleItem | null = findItemInTree(tree, itemId);
    if (!item) {
        return tree;
    }
    return updateNode(tree, itemId, (node: RuleItem): RuleItem => {
        return { ...node, connector };
    });
};

export const flattenRules: (tree: RuleGroup) => RuleModel[] = (tree: RuleGroup): RuleModel[] => {
    const out: RuleModel[] = [];
    const visit: (group: RuleGroup) => void = (group: RuleGroup) => {
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                visit(item);
            } else {
                out.push(cloneRule(item));
            }
        }
    };
    visit(tree);
    return out;
};

export const getDepth: (tree: RuleGroup) => number = (tree: RuleGroup): number => {
    let max: number = 1;
    const visit: (group: RuleGroup, depth: number) => void = (group: RuleGroup, depth: number): void => {
        if (depth > max) {
            max = depth;
        }
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                visit(item, depth + 1);
            }
        }
    };
    visit(tree, 1);
    return max;
};

export const countRules: (tree: RuleGroup) => number = (tree: RuleGroup): number => {
    let total: number = 0;
    const visit: (group: RuleGroup) => void = (group: RuleGroup): void => {
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                visit(item);
            } else {
                total += 1;
            }
        }
    };
    visit(tree);
    return total;
};

export const countGroups: (tree: RuleGroup) => number = (tree: RuleGroup): number => {
    let total: number = 0;
    const visit: (group: RuleGroup) => void = (group: RuleGroup): void => {
        total += 1;
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                visit(item);
            }
        }
    };
    visit(tree);
    return total;
};

export const getNextGroupId: (tree: RuleGroup) => string = (tree: RuleGroup): string => {
    const groupIds: number[] = [];
    const visit: (group: RuleGroup) => void = (group: RuleGroup): void => {
        for (const item of safeRules(group)) {
            if (isRuleGroup(item)) {
                const match: RegExpExecArray | null = /^group(\d+)$/.exec(item.id ?? '');
                if (match) {
                    groupIds.push(Number(match[1]));
                }
                visit(item);
            }
        }
    };
    visit(tree);
    return `group${Math.max(0, ...groupIds) + 1}`;
};

export const findParentGroupByItemId: (tree: RuleGroup, itemId: string) => RuleGroup | null = (
    tree: RuleGroup,
    itemId: string
): RuleGroup | null => {
    for (const item of safeRules(tree)) {
        if (item.id === itemId) {
            return tree;
        }
        if (isRuleGroup(item)) {
            const parent: RuleGroup | null = findParentGroupByItemId(item, itemId);
            if (parent) {
                return parent;
            }
        }
    }
    return null;
};

const indexOfItem: (group: RuleGroup, itemId: string) => number = (
    group: RuleGroup,
    itemId: string
): number => safeRules(group).findIndex((item: RuleItem): boolean => item.id === itemId);

const isGroupPathLocked: (tree: RuleGroup, groupId: string, inherited?: boolean) => boolean = (
    tree: RuleGroup,
    groupId: string,
    inherited: boolean = false
): boolean => {
    const isLocked: boolean = inherited || Boolean(tree.locked);
    if (isRootId(groupId) || tree.id === groupId) {
        return isLocked;
    }
    for (const item of safeRules(tree)) {
        if (isRuleGroup(item) && isGroupPathLocked(item, groupId, isLocked)) {
            return true;
        }
    }
    return false;
};

const containsGroup: (ancestor: RuleGroup, candidateId: string) => boolean = (
    ancestor: RuleGroup,
    candidateId: string
): boolean => ancestor.id === candidateId || safeRules(ancestor).some((item: RuleItem): boolean => (
    isRuleGroup(item) && containsGroup(item, candidateId)
));

const resolveDestination: (tree: RuleGroup, target: DropTarget) => ResolvedDestination | null = (
    tree: RuleGroup,
    target: DropTarget
): ResolvedDestination | null => {
    const group: RuleGroup | null = findGroupById(tree, target.groupId);
    if (!group) {
        return null;
    }
    if (target.position === 'inside') {
        const targetGroup: RuleGroup | null = findGroupById(tree, target.targetId);
        return targetGroup === group ? { group, index: safeRules(group).length } : null;
    }
    if (target.position !== 'before' && target.position !== 'after') {
        return null;
    }
    const parent: RuleGroup | null = findParentGroupByItemId(tree, target.targetId);
    const index: number = parent ? indexOfItem(parent, target.targetId) : -1;
    if (parent !== group || index < 0) {
        return null;
    }
    return { group, index: target.position === 'after' ? index + 1 : index };
};

const isNoopMove: (tree: RuleGroup, payload: DragPayload, destination: ResolvedDestination) => boolean = (
    tree: RuleGroup,
    payload: DragPayload,
    destination: ResolvedDestination
): boolean => {
    const sourceParent: RuleGroup | null = findParentGroupByItemId(tree, payload.id);
    if (sourceParent !== destination.group) {
        return false;
    }
    const currentIndex: number = indexOfItem(sourceParent, payload.id);
    const adjustedIndex: number = currentIndex < destination.index ? destination.index - 1 : destination.index;
    return currentIndex === adjustedIndex;
};

export const canDrop: (tree: RuleGroup, payload: DragPayload, target: DropTarget) => boolean = (
    tree: RuleGroup,
    payload: DragPayload,
    target: DropTarget
): boolean => {
    if (!payload || !target || !payload.id || !target.targetId || !target.groupId) {
        return false;
    }
    const destination: ResolvedDestination | null = resolveDestination(tree, target);
    if (!destination || isGroupPathLocked(tree, destination.group.id ?? ROOT_GROUP_PLACEHOLDER)) {
        return false;
    }
    if (payload.kind === 'rule') {
        const source: RuleModel | null = findRuleById(tree, payload.id);
        const sourceParent: RuleGroup | null = findParentGroupByItemId(tree, payload.id);
        if (!source || source.locked || !sourceParent || isGroupPathLocked(tree, sourceParent.id ?? ROOT_GROUP_PLACEHOLDER)) {
            return false;
        }
    } else if (payload.kind === 'group') {
        if (isRootId(payload.id)) {
            return false;
        }
        const source: RuleGroup | null = findGroupById(tree, payload.id);
        if (!source || isGroupPathLocked(tree, payload.id) || containsGroup(source, destination.group.id ?? ROOT_GROUP_PLACEHOLDER)) {
            return false;
        }
    } else {
        return false;
    }
    return !isNoopMove(tree, payload, destination);
};

const removeItemById: (tree: RuleGroup, itemId: string) => RuleGroup = (
    tree: RuleGroup,
    itemId: string
): RuleGroup => {
    const parent: RuleGroup | null = findParentGroupByItemId(tree, itemId);
    if (!parent) {
        return tree;
    }
    return updateNode(tree, parent.id ?? ROOT_GROUP_PLACEHOLDER, (node: RuleItem): RuleItem => {
        if (!isRuleGroup(node)) {
            return node;
        }
        return { ...node, rules: safeRules(node).filter((item: RuleItem): boolean => item.id !== itemId) };
    });
};

const insertItemAt: (tree: RuleGroup, groupId: string, index: number, item: RuleItem) => RuleGroup = (
    tree: RuleGroup,
    groupId: string,
    index: number,
    item: RuleItem
): RuleGroup => updateNode(tree, groupId, (node: RuleItem): RuleItem => {
    if (!isRuleGroup(node)) {
        return node;
    }
    const rules: RuleItem[] = [...safeRules(node)];
    rules.splice(Math.max(0, Math.min(index, rules.length)), 0, item);
    return { ...node, rules };
});

const moveItem: (tree: RuleGroup, payload: DragPayload, target: DropTarget) => RuleGroup = (
    tree: RuleGroup,
    payload: DragPayload,
    target: DropTarget
): RuleGroup => {
    const destination: ResolvedDestination | null = resolveDestination(tree, target);
    if (!destination || !canDrop(tree, payload, target)) {
        return tree;
    }
    const sourceParent: RuleGroup | null = findParentGroupByItemId(tree, payload.id);
    const sourceIndex: number = sourceParent ? indexOfItem(sourceParent, payload.id) : -1;
    if (!sourceParent || sourceIndex < 0) {
        return tree;
    }
    const source: RuleItem | undefined = safeRules(sourceParent)[sourceIndex as number];
    if (!source || (payload.kind === 'rule' && isRuleGroup(source)) || (payload.kind === 'group' && !isRuleGroup(source))) {
        return tree;
    }
    const index: number = sourceParent === destination.group && sourceIndex < destination.index
        ? destination.index - 1
        : destination.index;
    const withoutSource: RuleGroup = removeItemById(tree, payload.id);
    return insertItemAt(withoutSource, destination.group.id ?? ROOT_GROUP_PLACEHOLDER, index, source);
};

export const moveRuleById: (tree: RuleGroup, ruleId: string, target: DropTarget) => RuleGroup = (
    tree: RuleGroup,
    ruleId: string,
    target: DropTarget
): RuleGroup => moveItem(tree, { id: ruleId, kind: 'rule' }, target);

export const moveGroupById: (tree: RuleGroup, groupId: string, target: DropTarget) => RuleGroup = (
    tree: RuleGroup,
    groupId: string,
    target: DropTarget
): RuleGroup => moveItem(tree, { id: groupId, kind: 'group' }, target);

export const ROOT_TREE_ID: string = ROOT_ID_PLACEHOLDER;

export const normalizeValueForOperator: (
    value: RuleModelValue,
    operator: string
) => RuleModelValue = (value: RuleModelValue, operator: string): RuleModelValue => {
    if (IN_FAMILY_OPERATORS.indexOf(operator) > -1) {
        return Array.isArray(value) ? value : [];
    }
    if (BETWEEN_FAMILY_OPERATORS.indexOf(operator) > -1) {
        if (Array.isArray(value)) {
            const arr: unknown[] = (value as unknown[]).map((v: unknown): RuleModelValue => (v ?? null) as RuleModelValue);
            while (arr.length < 2) { arr.push(null); }
            return arr as unknown as RuleModelValue;
        }
        return [null, null] as unknown as RuleModelValue;
    }
    if (Array.isArray(value)) {
        return (value[0] ?? null) as RuleModelValue;
    }
    return value;
};

export const isMultiValueOperator: (operator: string) => boolean = (operator: string): boolean => (
    !isSingleValueOperator(operator)
);

export const isItemLocked: (tree: RuleGroup, itemId: string) => boolean = (
    tree: RuleGroup,
    itemId: string
): boolean => {
    if (tree.locked) { return true; }
    let current: RuleItem | null = findItemInTree(tree, itemId);
    if (current?.locked) { return true; }
    let parent: RuleGroup | null = findParentGroupByItemId(tree, itemId);
    while (parent && parent !== tree) {
        if (parent.locked) { return true; }
        current = parent;
        parent = findParentGroupByItemId(tree, current.id ?? '');
    }
    return false;
};

export interface ConnectedEntry<T> {
    connector: GroupCondition;
    value: T;
}

export const splitByOr: <T>(entries: ConnectedEntry<T>[]) => T[][] = <T>(entries: ConnectedEntry<T>[]): T[][] => {
    const runs: T[][] = [];
    let current: T[] = [];
    for (const entry of entries) {
        if (entry.connector === 'or' && current.length > 0) {
            runs.push(current);
            current = [];
        }
        current.push(entry.value);
    }
    if (current.length > 0) { runs.push(current); }
    return runs;
};

export const joinByPrecedence: (runs: string[][]) => string = (runs: string[][]): string => runs
    .map((run: string[]): string => run.length > 1 && runs.length > 1 ? `(${run.join(' AND ')})` : run.join(' AND '))
    .join(' OR ');
