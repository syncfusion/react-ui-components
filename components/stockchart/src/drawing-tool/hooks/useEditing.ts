import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { DrawingEditAction, DrawingInteractionKind } from '../base/enum';
import type { StockChartDrawing, DrawingPane, DrawingRect } from '../base/interfaces';
import { expandGroups } from '../common/commands';
import { rectFromPoints, type PixelPoint } from '../common/geometry';
import { marqueeSelect, moveAnchor, paneOf, translateDrawing } from '../common/layout';
import { getTool } from '../common/registry';
import { anchorAt, hasModifier, localPoint, type DrawingController } from '../user-interaction/controller';
import { useRefState } from './useCreation';

/** An active drag. */
interface DragState {
    kind: DrawingInteractionKind;
    start: PixelPoint;
    current: PixelPoint;
    ids: string[];
    anchor: number;
    /** Anchors moved by a part drag (`null` = all). */
    indexes: number[] | null;
    moved: boolean;
    /** Selection to report with the change (the selection made by the press may not be rendered yet). */
    selection: string[];
}

/** API of the editing interaction. */
export interface EditingApi {
    /** Drawings replaced while dragging. */
    preview: Map<string, StockChartDrawing>;
    /** Marquee rectangle while selecting with Shift + drag. */
    marquee: DrawingRect | null;
    /** `true` while a drag is in progress. */
    dragging: boolean;
    onDrawingPointerDown(e: ReactPointerEvent<Element>, id: string, part: string): void;
    onHandlePointerDown(e: ReactPointerEvent<Element>, id: string, index: number): void;
    startMarquee(e: PointerEvent): void;
    /** Changes the selection; returns `false` when cancelled. */
    select(ids: string[]): boolean;
}

/** Drag distance in pixels before a press becomes a drag. */
const DRAG_THRESHOLD: number = 3;

/**
 * Selection, move, anchor editing and marquee selection.
 *
 * @param {DrawingController} ctrl - Controller.
 * @returns {EditingApi} The editing API.
 */
