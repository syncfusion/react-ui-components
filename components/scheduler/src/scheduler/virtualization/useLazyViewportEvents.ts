import { useEffect, useRef } from 'react';
import { SchedulerResource } from '../types/scheduler-types';
import { TimelineResourceRowMeta } from '../services/ResourceGroupingService';

/**
 * Maps the mounted column window of a vertical view to the leaf resource range it covers.
 * With `group.byDate` the leaf indices repeat per date, so the range is the min and max leaf under the window.
 *
 * A window that has not been measured yet (`viewportWidth` is 0) is only the overscan, so it is reported as disabled;
 * otherwise the first block size would be locked from it.
 *
 * @param {VirtualViewportRange} virtualizer Vertical window state.
 * @param {number[]} columnLeafIndexes Leaf `groupIndex` of every last-level column.
 * @returns {VirtualViewportRange} The leaf range, disabled when the window is not active.
 * @private
 */
export const getLeafViewport: (
    virtualizer: VirtualViewportRange & { viewportWidth?: number }, columnLeafIndexes: number[]
) => VirtualViewportRange = (
    virtualizer: VirtualViewportRange & { viewportWidth?: number }, columnLeafIndexes: number[]
): VirtualViewportRange => {
    const leaves: number[] = virtualizer.enabled && virtualizer.viewportWidth !== 0 && virtualizer.endIndex >= 0
        ? columnLeafIndexes.slice(virtualizer.startIndex, virtualizer.endIndex + 1) : [];
    return {
        enabled: leaves.length > 0,
        startIndex: leaves.length ? Math.min(...leaves) : -1,
        endIndex: leaves.length ? Math.max(...leaves) : -1,
        isScrolling: virtualizer.isScrolling
    };
};

/**
 * The leaf range of the mounted column window (see `getLeafViewport`) plus the leaf range of its visible columns,
 * which is the window without its overscan columns (the list ends have none).
 *
 * @param {VirtualViewportRange} virtualizer Vertical window state.
 * @param {number[]} columnLeafIndexes Leaf `groupIndex` of every last-level column.
 * @param {number} overscan Overscan columns on each side of the window.
 * @returns {VirtualViewportRange} The leaf range with `visibleStartIndex` and `visibleEndIndex`.
 * @private
 */
export const getVisibleLeafViewport: (
    virtualizer: VirtualViewportRange & { viewportWidth?: number }, columnLeafIndexes: number[], overscan: number
) => VirtualViewportRange = (
    virtualizer: VirtualViewportRange & { viewportWidth?: number }, columnLeafIndexes: number[], overscan: number
): VirtualViewportRange => {
    const range: VirtualViewportRange = getLeafViewport(virtualizer, columnLeafIndexes);
    if (!range.enabled) { return range; }
    const columnCount: number = columnLeafIndexes.length;
    const [first, last]: [number, number] = getVisibleIndexes(virtualizer.startIndex, virtualizer.endIndex, columnCount, overscan);
    const leaves: number[] = first <= last ? columnLeafIndexes.slice(first, last + 1) : [];
    return {
        ...range,
        visibleStartIndex: leaves.length ? Math.min(...leaves) : range.startIndex,
        visibleEndIndex: leaves.length ? Math.max(...leaves) : range.endIndex
    };
};

const MIN_LAZY_ROW_BATCH_SIZE: number = 10;

/** The next request is sent when the visible rows come within this many rows of the end of what was requested (the second-to-last row). */
const LAZY_PREFETCH_ROWS: number = 2;

/**
 * The visible index range of a window: the window without its overscan on each side (the list ends have none).
 *
 * @param {number} startIndex First index of the window.
 * @param {number} endIndex Last index of the window.
 * @param {number} count Number of indexes of the whole list.
 * @param {number} overscan Overscan on each side of the window.
 * @returns {[number, number]} First and last visible index.
 * @private
 */
const getVisibleIndexes: (startIndex: number, endIndex: number, count: number, overscan: number) => [number, number] = (
    startIndex: number, endIndex: number, count: number, overscan: number
): [number, number] => [startIndex === 0 ? 0 : startIndex + overscan, endIndex >= count - 1 ? endIndex : endIndex - overscan];

export interface VirtualViewportRange {
    /** The leaf range without the overscan rows; a request is only needed when a leaf of it is not loaded yet. */
    visibleStartIndex?: number;
    visibleEndIndex?: number;
    enabled: boolean;
    startIndex: number;
    endIndex: number;
    isScrolling: boolean;
}

