import { useLayoutEffect, useState } from 'react';

interface MeasuredVirtualWidthOptions {
    enabled: boolean;
    containerRef: React.RefObject<HTMLElement>;
    selector: string;
    revalidationKeys: ReadonlyArray<unknown>;
}

/**
 * Measures the virtualized content width from a descendant element.
 *
 * @private
 * @param {MeasuredVirtualWidthOptions} options Container and measurement inputs.
 * @returns {number | undefined} The measured width when virtualization is active.
 */
export const useMeasuredVirtualWidth: (options: MeasuredVirtualWidthOptions) => number | undefined =
    ({ enabled, containerRef, selector, revalidationKeys }: MeasuredVirtualWidthOptions): number | undefined => {
        const [width, setWidth] = useState<number | undefined>(undefined);

        useLayoutEffect(() => {
            if (!enabled || !containerRef.current) {
                return;
            }
            const measuredWidth: number = containerRef.current.querySelector<HTMLElement>(selector)?.scrollWidth || 0;
            if (measuredWidth > 0) {
                setWidth((currentWidth: number | undefined) => currentWidth === measuredWidth ? currentWidth : measuredWidth);
            }
        }, [enabled, containerRef, selector, ...revalidationKeys]);

        return width;
    };
