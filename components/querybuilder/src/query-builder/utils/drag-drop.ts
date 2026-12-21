import { CSS_CLASSES, DRAG_DROP_THRESHOLD_PX } from '../constants';
import { DropPosition, RuleGroup } from '../types';
import { DragPayload, DropMarker, DropTarget } from '../internal-types';
import { findGroupInTree, findParentGroupByItemId, safeRules } from './rule-tree';

export const readIdAndKind: (source: HTMLElement | undefined) => DragPayload | null = (
    source: HTMLElement | undefined
): DragPayload | null => {
    if (!source) { return null; }
    const ruleId: string | null | undefined = source.getAttribute('data-rule-id');
    if (ruleId) { return { id: ruleId, kind: 'rule' }; }
    const groupId: string | null | undefined = source.getAttribute('data-group-id');
    if (groupId) { return { id: groupId, kind: 'group' }; }
    return null;
};

export interface ResolvedDrop {
    payload: DragPayload;
    target: DropTarget;
    position: DropPosition;
}

export const getGroupChildBounds: (groupElement: HTMLElement) => DOMRect[] = (
    groupElement: HTMLElement
): DOMRect[] => {
    const rulesElement: HTMLElement | null = groupElement.querySelector(
        `:scope > .${CSS_CLASSES.GROUP_BODY} > .${CSS_CLASSES.GROUP_RULES}`
    );
    if (!rulesElement) { return []; }
    return Array.from(rulesElement.children)
        .filter((child: Element): boolean => child.hasAttribute('data-rule-id') || child.hasAttribute('data-group-id'))
        .map((child: Element): DOMRect => child.getBoundingClientRect());
};

export const getDropPosition: (
    clientY: number,
    bounds: DOMRect,
    kind: DragPayload['kind'],
    isRoot?: boolean
) => DropPosition = (
    clientY: number,
    bounds: DOMRect,
    kind: DragPayload['kind'],
    isRoot: boolean = false
): DropPosition => {
    if (kind === 'rule') {
        return clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    }
    if (isRoot) { return 'inside'; }
    const offsetY: number = clientY - bounds.top;
    return offsetY < DRAG_DROP_THRESHOLD_PX
        ? 'before'
        : offsetY > bounds.height - DRAG_DROP_THRESHOLD_PX ? 'after' : 'inside';
};

export const resolveDropMarker: (
    tree: RuleGroup,
    kind: DragPayload['kind'],
    id: string,
    clientY: number,
    bounds: DOMRect,
    overHeader?: boolean,
    childBounds?: DOMRect[]
) => DropMarker | null = (
    tree: RuleGroup,
    kind: DragPayload['kind'],
    id: string,
    clientY: number,
    bounds: DOMRect,
    overHeader: boolean = false,
    childBounds: DOMRect[] = []
): DropMarker | null => {
    if (overHeader && kind === 'rule') { return null; }
    if (kind === 'rule') {
        const parent: RuleGroup | null = findParentGroupByItemId(tree, id);
        if (!parent) { return null; }
        const position: DropPosition = getDropPosition(clientY, bounds, 'rule');
        return { owner: id, id, position, target: { targetId: id, groupId: parent.id ?? tree.id ?? id, position } };
    }
    const group: RuleGroup | null = findGroupInTree(tree, id);
    if (!group) { return null; }
    const rules: RuleGroup['rules'] = safeRules(group);
    if (overHeader && rules.length > 0) { return null; }
    if (rules.length === 0) {
        return { owner: id, id, position: 'inside', target: { targetId: id, groupId: id, position: 'inside' } };
    }
    const gapIndex: number = childBounds.reduce(
        (found: number, rect: DOMRect, index: number): number => (rect.bottom <= clientY ? index : found), -1
    );
    if (gapIndex >= 0 && gapIndex < rules.length - 1 && childBounds[gapIndex + 1]?.top >= clientY) {
        const previousId: string = rules[gapIndex as number].id ?? '';
        return {
            owner: id, id: previousId, position: 'after',
            target: { targetId: previousId, groupId: id, position: 'after' }
        };
    }
    if (clientY < bounds.top + bounds.height / 2) {
        const firstId: string = rules[0].id ?? '';
        return { owner: id, id: firstId, position: 'before', target: { targetId: firstId, groupId: id, position: 'before' } };
    }
    if (group !== tree) { return null; }
    const lastId: string = rules[rules.length - 1].id ?? '';
    return { owner: id, id, position: 'after', target: { targetId: lastId, groupId: id, position: 'after' } };
};

