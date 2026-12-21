import {
    RefObject,
    UIEvent,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react';
import { DateService } from '../services/DateService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { ActiveViewProps } from '../types/internal-interface';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useOnScroll } from './useOnScroll';
import { useAgendaPages } from './useAgendaPages';
import {
    FocusSnapshot, RunwaySpacers, ScrollAnchor, captureFocus, captureSwapAnchor, captureViewportAnchor, centerRunway,
    edgeKeys, getRetainedDateCount, isEdgeCovered, hasRenderedContent, isNearEdge, isRunwayStale, measureSeam, restoreAnchor, restoreFocus
} from '../virtualization/agenda-runway';

/**
 * Internal result shape for the Agenda virtualization hook.
 *
 * @private
 */
export interface UseAgendaVirtualScrollResult {
    containerRef: RefObject<HTMLDivElement | null>;
    leadingSpacerRef: RefObject<HTMLDivElement | null>;
    trailingSpacerRef: RefObject<HTMLDivElement | null>;
    onVirtualScroll: (event: UIEvent<HTMLDivElement>) => void;
    /** True while a remote page is requested, and until the window it brought is rendered and the viewport is back in place. */
    isLoading: boolean;
}

/**
 * Slides the agenda render-dates window one page forward or backward when the user scrolls close to the edge of the
 * content. The window is republished through the shared render-dates context so `useAgendaView` re-derives the visible
 * day groups. The content sits in a fixed scroll runway (see `agenda-runway`): after every swap the spacers are re-split
 * and the scroll position is restored against the anchor group, so neither the scrollbar nor the viewport moves.
 *
 * With `enableLazyLoading` the adjacent page is loaded first and the window moves only when its events are loaded.
 *
 * @returns {UseAgendaVirtualScrollResult} The container and spacer refs and the scroll handler
 * @private
 */
export function useAgendaVirtualScroll(): UseAgendaVirtualScrollResult {
    const { onScroll: onUserScroll } = useOnScroll();
    const { renderDates: renderedDates = [], setRenderDates } = useSchedulerRenderDatesContext();
    const props: ActiveViewProps = useSchedulerPropsContext();
    const { isDataLoading = false, requestEventsForDates } = useSchedulerEventsContext();
    /** Remote lazy loading: the adjacent page is requested before the window moves, and an empty page is not skipped locally. */
    const loadsRemotely: boolean = !!props.enableLazyLoading && !!requestEventsForDates;

    const containerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const leadingSpacerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const trailingSpacerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    /** Last seen scrollTop — swallows duplicate scroll events at the same position. */
    const lastScrollTopRef: RefObject<number> = useRef<number>(-1);
    /** True between setRenderDates and the post-swap layout effect; blocks re-entry. */
    const swapPendingRef: RefObject<boolean> = useRef<boolean>(false);
    /** Anchor captured by the scroll handler for the layout effect that follows the swap. */
    const pendingAnchorRef: RefObject<ScrollAnchor | null> = useRef<ScrollAnchor | null>(null);
    const renderedDatesRef: RefObject<Date[]> = useRef<Date[]>(renderedDates);
    renderedDatesRef.current = renderedDates;
    /** True while a remote date page is loading; it blocks a second page request until the first one settled. */
    const pageLoadingRef: RefObject<boolean> = useRef<boolean>(false);
    /** The runway is centered once per initialization (first content, then only a date or view reset). */
    const isRunwayCenteredRef: RefObject<boolean> = useRef<boolean>(false);
    /** The window the layout effect handled last; a window this hook did not publish is a reset. */
    const handledDatesRef: RefObject<Date[] | null> = useRef<Date[] | null>(null);
    const publishedDatesRef: RefObject<Date[] | null> = useRef<Date[] | null>(null);
    /** True from the moment a loaded page is published until the layout effect has put the viewport back. */
    const [isSwapping, setIsSwapping] = useState<boolean>(false);
    /** Whether a request was in flight while the page loaded; a page answered from the cache needs no overlay. */
    const hasRequestedRef: RefObject<boolean> = useRef<boolean>(false);
    if (isDataLoading) {
        hasRequestedRef.current = true;
    }
    /** Scroll height of the last render that had content. */
    const trackHeightRef: RefObject<number> = useRef<number>(0);
    const isThumbHeldRef: RefObject<boolean> = useRef<boolean>(false);
    const focusRef: RefObject<FocusSnapshot | null> = useRef<FocusSnapshot | null>(null);

    const { getAdjacentPage, canGrow, getSides } = useAgendaPages(loadsRemotely);

    const getSpacers: () => RunwaySpacers = useCallback((): RunwaySpacers => ({
        leading: leadingSpacerRef.current, trailing: trailingSpacerRef.current
    }), []);

    /** Publishes the page plus the measured seam of the current window in one commit; the layout effect restores the anchor. */
    const publishWindow: (el: HTMLDivElement, direction: 1 | -1, page: Date[]) => void =
        useCallback((el: HTMLDivElement, direction: 1 | -1, page: Date[]): void => {
            pendingAnchorRef.current = captureSwapAnchor(el, direction);
            focusRef.current = captureFocus(el);
            const windowKeys: string[] = renderedDates.map((date: Date): string => DateService.generateDateKey(date));
            const keepCount: number = getRetainedDateCount(el, getSpacers(), direction, windowKeys);
            const nextDates: Date[] = direction === 1
                ? [...renderedDates.slice(renderedDates.length - keepCount), ...page]
                : [...page, ...renderedDates.slice(0, keepCount)];
            publishedDatesRef.current = nextDates;
            swapPendingRef.current = true;
            setRenderDates(nextDates);
        }, [renderedDates, setRenderDates, getSpacers]);

    /** Loads the page first; the old window stays mounted and is replaced only when every date of the page is loaded. */
    const loadThenPublish: (el: HTMLDivElement, direction: 1 | -1, page: Date[]) => void =
        useCallback((el: HTMLDivElement, direction: 1 | -1, page: Date[]): void => {
            const requestedFrom: Date[] = renderedDates;
            pageLoadingRef.current = true;
            hasRequestedRef.current = false;
            requestEventsForDates?.(page).then((isLoaded: boolean): void => {
                if (isLoaded && el.isConnected && renderedDatesRef.current === requestedFrom) {
                    if (hasRequestedRef.current) { setIsSwapping(true); }
                    publishWindow(el, direction, page);
                }
            }).catch((): void => undefined).finally((): void => { pageLoadingRef.current = false; });
        }, [renderedDates, requestEventsForDates, publishWindow]);

    /** Re-splits the runway around what the viewport shows, without moving it. */
    const syncRunway: (node: HTMLDivElement) => void = useCallback((node: HTMLDivElement): void => {
        restoreAnchor(node, getSpacers(), captureViewportAnchor(node), getSides(renderedDates));
    }, [getSpacers, getSides, renderedDates]);

    /** Requests or publishes the adjacent page when the viewport is close to the content edge in the given direction. */
    const evaluateEdge: (el: HTMLDivElement, direction: 1 | -1) => void = useCallback((el: HTMLDivElement, direction: 1 | -1): void => {
        if (renderedDates.length === 0 || swapPendingRef.current || pageLoadingRef.current) {
            return;
        }
        const windowKeys: string[] = renderedDates.map((date: Date): string => DateService.generateDateKey(date));
        const retainedCount: number = getRetainedDateCount(el, getSpacers(), direction, windowKeys);
        const seamHeight: number = measureSeam(el, direction, edgeKeys(windowKeys, direction, retainedCount));
        if (!isNearEdge(el, getSpacers(), direction, seamHeight)) {
            return;
        }
        if (!canGrow(direction, renderedDates)) {
            // Nothing to grow into: take the spacer away on this side so the viewport cannot reach blank space.
            if (isRunwayStale(el, getSpacers(), getSides(renderedDates))) { syncRunway(el); }
            return;
        }
        const page: Date[] = getAdjacentPage(direction, renderedDates);
        if (loadsRemotely) {
            loadThenPublish(el, direction, page);
        } else {
            publishWindow(el, direction, page);
        }
    }, [renderedDates, loadsRemotely, getSpacers, getSides, canGrow, getAdjacentPage, syncRunway, loadThenPublish, publishWindow]);

    const onVirtualScroll: (event: UIEvent<HTMLDivElement, globalThis.UIEvent>) => void =
        useCallback((event: UIEvent<HTMLDivElement>): void => {
            const el: HTMLDivElement = event.currentTarget;
            if (el.scrollTop === lastScrollTopRef.current) {
                return;
            }
            // Only the edge the user is moving towards is evaluated, so a swap is never undone by the scroll that follows it.
            const direction: 1 | -1 = el.scrollTop > lastScrollTopRef.current ? 1 : -1;
            lastScrollTopRef.current = el.scrollTop;
            onUserScroll?.();
            // A held thumb that has reached the edge of content that still fills the viewport leaves that content where it is; the page is
            // requested on release, where the swap keeps it in view and only the thumb is corrected.
            if (isThumbHeldRef.current && isEdgeCovered(el, direction)) { return; }
            evaluateEdge(el, direction);
        }, [onUserScroll, evaluateEdge]);

    /** Centers the runway once the content can be measured, and afterwards keeps it matching the content and the viewport. */
    const settleRunway: (node: HTMLDivElement) => void = useCallback((node: HTMLDivElement): void => {
        if (!isRunwayCenteredRef.current) {
            if (node.clientHeight > 0 && hasRenderedContent(node)) {
                centerRunway(node, getSpacers(), getSides(renderedDates));
                isRunwayCenteredRef.current = true;
            }
        } else if (!swapPendingRef.current && isRunwayStale(node, getSpacers(), getSides(renderedDates))) {
            syncRunway(node);
        }
    }, [getSpacers, getSides, syncRunway, renderedDates]);

    useLayoutEffect((): void => {
        const node: HTMLDivElement | null = containerRef.current;
        if (renderedDates !== handledDatesRef.current) {
            handledDatesRef.current = renderedDates;
            const anchor: ScrollAnchor | null = pendingAnchorRef.current;
            pendingAnchorRef.current = null;
            swapPendingRef.current = false;
            if (node && anchor && renderedDates === publishedDatesRef.current) {
                // Consumed only once the swapped window has committed: a scroll event re-renders the hook before the context publishes it.
                // Scrolling that happened between the swap and its commit stays: the anchor is where the user has moved it to.
                const scrolledSince: number = lastScrollTopRef.current - anchor.scrollTop;
                restoreAnchor(node, getSpacers(), {
                    ...anchor, viewportOffset: anchor.viewportOffset - scrolledSince, scrollTop: lastScrollTopRef.current
                }, getSides(renderedDates), isThumbHeldRef.current);
                restoreFocus(node, focusRef.current);
                // A held thumb can have jumped further than one page: ask for the next page until the viewport is covered.
                const direction: 1 | -1 = anchor.edge === 'top' ? -1 : 1;
                if (isThumbHeldRef.current && !isEdgeCovered(node, direction)) { evaluateEdge(node, direction); }
                isRunwayCenteredRef.current = true;
            } else {
                // A window nobody swapped in (first render, date navigation, view change) starts a new runway.
                isRunwayCenteredRef.current = false;
            }
            focusRef.current = null;
            setIsSwapping(false);
        }
        if (node) {
            if (hasRenderedContent(node)) {
                trackHeightRef.current = node.scrollHeight;
            } else if (trackHeightRef.current > node.scrollHeight && trailingSpacerRef.current) {
                // While the navigated dates have no events yet, the track keeps its height so the scroll position is not clamped to the top.
                trailingSpacerRef.current.style.height = `${(parseFloat(trailingSpacerRef.current.style.height) || 0) + trackHeightRef.current - node.scrollHeight}px`;
                node.scrollTop = lastScrollTopRef.current;
            }
            settleRunway(node);
            lastScrollTopRef.current = node.scrollTop;
        }
    });

    useEffect((): (() => void) | void => {
        const node: HTMLDivElement | null = containerRef.current;
        if (!node) { return undefined; }
        // A press on the container itself (not on its content) is a press on the scrollbar.
        const onPress: (event: PointerEvent) => void = (event: PointerEvent): void => {
            isThumbHeldRef.current = event.target === node;
        };
        const onRelease: () => void = (): void => {
            if (!isThumbHeldRef.current) { return; }
            isThumbHeldRef.current = false;
            // A thumb let go at the end of its track fires no further scroll event, so the page behind that end would never be requested.
            // The swap that followed the drag has already re-split the runway; only the page request is missing.
            evaluateEdge(node, node.scrollTop < (node.scrollHeight - node.clientHeight) / 2 ? -1 : 1);
        };
        const onResize: () => void = (): void => settleRunway(node);
        node.addEventListener('pointerdown', onPress);
        window.addEventListener('pointerup', onRelease);
        window.addEventListener('pointercancel', onRelease);
        window.addEventListener('resize', onResize);
        return (): void => {
            node.removeEventListener('pointerdown', onPress);
            window.removeEventListener('pointerup', onRelease);
            window.removeEventListener('pointercancel', onRelease);
            window.removeEventListener('resize', onResize);
        };
    }, [settleRunway, evaluateEdge]);

    return {
        containerRef,
        leadingSpacerRef,
        trailingSpacerRef,
        onVirtualScroll,
        isLoading: isDataLoading || isSwapping
    };
}
