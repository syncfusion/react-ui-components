import { useLayoutEffect } from 'react';

interface SynchronizedScrollbarsOptions {
    enabled: boolean;
    scrollElementRef: React.RefObject<HTMLDivElement>;
    verticalScrollbarRef: React.RefObject<HTMLDivElement>;
    verticalScrollbarTrackRef: React.RefObject<HTMLDivElement>;
    horizontalScrollbarRef: React.RefObject<HTMLDivElement>;
    horizontalScrollbarTrackRef: React.RefObject<HTMLDivElement>;
    totalHeight: number;
    minimumTrackWidth: number;
    revalidationKeys: ReadonlyArray<unknown>;
}

/**
 * Keeps virtual scrollbar metrics and scroll positions synchronized with a scroll container.
 *
 * @private
 * @param {SynchronizedScrollbarsOptions} options Scrollbar elements and geometry inputs.
 * @returns {void}
 */
export const useSynchronizedScrollbars: (options: SynchronizedScrollbarsOptions) => void =
    ({ enabled, scrollElementRef, verticalScrollbarRef, verticalScrollbarTrackRef, horizontalScrollbarRef,
        horizontalScrollbarTrackRef, totalHeight, minimumTrackWidth, revalidationKeys }: SynchronizedScrollbarsOptions): void => {
        useLayoutEffect(() => {
            if (!enabled) {
                return undefined;
            }
            const scrollElement: HTMLDivElement | null = scrollElementRef.current;
            const verticalScrollbar: HTMLDivElement | null = verticalScrollbarRef.current;
            const verticalScrollbarTrack: HTMLDivElement | null = verticalScrollbarTrackRef.current;
            const horizontalScrollbar: HTMLDivElement | null = horizontalScrollbarRef.current;
            const horizontalScrollbarTrack: HTMLDivElement | null = horizontalScrollbarTrackRef.current;
            if (!scrollElement || !verticalScrollbar || !verticalScrollbarTrack || !horizontalScrollbar || !horizontalScrollbarTrack) {
                return undefined;
            }
            let syncFrame: number | null = null;
            let isSyncing: boolean = false;
            const syncScrollbarMetrics: () => void = (): void => {
                const trackHeight: number = Math.max(scrollElement.scrollHeight, totalHeight, scrollElement.clientHeight);
                const trackWidth: number = Math.max(scrollElement.scrollWidth, minimumTrackWidth, scrollElement.clientWidth);
                verticalScrollbarTrack.style.height = `${trackHeight}px`;
                horizontalScrollbarTrack.style.width = `${trackWidth}px`;
                verticalScrollbar.scrollTop = scrollElement.scrollTop;
                horizontalScrollbar.scrollLeft = scrollElement.scrollLeft;
            };
            const syncScrollPosition: () => void = (): void => {
                syncFrame = null;
                if (verticalScrollbar.scrollTop !== scrollElement.scrollTop) {
                    verticalScrollbar.scrollTop = scrollElement.scrollTop;
                }
                if (horizontalScrollbar.scrollLeft !== scrollElement.scrollLeft) {
                    horizontalScrollbar.scrollLeft = scrollElement.scrollLeft;
                }
            };
            const onMainScroll: () => void = (): void => {
                if (syncFrame === null) {
                    syncFrame = window.requestAnimationFrame(syncScrollPosition);
                }
            };
            const onVerticalScrollbarScroll: () => void = (): void => {
                if (isSyncing) { return; }
                isSyncing = true;
                try {
                    if (scrollElement.scrollTop !== verticalScrollbar.scrollTop) {
                        scrollElement.scrollTop = verticalScrollbar.scrollTop;
                    }
                } finally {
                    isSyncing = false;
                }
            };
            const onHorizontalScrollbarScroll: () => void = (): void => {
                if (isSyncing) { return; }
                isSyncing = true;
                try {
                    if (scrollElement.scrollLeft !== horizontalScrollbar.scrollLeft) {
                        scrollElement.scrollLeft = horizontalScrollbar.scrollLeft;
                    }
                } finally {
                    isSyncing = false;
                }
            };
            syncScrollbarMetrics();
            scrollElement.addEventListener('scroll', onMainScroll, { passive: true });
            verticalScrollbar.addEventListener('scroll', onVerticalScrollbarScroll, { passive: true });
            horizontalScrollbar.addEventListener('scroll', onHorizontalScrollbarScroll, { passive: true });
            return () => {
                if (syncFrame !== null) {
                    window.cancelAnimationFrame(syncFrame);
                }
                scrollElement.removeEventListener('scroll', onMainScroll);
                verticalScrollbar.removeEventListener('scroll', onVerticalScrollbarScroll);
                horizontalScrollbar.removeEventListener('scroll', onHorizontalScrollbarScroll);
            };
        }, [enabled, totalHeight, minimumTrackWidth, ...revalidationKeys]);
    };
