import type { TooltipModel } from './StockChartTooltipModel';

/**
 * State of the tooltip renderer.
 *
 * @private
 */
export interface TooltipState {
    model: TooltipModel | null;
    /** Pointer position relative to the chart container. */
    x: number;
    y: number;
    pointerType: string;
}

/**
 * External store of the tooltip state: pointer moves update only the tooltip renderer instead of re-rendering
 * the whole Stock Chart.
 *
 * @returns {TooltipStore} The tooltip store instance.
 * @private
 */
export class TooltipStore {
    private value: TooltipState = { model: null, x: 0, y: 0, pointerType: 'mouse' };
    private listeners: Set<() => void> = new Set();
    /**
     * Adds a listener for tooltip state changes.
     *
     * @param {Function} listener - State change listener.
     * @returns {Function} Unsubscribes the listener.
     */
    public subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };
    public get = (): TooltipState => this.value;
    public set(next: TooltipState): void {
        this.value = next;
        this.listeners.forEach((l: () => void): void => l());
    }
    public clear(): void {
        if (this.value.model === null) { return; }
        this.set({ ...this.value, model: null });
    }
}
