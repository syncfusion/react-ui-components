import {
    CellChangeHighlightStartEventArgs, CellChangeHighlightCompleteEventArgs, ChangeHighlightSettings, TemplateTransition,
    PendingHighlight
} from '../types/change-highlight.interfaces';

/**
 * Service for managing cell change highlighting lifecycle and state.
 * Handles start/complete event firing, value tracking, and animation timing.
 */
export class ChangeHighlightService {
    private static templatePreviousValues: Map<string, { value: unknown; timer: NodeJS.Timeout }> = new Map<string,
    { value: unknown; timer: NodeJS.Timeout }>();
    private static templateTransitions: Map<string, TemplateTransition> = new Map<string, TemplateTransition>();
    private pendingHighlights: Map<string, PendingHighlight<unknown>> = new Map<string, PendingHighlight<unknown>>();
    private timers: Map<string, NodeJS.Timeout> = new Map<string, NodeJS.Timeout>();
    private fadeTimers: Map<string, NodeJS.Timeout> = new Map<string, NodeJS.Timeout>();

    private static getTemplateValueKey(gridId: string, rowKey: string | number, field: string): string {
        return JSON.stringify([gridId, rowKey, field]);
    }

    static rememberTemplatePreviousValue(gridId: string, rowKey: string | number, field: string, value: unknown): void {
        const key: string = ChangeHighlightService.getTemplateValueKey(gridId, rowKey, field);
        const existing: { value: unknown; timer: NodeJS.Timeout } | undefined = ChangeHighlightService.templatePreviousValues.get(key);
        if (existing) {
            clearTimeout(existing.timer);
        }
        const timer: NodeJS.Timeout = setTimeout(() => {
            ChangeHighlightService.templatePreviousValues.delete(key);
        }, 5000);
        ChangeHighlightService.templatePreviousValues.set(key, { value, timer });
    }

    static consumeTemplatePreviousValue(
        gridId: string,
        rowKey: string | number,
        field: string
    ): { found: boolean; value?: unknown } {
        const key: string = ChangeHighlightService.getTemplateValueKey(gridId, rowKey, field);
        const previous: { value: unknown; timer: NodeJS.Timeout } | undefined = ChangeHighlightService.templatePreviousValues.get(key);
        if (!previous) {
            return { found: false };
        }
        clearTimeout(previous.timer);
        ChangeHighlightService.templatePreviousValues.delete(key);
        return { found: true, value: previous.value };
    }