interface LazyViewportEventsOptions {
    /** Overscan rows on each side of `viewport`; a request is only sent when a row inside them is not loaded yet. */
    overscan?: number;
    enabled: boolean;
    batchSize?: number;
    /** Vertical views: with no `batchSize`, one request covers the not yet requested part of the window instead of aligned blocks. */
    singleWindowRequest?: boolean;
    viewport: VirtualViewportRange;
    viewType: string;
    renderDates: Date[];
    resourceRows: Array<Pick<TimelineResourceRowMeta, 'resource' | 'resourceData'>>;
    resources?: SchedulerResource[];
    requestEventsForViewport?: (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
    ) => Promise<void>;
}

/**
 * Requests event data for the currently rendered virtual resource-row range.
 *
 * @private
 * @param {LazyViewportEventsOptions} options Virtual viewport and resource inputs.
 * @returns {void}
 */
export const useLazyViewportEvents: (options: LazyViewportEventsOptions) => void =
    (options: LazyViewportEventsOptions): void => {
        const { enabled, viewport, viewType, renderDates, resourceRows, resources, requestEventsForViewport } = options;
        const hasConfiguredBatchSize: boolean = options.batchSize !== undefined;
        const batchSize: number = Number.isFinite(options.batchSize)
            ? Math.max(MIN_LAZY_ROW_BATCH_SIZE, Math.floor(options.batchSize!)) : MIN_LAZY_ROW_BATCH_SIZE;
        const requestedBucketsRef: React.MutableRefObject<Set<string>> = useRef<Set<string>>(new Set());
        const singleWindow: boolean = !!options.singleWindowRequest && options.batchSize === undefined;
        const viewportBatchSizeRef: React.MutableRefObject<number | null> = useRef<number | null>(null);
        const viewportBatchStartIndexRef: React.MutableRefObject<number> = useRef<number>(0);
        const contextRef: React.MutableRefObject<string> = useRef<string>('');
        const requestEventsRef: React.MutableRefObject<LazyViewportEventsOptions['requestEventsForViewport']>
            = useRef(requestEventsForViewport);
        if (requestEventsRef.current !== requestEventsForViewport) {
            requestEventsRef.current = requestEventsForViewport;
            requestedBucketsRef.current.clear();
        }

        useEffect(() => {
            const resourceFilterField: string | undefined = resources?.[resources.length - 1]?.field;
            const contextKey: string = [
                viewType,
                renderDates?.[0]?.toISOString() ?? '',
                renderDates?.[renderDates.length - 1]?.toISOString() ?? '',
                resourceRows?.length,
                hasConfiguredBatchSize ? batchSize : 'viewport'
            ].join('|');
            if (contextRef.current !== contextKey) {
                contextRef.current = contextKey;
                requestedBucketsRef.current.clear();
                viewportBatchSizeRef.current = null;
                viewportBatchStartIndexRef.current = 0;
            }
            if (!enabled || !viewport.enabled || viewport.startIndex < 0 || viewport.endIndex < 0 || viewport.isScrolling) {
                return;
            }
            const requestRanges: Array<[number, number]> = [];
            if (singleWindow) {
                const last: number = Math.min(viewport.endIndex, (resourceRows?.length ?? 1) - 1);
                // The window carries overscan on both sides (none at the list ends). A request is only needed when the visible rows
                // come within LAZY_PREFETCH_ROWS of an unrequested row; it then loads the unrequested rows of the window.
                const lastRow: number = (resourceRows?.length ?? 1) - 1;
                const trimmed: [number, number] =
                    getVisibleIndexes(viewport.startIndex, viewport.endIndex, lastRow + 1, options.overscan ?? 0);
                const visibleStart: number = viewport.visibleStartIndex
                    ?? trimmed[0];
                const visibleEnd: number = Math.min(last, viewport.visibleEndIndex
                    ?? trimmed[1]);
                let isVisibleLoaded: boolean = visibleStart <= visibleEnd;
                for (let leaf: number = Math.max(0, visibleStart - LAZY_PREFETCH_ROWS);
                    isVisibleLoaded && leaf <= Math.min(lastRow, visibleEnd + LAZY_PREFETCH_ROWS); leaf++) {
                    isVisibleLoaded = requestedBucketsRef.current.has(String(leaf));
                }
                if (isVisibleLoaded) { return; }
                const runs: Array<[number, number]> = [];
                for (let leaf: number = viewport.startIndex; leaf <= last; leaf++) {
                    if (requestedBucketsRef.current.has(String(leaf))) { continue; }
                    const run: [number, number] | undefined = runs[runs.length - 1];
                    if (run && run[1] === leaf - 1) { run[1] = leaf; } else { runs.push([leaf, leaf]); }
                }
                if (!requestEventsForViewport) { return; }
                runs.forEach(([first, end]: [number, number]) => {
                    const leaves: string[] = [];
                    for (let leaf: number = first; leaf <= end; leaf++) { leaves.push(String(leaf)); }
                    leaves.forEach((key: string) => requestedBucketsRef.current.add(key));
                    const ids: Array<string | number> = resourceRows.slice(first, end + 1)
                        .filter((row: Pick<TimelineResourceRowMeta, 'resource' | 'resourceData'>) =>
                            !row.resource?.idField || row.resource.field === resourceFilterField)
                        .map((row: Pick<TimelineResourceRowMeta, 'resource' | 'resourceData'>) =>
                            row.resource?.idField && row.resourceData ? row.resourceData[row.resource.idField] : undefined)
                        .filter((id: unknown): id is string | number => typeof id === 'string' || typeof id === 'number');
                    const release: () => void = (): void => { leaves.forEach((key: string) => requestedBucketsRef.current.delete(key)); };
                    try {
                        void requestEventsForViewport(first, end, ids).catch(release);
                    } catch {
                        release();
                    }
                });
                return;
            }
            if (!hasConfiguredBatchSize && viewportBatchSizeRef.current === null) {
                viewportBatchSizeRef.current = Math.max(1, viewport.endIndex - viewport.startIndex + 1);
                viewportBatchStartIndexRef.current = viewport.startIndex;
            }
            const activeBatchSize: number = hasConfiguredBatchSize ? batchSize : viewportBatchSizeRef.current!;
            const batchStartAnchor: number = hasConfiguredBatchSize ? 0 : viewportBatchStartIndexRef.current;
            const firstBucket: number = Math.floor((viewport.startIndex - batchStartAnchor) / activeBatchSize);
            const lastBucket: number = Math.floor((viewport.endIndex - batchStartAnchor) / activeBatchSize);
            for (let bucket: number = firstBucket; bucket <= lastBucket; bucket++) {
                const batchStart: number = Math.max(0, batchStartAnchor + bucket * activeBatchSize);
                const batchEnd: number = Math.min(
                    resourceRows?.length ? resourceRows.length - 1 : 0,
                    batchStartAnchor + (bucket + 1) * activeBatchSize - 1
                );
                if (batchStart <= batchEnd) {
                    requestRanges.push([batchStart, batchEnd]);
                }
            }

            requestRanges.forEach(([batchStart, batchEnd]: [number, number]) => {
                const bucketKey: string = `${batchStart}:${batchEnd}`;
                if (requestedBucketsRef.current.has(bucketKey)) {
                    return;
                }
                requestedBucketsRef.current.add(bucketKey);
                const resourceIds: Array<string | number> = resourceRows
                    ?.slice(batchStart, batchEnd + 1)
                    .filter((row: Pick<TimelineResourceRowMeta, 'resource' | 'resourceData'>) =>
                        !row.resource?.idField || row.resource.field === resourceFilterField)
                    .map((row: Pick<TimelineResourceRowMeta, 'resource' | 'resourceData'>) => row.resource?.idField && row.resourceData
                        ? row.resourceData[row.resource.idField] : undefined)
                    .filter((resourceId: unknown): resourceId is string | number =>
                        typeof resourceId === 'string' || typeof resourceId === 'number');
                try {
                    void requestEventsForViewport?.(batchStart, batchEnd, resourceIds).catch(() => {
                        requestedBucketsRef.current.delete(bucketKey);
                    });
                } catch {
                    requestedBucketsRef.current.delete(bucketKey);
                }
            });
        }, [enabled, singleWindow, requestEventsForViewport, renderDates, resources, viewType, resourceRows, viewport.enabled,
            viewport.isScrolling, viewport.startIndex, viewport.endIndex, batchSize, hasConfiguredBatchSize]);
    };
