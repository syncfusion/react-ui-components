import type { KeyboardEvent } from 'react';
import type { StockChartDrawing } from '../base/interfaces';
import { drawingText } from '../common/model';
import type { DrawingActions } from './actions';
import { hasModifier, type DrawingController } from './controller';
import type { CreationApi } from '../hooks/useCreation';
import type { EditingApi } from '../hooks/useEditing';

/** Editors opened from the keyboard. */
export interface KeyboardEditors {
    editText(id: string): void;
    openSettings(id: string): void;
}

/**
 * Selection shortcuts: Escape, Delete, arrows (nudge), Ctrl+D (clone), Ctrl+A (select all), Ctrl+G / Ctrl+Shift+G
 * (group / ungroup), Ctrl+L (lock), F2 (edit text), Alt+Enter (settings) and Enter / Space on a focused drawing (select).
 *
 * @param {KeyboardEvent<HTMLElement>} e - Event.
 * @param {DrawingController} ctrl - Controller.
 * @param {DrawingActions} actions - Commands.
 * @param {EditingApi} editing - Editing API.
 * @param {KeyboardEditors} editors - Editors.
 * @returns {boolean} `true` when handled.
 */
function selectionKey(e: KeyboardEvent<HTMLElement>, ctrl: DrawingController, actions: DrawingActions, editing: EditingApi,
                      editors: KeyboardEditors): boolean {
    const ids: string[] = ctrl.selectedIds;
    const focusedId: string | null = (e.target as Element).getAttribute?.('data-drawing-id') ?? null;
    const mod: boolean = hasModifier(e);
    const key: string = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const step: number = e.shiftKey ? 10 : 1;
    const nudges: Map<string, [number, number]> = new Map<string, [number, number]>([['ArrowLeft', [-step, 0]], ['ArrowRight', [step, 0]],
        ['ArrowUp', [0, -step]], ['ArrowDown', [0, step]]]);
    const nudge: [number, number] | undefined = nudges.get(e.key);
    if ((e.key === 'Enter' || e.key === ' ') && focusedId && !e.altKey) {
        return editing.select(e.shiftKey ? [...ids, focusedId] : [focusedId]);
    }
    if (mod && key === 'a') {
        return editing.select(
            ctrl.drawings.filter((d: StockChartDrawing): boolean => d.visible).map((d: StockChartDrawing): string => d.id));
    }
    if (!ids.length) {
        return false;
    }
    const first: StockChartDrawing | undefined = ctrl.drawings.find((d: StockChartDrawing): boolean => d.id === ids[0]);
    if (e.key === 'Escape') { return editing.select([]); }
    if (e.key === 'Delete' || e.key === 'Backspace') { actions.remove(ids); return true; }
    if (nudge && !mod) { actions.nudge(ids, nudge[0], nudge[1]); return true; }
    if (mod && key === 'd') { actions.clone(ids); return true; }
    if (mod && key === 'g') { return e.shiftKey ? actions.ungroup(ids) : actions.group(ids); }
    if (mod && key === 'l') { return actions.lock(ids, !(first && first.locked)); }
    if (e.key === 'F2' && first && drawingText(first) !== null) { editors.editText(first.id); return true; }
    if (e.key === 'Enter' && e.altKey && first) { editors.openSettings(first.id); return true; }
    return false;
}

/**
 * Keyboard handling of the overlay.
 *
 * @param {KeyboardEvent<HTMLElement>} e - Event.
 * @param {DrawingController} ctrl - Controller.
 * @param {CreationApi | null} creation - Creation API when a creation tool is active.
 * @param {DrawingActions} actions - Commands.
 * @param {EditingApi} editing - Editing API.
 * @param {KeyboardEditors} editors - Editors.
 * @returns {void}
 */
export function handleKeyDown(e: KeyboardEvent<HTMLElement>, ctrl: DrawingController, creation: CreationApi | null,
                              actions: DrawingActions, editing: EditingApi, editors: KeyboardEditors): void {
    const mod: boolean = hasModifier(e);
    const key: string = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let handled: boolean = false;
    if (mod && key === 'z' && !e.shiftKey) {
        ctrl.props.current.onUndo?.();
        handled = true;
    } else if (mod && (key === 'y' || key === 'z' && e.shiftKey)) {
        ctrl.props.current.onRedo?.();
        handled = true;
    } else if (creation) {
        handled = creation.onKeyDown(e);
        if (!handled && e.key === 'Escape') {
            ctrl.props.current.onActiveToolChange?.('Select');
            handled = true;
        }
    } else {
        handled = selectionKey(e, ctrl, actions, editing, editors);
    }
    if (handled) {
        e.preventDefault();
        e.stopPropagation();
    }
}
