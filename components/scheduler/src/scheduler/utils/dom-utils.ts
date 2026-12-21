/**
 * Resolves the actual target element from a mouse/touch event, handling Shadow DOM.
 * Uses composedPath() to cross Shadow DOM boundaries and get the actual clicked element.
 *
 * @param {MouseEvent | TouchEvent | undefined} nativeEvent - The native mouse or touch event
 * @returns {HTMLElement | null} The resolved HTMLElement or null if not found
 *
 * @private
 *
 * @example
 * const target = getResolvedTarget(mouseEvent); // Returns actual clicked element
 */
export function getResolvedTarget(nativeEvent: MouseEvent | TouchEvent | undefined): HTMLElement | null {
    if (!nativeEvent) { return null; }

    const target: HTMLElement | null = nativeEvent.target as HTMLElement | null;
    const path: EventTarget[] = nativeEvent.composedPath();

    const hasShadowPath: boolean = path.some(
        (node: EventTarget): boolean => node instanceof ShadowRoot
    );

    if (hasShadowPath) {
        for (const node of path) {
            if (node instanceof Element) {
                return node as HTMLElement;
            }
        }
    }

    return target;
}