export function useEditing(ctrl: DrawingController): EditingApi {
    const [drag, setDrag] = useRefState<DragState | null>(null);
    const ctrlRef: RefObject<DrawingController> = useRef<DrawingController>(ctrl);
    ctrlRef.current = ctrl;
    const listeners: RefObject<{ move: (e: PointerEvent) => void; up: (e: PointerEvent) => void; cancel: () => void } | null> =
        useRef(null);
    /**
     * Removes the window listeners of a drag.
     *
     * @returns {void}
     */
    const detach: () => void = (): void => {
        if (listeners.current) {
            window.removeEventListener('pointermove', listeners.current.move);
            window.removeEventListener('pointerup', listeners.current.up);
            window.removeEventListener('pointercancel', listeners.current.cancel);
            listeners.current = null;
        }
    };
    const detachRef: RefObject<() => void> = useRef<() => void>(detach);
    detachRef.current = detach;
    // A drag in progress when the chart unmounts must not leave window listeners behind.
    useEffect((): (() => void) => (): void => detachRef.current(), []);

    const select: (ids: string[]) => boolean = (ids: string[]): boolean => {
        const c: DrawingController = ctrlRef.current;
        const next: string[] = expandGroups(c.drawings, ids);
        if (next.length === c.selectedIds.length && next.every((id: string): boolean => c.selectedIds.indexOf(id) > -1)) {
            return true;
        }
        const primary: StockChartDrawing | null = c.drawings.find((d: StockChartDrawing): boolean => d.id === next[0]) ?? null;
        const ok: boolean = c.emit('drawingSelect', 'Edit', c.drawings, primary, [], next);
        if (ok) {
            c.announce(next.length ? (next.length === 1 && primary ? primary.name : next.length + ' drawings') + ' selected' :
                'Selection cleared');
        }
        return ok;
    };

    const begin: (state: DragState) => void = (state: DragState): void => {
        setDrag(state);
        const move: (e: PointerEvent) => void = (e: PointerEvent): void => onMove(e);
        const up: (e: PointerEvent) => void = (e: PointerEvent): void => onUp(e);
        // A cancelled pointer (touch interrupted, pointer capture lost) ends the drag without changing any drawing.
        const cancel: () => void = (): void => { detach(); setDrag(null); };
        listeners.current = { move, up, cancel };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
    };

    const onMove: (e: PointerEvent) => void = (e: PointerEvent): void => {
        const state: DragState | null = drag.current;
        if (!state) {
            return;
        }
        const p: PixelPoint = localPoint(ctrlRef.current.root, e);
        const moved: boolean = state.moved || Math.hypot(p.x - state.start.x, p.y - state.start.y) >= DRAG_THRESHOLD;
        setDrag({ ...state, current: p, moved, indexes: state.indexes });
        modifierRef.current = hasModifier(e);
    };
    const modifierRef: RefObject<boolean> = useRef<boolean>(false);

    const onUp: (e: PointerEvent) => void = (e: PointerEvent): void => {
        detach();
        const state: DragState | null = drag.current;
        const c: DrawingController = ctrlRef.current;
        if (state && state.moved) {
            const finalState: DragState = { ...state, current: localPoint(c.root, e) };
            if (state.kind === 'marquee') {
                select(marqueeSelect(c.layouts, rectFromPoints(finalState.start, finalState.current)));
            } else {
                const changed: Map<string, StockChartDrawing> = computePreview(c, finalState, hasModifier(e));
                const next: StockChartDrawing[] = c.drawings.map((d: StockChartDrawing): StockChartDrawing => changed.get(d.id) ?? d);
                const affected: StockChartDrawing[] = Array.from(changed.values());
                const action: DrawingEditAction = state.kind === 'move' ? 'Move' : 'Edit';
                if (c.emit('drawingChange', action, next, affected[0] ?? null, affected, state.selection)) {
                    c.announce(affected.length === 1 ? (affected[0] as StockChartDrawing).name + (state.kind === 'move' ? ' moved' : ' edited') :
                        affected.length + ' drawings moved');
                }
            }
        }
        setDrag(null);
    };

    const state: DragState | null = drag.current;
    return {
        preview: state && state.moved && state.kind !== 'marquee' ? computePreview(ctrl, state, modifierRef.current) :
            new Map<string, StockChartDrawing>(),
        marquee: state && state.kind === 'marquee' && state.moved ? rectFromPoints(state.start, state.current) : null,
        dragging: !!state && state.moved,
        onDrawingPointerDown: (e: ReactPointerEvent<Element>, id: string, part: string): void => {
            const c: DrawingController = ctrlRef.current;
            if (e.button !== 0 || c.props.current.allowSelection === false) {
                return;
            }
            e.stopPropagation();
            e.preventDefault();
            const toggle: boolean = e.shiftKey || hasModifier(e);
            const isSelected: boolean = c.selectedIds.indexOf(id) > -1;
            let ids: string[] = isSelected && !toggle ? c.selectedIds : !toggle ? [id] :
                isSelected ? c.selectedIds.filter((s: string): boolean => s !== id) : [...c.selectedIds, id];
            ids = expandGroups(c.drawings, ids);
            if (!select(ids) || toggle || c.props.current.allowEditing === false) {
                return;
            }
            const movable: string[] = c.drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1 && !d.locked)
                .map((d: StockChartDrawing): string => d.id);
            if (!movable.length) {
                return;
            }
            const drawing: StockChartDrawing | undefined = c.drawings.find((d: StockChartDrawing): boolean => d.id === id);
            const indexes: number[] | null = movable.length === 1 && drawing ? getTool(drawing.type).dragAnchors(part) : null;
            const p: PixelPoint = localPoint(c.root, e);
            begin({ kind: 'move', start: p, current: p, ids: movable, anchor: -1, indexes, moved: false, selection: ids });
        },
        onHandlePointerDown: (e: ReactPointerEvent<Element>, id: string, index: number): void => {
            const c: DrawingController = ctrlRef.current;
            const drawing: StockChartDrawing | undefined = c.drawings.find((d: StockChartDrawing): boolean => d.id === id);
            if (e.button !== 0 || !drawing || drawing.locked || c.props.current.allowEditing === false) {
                return;
            }
            e.stopPropagation();
            e.preventDefault();
            const p: PixelPoint = localPoint(c.root, e);
            begin({ kind: 'anchor', start: p, current: p, ids: [id], anchor: index, indexes: null, moved: false,
                selection: c.selectedIds.indexOf(id) > -1 ? c.selectedIds : [id] });
        },
        startMarquee: (e: PointerEvent): void => {
            const p: PixelPoint = localPoint(ctrlRef.current.root, e);
            begin({ kind: 'marquee', start: p, current: p, ids: [], anchor: -1, indexes: null, moved: false, selection: [] });
        },
        select
    };
}

/**
 * Drawings as they look at the current drag position.
 *
 * @param {DrawingController} ctrl - Controller.
 * @param {DragState} state - Drag state.
 * @param {boolean} modifier - Modifier key pressed (toggles the magnet for anchor drags).
 * @returns {Map<string, StockChartDrawing>} Changed drawings by id.
 */
function computePreview(ctrl: DrawingController, state: DragState, modifier: boolean): Map<string, StockChartDrawing> {
    const out: Map<string, StockChartDrawing> = new Map<string, StockChartDrawing>();
    const dx: number = state.current.x - state.start.x;
    const dy: number = state.current.y - state.start.y;
    for (const drawing of ctrl.drawings) {
        if (state.ids.indexOf(drawing.id) < 0) {
            continue;
        }
        const pane: DrawingPane | undefined = paneOf(drawing, ctrl.panes);
        if (!pane) {
            continue;
        }
        if (state.kind === 'anchor') {
            const screen: boolean = getTool(drawing.type).screen;
            out.set(drawing.id, moveAnchor(drawing, state.anchor, anchorAt(ctrl, state.current, pane, screen, modifier)));
        } else {
            out.set(drawing.id, translateDrawing(drawing, pane, dx, dy, state.indexes));
        }
    }
    return out;
}
