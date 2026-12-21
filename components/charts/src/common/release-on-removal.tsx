/**
 * Releases the module level data that a chart stores under its element id, once the chart has been removed.
 *
 * Several renderers keep data for each chart in module level maps keyed by the id of the chart element (render
 * options, previous positions, gradient definitions, notification versions). The entries of a chart that is removed
 * from the page are no longer used, but they would stay in these maps, together with everything they reference.
 *
 * The release runs after the current React commit and only when the chart element is no longer in the document and
 * no other element uses the same id:
 * - React StrictMode and `<Activity mode="hidden">` run the unmount cleanups of a chart that stays on the page (its
 *   element stays in the document); the chart needs its data again when its effects run again.
 * - A new chart with the same id can be mounted in the same commit; its data must be kept.
 *
 * @param {HTMLElement | null | undefined} element - The chart element.
 * @param {Function} release - Removes the data stored under the given chart id.
 * @returns {void}
 * @private
 */
export function releaseWhenRemoved(element: HTMLElement | null | undefined, release: (chartId: string) => void): void {
    const chartId: string | undefined = element?.id;
    if (!element || !chartId) {
        return;
    }
    queueMicrotask(() => {
        if (element.isConnected || document.getElementById(chartId)) {
            return;
        }
        release(chartId);
    });
}
