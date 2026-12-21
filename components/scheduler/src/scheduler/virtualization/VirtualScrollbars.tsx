import { FC, RefObject, useRef } from 'react';
import { CSS_CLASSES } from '../common/constants';
import { useVerticalViewScrollbars } from './useVerticalViewScrollbars';

interface VirtualScrollbarsProps {
    scrollElementRef: RefObject<HTMLDivElement>;
    minimumTrackWidth: number;
    revalidationKeys: ReadonlyArray<unknown>;
}

/**
 * Renders the external horizontal scrollbar of a virtualized vertical view and keeps them synchronized with its scroll container.
 *
 * @private
 * @param {VirtualScrollbarsProps} props The scroll container ref and the logical track width.
 * @returns {JSX.Element} The horizontal scrollbar element.
 */
export const VirtualScrollbars: FC<VirtualScrollbarsProps> = (
    { scrollElementRef, minimumTrackWidth, revalidationKeys }: VirtualScrollbarsProps
) => {
    const horizontalRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const horizontalTrackRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    useVerticalViewScrollbars({
        enabled: true,
        scrollElementRef,
        horizontalScrollbarRef: horizontalRef,
        horizontalScrollbarTrackRef: horizontalTrackRef,
        minimumTrackWidth,
        revalidationKeys
    });
    return (
        <div ref={horizontalRef} className={CSS_CLASSES.VIRTUAL_HORIZONTAL_SCROLLBAR} tabIndex={-1} aria-hidden='true'>
            <div ref={horizontalTrackRef} className={CSS_CLASSES.VIRTUAL_HORIZONTAL_SCROLLBAR_TRACK} />
        </div>
    );
};
