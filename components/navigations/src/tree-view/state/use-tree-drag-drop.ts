import { RefObject, useCallback, useEffect, useMemo, useRef, Dispatch } from 'react';
import { useDraggable, remove as removeElement, closest, DragEvent, HelperEvent, Browser } from '@syncfusion/react-base';
import { TreeNodeId, TreeViewFieldMapping, TreeViewDragDropPosition, TreeViewItemDragStartEvent, TreeViewItemDragEvent, TreeViewItemDragEndEvent } from '../types';
import { TreeViewState, TreeViewAction, TreeNodeMap, ChildIndexMap } from '../internal-types';
import { TREE_VIEW_CLASSES, COMMON_CLASSES } from '../../common/constants';
import { buildDragHelperElement, setHelperIcon, disposeDragHelper } from './use-drag-helper';
import { isAncestorOf, collectDescendantsSet } from './tree-view-reducer';
import { computeProcessedData } from '../data/drag-move-processor';
import { AUTOSCROLL_STEP, AUTOSCROLL_INTERVAL } from '../constants';

const HANDLE_SELECTOR: string = '.' + TREE_VIEW_CLASSES.ITEM + ':not(.' + TREE_VIEW_CLASSES.DISABLED + '):not(.' + TREE_VIEW_CLASSES.LOADING + ')';
const ABORT_SELECTOR: string = '.' + TREE_VIEW_CLASSES.DRAG_HELPER + ', ' + '.' + TREE_VIEW_CLASSES.EDIT_INPUT + ', ' + '.' + TREE_VIEW_CLASSES.ITEM_CHECKBOX;
const EXTERNAL_DROPPABLE_SELECTOR: string = '.' + COMMON_CLASSES.EXTERNAL_DROPPABLE;

/**
 * Configuration for `useTreeDragDrop`.
 *
 * @private
 */
export interface UseTreeDragDropOptions {
    enabled: boolean;
    state: TreeViewState;
    dispatch: Dispatch<TreeViewAction>;
    nodeMap: TreeNodeMap;
    childIndex: ChildIndexMap;
    rootRef: RefObject<HTMLElement | null>;
    selectedIds: ReadonlySet<TreeNodeId>;
    dataSource?: readonly unknown[] | null;
    fields?: TreeViewFieldMapping;
    mode?: 'hierarchical' | 'self-referential';
    dragArea?: string | HTMLElement;
    tailMode?: boolean;
    onItemDragStart?: (event: TreeViewItemDragStartEvent) => void;
    onItemDrag?: (event: TreeViewItemDragEvent) => void;
    onItemDragEnd?: (event: TreeViewItemDragEndEvent) => void;
}

/**
 * Public result of `useTreeDragDrop`.
 *
 * @private
 */
export interface UseTreeDragDropResult {
    draggingIds: ReadonlySet<TreeNodeId>;
    dropTarget: { id: TreeNodeId; position: TreeViewDragDropPosition } | null;
    indicatorClassName: (id: TreeNodeId) => string | undefined;
}

type DragPointerEvent = MouseEvent & TouchEvent;

const resolveDragSender: (args: DragEvent) => DragPointerEvent | undefined =
    (args: DragEvent): DragPointerEvent | undefined => {
        const event: DragPointerEvent | undefined = args.event;
        if (event) { return event; }
        const sender: DragPointerEvent | undefined = (args as unknown as { sender?: DragPointerEvent }).sender;
        return sender;
    };

const buildIndicatorClassName: (
    dropTarget: { id: TreeNodeId; position: TreeViewDragDropPosition } | null,
    id: TreeNodeId
) => string | undefined =
    (dropTarget: { id: TreeNodeId; position: TreeViewDragDropPosition } | null, id: TreeNodeId): string | undefined => {
        if (!dropTarget || dropTarget.id !== id) { return undefined; }
        if (dropTarget.position === 'before') { return TREE_VIEW_CLASSES.DROP_BEFORE; }
        if (dropTarget.position === 'after') { return TREE_VIEW_CLASSES.DROP_AFTER; }
        if (dropTarget.position === 'child') { return TREE_VIEW_CLASSES.DROP_CHILD; }
        if (dropTarget.position === 'invalid') { return TREE_VIEW_CLASSES.DROP_INVALID; }
        return undefined;
    };

