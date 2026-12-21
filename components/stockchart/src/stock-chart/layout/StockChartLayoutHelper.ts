import type { CSSProperties } from 'react';
import type { StockChartSize } from '../base/interfaces';
import type { StockChartThemeStyle } from '../utils/theme';

/**
 * Observes the size of an element; the callback receives every change (deferred to the next frame).
 *
 * @param {*} element - Element.
 * @param {*} callback - Size callback.
 * @returns {*} Cleanup.
 * @private
 */
export function observe(element: Element | null, callback: (size: StockChartSize) => void): () => void {
    if (!element) { return (): void => undefined; }
    let frame: number = 0;
    let last: StockChartSize = { width: -1, height: -1 };
    const measure: () => void = (): void => {
        frame = 0;
        const rect: DOMRect = element.getBoundingClientRect();
        const size: StockChartSize = { width: Math.floor(rect.width), height: Math.floor(rect.height) };
        if (size.width !== last.width || size.height !== last.height) {
            last = size;
            callback(size);
        }
    };
    measure();
    // Measurements are deferred to the next frame so a size change never re-enters the observer callback (no loops).
    const observer: ResizeObserver | null = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((): void => {
        if (!frame) { frame = window.requestAnimationFrame(measure); }
    }) : null;
    observer?.observe(element);
    return (): void => {
        observer?.disconnect();
        if (frame) { window.cancelAnimationFrame(frame); }
    };
}

/**
 * Theme variables of the chrome.
 *
 * @param {StockChartThemeStyle} themeStyle - Theme style.
 * @param {string} background - Background.
 * @returns {CSSProperties} The CSS custom properties.
 * @private
 */
export function themeVariables(themeStyle: StockChartThemeStyle, background: string): CSSProperties {
    return Object.fromEntries([['--sc-background', background], ['--sc-surface', themeStyle.surface],
        ['--sc-on-surface', themeStyle.onSurface], ['--sc-on-surface-variant', themeStyle.onSurfaceVariant],
        ['--sc-border', themeStyle.border], ['--sc-primary', themeStyle.primary], ['--sc-on-primary', themeStyle.onPrimary],
        ['--sc-hover', themeStyle.hover], ['--sc-font', themeStyle.fontFamily]]);
}