    static startOrResumeTemplateTransition(
        gridId: string,
        rowKey: string | number,
        field: string,
        previousValue: unknown,
        currentValue: unknown,
        previousDisplayValue: unknown,
        duration: number
    ): {
            active: boolean;
            previousValue: unknown;
            previousDisplayValue: unknown;
            duration: number;
        } {
        const key: string = ChangeHighlightService.getTemplateValueKey(gridId, rowKey, field);
        const existing: TemplateTransition | undefined = ChangeHighlightService.templateTransitions.get(key);
        const now: number = Date.now();
        if (existing && Object.is(existing.currentValue, currentValue)) {
            return existing.activeUntil > now ? {
                active: true,
                previousValue: existing.previousValue,
                previousDisplayValue: existing.previousDisplayValue,
                duration: Math.max(0, existing.activeUntil - now)
            } : {
                active: false,
                previousValue: existing.previousValue,
                previousDisplayValue: existing.previousDisplayValue,
                duration: 0
            };
        }
        if (existing) {
            clearTimeout(existing.timer);
            ChangeHighlightService.templateTransitions.delete(key);
        }
        if (Object.is(previousValue, currentValue)) {
            return { active: false, previousValue, previousDisplayValue, duration: 0 };
        }

        const transitionDuration: number = Math.max(0, duration);
        const activeUntil: number = now + transitionDuration;
        const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
            ChangeHighlightService.templateTransitions.delete(key);
        }, (transitionDuration || 100) + 5000);
        ChangeHighlightService.templateTransitions.set(key, {
            previousValue,
            currentValue,
            previousDisplayValue,
            activeUntil,
            timer
        });
        return {
            active: true,
            previousValue,
            previousDisplayValue,
            duration: transitionDuration
        };
    }

    /**
     * Gets a unique key for a cell (row key + field).
     *
     * @param {string | number} rowKey The primary key of the row.
     * @param {string} field The field name of the column.
     * @returns {string} A unique key for the cell.
     */
    private getCellKey(rowKey: string | number, field: string): string {
        return `${rowKey}:${field}`;
    }

    /**
     * Detects if a displayed value has changed.
     *
     * @param {unknown} previousValue The previous displayed value.
     * @param {unknown} currentValue The current displayed value.
     * @returns {boolean} True if the displayed value has changed, false otherwise.
     */
    detectValueChange(previousValue: unknown, currentValue: unknown): boolean {
        // Compare displayed values, not data values
        return previousValue !== currentValue;
    }

    /**
     * Fires the start event for a cell highlight.
     * Returns true if the highlight should proceed, false if canceled.
     *
     * @param {CellChangeHighlightStartEventArgs<TData>} args The event arguments.
     * @param {Function} onCellChangeHighlightStart Optional callback for the start event.
     * @returns {boolean} True if the highlight should proceed, false if canceled.
     */
    fireStartEvent<TData>(
        args: CellChangeHighlightStartEventArgs<TData>,
        onCellChangeHighlightStart?: (args: CellChangeHighlightStartEventArgs<TData>) => void
    ): boolean {
        if (onCellChangeHighlightStart) {
            try {
                onCellChangeHighlightStart(args);
            } catch (error) {
                console.error('Error in onCellChangeHighlightStart:', error);
            }
        }
        return !args.cancel;
    }

    /**
     * Fires the complete event for a cell highlight.
     *
     * @param {CellChangeHighlightCompleteEventArgs<TData>} args The event arguments.
     * @param {Function} onCellChangeHighlightComplete Optional callback for the complete event.
     * @returns {void}
     */
    fireCompleteEvent<TData>(
        args: CellChangeHighlightCompleteEventArgs<TData>,
        onCellChangeHighlightComplete?: (args: CellChangeHighlightCompleteEventArgs<TData>) => void
    ): void {
        if (onCellChangeHighlightComplete) {
            try {
                onCellChangeHighlightComplete(args);
            } catch (error) {
                console.error('Error in onCellChangeHighlightComplete:', error);
            }
        }
    }

    /**
     * Schedules a highlight animation for a cell.
     * Cleans up any previous animations for that cell.
     *
     * @param {string | number} rowKey The primary key of the row.
     * @param {string} field The field name of the column.
     * @param {unknown} previousValue The previous value of the cell.
     * @param {unknown} currentValue The current value of the cell.
     * @param {TData} rowData The data object for the row.
     * @param {ChangeHighlightSettings | undefined} settings Optional settings for the highlight animation.
     * @param {Function} onCellChangeHighlightStart Optional callback for the start event.
     * @param {Function} onCellChangeHighlightComplete Optional callback for the complete event.
     * @param {HTMLElement} cellElement Optional reference to the cell's DOM element for applying styles.
     * @returns {void}
     */
    scheduleHighlight<TData>(rowKey: string | number, field: string, previousValue: unknown, currentValue: unknown,
                             rowData: TData, settings: ChangeHighlightSettings | undefined,
                             onCellChangeHighlightStart?: (args: CellChangeHighlightStartEventArgs<TData>) => void,
                             onCellChangeHighlightComplete?: (args: CellChangeHighlightCompleteEventArgs<TData>) => void,
                             cellElement?: HTMLElement
    ): void {
        const cellKey: string = this.getCellKey(rowKey, field);

        // Clean up any previous animation
        this.cancelHighlight(cellKey);

        // Fire start event
        const startArgs: CellChangeHighlightStartEventArgs<TData> = {
            rowKey, field, rowData, cancel: false
        };

        const shouldProceed: boolean = this.fireStartEvent(startArgs, onCellChangeHighlightStart);
        if (!shouldProceed) {
            return;
        }

        // Store pending highlight
        const pending: PendingHighlight<TData> = {
            rowKey, field, previousValue, currentValue,
            rowData, hasCompleted: false, cellElement,
            previousBackgroundColor: cellElement?.style.backgroundColor,
            previousTransition: cellElement?.style.transition,
            fadeDuration: settings?.fadeDuration ?? 3000
        };
        this.pendingHighlights.set(cellKey, pending);

        if (cellElement) {
            cellElement.classList.remove('sf-cell-change-highlight-fade');
            cellElement.classList.add('sf-cell-change-highlight');
            cellElement.style.backgroundColor = 'var(--sf-grid-cell-change-highlight-background, #fff3b0)';
        }

        const fadeDuration: number = settings?.fadeDuration ?? 3000;
        const fadeTimer: NodeJS.Timeout = setTimeout(() => {
            if (pending.cellElement) {
                pending.cellElement.classList.remove('sf-cell-change-highlight');
                pending.cellElement.classList.add('sf-cell-change-highlight-fade');
                pending.cellElement.style.transition = `background-color ${fadeDuration}ms ease`;
                pending.cellElement.style.backgroundColor = 'transparent';
            }
            this.fadeTimers.delete(cellKey);
        }, settings?.flashDuration ?? 500);
        this.fadeTimers.set(cellKey, fadeTimer);

        // Schedule completion event
        const totalDuration: number = (settings?.flashDuration ?? 500) + fadeDuration;
        const timer: NodeJS.Timeout = setTimeout(() => {
            if (pending.cellElement) {
                pending.cellElement.classList.remove('sf-cell-change-highlight', 'sf-cell-change-highlight-fade');
                pending.cellElement.style.backgroundColor = pending.previousBackgroundColor ?? '';
                pending.cellElement.style.transition = pending.previousTransition ?? '';
            }
            const completeArgs: CellChangeHighlightCompleteEventArgs<TData> = {
                rowKey, field, rowData, previousValue, currentValue
            };
            this.pendingHighlights.delete(cellKey);
            this.timers.delete(cellKey);
            this.fadeTimers.delete(cellKey);
            pending.hasCompleted = true;
            this.fireCompleteEvent(completeArgs, onCellChangeHighlightComplete);
        }, totalDuration);

        this.timers.set(cellKey, timer);
    }

    /**
     * Moves an active highlight to a replacement cell without restarting its timers.
     *
     * @returns {void}
     * @param {string} rowKey The primary key of the row.
     * @param {string} field The field name of the column.
     * @param {HTMLElement} cellElement The new cell element to attach the highlight to.
     */
    applyPendingHighlightToCell(rowKey: string | number, field: string, cellElement: HTMLElement): void {
        const cellKey: string = this.getCellKey(rowKey, field);
        const pending: PendingHighlight<unknown> | undefined = this.pendingHighlights.get(cellKey);
        if (!pending || pending.cellElement === cellElement) {
            return;
        }

        pending.cellElement = cellElement;
        pending.previousBackgroundColor = cellElement.style.backgroundColor;
        pending.previousTransition = cellElement.style.transition;
        if (this.fadeTimers.has(cellKey)) {
            cellElement.classList.remove('sf-cell-change-highlight-fade');
            cellElement.classList.add('sf-cell-change-highlight');
            cellElement.style.backgroundColor = 'var(--sf-grid-cell-change-highlight-background, #fff3b0)';
        } else {
            cellElement.classList.remove('sf-cell-change-highlight');
            cellElement.classList.add('sf-cell-change-highlight-fade');
            cellElement.style.transition = `background-color ${pending.fadeDuration}ms ease`;
            cellElement.style.backgroundColor = 'transparent';
        }
    }

    /**
     * Cancels a pending highlight animation.
     *
     * @returns {void}
     * @param {string} cellKey The unique key for the cell (rowKey:field).
     */
    cancelHighlight(cellKey: string): void {
        const pending: PendingHighlight<unknown> | undefined = this.pendingHighlights.get(cellKey);
        const timer: NodeJS.Timeout = this.timers.get(cellKey);
        if (timer) {
            clearTimeout(timer);
            this.timers.delete(cellKey);
        }
        const fadeTimer: NodeJS.Timeout = this.fadeTimers.get(cellKey);
        if (fadeTimer) {
            clearTimeout(fadeTimer);
            this.fadeTimers.delete(cellKey);
        }
        if (pending?.cellElement) {
            pending.cellElement.classList.remove('sf-cell-change-highlight', 'sf-cell-change-highlight-fade');
            pending.cellElement.style.backgroundColor = pending.previousBackgroundColor ?? '';
            pending.cellElement.style.transition = pending.previousTransition ?? '';
        }
        this.pendingHighlights.delete(cellKey);
    }

    /**
     * Clears all pending highlights and timers.
     *
     * @returns {void}
     */
    clear(): void {
        this.pendingHighlights.forEach((_pending: PendingHighlight<unknown>, cellKey: string) => this.cancelHighlight(cellKey));
    }

    /**
     * Gets pending highlight info for a cell.
     *
     * @param {rowKey} rowKey The primary key of the row.
     * @param {field} field The field name of the column.
     * @returns {PendingHighlight<unknown> | undefined} The pending highlight info, or undefined if none exists.
     */
    getPendingHighlight<TData = unknown>(rowKey: string | number, field: string): PendingHighlight<TData> | undefined {
        return this.pendingHighlights.get(this.getCellKey(rowKey, field)) as PendingHighlight<TData> | undefined;
    }

    /**
     * Checks if a cell currently has a pending highlight.
     *
     * @param {rowKey} rowKey The primary key of the row.
     * @param {field} field The field name of the column.
     * @returns {boolean} True if the cell has a pending highlight, false otherwise.
     */
    hasPendingHighlight(rowKey: string | number, field: string): boolean {
        return this.pendingHighlights.has(this.getCellKey(rowKey, field));
    }

    /**
     * Validates highlight settings.
     *
     * @param { ChangeHighlightSettings | undefined } settings The settings to validate.
     * @returns {boolean} True if valid, false otherwise.
     */
    validateSettings(settings: ChangeHighlightSettings | undefined): boolean {
        if (!settings) {
            return true;
        }

        if (settings.flashDuration !== undefined) {
            if (!Number.isFinite(settings.flashDuration) || settings.flashDuration < 0) {
                return false;
            }
        }

        if (settings.fadeDuration !== undefined) {
            if (!Number.isFinite(settings.fadeDuration) || settings.fadeDuration < 0) {
                return false;
            }
        }

        return true;
    }
}
