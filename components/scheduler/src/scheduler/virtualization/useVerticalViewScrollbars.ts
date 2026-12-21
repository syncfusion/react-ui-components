import { useLayoutEffect } from 'react';
import { getElementDirection } from './horizontal-scroll';

const WHEEL_LINE_PIXELS: number = 40;

/** Raised on the scroll container right after the bar moved it, so the column window commits before the next paint. */
export const VERTICAL_SCROLL_SYNC_EVENT: string = 'sf-vertical-scroll-sync';

interface VerticalViewScrollbarsOptions {
    enabled: boolean;
    scrollElementRef: React.RefObject<HTMLDivElement>;
    verticalScrollbarRef?: React.RefObject<HTMLDivElement>;
    verticalScrollbarTrackRef?: React.RefObject<HTMLDivElement>;
    horizontalScrollbarRef: React.RefObject<HTMLDivElement>;
    horizontalScrollbarTrackRef: React.RefObject<HTMLDivElement>;
    totalHeight?: number;
    minimumTrackWidth: number;
    revalidationKeys: ReadonlyArray<unknown>;
}

/**
 * Keeps the external horizontal scrollbar of a virtualized vertical view synchronized with its scroll container.
 * Separate from `useSynchronizedScrollbars` so the Timeline path is unchanged.
 *
 * @private
 * @param {VerticalViewScrollbarsOptions} options Scrollbar elements and geometry inputs.
 * @returns {void}
 */
