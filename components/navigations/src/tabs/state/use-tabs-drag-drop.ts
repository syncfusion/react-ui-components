import { useCallback, useEffect, useMemo, useRef, useState, RefObject, MutableRefObject } from 'react';
import { useDraggable, createElement, HelperEvent, remove as removeElement } from '@syncfusion/react-base';
import { TabValue, TabReorderEvent } from '../types';
import { TabsState } from '../internal-types';
import { TABS_CLASSES, COMMON_CLASSES } from '../../common/constants';

/**
 * CSS class used to tag the floating drag helper clone.
 *
 * @private
 */
const CSS_TAB_DRAG_HELPER: string = 'sf-tab-drag-helper';

const clearTabDragHelpers: () => void = (): void => {
    document.querySelectorAll(`.${CSS_TAB_DRAG_HELPER}`).forEach((el: Element): void => { removeElement(el as HTMLElement); });
};

const buildTabDragHelper: (element: HTMLElement | null) => HTMLElement | null =
    (element: HTMLElement | null): HTMLElement | null => {
        if (!element) { return null; }
        document.querySelectorAll(`.${CSS_TAB_DRAG_HELPER}`).forEach((el: Element): void => { removeElement(el as HTMLElement); });
        const rect: DOMRect = element.getBoundingClientRect();
        const pageX: number = rect.left + window.scrollX;
        const pageY: number = rect.top + window.scrollY;
        const wrapperClassName: string = [
            CSS_TAB_DRAG_HELPER,
            TABS_CLASSES.POS_ABSOLUTE,
            TABS_CLASSES.NO_POINTER
        ].join(' ');
        const wrapper: HTMLDivElement = createElement('div', {
            className: wrapperClassName,
            attrs: {
                'role': 'presentation',
                'aria-hidden': 'true'
            },
            styles: `width:${rect.width}px;height:${rect.height}px;box-sizing:border-box;` +
                `top:${pageY}px;left:${pageX}px;`
        }) as HTMLDivElement;
        const visual: HTMLElement = element.cloneNode(true) as HTMLElement;
        wrapper.appendChild(visual);
        const host: HTMLElement = document.body;
        host.appendChild(wrapper);
        return wrapper;
    };

const disposeDragHelper: (helper?: HTMLElement | null) => void =
    (helper?: HTMLElement | null): void => {
        if (helper) {
            helper.style.display = 'none';
            removeElement(helper);
        }
        clearTabDragHelpers();
    };

/**
 * Computes the index at which the dragged tab would be inserted for the given pointer position.
 *
 * @private
 * @param {DOMRect[]} rects Specifies the tab rects captured when the drag started.
 * @param {number} fromIndex Specifies the index of the dragged tab.
 * @param {number} pointerPosition Specifies the pointer coordinate along the tab axis.
 * @param {boolean} vertical Specifies whether the tab list is vertical.
 * @param {boolean} rtl Specifies whether the tab list is right-to-left.
 * @returns {number} The index where the dragged tab would be inserted.
 */
export const resolveDragTargetIndex: (
    rects: readonly DOMRect[], fromIndex: number, pointerPosition: number, vertical: boolean, rtl: boolean
) => number = (rects: readonly DOMRect[], fromIndex: number, pointerPosition: number, vertical: boolean, rtl: boolean): number => {
    let targetIndex: number = fromIndex;
    rects.forEach((tabRect: DOMRect, index: number): void => {
        if (index === fromIndex) { return; }
        const tabMidPoint: number = vertical
            ? tabRect.top + tabRect.height / 2
            : tabRect.left + tabRect.width / 2;
        const isPointerAfterMidPoint: boolean = rtl ? pointerPosition < tabMidPoint : pointerPosition > tabMidPoint;
        if (index > fromIndex && isPointerAfterMidPoint) { targetIndex = index; }
        if (index < fromIndex && !isPointerAfterMidPoint && index < targetIndex) { targetIndex = index; }
    });
    return targetIndex;
};

/**
 * Computes the signed offset (in px) a non-dragged tab moves to open the placeholder slot.
 *
 * @private
 * @param {number} index Specifies the index of the tab being positioned.
 * @param {TabDragState} drag Specifies the current drag state.
 * @returns {number} The offset in pixels, or 0 when the tab does not move.
 */
