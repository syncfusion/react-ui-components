import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { TimelineResourceRowMeta } from '../services/ResourceGroupingService';
import { BASE_COLUMN_WIDTH, DEFAULT_TIMELINE_EVENT_HEIGHT, SLOT_ROW_HEIGHT } from '../services/EventService';
import { EventModel } from '../types/scheduler-types';
import { calculateTimelineEventRowHeight } from '../utils/actions';
import { useVirtualScrollEvents, VirtualScrollEvents } from './useVirtualScrollEvents';
import { buildResourceEventIndex } from '../virtualization/timeline-row-cache';
import { buildVirtualRows, calculateVirtualWindow, normalizeOverscan } from '../virtualization/virtualizer-core';
import { VirtualRow, VirtualWindow } from '../virtualization/virtualizer-types';
import { getHorizontalScrollOffset } from '../virtualization/horizontal-scroll';

/**
 * Virtualizer state exposed to the timeline view via `VirtualizerContext`.
 *
 * @private
 */
export interface VirtualizerState extends VirtualWindow {
    enabled: boolean;
    visibleRows: TimelineResourceRowMeta[];
    isScrolling: boolean;
    horizontalScrollOffset: number;
    horizontalViewportWidth: number;
    horizontalOverscan: number;
    getResourceEvents: (resourceRow: TimelineResourceRowMeta) => EventModel[];
}

const EMPTY_WINDOW: VirtualWindow = {
    rows: [], startIndex: -1, endIndex: -1, totalHeight: 0, scrollOffset: 0, viewportHeight: 0,
    overscan: normalizeOverscan()
};
const EMPTY_RESOURCE_ROWS: TimelineResourceRowMeta[] = [];
const EMPTY_ROW_SIZE_CACHE: ReadonlyMap<string, number> = new Map<string, number>();

const buildRows: (rows: TimelineResourceRowMeta[]) => { key: string; index: number }[] = (
    rows: TimelineResourceRowMeta[]
) => rows.map((row: TimelineResourceRowMeta, index: number) => ({
    key: `resource-${row.groupIndex}`,
    index
}));

/**
 * Computes the virtual row window for a scrollable grouped timeline view.
 *
 * @private
 * @param {RefObject<HTMLElement>} scrollRef Ref to the scrollable timeline container.
 * @returns {VirtualizerState} Current virtual window state (visible rows, geometry, offsets).
 */