const findTreeItemFromElement: (el: HTMLElement | null) => HTMLElement | null =
    (el: HTMLElement | null): HTMLElement | null => {
        let cursor: HTMLElement | null = el;
        while (cursor) {
            if (cursor.classList && cursor.classList.contains(TREE_VIEW_CLASSES.ITEM)) { return cursor; }
            cursor = cursor.parentElement;
        }
        return null;
    };

const resolvePointerCoordinates: (sender: DragPointerEvent | undefined) => { clientX: number; clientY: number } =
    (sender: DragPointerEvent | undefined): { clientX: number; clientY: number } => {
        const touch: Touch | undefined = sender?.changedTouches?.[0] ?? sender?.touches?.[0];
        return {
            clientX: sender?.clientX ?? touch?.clientX ?? 0,
            clientY: sender?.clientY ?? touch?.clientY ?? 0
        };
    };

const resolveElementUnderPointer: (clientX: number, clientY: number, helper: HTMLElement | null) => HTMLElement | null =
    (clientX: number, clientY: number, helper: HTMLElement | null): HTMLElement | null => {
        if (typeof document === 'undefined') { return null; }
        let stack: Element[];
        if (typeof document.elementsFromPoint === 'function') {
            stack = Array.from(document.elementsFromPoint(clientX, clientY));
        } else {
            const single: Element | null = document.elementFromPoint(clientX, clientY) as Element | null;
            stack = single ? [single] : [];
        }
        for (let i: number = 0; i < stack.length; i++) {
            const el: Element | null = stack[i as number];
            if (!el) { continue; }
            if (helper && (el === helper || helper.contains(el) || (el.contains && el.contains(helper)))) { continue; }
            return el as HTMLElement;
        }
        return null;
    };

const idFromRowElement: (el: HTMLElement) => TreeNodeId | null =
    (el: HTMLElement): TreeNodeId | null => {
        const raw: string | null = el.getAttribute('data-id');
        if (raw === null || raw === '') { return null; }
        return raw;
    };

const computeDropPosition: (targetLi: HTMLElement, clientY: number) => TreeViewDragDropPosition =
    (targetLi: HTMLElement, clientY: number): TreeViewDragDropPosition => {
        const rect: DOMRect = targetLi.getBoundingClientRect();
        const offset: number = clientY - rect.top;
        if (rect.height <= 0) { return 'child'; }
        const ratio: number = offset / rect.height;
        if (ratio < 0.25) { return 'before'; }
        if (ratio > 0.75) { return 'after'; }
        return 'child';
    };

const validateDrop: (
    draggedIds: ReadonlyArray<TreeNodeId>,
    targetId: TreeNodeId,
    position: TreeViewDragDropPosition,
    nodeMap: TreeNodeMap,
    childIndex: ChildIndexMap
) => TreeViewDragDropPosition =
    (draggedIds: ReadonlyArray<TreeNodeId>, targetId: TreeNodeId, position: TreeViewDragDropPosition,
     nodeMap: TreeNodeMap, childIndex: ChildIndexMap): TreeViewDragDropPosition => {
        const targetNode: { isDisabled: boolean } | undefined = nodeMap.get(targetId);
        if (!targetNode) { return 'invalid'; }
        if (targetNode.isDisabled) { return 'invalid'; }
        if (draggedIds.length === 0) { return 'invalid'; }
        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            if (isAncestorOf(id, targetId, nodeMap)) { return 'invalid'; }
            if (position === 'child') {
                const descendants: Set<TreeNodeId> = collectDescendantsSet(id, childIndex);
                if (descendants.has(targetId)) { return 'invalid'; }
            }
        }
        return position;
    };

const resolveDragArea: (area: string | HTMLElement | undefined) => HTMLElement | string | undefined =
    (area: string | HTMLElement | undefined): HTMLElement | string | undefined => {
        if (!area) { return undefined; }
        if (typeof area !== 'string') { return area; }
        if (typeof document === 'undefined') { return area; }
        return document.querySelector(area) as HTMLElement || area;
    };

