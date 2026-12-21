import { RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useVirtualScrollEvents, VirtualScrollEvents } from './useVirtualScrollEvents';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { DISABLED_VERTICAL_VIRTUAL_STATE, VerticalVirtualState } from '../context/vertical-virtual-context';
import { CSS_CLASSES } from '../common/constants';
import { getFrozenWidth, getHorizontalScrollOffset, getViewportHeight, getViewportWidth } from '../virtualization/horizontal-scroll';
import { DateService } from '../services/DateService';
import {
    calculateVerticalRange, DEFAULT_VERTICAL_COLUMN_SIZE, VerticalRange
} from '../virtualization/vertical-range';
import { VERTICAL_SCROLL_SYNC_EVENT } from '../virtualization/useVerticalViewScrollbars';
import { normalizeOverscan } from '../virtualization/virtualizer-core';
import { isVerticalVirtualizationActive } from '../virtualization/vertical-activation';
import { getItemByIndex } from '../utils/array-utils';
import { GridPosition, RememberedCell, VerticalVirtualRegistry } from '../types/internal-interface';
import { clearAndSelect, findRememberedCell, getCellFromIndex, getRememberedCell, isRememberedCell } from '../utils/actions';

/** Inputs captured from the scroll container; the mounted range is derived from them. */
interface ColumnViewport {
    scrollOffset: number;
    viewportWidth: number;
    columnSize: number;
    startIndex: number;
    endIndex: number;
    /** Time-slot row window, `null` while every row is mounted. */
    rows: VerticalRange | null;
    rowHeight: number;
}

const INITIAL_VIEWPORT: ColumnViewport = {
    scrollOffset: 0, viewportWidth: 0, columnSize: DEFAULT_VERTICAL_COLUMN_SIZE, startIndex: 0, endIndex: -1, rows: null, rowHeight: 0
};

/**
 * Counts real changes of the rendered dates or leaf resource data. The Scheduler rebuilds the resource tree on every
 * render, so array identities are not a signal; only the date values and the `resourceData` references are compared.
 *
 * @param {Date[]} renderDates The rendered dates.
 * @param {ResourceLevel[]} leafResources The leaf resources.
 * @returns {number} A number that changes only when the dates or the leaf data change.
 */
const useScrollContextVersion: (renderDates: Date[], leafResources: ResourceLevel[]) => number = (
    renderDates: Date[], leafResources: ResourceLevel[]
): number => {
    const dates: string = (renderDates ?? []).map((date: Date): number => date.getTime()).join(',');
    const data: Array<ResourceLevel['resourceData']> = (leafResources ?? []).map((leaf: ResourceLevel) => leaf.resourceData);
    const previous: React.MutableRefObject<{ dates: string; data: Array<ResourceLevel['resourceData']> }> = useRef({ dates, data });
    const version: React.MutableRefObject<number> = useRef(0);
    const unchanged: boolean = previous.current.dates === dates && previous.current.data.length === data.length &&
        previous.current.data.every((item: ResourceLevel['resourceData'], index: number): boolean => item === getItemByIndex(data, index));
    if (!unchanged) {
        version.current += 1;
        previous.current = { dates, data };
    }
    return version.current;
};

/**
 * Computes the mounted resource-column window for grouped Day, Week, WorkWeek and Month views, and, with a time scale, the
 * mounted time-slot row window of Day, Week and WorkWeek.
 * Each window covers the visible range plus symmetric overscan; spacers keep the full logical track size.
 * It also reports the leaf Resource Block the first visible column belongs to through `onVirtualScrollStart` and `onVirtualScrollStop`.
 *
 * @private
 * @param {RefObject<HTMLElement>} scrollRef Ref to the horizontally scrollable container.
 * @param {number} columnCount Number of logical last-level columns.
 * @param {number[]} [columnLeafIndexes] Leaf `groupIndex` of every last-level column; required for the scroll events.
 * @returns {VerticalVirtualState} The window state, disabled when the guard does not pass.
 */
