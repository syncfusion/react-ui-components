import { useEffect, useRef } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { SchedulerVirtualScrollEvent } from '../types/scheduler-types';

const SCROLL_STOP_DELAY: number = 250;

interface PendingStop {
    startIndex: number;
    endIndex: number;
    items: Array<{ resourceData?: Record<string, any> }>;
    dates: Date[];
}

/**
 * Public surface of {@link useVirtualScrollEvents}.
 *
 * @private
 */
export interface VirtualScrollEvents {
    /**
     * Records the current page without raising an event (initial render, resize).
     */
    sync: (pageIndex: number) => void;
    /**
     * Reports a scroll position. Raises `onVirtualScrollStart` when the page changed and schedules
     * `onVirtualScrollStop` for 250 ms after the last report.
     */
    report: (pageIndex: number, pageSize: number, itemCount: number, onSettle?: () => void) => void;
    /**
     * Raises the pending `onVirtualScrollStop` now and cancels the timer.
     * With `captured`, the event keeps the dates and resources of the scroll that produced it (used when they are about to change).
     */
    flush: (captured?: boolean) => void;
}

/**
 * Raises `onVirtualScrollStart` and `onVirtualScrollStop` for the pages of a virtualized resource axis.
 * A page is `pageSize` adjacent items (resource rows in the timeline, leaf resource columns in the vertical views);
 * the page size is derived from the viewport plus overscan by the caller.
 *
 * @private
 * @param {Array} items The resources in axis order, used for the event's `resourceData`.
 * @returns {VirtualScrollEvents} The `sync`, `report` and `flush` functions.
 */
export const useVirtualScrollEvents: (items: Array<{ resourceData?: Record<string, any> }>) => VirtualScrollEvents = (
    items: Array<{ resourceData?: Record<string, any> }>
): VirtualScrollEvents => {
    const { onVirtualScrollStart, onVirtualScrollStop } = useSchedulerPropsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const itemsRef: React.MutableRefObject<typeof items> = useRef(items);
    itemsRef.current = items;
    const renderDatesRef: React.MutableRefObject<Date[]> = useRef(renderDates);
    renderDatesRef.current = renderDates;
    const startHandlerRef: React.MutableRefObject<typeof onVirtualScrollStart> = useRef(onVirtualScrollStart);
    startHandlerRef.current = onVirtualScrollStart;
    const stopHandlerRef: React.MutableRefObject<typeof onVirtualScrollStop> = useRef(onVirtualScrollStop);
    stopHandlerRef.current = onVirtualScrollStop;
    const timerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null> = useRef(null);
    const isScrollingRef: React.MutableRefObject<boolean> = useRef(false);
    const lastPageRef: React.MutableRefObject<number> = useRef(0);
    const pendingStopRef: React.MutableRefObject<PendingStop | null> = useRef(null);

    const build: (startIndex: number, endIndex: number, snapshot?: PendingStop) => SchedulerVirtualScrollEvent = (
        startIndex: number, endIndex: number, snapshot?: PendingStop
    ): SchedulerVirtualScrollEvent => ({
        startIndex,
        endIndex,
        startDate: (snapshot?.dates ?? renderDatesRef.current)?.[0] ?? new Date(),
        endDate: (snapshot?.dates ?? renderDatesRef.current)?.[(snapshot?.dates ?? renderDatesRef.current).length - 1] ?? new Date(),
        resourceData: (snapshot?.items ?? itemsRef.current).slice(startIndex, endIndex + 1)
            .map((item: { resourceData?: Record<string, any> }) => item.resourceData)
            .filter((resourceData: Record<string, any> | undefined): resourceData is Record<string, any> => !!resourceData)
    });

    const apiRef: React.MutableRefObject<VirtualScrollEvents> = useRef<VirtualScrollEvents>({
        sync: (pageIndex: number): void => { lastPageRef.current = pageIndex; },
        report: (pageIndex: number, pageSize: number, itemCount: number, onSettle?: () => void): void => {
            const startIndex: number = pageIndex * pageSize;
            const endIndex: number = Math.min(itemCount - 1, startIndex + pageSize - 1);
            if (pageIndex !== lastPageRef.current) {
                lastPageRef.current = pageIndex;
                isScrollingRef.current = true;
                startHandlerRef.current?.(build(startIndex, endIndex));
            }
            if (!startHandlerRef.current && !stopHandlerRef.current && !onSettle) { return; }
            if (isScrollingRef.current) {
                pendingStopRef.current = { startIndex, endIndex, items: itemsRef.current, dates: renderDatesRef.current };
            }
            if (timerRef.current) { window.clearTimeout(timerRef.current); }
            timerRef.current = setTimeout((): void => {
                timerRef.current = null;
                const pending: PendingStop | null = pendingStopRef.current;
                pendingStopRef.current = null;
                onSettle?.();
                if (pending) {
                    isScrollingRef.current = false;
                    stopHandlerRef.current?.(build(pending.startIndex, pending.endIndex));
                }
            }, SCROLL_STOP_DELAY);
        },
        flush: (captured: boolean = false): void => {
            if (timerRef.current) {
                window.clearTimeout(timerRef.current);
                timerRef.current = null;
            }
            const pending: PendingStop | null = pendingStopRef.current;
            pendingStopRef.current = null;
            isScrollingRef.current = false;
            if (pending) { stopHandlerRef.current?.(build(pending.startIndex, pending.endIndex, captured ? pending : undefined)); }
        }
    });

    useEffect(() => (): void => apiRef.current.flush(), []);

    return apiRef.current;
};

export default useVirtualScrollEvents;