const AUTOSCROLL_TOP_EDGE: number = 30;
const AUTOSCROLL_BOTTOM_EDGE: number = 60;

const isScrollable: (el: Element) => boolean =
    (el: Element): boolean => {
        if (el.scrollHeight <= el.clientHeight) { return false; }
        const overflowY: string = window.getComputedStyle(el).overflowY;
        return overflowY === 'auto' || overflowY === 'scroll';
    };

const getScrollParent: (node: Element | null) => Element | null =
    (node: Element | null): Element | null => {
        let cursor: Element | null = node;
        while (cursor) {
            if (isScrollable(cursor)) { return cursor; }
            cursor = cursor.parentElement;
        }
        const page: Element | null = document.scrollingElement;
        return page && page.scrollHeight > page.clientHeight ? page : null;
    };

export const useTreeDragDrop: (options: UseTreeDragDropOptions) => UseTreeDragDropResult =
    (options: UseTreeDragDropOptions): UseTreeDragDropResult => {
        const { enabled, state, dispatch, nodeMap, childIndex, rootRef, selectedIds,
            dataSource = null,
            fields = {},
            mode = 'self-referential',
            dragArea, tailMode = false, onItemDragStart, onItemDrag, onItemDragEnd }: UseTreeDragDropOptions = options;

        const dataSourceRef: RefObject<readonly unknown[] | null> = useRef<readonly unknown[] | null>(dataSource);
        useEffect((): void => { dataSourceRef.current = dataSource; }, [dataSource]);

        const draggingIdsRef: RefObject<TreeNodeId[]> = useRef<TreeNodeId[]>([]);
        const draggedDataRef: RefObject<unknown[]> = useRef<unknown[]>([]);
        const helperRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
        const dropTargetRef: RefObject<{ id: TreeNodeId; position: TreeViewDragDropPosition } | null> =
            useRef<{ id: TreeNodeId; position: TreeViewDragDropPosition } | null>(null);

        const scrollTimerRef: RefObject<number | null> = useRef<number | null>(null);

        const scrollDirectionRef: RefObject<1 | -1 | 0> = useRef<1 | -1 | 0>(0);
        const scrollParentRef: RefObject<Element | null> = useRef<Element | null>(null);

        const clearTimer: () => void = useCallback((): void => {
            scrollDirectionRef.current = 0;
            scrollParentRef.current = null;
            if (scrollTimerRef.current !== null) {
                window.clearInterval(scrollTimerRef.current);
                scrollTimerRef.current = null;
            }
        }, []);

        const tick: () => void = useCallback((): void => {
            const scrollParent: Element | null = scrollParentRef.current;
            const delta: number = scrollDirectionRef.current * AUTOSCROLL_STEP;
            if (!scrollParent || delta === 0) { return; }
            scrollParent.scrollBy(0, delta);
            const helper: HTMLElement | null = helperRef.current;
            if (helper && scrollParent.contains(helper)) {
                const top: number = parseFloat(helper.style.top);
                if (Number.isFinite(top)) { helper.style.top = (top + delta) + 'px'; }
            }
        }, []);

        const autoScroll: (y: number) => void =
            useCallback((y: number): void => {
                const scrollParent: Element | null = getScrollParent(rootRef.current);
                let direction: 1 | -1 | 0 = 0;
                if (scrollParent) {
                    const rect: DOMRect = scrollParent.getBoundingClientRect();
                    const top: number = Math.max(rect.top, 0);
                    const bottom: number = Math.min(rect.bottom, window.innerHeight);
                    if (y <= top + AUTOSCROLL_TOP_EDGE) {
                        direction = -1;
                    } else if (y >= bottom - AUTOSCROLL_BOTTOM_EDGE) {
                        direction = 1;
                    }
                }
                if (direction === 0) {
                    clearTimer();
                    return;
                }
                scrollDirectionRef.current = direction;
                scrollParentRef.current = scrollParent;
                if (scrollTimerRef.current === null) {
                    scrollTimerRef.current = window.setInterval(tick, AUTOSCROLL_INTERVAL);
                }
            }, [rootRef, clearTimer, tick]);

        const draggableOptions: Parameters<typeof useDraggable>[1] = useMemo(() => ({
            clone: true,
            enableTailMode: true,
            isPreventSelect: true,
            enableTapHold: true,
            tapHoldThreshold: 100,
            dragTarget: HANDLE_SELECTOR,
            abort: ABORT_SELECTOR,
            ...(tailMode ? {} : { cursorAt: { top: Browser.isDevice ? 100 : -20, left: 0 } }),
            dragArea: resolveDragArea(dragArea) as HTMLElement | string | undefined,
            helper: (event: HelperEvent): HTMLElement | null => {
                if (!enabled) { return null; }
                const target: HTMLElement | null = findTreeItemFromElement(event.sender?.target as HTMLElement | null);
                if (!target) { return null; }
                const id: TreeNodeId | null = idFromRowElement(target);
                if (id === null) { return null; }
                let sourceNode: { isDisabled: boolean; raw: unknown } | undefined = nodeMap.get(id);
                if (sourceNode === undefined) {
                    const numericId: number = Number(id);
                    if (Number.isFinite(numericId) && String(numericId) === id) {
                        sourceNode = nodeMap.get(numericId);
                    }
                }
                if (!sourceNode || sourceNode.isDisabled) { return null; }

                let ids: TreeNodeId[];
                if (selectedIds.has(id)) {
                    ids = Array.from(selectedIds);
                } else {
                    ids = [id];
                }
                const data: unknown[] = ids.map((d: TreeNodeId): unknown => nodeMap.get(d)?.raw);
                draggingIdsRef.current = ids;
                draggedDataRef.current = data;

                const wrapper: HTMLElement = buildDragHelperElement(target, ids.length, 'before');
                helperRef.current = wrapper;
                const host: HTMLElement = document.body;
                host.appendChild(wrapper);
                return wrapper;
            },
            onDragStart: (args: DragEvent): void => {
                if (!enabled) { return; }
                const ids: TreeNodeId[] = draggingIdsRef.current;
                if (ids.length === 0) { return; }
                const data: unknown[] = draggedDataRef.current;
                const event: TreeViewItemDragStartEvent = {
                    cancel: false,
                    draggedNodes: ids,
                    draggedData: data,
                    event: resolveDragSender(args) as MouseEvent & TouchEvent
                };
                if (onItemDragStart) {
                    onItemDragStart(event);
                }
                if (event.cancel) {
                    draggingIdsRef.current = [];
                    draggedDataRef.current = [];
                    return;
                }
                dispatch({ type: 'BEGIN_DRAG', ids: ids });
            },
            onDrag: (args: DragEvent): void => {
                if (!enabled) { return; }
                const sender: DragPointerEvent | undefined = resolveDragSender(args);
                const { clientX, clientY }: { clientX: number; clientY: number } = resolvePointerCoordinates(sender);
                autoScroll(clientY);
                const elAtPoint: HTMLElement | null = resolveElementUnderPointer(clientX, clientY, helperRef.current);
                const targetRow: HTMLElement | null = findTreeItemFromElement(elAtPoint);
                if (!targetRow) {
                    const externalDroppable: Element | null = elAtPoint
                        ? closest(elAtPoint, EXTERNAL_DROPPABLE_SELECTOR)
                        : null;
                    if (externalDroppable) {
                        dropTargetRef.current = null;
                        dispatch({ type: 'UPDATE_DROP_TARGET', target: null });
                        if (helperRef.current) {
                            setHelperIcon(helperRef.current, 'child');
                        }
                        if (onItemDrag) {
                            onItemDrag({
                                draggedNodes: draggingIdsRef.current,
                                draggedData: draggedDataRef.current,
                                targetNode: undefined,
                                dropPosition: 'child',
                                event: sender as MouseEvent & TouchEvent
                            });
                        }
                        return;
                    }
                    dropTargetRef.current = null;
                    dispatch({ type: 'UPDATE_DROP_TARGET', target: null });
                    if (helperRef.current) {
                        setHelperIcon(helperRef.current, 'invalid');
                    }
                    if (onItemDrag) {
                        onItemDrag({
                            draggedNodes: draggingIdsRef.current,
                            draggedData: draggedDataRef.current,
                            targetNode: undefined,
                            dropPosition: 'none',
                            event: sender as MouseEvent & TouchEvent
                        });
                    }
                    return;
                }
                const targetId: TreeNodeId | null = idFromRowElement(targetRow);
                if (targetId === null) { return; }
                const rawPosition: TreeViewDragDropPosition = computeDropPosition(targetRow, clientY);
                const position: TreeViewDragDropPosition = validateDrop(
                    draggingIdsRef.current, targetId, rawPosition, nodeMap, childIndex
                );
                dropTargetRef.current = { id: targetId, position: position };
                dispatch({ type: 'UPDATE_DROP_TARGET', target: { id: targetId, position: position } });
                if (helperRef.current) {
                    setHelperIcon(helperRef.current, position);
                }
                if (onItemDrag) {
                    onItemDrag({
                        draggedNodes: draggingIdsRef.current,
                        draggedData: draggedDataRef.current,
                        targetNode: targetId,
                        dropPosition: position,
                        event: sender as MouseEvent & TouchEvent
                    });
                }
            },
            onDragStop: (args: DragEvent): void => {
                clearTimer();
                if (!enabled) {
                    disposeDragHelper(helperRef.current);
                    helperRef.current = null;
                    return;
                }
                const target: { id: TreeNodeId; position: TreeViewDragDropPosition } | null = dropTargetRef.current;

                const draggedIds: TreeNodeId[] = draggingIdsRef.current;
                const draggedRaw: unknown[] = draggedDataRef.current;
                const dropPosition: TreeViewDragDropPosition = target?.position ?? 'none';
                const targetId: TreeNodeId | undefined = target?.id;

                let moves: TreeViewItemDragEndEvent['moves'];
                let processedData: unknown[] | undefined;
                if (targetId !== undefined
                    && (dropPosition === 'before' || dropPosition === 'after' || dropPosition === 'child')
                    && nodeMap.has(targetId)
                    && dataSourceRef.current !== null) {
                    const computed: { moves: NonNullable<TreeViewItemDragEndEvent['moves']>; processedData: unknown[] | null } =
                        computeProcessedData({
                            dataSource: dataSourceRef.current,
                            fields: fields,
                            mode: mode,
                            draggedIds: draggedIds,
                            targetId: targetId,
                            position: dropPosition
                        });
                    moves = computed.moves;
                    processedData = computed.processedData === null ? undefined : computed.processedData;
                }

                const event: TreeViewItemDragEndEvent = {
                    cancel: false,
                    draggedNodes: draggedIds,
                    draggedData: draggedRaw,
                    targetNode: targetId,
                    dropPosition: dropPosition,
                    moves: moves,
                    processedData: processedData,
                    event: resolveDragSender(args) as MouseEvent & TouchEvent
                };

                if (onItemDragEnd) {
                    onItemDragEnd(event);
                }

                if (target && (target.position === 'before' || target.position === 'after' || target.position === 'child')) {
                    dispatch({
                        type: 'MOVE_NODES',
                        ids: draggedIds,
                        targetId: target.id,
                        position: target.position
                    });
                } else {
                    dispatch({ type: 'END_DRAG' });
                }
                disposeDragHelper(helperRef.current);
                helperRef.current = null;
                dropTargetRef.current = null;
                draggingIdsRef.current = [];
                draggedDataRef.current = [];
            }
        }), [nodeMap, childIndex, selectedIds, dragArea, fields, mode, enabled, tailMode,
            onItemDragStart, onItemDrag, onItemDragEnd, clearTimer, autoScroll]);

        useDraggable(rootRef as RefObject<HTMLElement>, draggableOptions);

        useEffect((): (() => void) => {
            return (): void => {
                clearTimer();
                if (helperRef.current) {
                    removeElement(helperRef.current);
                    helperRef.current = null;
                }
            };
        }, [clearTimer]);

        const indicatorClassName: (id: TreeNodeId) => string | undefined =
            useCallback((id: TreeNodeId): string | undefined => {
                return buildIndicatorClassName(state.dropTarget, id);
            }, [state.dropTarget]);

        return {
            draggingIds: state.draggingIds,
            dropTarget: state.dropTarget,
            indicatorClassName: indicatorClassName
        };
    };
