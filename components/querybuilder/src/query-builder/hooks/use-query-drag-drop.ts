import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DragEvent as BaseDragEvent, HelperEvent, IDraggable,
    useDraggable } from '@syncfusion/react-base';
import { CSS_CLASSES, DRAG_START_DISTANCE_PX } from '../constants';
import { QueryBuilderHookReturn, RuleItem } from '../types';
import { canDrop, findGroupInTree, findItemInTree, findParentGroupByItemId, getDropIndex, isItemLocked,
    safeRules } from '../utils/rule-tree';
import { getGroupChildBounds, ResolvedDrop, readIdAndKind, resolveDropFromDom, resolveDropMarker } from '../utils/drag-drop';
import { DragCallbacks, DragPayload, DropMarker, DropTarget } from '../internal-types';

const DRAG_SCOPE: string = 'query-builder-drag';
const DRAGGABLE_SELECTOR: string = '[data-rule-id], [data-group-id]';

interface QueryDragDropOptions {
    elementRef: React.RefObject<HTMLElement | null>;
    queryBuilder: QueryBuilderHookReturn | null;
    enabled: boolean;
    dragCallbacks?: DragCallbacks;
    moveItem: (payload: DragPayload, target: DropTarget) => boolean;
    dropMarker?: DropMarker | null;
    setDropMarker?: (marker: DropMarker | null) => void;
}

interface QueryDragDropResult {
    draggedId: string | null;
}

interface ActiveDrag {
    payload: DragPayload;
    item: RuleItem;
    sourceElement: HTMLElement;
}

const closestDraggableElement: (target: EventTarget | null | undefined) => HTMLElement | null = (
    target: EventTarget | null | undefined
): HTMLElement | null => (target instanceof Element ? target.closest<HTMLElement>(DRAGGABLE_SELECTOR) : null);

const getPointerPosition: (args: BaseDragEvent) => { clientX?: number; clientY?: number } = (
    args: BaseDragEvent
): { clientX?: number; clientY?: number } => {
    const event: (MouseEvent & TouchEvent) | undefined = args.event;
    return {
        clientX: event?.changedTouches?.[0]?.clientX ?? event?.clientX,
        clientY: event?.changedTouches?.[0]?.clientY ?? event?.clientY
    };
};

const buildDragHelper: (source: HTMLElement) => HTMLElement = (source: HTMLElement): HTMLElement => {
    const clone: HTMLElement = source.cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach((element: Element): void => element.removeAttribute('id'));
    clone.classList.add(CSS_CLASSES.DRAG_HELPER);
    clone.style.pointerEvents = 'none';
    document.body.appendChild(clone);
    return clone;
};