export const useVerticalViewVirtualizer: (
    scrollRef: RefObject<HTMLElement>, columnCount: number, columnLeafIndexes?: number[]
) => VerticalVirtualState = (
    scrollRef: RefObject<HTMLElement>, columnCount: number, columnLeafIndexes?: number[]
): VerticalVirtualState => {
    const { viewType, allowVirtualScrolling, enableLazyLoading, overscanCount, verticalVirtualRef,
        timeScale, startHour, endHour } = useSchedulerPropsContext();
    const { isGroupingEnabled, isCompact, leafResources } = useResourceGroupingContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const enabled: boolean = isVerticalVirtualizationActive({
        viewType, allowVirtualScrolling, enableLazyLoading, isGroupingEnabled, columnCount, isCompact
    });
    // Month rows are week rows with their own heights, so only the time-slot rows of Day, Week and WorkWeek are windowed.
    const rowCount: number = useMemo((): number => viewType !== 'Month' && timeScale?.enable
        ? DateService.getSlotMetadata(startHour, endHour, timeScale.interval, timeScale.slotCount).length : 0,
                                     [viewType, timeScale, startHour, endHour]);
    const rowCountRef: React.MutableRefObject<number> = useRef(rowCount);
    rowCountRef.current = rowCount;
    const rowHeightRef: React.MutableRefObject<number> = useRef(0);
    const [viewport, setViewport] = useState<ColumnViewport>(INITIAL_VIEWPORT);
    const viewportRef: React.MutableRefObject<ColumnViewport> = useRef(viewport);
    viewportRef.current = viewport;
    const columnSizeRef: React.MutableRefObject<number> = useRef(DEFAULT_VERTICAL_COLUMN_SIZE);
    const frameScheduledRef: React.MutableRefObject<boolean> = useRef(false);
    const frameRef: React.MutableRefObject<number | null> = useRef(null);
    const columnCountRef: React.MutableRefObject<number> = useRef(columnCount);
    columnCountRef.current = columnCount;
    const leafIndexesRef: React.MutableRefObject<number[] | undefined> = useRef(columnLeafIndexes);
    leafIndexesRef.current = columnLeafIndexes;
    const leavesRef: React.MutableRefObject<ResourceLevel[]> = useRef(leafResources);
    leavesRef.current = leafResources;
    const scrollContext: number = useScrollContextVersion(renderDates, leafResources);
    const scrollEvents: VirtualScrollEvents = useVirtualScrollEvents(leafResources ?? []);
    const [isScrolling, setIsScrolling] = useState<boolean>(false);
    const lastScrollOffsetRef: React.MutableRefObject<number> = useRef(0);
    const lastCommitOffsetRef: React.MutableRefObject<number> = useRef(0);
    const lastCommitTopRef: React.MutableRefObject<number> = useRef(0);

    useLayoutEffect(() => {
        const scrollElement: HTMLElement | null = scrollRef.current;
        if (!enabled || !scrollElement) { return undefined; }

        const measure: () => { viewport: ColumnViewport; clientWidth: number; frozenWidth: number } | null = () => {
            const clientWidth: number = scrollElement.clientWidth;
            if (!(clientWidth > 0)) { return null; }
            const frozenWidth: number = getFrozenWidth(scrollElement);
            const measuredSize: number = scrollElement.querySelector<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS}`)
                ?.getBoundingClientRect().width ?? 0;
            if (measuredSize > 0) { columnSizeRef.current = measuredSize; }
            const columnSize: number = columnSizeRef.current;
            const viewportWidth: number = getViewportWidth(scrollElement, frozenWidth);
            const measuredRow: number = scrollElement.querySelector<HTMLElement>(`.${CSS_CLASSES.WORK_CELLS_ROW}`)
                ?.getBoundingClientRect().height ?? 0;
            if (measuredRow > 0) { rowHeightRef.current = measuredRow; }
            const viewportHeight: number = getViewportHeight(scrollElement);
            // Nothing is measurable before layout (and in tests without layout), so every row stays mounted then.
            const rows: VerticalRange | null = rowCountRef.current > 0 && rowHeightRef.current > 0 && viewportHeight > 0
                ? calculateVerticalRange({
                    columnCount: rowCountRef.current, columnSize: rowHeightRef.current, overscan: overscanCount,
                    scrollOffset: scrollElement.scrollTop, viewportWidth: viewportHeight
                }) : null;
            const next: VerticalRange = calculateVerticalRange({
                columnCount: columnCountRef.current, columnSize, overscan: overscanCount,
                scrollOffset: getHorizontalScrollOffset(scrollElement), viewportWidth
            });
            return {
                viewport: {
                    scrollOffset: next.scrollOffset, viewportWidth, columnSize,
                    startIndex: next.startIndex, endIndex: next.endIndex, rows, rowHeight: rowHeightRef.current
                },
                clientWidth,
                frozenWidth
            };
        };

        const publish: (useSync: boolean) => void = (useSync: boolean): void => {
            const measured: ReturnType<typeof measure> = measure();
            if (!measured) { return; }
            const current: ColumnViewport = viewportRef.current;
            const next: ColumnViewport = measured.viewport;
            if (current.startIndex === next.startIndex && current.endIndex === next.endIndex &&
                current.viewportWidth === next.viewportWidth && current.columnSize === next.columnSize &&
                current.rows?.startIndex === next.rows?.startIndex && current.rows?.endIndex === next.rows?.endIndex &&
                current.rows?.viewportWidth === next.rows?.viewportWidth && current.rowHeight === next.rowHeight) {
                return;
            }
            if (useSync) {
                flushSync(() => setViewport(next));
            } else {
                setViewport(next);
            }
        };

        // Timeline paging model: a page is the leaf resources in the viewport (plus overscan only when enableLazyLoading is true); the page of the first visible column's leaf.
        const currentPage: () => { pageIndex: number; pageSize: number; leafCount: number } | null = () => {
            const leafIndexes: number[] | undefined = leafIndexesRef.current;
            const leafCount: number = leavesRef.current?.length ?? 0;
            if (!leafIndexes || leafIndexes.length === 0 || leafCount === 0) { return null; }
            const columnSize: number = columnSizeRef.current;
            const viewportColumns: number = Math.ceil(getViewportWidth(scrollElement) / columnSize);
            // A leaf can span several columns (Week, Month), so count the distinct leaves under the viewport columns.
            const viewportLeaves: number = new Set<number>(leafIndexes.slice(0, Math.max(0, viewportColumns))).size;
            const pageSize: number = Math.max(1, viewportLeaves + (enableLazyLoading ? normalizeOverscan(overscanCount) : 0));
            const scrolled: number = Math.floor(getHorizontalScrollOffset(scrollElement) / columnSize);
            const firstLeaf: number = getItemByIndex(leafIndexes, Math.min(leafIndexes.length - 1, Math.max(0, scrolled)));
            return { pageIndex: Math.floor(firstLeaf / pageSize), pageSize, leafCount };
        };
        const reportScroll: () => void = (): void => {
            const offset: number = getHorizontalScrollOffset(scrollElement);
            if (offset === lastScrollOffsetRef.current) { return; } // vertical scroll: no event, no timer
            lastScrollOffsetRef.current = offset;
            const page: ReturnType<typeof currentPage> = currentPage();
            if (page) {
                // Only lazy loading needs the scrolling flag; other views keep the previous render and timer behavior.
                if (enableLazyLoading) { setIsScrolling(true); }
                scrollEvents.report(page.pageIndex, page.pageSize, page.leafCount,
                                    enableLazyLoading ? (): void => setIsScrolling(false) : undefined);
            }
        };

        const onFrame: () => void = (): void => {
            frameScheduledRef.current = false;
            frameRef.current = null;
            publish(true);
        };
        const onScroll: () => void = (): void => {
            reportScroll();
            // A horizontal move (and a vertical one while rows are windowed) commits inside the scroll event, as Timeline does,
            // so the new offset never paints with the previous window. Any other scroll still coalesces to one commit per frame.
            const horizontalOffset: number = getHorizontalScrollOffset(scrollElement);
            const top: number = scrollElement.scrollTop;
            if (horizontalOffset !== lastCommitOffsetRef.current || (viewportRef.current.rows && top !== lastCommitTopRef.current)) {
                lastCommitOffsetRef.current = horizontalOffset;
                lastCommitTopRef.current = top;
                if (frameRef.current !== null) { window.cancelAnimationFrame(frameRef.current); }
                frameScheduledRef.current = false;
                frameRef.current = null;
                publish(true);
                return;
            }
            if (frameScheduledRef.current) { return; }
            frameScheduledRef.current = true;
            frameRef.current = window.requestAnimationFrame(onFrame);
        };
        const onResize: () => void = (): void => publish(false);

        publish(false);
        lastScrollOffsetRef.current = getHorizontalScrollOffset(scrollElement);
        lastCommitOffsetRef.current = lastScrollOffsetRef.current;
        lastCommitTopRef.current = scrollElement.scrollTop;
        const initialPage: ReturnType<typeof currentPage> = currentPage();
        if (initialPage) { scrollEvents.sync(initialPage.pageIndex); }
        scrollElement.addEventListener('scroll', onScroll, { passive: true });
        scrollElement.addEventListener(VERTICAL_SCROLL_SYNC_EVENT, onScroll);
        window.addEventListener('resize', onResize);
        const observer: ResizeObserver | undefined = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onResize);
        observer?.observe(scrollElement);

        return () => {
            scrollElement.removeEventListener('scroll', onScroll);
            scrollElement.removeEventListener(VERTICAL_SCROLL_SYNC_EVENT, onScroll);
            window.removeEventListener('resize', onResize);
            observer?.disconnect();
            if (frameRef.current !== null) { window.cancelAnimationFrame(frameRef.current); }
            frameScheduledRef.current = false;
            frameRef.current = null;
        };
    }, [enabled, enableLazyLoading, columnCount, rowCount, overscanCount, scrollRef]);

    // Raises the pending stop event when the resources or dates change under the scroll position.
    useEffect(() => (): void => scrollEvents.flush(true), [enabled, scrollContext]);

    const state: VerticalVirtualState = useMemo((): VerticalVirtualState => {
        if (!enabled) { return DISABLED_VERTICAL_VIRTUAL_STATE; }
        const next: VerticalRange = calculateVerticalRange({
            columnCount, columnSize: viewport.columnSize, overscan: overscanCount,
            scrollOffset: viewport.scrollOffset, viewportWidth: viewport.viewportWidth
        });
        const { rows, rowHeight } = viewport;
        return { ...next, enabled: true, columnSize: viewport.columnSize, columnCount, rows, rowHeight, rowCount, isScrolling };
    }, [enabled, columnCount, rowCount, overscanCount, viewport, isScrolling]);

    // Registers the mounted view so the Scheduler keyboard handler can navigate the full logical column range.
    useLayoutEffect(() => {
        if (!verticalVirtualRef) { return; }
        const registry: VerticalVirtualRegistry = verticalVirtualRef.current ?? { scrollElement: null, state, pending: null };
        registry.scrollElement = scrollRef.current;
        registry.state = state;
        // Scroll offset of a time of day; used when its row is not mounted. Null unless the rows are windowed.
        registry.rowTop = (minutes: number): number | null => {
            if (!state.rows) { return null; }
            const slotMinutes: number = timeScale.interval / timeScale.slotCount;
            const { schedulerStartMinutes } = DateService.getSchedulerStartAndEndMinutes(startHour, endHour);
            return Math.min(state.rowCount - 1, Math.max(0, Math.floor((minutes - schedulerStartMinutes) / slotMinutes))) * state.rowHeight;
        };
        verticalVirtualRef.current = registry;
    }, [state, scrollRef, verticalVirtualRef, timeScale, startHour, endHour]);

    useLayoutEffect(() => () => {
        if (verticalVirtualRef) { verticalVirtualRef.current = null; }
    }, [verticalVirtualRef]);

    // Keeps focus inside the Scheduler: when the selected cell's column leaves the mounted range, focus is parked on the
    // scroll container and given back when the column returns.
    useLayoutEffect(() => {
        const scrollElement: HTMLElement | null = scrollRef.current;
        const root: HTMLElement | null = scrollElement?.closest<HTMLElement>(`.${CSS_CLASSES.SCHEDULER}`) ?? null;
        if (!enabled || !scrollElement || !root) { return undefined; }
        const onFocusIn: (event: FocusEvent) => void = (event: FocusEvent): void => {
            const remembered: RememberedCell | undefined = getRememberedCell(root);
            const target: HTMLElement | null = event.target as HTMLElement | null;
            if (!remembered || !target) { return; }
            if (isRememberedCell(target, remembered)) {
                remembered.hadFocus = true;
                remembered.parked = false;
            } else if (!(target === scrollElement && remembered.parked)) {
                remembered.hadFocus = false;
                remembered.parked = false;
            }
        };
        root.addEventListener('focusin', onFocusIn);
        return () => root.removeEventListener('focusin', onFocusIn);
    }, [enabled, scrollRef]);

    // Restores the selected cell, and a pending keyboard target, after the mounted columns change.
    useLayoutEffect(() => {
        const scrollElement: HTMLElement | null = scrollRef.current;
        const root: HTMLElement | null = scrollElement?.closest<HTMLElement>(`.${CSS_CLASSES.SCHEDULER}`) ?? null;
        if (!enabled || !scrollElement || !root) { return; }
        const registry: VerticalVirtualRegistry | null | undefined = verticalVirtualRef?.current;
        const pending: GridPosition | null | undefined = registry?.pending;
        if (registry && pending) {
            const target: HTMLElement | null = getCellFromIndex(
                scrollElement, pending.row - (state.rows?.startIndex ?? 0), pending.column - state.startIndex);
            if (target) {
                registry.pending = null;
                clearAndSelect(target);
            }
            return;
        }
        const remembered: RememberedCell | undefined = getRememberedCell(root);
        if (!remembered) { return; }
        const cell: HTMLElement | null = findRememberedCell(root, remembered);
        const focusLost: boolean = !document.activeElement || document.activeElement === document.body;
        if (cell) {
            if (!cell.classList.contains(CSS_CLASSES.SELECTED_CELL)) {
                cell.classList.add(CSS_CLASSES.SELECTED_CELL);
                cell.tabIndex = 0;
            }
            if (remembered.hadFocus && (focusLost || (remembered.parked && document.activeElement === scrollElement))) {
                remembered.parked = false;
                cell.focus({ preventScroll: true });
            }
        } else if (remembered.hadFocus && focusLost) {
            remembered.parked = true;
            scrollElement.focus({ preventScroll: true });
        }
    }, [enabled, state.startIndex, state.endIndex, state.rows?.startIndex, state.rows?.endIndex, scrollRef]);

    return state;
};