export const useTimelineViewVirtualizer: (scrollRef: RefObject<HTMLElement>) => VirtualizerState = (
    scrollRef: RefObject<HTMLElement>
): VirtualizerState => {
    const { allowVirtualScrolling, enableLazyLoading, overscanCount, isTimelineView, rowAutoHeight, maxEventsStack,
        resources } = useSchedulerPropsContext();
    const { isGroupingEnabled, visibleResourceHeaders, resourceRowHeights } = useResourceGroupingContext();
    const { eventsData } = useSchedulerEventsContext();
    const resourceRows: TimelineResourceRowMeta[] = visibleResourceHeaders ?? EMPTY_RESOURCE_ROWS;
    const enabled: boolean = !!isTimelineView && !!(allowVirtualScrolling || enableLazyLoading) &&
        !!isGroupingEnabled && resourceRows.length > 0;
    const resourceEventIndexEnabled: boolean = enabled;
    const resourceEventIndex: Map<string, EventModel[]> = useMemo(
        () => (resourceEventIndexEnabled ? buildResourceEventIndex(eventsData, resources) : new Map<string, EventModel[]>()),
        [resourceEventIndexEnabled, eventsData, resources]
    );
    const getResourceEvents: (resourceRow: TimelineResourceRowMeta) => EventModel[] = useCallback((
        resourceRow: TimelineResourceRowMeta
    ): EventModel[] => resourceEventIndex.get((resourceRow.groupOrder ?? []).join('/')) ?? [], [resourceEventIndex]);
    const rowInputs: { key: string; index: number }[] = useMemo(() => buildRows(resourceRows), [resourceRows]);
    const rowSizeCache: ReadonlyMap<string, number> = useMemo(() => {
        if (!rowAutoHeight || !resourceRowHeights) {
            return EMPTY_ROW_SIZE_CACHE;
        }
        return new Map<string, number>(
            Array.from(resourceRowHeights.entries()).map(([groupIndex, height]: [number, number]) => [
                `resource-${groupIndex}`, height
            ])
        );
    }, [rowAutoHeight, resourceRowHeights]);
    const estimatedRowHeight: number = useMemo(() => {
        if (rowAutoHeight || maxEventsStack === undefined) {
            return SLOT_ROW_HEIGHT;
        }
        return calculateTimelineEventRowHeight(Math.max(0, maxEventsStack), DEFAULT_TIMELINE_EVENT_HEIGHT, true);
    }, [maxEventsStack, rowAutoHeight]);
    const rowGeometry: VirtualRow[] = useMemo(
        () => buildVirtualRows(rowInputs, estimatedRowHeight, rowSizeCache), [estimatedRowHeight, rowInputs, rowSizeCache]
    );
    const overscan: number = useMemo(() => normalizeOverscan(overscanCount), [overscanCount]);
    const rowsRef: React.MutableRefObject<TimelineResourceRowMeta[]> = useRef(resourceRows);
    rowsRef.current = resourceRows;
    const frameRef: React.MutableRefObject<number | null> = useRef(null);
    const lastHorizontalScrollOffsetRef: React.MutableRefObject<number> = useRef(0);
    const scrollEvents: VirtualScrollEvents = useVirtualScrollEvents(resourceRows);
    const [state, setState] = useState<VirtualizerState>(() => {
        if (!enabled) {
            return {
                ...EMPTY_WINDOW, enabled: false, visibleRows: [], isScrolling: false,
                horizontalScrollOffset: 0, horizontalViewportWidth: 0, horizontalOverscan: overscan,
                getResourceEvents
            };
        }
        const initialWindow: VirtualWindow = calculateVirtualWindow({
            rows: rowInputs,
            scrollOffset: 0,
            viewportHeight: SLOT_ROW_HEIGHT * 10,
            estimatedRowHeight,
            overscan,
            rowGeometry
        });
        return {
            ...initialWindow,
            enabled: true,
            visibleRows: resourceRows.slice(initialWindow.startIndex, initialWindow.endIndex + 1),
            isScrolling: false,
            horizontalScrollOffset: 0,
            horizontalViewportWidth: 0,
            horizontalOverscan: overscan,
            getResourceEvents
        };
    });
    const stateRef: React.MutableRefObject<VirtualizerState> = useRef(state);
    stateRef.current = state;

    useEffect(() => {
        if (!enabled) {
            setState((current: VirtualizerState): VirtualizerState => {
                if (!current.enabled && current.startIndex === EMPTY_WINDOW.startIndex &&
                    current.endIndex === EMPTY_WINDOW.endIndex && current.visibleRows.length === 0 &&
                    !current.isScrolling && current.horizontalViewportWidth === 0) {
                    return current;
                }
                return {
                    ...EMPTY_WINDOW, enabled: false, visibleRows: [], isScrolling: false,
                    horizontalScrollOffset: 0, horizontalViewportWidth: 0, horizontalOverscan: overscan,
                    getResourceEvents
                };
            });
            return undefined;
        }

        const scrollElement: HTMLElement | null = scrollRef.current;
        if (!scrollElement) { return undefined; }

        const getWindow: (scrollOverscan?: number, horizontalScrollOverscan?: number) => VirtualizerState = (
            scrollOverscan: number = overscan, horizontalScrollOverscan: number = overscan
        ): VirtualizerState => {
            const nextWindow: VirtualWindow = calculateVirtualWindow({
                rows: rowInputs,
                scrollOffset: scrollElement.scrollTop,
                viewportHeight: scrollElement.clientHeight,
                estimatedRowHeight,
                overscan: scrollOverscan,
                rowGeometry
            });
            return {
                ...nextWindow,
                enabled: true,
                visibleRows: nextWindow.startIndex < 0 ? [] : rowsRef.current.slice(nextWindow.startIndex, nextWindow.endIndex + 1),
                isScrolling: true,
                horizontalScrollOffset: getHorizontalScrollOffset(scrollElement),
                horizontalViewportWidth: scrollElement.clientWidth,
                horizontalOverscan: horizontalScrollOverscan,
                getResourceEvents
            };
        };

        const isSameState: (current: VirtualizerState, next: VirtualizerState) => boolean = (
            current: VirtualizerState, next: VirtualizerState
        ): boolean => current.startIndex === next.startIndex && current.endIndex === next.endIndex &&
            current.totalHeight === next.totalHeight && current.viewportHeight === next.viewportHeight &&
            current.enabled === next.enabled && current.horizontalScrollOffset === next.horizontalScrollOffset &&
            current.horizontalViewportWidth === next.horizontalViewportWidth &&
            current.horizontalOverscan === next.horizontalOverscan && current.isScrolling === next.isScrolling;
        const publish: (next: VirtualizerState) => void = (next: VirtualizerState): void => {
            setState((current: VirtualizerState) => isSameState(current, next) ? current : next);
        };

        const firstRowAfterViewport: number = rowGeometry.findIndex((row: VirtualRow) =>
            row.start >= scrollElement.clientHeight
        );
        const viewportRowCount: number = firstRowAfterViewport < 0 ? rowGeometry.length : firstRowAfterViewport;
        const scrollPageSize: number = Math.max(1, viewportRowCount + overscan);
        const getScrollPage: (nextWindow: VirtualizerState) => { pageIndex: number; pageSize: number } = (
            nextWindow: VirtualizerState
        ): { pageIndex: number; pageSize: number } => {
            const firstVisibleRowOffset: number = nextWindow.rows.findIndex((row: VirtualRow) => row.end > nextWindow.scrollOffset);
            const firstVisibleRowIndex: number = Math.max(0, nextWindow.startIndex + firstVisibleRowOffset);
            return { pageIndex: Math.floor(firstVisibleRowIndex / scrollPageSize), pageSize: scrollPageSize };
        };

        const update: (isScrollUpdate?: boolean) => void = (isScrollUpdate: boolean = false): void => {
            frameRef.current = null;
            const horizontalScrollOffset: number = getHorizontalScrollOffset(scrollElement);
            const horizontalScrollDelta: number = Math.abs(
                horizontalScrollOffset - lastHorizontalScrollOffsetRef.current
            );
            const adaptiveHorizontalOverscan: number = Math.max(
                overscan, Math.ceil(horizontalScrollDelta / BASE_COLUMN_WIDTH) + overscan
            );
            lastHorizontalScrollOffsetRef.current = horizontalScrollOffset;
            const nextWindow: VirtualizerState = getWindow(overscan, adaptiveHorizontalOverscan);
            const { pageIndex, pageSize } = getScrollPage(nextWindow);
            if (!isScrollUpdate) {
                nextWindow.isScrolling = false;
                scrollEvents.sync(pageIndex);
            }
            if (!isSameState(stateRef.current, nextWindow)) {
                flushSync(() => publish(nextWindow));
            }
            if (isScrollUpdate) {
                scrollEvents.report(pageIndex, pageSize, rowsRef.current.length, (): void => {
                    setState((current: VirtualizerState) => ({ ...current, isScrolling: false }));
                });
            }
        };

        const onScroll: () => void = (): void => {
            const horizontalScrollOffset: number = getHorizontalScrollOffset(scrollElement);
            if (horizontalScrollOffset !== lastHorizontalScrollOffsetRef.current) {
                if (frameRef.current !== null) {
                    window.cancelAnimationFrame(frameRef.current);
                    frameRef.current = null;
                }
                update(true);
                return;
            }
            if (frameRef.current === null) {
                frameRef.current = window.requestAnimationFrame((): void => update(true));
            }
        };

        const onResize: () => void = (): void => {
            if (frameRef.current !== null) {
                window.cancelAnimationFrame(frameRef.current);
                frameRef.current = null;
            }
            update();
        };
        const initialWindow: VirtualizerState = getWindow();
        scrollEvents.sync(getScrollPage(initialWindow).pageIndex);
        scrollElement.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);
        publish({ ...initialWindow, isScrolling: false });

        return () => {
            scrollElement.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
            if (frameRef.current !== null) { window.cancelAnimationFrame(frameRef.current); }
        };
    }, [enabled, estimatedRowHeight, overscan, resourceRows, rowGeometry, rowInputs, scrollRef]);

    return useMemo(
        () => state.getResourceEvents === getResourceEvents ? state : { ...state, getResourceEvents },
        [state, getResourceEvents]
    );
};