export const useVerticalViewScrollbars: (options: VerticalViewScrollbarsOptions) => void =
    ({ enabled, scrollElementRef, verticalScrollbarRef, verticalScrollbarTrackRef, horizontalScrollbarRef,
        horizontalScrollbarTrackRef, totalHeight = 0, minimumTrackWidth, revalidationKeys }: VerticalViewScrollbarsOptions): void => {
        useLayoutEffect(() => {
            if (!enabled) {
                return undefined;
            }
            const scrollElement: HTMLDivElement | null = scrollElementRef.current;
            const verticalScrollbar: HTMLDivElement | null = verticalScrollbarRef?.current ?? null;
            const verticalScrollbarTrack: HTMLDivElement | null = verticalScrollbarTrackRef?.current ?? null;
            const horizontalScrollbar: HTMLDivElement | null = horizontalScrollbarRef.current;
            const horizontalScrollbarTrack: HTMLDivElement | null = horizontalScrollbarTrackRef.current;
            if (!scrollElement || !horizontalScrollbar || !horizontalScrollbarTrack ||
                (verticalScrollbarRef && (!verticalScrollbar || !verticalScrollbarTrack))) {
                return undefined;
            }
            // Offsets this hook wrote itself. The scroll event a write raises is an echo and is never written back:
            // mirroring it would move the other scroller to a stale position while the user is still dragging.
            const echo: Record<'mainLeft' | 'mainTop' | 'barLeft' | 'barTop', number | null> =
                { mainLeft: null, mainTop: null, barLeft: null, barTop: null };
            const syncScrollbarMetrics: () => void = (): void => {
                const trackWidth: number = Math.max(scrollElement.scrollWidth, minimumTrackWidth, scrollElement.clientWidth);
                horizontalScrollbarTrack.style.width = `${trackWidth}px`;
                if (verticalScrollbar && verticalScrollbarTrack) {
                    const trackHeight: number = Math.max(scrollElement.scrollHeight, totalHeight, scrollElement.clientHeight);
                    verticalScrollbarTrack.style.height = `${trackHeight}px`;
                    verticalScrollbar.scrollTop = scrollElement.scrollTop;
                }
                horizontalScrollbar.scrollLeft = scrollElement.scrollLeft;
            };
            const onMainScroll: () => void = (): void => {
                const left: number = scrollElement.scrollLeft;
                const top: number = scrollElement.scrollTop;
                if (echo.mainLeft === left) {
                    echo.mainLeft = null;
                } else if (horizontalScrollbar.scrollLeft !== left) {
                    horizontalScrollbar.scrollLeft = left;
                    echo.barLeft = horizontalScrollbar.scrollLeft === left ? left : null;
                }
                if (verticalScrollbar) {
                    if (echo.mainTop === top) {
                        echo.mainTop = null;
                    } else if (verticalScrollbar.scrollTop !== top) {
                        verticalScrollbar.scrollTop = top;
                        echo.barTop = verticalScrollbar.scrollTop === top ? top : null;
                    }
                }
            };
            const onVerticalScrollbarScroll: () => void = (): void => {
                if (!verticalScrollbar) { return; }
                const top: number = verticalScrollbar.scrollTop;
                if (echo.barTop === top) {
                    echo.barTop = null;
                } else if (scrollElement.scrollTop !== top) {
                    scrollElement.scrollTop = top;
                    echo.mainTop = scrollElement.scrollTop === top ? top : null;
                }
            };
            const onHorizontalScrollbarScroll: () => void = (): void => {
                const left: number = horizontalScrollbar.scrollLeft;
                if (echo.barLeft === left) {
                    echo.barLeft = null;
                } else if (scrollElement.scrollLeft !== left) {
                    scrollElement.scrollLeft = left;
                    echo.mainLeft = scrollElement.scrollLeft === left ? left : null;
                    scrollElement.dispatchEvent(new Event(VERTICAL_SCROLL_SYNC_EVENT));
                }
            };
            // The bar overlays the bottom edge of the content, so a vertical wheel or trackpad gesture over it scrolls the container.
            const onHorizontalScrollbarWheel: (event: WheelEvent) => void = (event: WheelEvent): void => {
                if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) { return; }
                const unit: number = event.deltaMode === 1 ? WHEEL_LINE_PIXELS : event.deltaMode === 2 ? scrollElement.clientHeight : 1;
                scrollElement.scrollTop += event.deltaY * unit;
                event.preventDefault();
            };
            const onMainWheel: (event: WheelEvent) => void = (event: WheelEvent): void => {
                if (event.ctrlKey || event.defaultPrevented || !event.cancelable) { return; }
                const horizontalDelta: number = event.shiftKey
                    ? (event.deltaY !== 0 ? event.deltaY : event.deltaX)
                    : event.deltaX;
                if (horizontalDelta === 0) { return; }
                const horizontalUnit: number = event.deltaMode === 1
                    ? WHEEL_LINE_PIXELS : event.deltaMode === 2 ? scrollElement.clientWidth : 1;
                const verticalDelta: number = event.shiftKey ? 0 : event.deltaY;
                const verticalUnit: number = event.deltaMode === 1
                    ? WHEEL_LINE_PIXELS : event.deltaMode === 2 ? scrollElement.clientHeight : 1;
                const direction: number = getElementDirection(scrollElement) === 'rtl' ? -1 : 1;
                event.preventDefault();
                if (verticalDelta !== 0) { scrollElement.scrollTop += verticalDelta * verticalUnit; }
                horizontalScrollbar.scrollLeft += horizontalDelta * horizontalUnit * direction;
                onHorizontalScrollbarScroll();
            };
            syncScrollbarMetrics();
            scrollElement.addEventListener('scroll', onMainScroll, { passive: true });
            scrollElement.addEventListener('wheel', onMainWheel, { passive: false });
            horizontalScrollbar.addEventListener('wheel', onHorizontalScrollbarWheel, { passive: false });
            verticalScrollbar?.addEventListener('scroll', onVerticalScrollbarScroll, { passive: true });
            horizontalScrollbar.addEventListener('scroll', onHorizontalScrollbarScroll, { passive: true });
            return () => {
                scrollElement.removeEventListener('scroll', onMainScroll);
                scrollElement.removeEventListener('wheel', onMainWheel);
                verticalScrollbar?.removeEventListener('scroll', onVerticalScrollbarScroll);
                horizontalScrollbar.removeEventListener('scroll', onHorizontalScrollbarScroll);
                horizontalScrollbar.removeEventListener('wheel', onHorizontalScrollbarWheel);
            };
        }, [enabled, totalHeight, minimumTrackWidth, ...revalidationKeys]);
    };
