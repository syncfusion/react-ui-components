/**
 * Minimal external store of the hovered bar time, so pointer moves update only the subscribers (time label and
 * legend) instead of re-rendering the Stock Chart.
 *
 * @private
 */
export class HoverTimeStore {
    private value: number | null = null;
    private listeners: Set<() => void> = new Set<() => void>();
    /**
     * Subscribes to hovered bar time changes.
     *
     * @param {Function} listener - Callback invoked when the hovered bar time changes.
     * @returns {Function} A function that removes the subscription.
     */
    public subscribe: (listener: () => void) => (() => void) = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return (): void => { this.listeners.delete(listener); };
    };
    /**
     * Gets the current hovered bar time.
     *
     * @returns {number | null} The hovered bar time, or `null` when no bar is hovered.
     */
    public get: () => number | null = (): number | null => this.value;
    /**
     * Sets the hovered bar time and notifies the subscribers when it changes.
     *
     * @param {number | null} value - Bar time, or `null` when no bar is hovered.
     * @returns {void}
     */
    public set(value: number | null): void {
        if (value === this.value) { return; }
        this.value = value;
        this.listeners.forEach((l: () => void): void => l());
    }
}
