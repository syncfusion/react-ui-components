import { CSS_CLASSES } from '../common/constants';

/**
 * Resolves the text direction of a scroll element, looking up through its ancestors first.
 *
 * @private
 * @param {HTMLElement} element Scroll element.
 * @returns {string} `'rtl'`, `'ltr'` or the computed direction.
 */
export const getElementDirection: (element: HTMLElement) => string = (element: HTMLElement): string => {
    let cursor: HTMLElement | null = element;
    while (cursor) {
        if (cursor.dir) { return cursor.dir; }
        cursor = cursor.parentElement;
    }
    return window.getComputedStyle(element).direction;
};

/**
 * Reads the horizontal scroll offset as a non-negative distance from the inline start, in both LTR and RTL.
 *
 * @private
 * @param {HTMLElement} scrollElement Scroll element.
 * @returns {number} Absolute horizontal offset clamped to the scrollable range.
 */
export const getHorizontalScrollOffset: (scrollElement: HTMLElement) => number = (scrollElement: HTMLElement): number => {
    const maxScrollOffset: number = Math.max(0, scrollElement.scrollWidth - scrollElement.clientWidth);
    const rawScrollOffset: number = scrollElement.scrollLeft;
    const direction: string = getElementDirection(scrollElement);
    if (direction !== 'rtl') {
        return Math.min(maxScrollOffset, Math.max(0, rawScrollOffset));
    }
    return Math.min(maxScrollOffset, Math.max(0, Math.abs(rawScrollOffset)));
};

/**
 * Width of the frozen time-axis pane that stays fixed while the columns scroll (0 when the view has none).
 *
 * @private
 * @param {HTMLElement} scrollElement Scroll element.
 * @returns {number} The frozen pane width in pixels.
 */
export const getFrozenWidth: (scrollElement: HTMLElement) => number = (scrollElement: HTMLElement): number =>
    scrollElement.querySelector<HTMLElement>(`.${CSS_CLASSES.LEFT_INDENT}`)?.offsetWidth ?? 0;

/**
 * Width of the scrolling column area: the scroll element without its frozen pane.
 *
 * @private
 * @param {HTMLElement} scrollElement Scroll element.
 * @param {number} [frozenWidth] An already measured frozen pane width.
 * @returns {number} The viewport width in pixels, never negative.
 */
export const getViewportWidth: (scrollElement: HTMLElement, frozenWidth?: number) => number = (
    scrollElement: HTMLElement, frozenWidth: number = getFrozenWidth(scrollElement)
): number => Math.max(0, scrollElement.clientWidth - frozenWidth);

/**
 * Height of the scrolling row area: the scroll element without its sticky header (date header and all-day row).
 *
 * @private
 * @param {HTMLElement} scrollElement Scroll element.
 * @returns {number} The viewport height in pixels, never negative.
 */
export const getViewportHeight: (scrollElement: HTMLElement) => number = (scrollElement: HTMLElement): number =>
    Math.max(0, scrollElement.clientHeight - (scrollElement.querySelector<HTMLElement>(`.${CSS_CLASSES.STICKY_HEADER}`)?.offsetHeight ?? 0));