export const useQueryDragDrop: (options: QueryDragDropOptions) => QueryDragDropResult = (
    options: QueryDragDropOptions
): QueryDragDropResult => {
    const { elementRef, queryBuilder, enabled, dragCallbacks, moveItem, dropMarker, setDropMarker } = options;
    const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
    const dragHelperRef: React.RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const clearMarker: () => void = useCallback((): void => { setDropMarker?.(null); }, [setDropMarker]);
    const handleDragStart: (args: BaseDragEvent) => void = useCallback((args: BaseDragEvent): void => {
        if (!enabled || !queryBuilder) { args.cancel = true; return; }
        const sourceTarget: EventTarget | null = args.target ?? args.event?.target ?? null;
        const sourceElement: HTMLElement | null = closestDraggableElement(sourceTarget);
        const dragHandle: Element | null = sourceTarget instanceof Element
            ? sourceTarget.closest(`.${CSS_CLASSES.DRAG_HANDLE}`)
            : null;
        const payload: DragPayload | null = sourceElement && elementRef.current?.contains(sourceElement)
            ? readIdAndKind(sourceElement)
            : null;
        const isRoot: boolean = payload?.kind === 'group' && payload.id === queryBuilder.rule.id;
        const hasDragHandle: boolean = Boolean(sourceElement && (
            sourceElement.matches(`.${CSS_CLASSES.DRAG_HANDLE}`)
            || Array.from(sourceElement.querySelectorAll(`.${CSS_CLASSES.DRAG_HANDLE}`))
                .some((handle: Element): boolean => closestDraggableElement(handle) === sourceElement)
        ));
        const startedFromDragHandle: boolean = !hasDragHandle
            || Boolean(dragHandle && closestDraggableElement(dragHandle) === sourceElement);
        if (!sourceElement || !payload || isRoot || !startedFromDragHandle
            || isItemLocked(queryBuilder.rule, payload.id)) {
            args.cancel = true;
            return;
        }
        const item: RuleItem | null = findItemInTree(queryBuilder.rule, payload.id);
        if (!item) { args.cancel = true; return; }
        sourceElement.classList.add(CSS_CLASSES.DRAGGED);
        setActiveDrag({ payload, item, sourceElement });
        dragCallbacks?.onDragStart?.({ source: payload.id, draggedItem: item });
    }, [enabled, queryBuilder, elementRef, dragCallbacks]);

    const resolveDrop: (args: BaseDragEvent) => ResolvedDrop | null = useCallback((args: BaseDragEvent): ResolvedDrop | null => {
        const root: HTMLElement | null = elementRef.current;
        if (!activeDrag || !queryBuilder || !root) { return null; }
        const { clientX, clientY } = getPointerPosition(args);
        const pointed: HTMLElement | null = clientX !== undefined && clientY !== undefined
            ? document.elementFromPoint(clientX, clientY) as HTMLElement | null
            : null;
        const targetElement: HTMLElement | null = closestDraggableElement(pointed ?? args.target);
        const targetId: string | undefined = (targetElement && readIdAndKind(targetElement))?.id;
        if (!targetElement || !targetId || !root.contains(targetElement)
            || isItemLocked(queryBuilder.rule, targetId)) { return null; }
        return resolveDropFromDom(targetElement, clientY, activeDrag.payload.id, activeDrag.payload.kind);
    }, [elementRef, activeDrag, queryBuilder]);

    const handleDrag: (args: BaseDragEvent) => void = useCallback((args: BaseDragEvent): void => {
        const root: HTMLElement | null = elementRef.current;
        const { clientX, clientY } = getPointerPosition(args);
        if (!enabled || !activeDrag || !queryBuilder || !root || clientY === undefined) {
            clearMarker();
            return;
        }
        const pointerTarget: HTMLElement | null = clientX !== undefined
            ? document.elementFromPoint(clientX, clientY) as HTMLElement | null
            : args.target ?? null;
        const targetElement: HTMLElement | null = closestDraggableElement(pointerTarget);
        const target: DragPayload | null = targetElement ? readIdAndKind(targetElement) : null;
        if (!pointerTarget || !targetElement || !target || !root.contains(pointerTarget)
            || isItemLocked(queryBuilder.rule, target.id)) {
            clearMarker();
            return;
        }
        const marker: DropMarker | null = resolveDropMarker(
            queryBuilder.rule,
            target.kind,
            target.id,
            clientY,
            targetElement.getBoundingClientRect(),
            Boolean(pointerTarget.closest(`.${CSS_CLASSES.GROUP_HEADER}`)),
            target.kind === 'group'
                ? getGroupChildBounds(targetElement)
                : undefined
        );
        if (!marker || !canDrop(queryBuilder.rule, activeDrag.payload, marker.target)) {
            clearMarker();
            return;
        }
        setDropMarker?.(marker);
    }, [enabled, elementRef, activeDrag, queryBuilder, clearMarker, setDropMarker]);

    const handleDragStop: (args: BaseDragEvent) => void = useCallback((args: BaseDragEvent): void => {
        if (activeDrag && queryBuilder) {
            const { payload, item, sourceElement } = activeDrag;
            let committedTarget: string | null = null;
            let committedIndex: number = -1;
            const resolved: ResolvedDrop | null = dropMarker
                ? { payload, target: dropMarker.target, position: dropMarker.position }
                : resolveDrop(args);
            if (resolved && enabled && canDrop(queryBuilder.rule, payload, resolved.target)) {
                moveItem(payload, resolved.target);
                committedTarget = resolved.target.groupId;
                committedIndex = getDropIndex(resolved.target, queryBuilder.rule);
                const sourceParent: ReturnType<typeof findParentGroupByItemId> =
                    findParentGroupByItemId(queryBuilder.rule, payload.id);
                const destinationGroup: ReturnType<typeof findGroupInTree> =
                    findGroupInTree(queryBuilder.rule, resolved.target.groupId);
                const sourceIndex: number = sourceParent
                    ? safeRules(sourceParent).findIndex((candidate: RuleItem): boolean => candidate.id === payload.id)
                    : -1;
                if (sourceParent === destinationGroup && sourceIndex >= 0 && sourceIndex < committedIndex) {
                    committedIndex--;
                }
            }
            dragCallbacks?.onDragStop?.({
                source: payload.id,
                draggedItem: item,
                target: committedTarget,
                insertIndex: committedIndex,
                event: (args.event ?? args) as Event
            });
            sourceElement.classList.remove(CSS_CLASSES.DRAGGED);
        }
        setActiveDrag(null);
        clearMarker();
        dragHelperRef.current?.remove();
        dragHelperRef.current = null;
    }, [enabled, activeDrag, queryBuilder, dropMarker, moveItem, dragCallbacks, resolveDrop, clearMarker]);

    const helper: (args: HelperEvent) => HTMLElement | null = useCallback((args: HelperEvent): HTMLElement | null => {
        const origin: EventTarget | HTMLElement | null = args.sender?.target ?? args.element ?? null;
        const source: HTMLElement | null = closestDraggableElement(origin);
        if (!source) { return null; }
        const clone: HTMLElement = buildDragHelper(source);
        dragHelperRef.current = clone;
        return clone;
    }, []);

    const dragOptions: IDraggable = useMemo<IDraggable>(() => ({
        scope: DRAG_SCOPE,
        distance: enabled ? DRAG_START_DISTANCE_PX : Number.MAX_SAFE_INTEGER,
        dragArea: 'body',
        dragTarget: DRAGGABLE_SELECTOR,
        clone: true,
        helper,
        onDragStart: handleDragStart,
        onDrag: handleDrag as never,
        onDragStop: handleDragStop
    }), [enabled, helper, handleDrag, handleDragStart, handleDragStop]);

    useDraggable(elementRef as React.RefObject<HTMLElement>, dragOptions);

    useEffect((): (() => void) => (): void => {
        dragHelperRef.current?.remove();
        dragHelperRef.current = null;
    }, []);

    return { draggedId: activeDrag?.payload.id ?? null };
};