export const resolveDragShift: (index: number, drag: TabDragState) => number =
    (index: number, drag: TabDragState): number => {
        const direction: number = drag.rtl ? -1 : 1;
        if (drag.fromIndex < drag.targetIndex && index > drag.fromIndex && index <= drag.targetIndex) {
            return -drag.size * direction;
        }
        if (drag.fromIndex > drag.targetIndex && index >= drag.targetIndex && index < drag.fromIndex) { return drag.size * direction; }
        return 0;
    };

/**
 * @private
 */
export interface TabDragState {
    value: TabValue;
    fromIndex: number;
    targetIndex: number;
    size: number;
    rtl: boolean;
    vertical: boolean;
}

/**
 * @private
 */
export interface TabDragVisualState {
    isDragging: boolean;
    shift: number;
    vertical: boolean;
}

const closestTab: (element: HTMLElement | null) => HTMLElement | null =
    (element: HTMLElement | null): HTMLElement | null => {
        if (!element) { return null; }
        return element.closest(`.${TABS_CLASSES.TAB}`) as HTMLElement | null;
    };

/**
 * @private
 */
export interface TabDragEventArgs {
    /**
     * The original pointer event (mouse or touch) associated with the drag.
     */
    event?: MouseEvent & TouchEvent;
    /**
     * The DOM element of the tab being dragged.
     */
    element?: HTMLElement;
    /**
     * The element under the pointer at the time of the event.
     */
    target?: HTMLElement;
}

/**
 * @private
 */
export interface TabDragStopEventArgs {
    /**
     * The original pointer event (mouse or touch) associated with the drop.
     */
    event?: MouseEvent & TouchEvent;
    /**
     * The element under the pointer at drop time.
     */
    target?: HTMLElement;
    /**
     * The cloned helper element that followed the pointer during the drag.
     */
    helper?: HTMLElement;
    /**
     * The DOM element of the tab that finished dragging.
     */
    element?: HTMLElement;
}

export interface UseTabsDragDropOptions {
    enabled: boolean;
    state: TabsState;
    onDragStop?: (event: TabReorderEvent) => void;
    reorderTab?: (fromIndex: number, toIndex: number) => void;
    orientation?: 'horizontal' | 'vertical';
    listRef: RefObject<HTMLDivElement | null>;
}

export interface UseTabsDragDropResult {
    getTabDragVisualState: (value: TabValue) => TabDragVisualState;
    handleDragStop: (value: TabValue) => (args: TabDragStopEventArgs) => void;
}


export const resolveIndex: (state: TabsState, value: TabValue) => number =
    (state: TabsState, value: TabValue): number => state.tabOrder.indexOf(value);

export const resolveValueFromElement: (element: HTMLElement | null, tabOrder: readonly TabValue[]) => TabValue | null =
    (element: HTMLElement | null, tabOrder: readonly TabValue[]): TabValue | null => {
        if (!element) { return null; }
        let current: HTMLElement | null = element;
        while (current) {
            if (current.classList.contains(CSS_TAB_DRAG_HELPER)) {
                return null;
            }
            const rawValue: string | null = current.getAttribute('data-value') ?? current.getAttribute('data-key');
            if (rawValue !== null && rawValue !== '') {
                const matchedValue: TabValue | undefined = tabOrder.find((item: TabValue): boolean => String(item) === rawValue);
                if (matchedValue !== undefined) {
                    return matchedValue;
                }
                const numeric: number = Number(rawValue);
                if (!isNaN(numeric) && String(numeric) === rawValue) {
                    return numeric;
                }
                return null;
            }
            current = current.parentElement;
        }
        return null;
    };