export const resolveDropFromDom: (
    cursorTarget: HTMLElement | null | undefined,
    cursorClientY: number | undefined,
    sourceId: string,
    sourceKind: DragPayload['kind']
) => ResolvedDrop | null = (
    cursorTarget: HTMLElement | null | undefined,
    cursorClientY: number | undefined,
    sourceId: string,
    sourceKind: DragPayload['kind']
): ResolvedDrop | null => {
    if (!cursorTarget || cursorClientY === undefined || !sourceId) { return null; }
    const headerGroupId: string | null = cursorTarget.closest(`.${CSS_CLASSES.GROUP_HEADER}`)
        ? cursorTarget.closest<HTMLElement>('[data-group-id]')?.getAttribute('data-group-id') ?? null
        : null;
    if (headerGroupId) {
        const dropGroup: HTMLElement | null = cursorTarget.closest<HTMLElement>('[data-group-id]');
        if (dropGroup?.querySelector('[data-rule-id], [data-group-id]')) { return null; }
        return {
            payload: { id: sourceId, kind: sourceKind },
            target: { targetId: headerGroupId, groupId: headerGroupId, position: 'inside' },
            position: 'inside'
        };
    }
    const droppable: HTMLElement | null = cursorTarget.closest<HTMLElement>('[data-rule-id]')
        ?? cursorTarget.closest<HTMLElement>('[data-group-id]');
    if (!droppable) { return null; }
    const bounds: DOMRect = droppable.getBoundingClientRect();
    const ruleId: string | null = droppable.getAttribute('data-rule-id');
    const groupId: string | null = droppable.getAttribute('data-group-id');
    let position: DropPosition;
    if (ruleId) {
        position = getDropPosition(cursorClientY, bounds, 'rule');
    } else if (groupId) {
        const parentGroup: HTMLElement | null = droppable.parentElement
            ?.closest<HTMLElement>('[data-group-id]') ?? null;
        position = getDropPosition(cursorClientY, bounds, 'group', !parentGroup);
    } else {
        return null;
    }
    if (ruleId) {
        if (position === 'inside') { return null; }
        const parentGroup: HTMLElement | null = droppable.parentElement
            ?.closest<HTMLElement>('[data-group-id]') ?? null;
        if (!parentGroup) { return null; }
        const parentGroupId: string | null = parentGroup.getAttribute('data-group-id');
        if (!parentGroupId) { return null; }
        return {
            payload: { id: sourceId, kind: sourceKind },
            target: { targetId: ruleId, groupId: parentGroupId, position },
            position
        };
    }
    if (groupId) {
        if (position === 'inside') {
            return {
                payload: { id: sourceId, kind: sourceKind },
                target: { targetId: groupId, groupId, position: 'inside' },
                position: 'inside'
            };
        }
        const parentGroup: HTMLElement | null = droppable.parentElement
            ?.closest<HTMLElement>('[data-group-id]') ?? null;
        if (!parentGroup) {
            return {
                payload: { id: sourceId, kind: sourceKind },
                target: { targetId: groupId, groupId, position: 'inside' },
                position: 'inside'
            };
        }
        const parentGroupId: string | null = parentGroup.getAttribute('data-group-id');
        if (!parentGroupId) { return null; }
        return {
            payload: { id: sourceId, kind: sourceKind },
            target: { targetId: groupId, groupId: parentGroupId, position },
            position
        };
    }
    return null;
};