export const useTabsDragDrop: (options: UseTabsDragDropOptions) => UseTabsDragDropResult =
    (options: UseTabsDragDropOptions): UseTabsDragDropResult => {
        const { enabled, state, onDragStop, reorderTab, orientation, listRef }: UseTabsDragDropOptions = options;
        const orientationRef: RefObject<'horizontal' | 'vertical'> =
            useRef<'horizontal' | 'vertical'>(orientation ?? 'horizontal');
        const onDragStopRef: RefObject<((event: TabReorderEvent) => void) | undefined> =
            useRef<((event: TabReorderEvent) => void) | undefined>(onDragStop);
        const reorderTabRef: RefObject<((fromIndex: number, toIndex: number) => void) | undefined> =
            useRef<((fromIndex: number, toIndex: number) => void) | undefined>(reorderTab);
        const stateRef: RefObject<TabsState> = useRef<TabsState>(state);
        const draggingValueRef: MutableRefObject<TabValue | null> = useRef<TabValue | null>(null);
        const tabRectsRef: MutableRefObject<DOMRect[]> = useRef<DOMRect[]>([]);
        const [dragState, setDragState] = useState<TabDragState | null>(null);
        const dragStateRef: MutableRefObject<TabDragState | null> = useRef<TabDragState | null>(null);

        useEffect((): void => {
            reorderTabRef.current = reorderTab;
            onDragStopRef.current = onDragStop;
            stateRef.current = state;
            orientationRef.current = orientation ?? 'horizontal';
        });

        useEffect((): (() => void) => {
            return (): void => {
                draggingValueRef.current = null;
                dragStateRef.current = null;
                clearTabDragHelpers();
            };
        }, []);

        const handleDragStop: (value: TabValue) => (args: TabDragStopEventArgs) => void =
            useCallback((value: TabValue) => (args: TabDragStopEventArgs): void => {
                if (!enabled) { return; }
                const dragged: TabValue = draggingValueRef.current !== null ? draggingValueRef.current : value;
                const trackedDrag: TabDragState | null = dragStateRef.current;
                draggingValueRef.current = null;
                disposeDragHelper(args.helper);
                dragStateRef.current = null;
                setDragState(null);
                if (trackedDrag && trackedDrag.value === dragged) {
                    if (trackedDrag.fromIndex === trackedDrag.targetIndex) { return; }
                    reorderTabRef.current?.(trackedDrag.fromIndex, trackedDrag.targetIndex);
                    onDragStopRef.current?.({
                        value: dragged,
                        fromIndex: trackedDrag.fromIndex,
                        toIndex: trackedDrag.targetIndex,
                        event: args.event as Event
                    });
                    return;
                }
                const rawEvent: (MouseEvent & TouchEvent) | undefined = args.event;
                let clientX: number | undefined;
                let clientY: number | undefined;
                if (rawEvent) {
                    if (rawEvent.changedTouches && rawEvent.changedTouches.length > 0) {
                        clientX = rawEvent.changedTouches[0].clientX;
                        clientY = rawEvent.changedTouches[0].clientY;
                    } else if (typeof rawEvent.clientX === 'number') {
                        clientX = rawEvent.clientX;
                        clientY = rawEvent.clientY;
                    }
                }

                const host: HTMLDivElement | null = listRef?.current;
                const domTabs: HTMLElement[] = host
                    ? (Array.from(host.querySelectorAll(`.${TABS_CLASSES.TAB}:not(.${CSS_TAB_DRAG_HELPER})`)) as HTMLElement[])
                    : [];

                const getIndex: (val: TabValue) => number = (val: TabValue): number => {
                    if (domTabs.length > 0) {
                        const idx: number = domTabs.findIndex((el: HTMLElement): boolean => {
                            const v: string | null = el.getAttribute('data-value') ?? el.getAttribute('data-key');
                            return v === String(val);
                        });
                        if (idx !== -1) { return idx; }
                    }
                    return resolveIndex(stateRef.current, val);
                };

                const fromIndex: number = getIndex(dragged);
                if (fromIndex === -1) { return; }
                let targetEl: HTMLElement | null = null;
                if (clientX !== undefined && clientY !== undefined) {
                    const elUnderPoint: HTMLElement | null = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
                    if (elUnderPoint) {
                        targetEl = elUnderPoint.closest(`.${TABS_CLASSES.TAB}`) as HTMLElement | null;
                    }
                }
                if (!targetEl) {
                    targetEl = closestTab(args.target as HTMLElement | null);
                }
                const isVertical: boolean = orientationRef.current === 'vertical';
                const pointerAxisCoord: number | undefined = isVertical ? clientY : clientX;

                if (!targetEl && domTabs.length > 0 && pointerAxisCoord !== undefined) {
                    const firstRect: DOMRect = domTabs[0].getBoundingClientRect();
                    const lastRect: DOMRect = domTabs[domTabs.length - 1].getBoundingClientRect();
                    const firstEdgeEnd: number = isVertical ? firstRect.bottom : firstRect.right;
                    const lastEdgeStart: number = isVertical ? lastRect.top : lastRect.left;
                    const nearestTo: (tab: DOMRect) => number = (tab: DOMRect): number =>
                        isVertical ? tab.top + tab.height / 2 : tab.left + tab.width / 2;

                    if (pointerAxisCoord <= firstEdgeEnd) {
                        targetEl = domTabs[0];
                    } else if (pointerAxisCoord >= lastEdgeStart) {
                        targetEl = domTabs[domTabs.length - 1];
                    } else {
                        let closest: HTMLElement = domTabs[0];
                        let minDist: number = Infinity;
                        for (const tab of domTabs) {
                            const rect: DOMRect = tab.getBoundingClientRect();
                            const dist: number = Math.abs(pointerAxisCoord - nearestTo(rect));
                            if (dist < minDist) {
                                minDist = dist;
                                closest = tab;
                            }
                        }
                        targetEl = closest;
                    }
                }

                if (!targetEl || targetEl.classList.contains(CSS_TAB_DRAG_HELPER)) { return; }
                const targetValue: TabValue | null = resolveValueFromElement(targetEl, stateRef.current.tabOrder);
                if (targetValue === null || targetValue === dragged) { return; }
                let toIndex: number = getIndex(targetValue);
                if (toIndex === -1) { return; }
                if (pointerAxisCoord !== undefined) {
                    const targetRect: DOMRect = targetEl.getBoundingClientRect();
                    const targetMid: number = isVertical
                        ? targetRect.top + targetRect.height / 2
                        : targetRect.left + targetRect.width / 2;
                    if (fromIndex < toIndex && pointerAxisCoord < targetMid) {
                        toIndex = Math.max(0, toIndex - 1);
                    } else if (fromIndex > toIndex && pointerAxisCoord > targetMid) {
                        toIndex = Math.min(domTabs.length - 1, toIndex + 1);
                    }
                }
                if (fromIndex === toIndex) { return; }
                if (reorderTabRef.current) {
                    reorderTabRef.current(fromIndex, toIndex);
                }

                if (onDragStopRef.current) {
                    onDragStopRef.current({
                        value: dragged,
                        fromIndex,
                        toIndex,
                        event: args.event as Event
                    });
                }
            }, [enabled, listRef]);

        const resolveValueFromEvent: (
            args: { element?: HTMLElement; target?: HTMLElement; sender?: MouseEvent & TouchEvent }
        ) => TabValue | null =
            useCallback((
                args: { element?: HTMLElement; target?: HTMLElement; sender?: MouseEvent & TouchEvent }
            ): TabValue | null => {
                const tabEl: HTMLElement | null = (args.element as HTMLElement | null) ??
                    closestTab((args.sender?.target as HTMLElement | null) ?? (args.target as HTMLElement | null));
                if (!tabEl || tabEl.classList.contains(TABS_CLASSES.TAB_DISABLED)) { return null; }
                return resolveValueFromElement(tabEl, stateRef.current.tabOrder);
            }, []);

        const captureDragLayout: () => void = useCallback((): void => {
            const host: HTMLDivElement | null = listRef?.current;
            const tabElements: HTMLElement[] = host
                ? Array.from(host.querySelectorAll(`.${TABS_CLASSES.TAB}:not(.${CSS_TAB_DRAG_HELPER})`)) as HTMLElement[]
                : [];
            tabRectsRef.current = tabElements.map((tabElement: HTMLElement): DOMRect => tabElement.getBoundingClientRect());
        }, [listRef]);

        const applyPointerVisuals: (pointerEvent?: MouseEvent & TouchEvent) => void =
            useCallback((pointerEvent?: MouseEvent & TouchEvent): void => {
                const draggedValue: TabValue | null = draggingValueRef.current;
                if (draggedValue === null) { return; }
                const point: { clientX: number; clientY: number } | undefined =
                    pointerEvent?.changedTouches?.[0] ?? (typeof pointerEvent?.clientX === 'number' ? pointerEvent : undefined);
                if (!point) { return; }
                const rects: DOMRect[] = tabRectsRef.current;
                const fromIndex: number = stateRef.current.tabOrder.indexOf(draggedValue);
                if (fromIndex === -1 || fromIndex >= rects.length) { return; }
                const vertical: boolean = orientationRef.current === 'vertical';
                const rtl: boolean = !vertical && !!listRef?.current?.closest(`.${COMMON_CLASSES.RTL}`);
                const pointerPosition: number = vertical ? point.clientY : point.clientX;
                const targetIndex: number = resolveDragTargetIndex(rects, fromIndex, pointerPosition, vertical, rtl);
                const draggedRect: DOMRect = rects[Number(fromIndex)];
                const size: number = vertical ? draggedRect.height : draggedRect.width;
                const previous: TabDragState | null = dragStateRef.current;
                if (previous && previous.value === draggedValue && previous.targetIndex === targetIndex) { return; }
                const nextState: TabDragState = { value: draggedValue, fromIndex, targetIndex, size, rtl, vertical };
                dragStateRef.current = nextState;
                setDragState(nextState);
            }, [listRef]);

        const draggableOptions: Parameters<typeof useDraggable>[1] = useMemo(() => ({
            clone: true,
            dragTarget: `.${TABS_CLASSES.TAB}`,
            distance: enabled ? 3 : Number.MAX_SAFE_INTEGER,
            enableTapHold: false,
            dragArea: listRef?.current ?? `.${TABS_CLASSES.LIST}`,
            dragDirection: orientation === 'vertical' ? 'y' : 'x',
            abort: `.${TABS_CLASSES.TAB_CLOSE}, .${TABS_CLASSES.TAB_CLOSE} *, .${TABS_CLASSES.TAB_CLOSE} button, button`,
            helper: (event: HelperEvent): HTMLElement | null => {
                const tabEl: HTMLElement | null = closestTab(event.sender?.target as HTMLElement | null);
                if (!tabEl) { return null; }
                if (tabEl.classList.contains(TABS_CLASSES.TAB_DISABLED)) { return null; }
                const dragValue: TabValue | null = resolveValueFromElement(tabEl, stateRef.current.tabOrder);
                if (dragValue === null) { return null; }
                draggingValueRef.current = dragValue;
                return buildTabDragHelper(tabEl);
            },
            onDragStart: (args: { event?: MouseEvent & TouchEvent; element?: HTMLElement;
                target?: HTMLElement; sender?: MouseEvent & TouchEvent }): void => {
                dragStateRef.current = null;
                setDragState(null);
                if (draggingValueRef.current === null) {
                    const resolvedValue: TabValue | null = resolveValueFromEvent(args);
                    if (resolvedValue !== null) { draggingValueRef.current = resolvedValue; }
                }
                captureDragLayout();
                applyPointerVisuals(args.event);
            },
            onDrag: (args: { event?: MouseEvent & TouchEvent; element?: HTMLElement;
                target?: HTMLElement; sender?: MouseEvent & TouchEvent }): void => {
                if (draggingValueRef.current === null) {
                    const resolvedValue: TabValue | null = resolveValueFromEvent(args);
                    if (resolvedValue === null) { return; }
                    draggingValueRef.current = resolvedValue;
                }
                applyPointerVisuals(args.event);
            },
            onDragStop: (
                args: {
                    event?: MouseEvent & TouchEvent;
                    element?: HTMLElement;
                    target?: HTMLElement;
                    helper?: HTMLElement;
                    sender?: MouseEvent & TouchEvent;
                }
            ): void => {
                if (draggingValueRef.current === null) {
                    disposeDragHelper(args.helper);
                    dragStateRef.current = null;
                    setDragState(null);
                    return;
                }
                handleDragStop(draggingValueRef.current)(args as TabDragStopEventArgs);
                draggingValueRef.current = null;
            }
        }), [enabled, listRef, resolveValueFromEvent, handleDragStop, applyPointerVisuals, captureDragLayout, orientation]);

        useDraggable(listRef as RefObject<HTMLElement>, draggableOptions);

        const getTabDragVisualState: (value: TabValue) => TabDragVisualState =
            useCallback((value: TabValue): TabDragVisualState => {
                if (!dragState) { return { isDragging: false, shift: 0, vertical: false }; }
                if (dragState.value === value) { return { isDragging: true, shift: 0, vertical: dragState.vertical }; }
                const index: number = state.tabOrder.indexOf(value);
                return { isDragging: false, shift: resolveDragShift(index, dragState), vertical: dragState.vertical };
            }, [dragState, state.tabOrder]);

        return {
            getTabDragVisualState,
            handleDragStop
        };
    };
