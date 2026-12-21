import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { DrawingType } from '../base/enum';
import type { StockChartDrawing, DrawingPane, StockChartDrawingPoint, StockChartDrawingTemplate } from '../base/interfaces';
import { distance, type PixelPoint } from '../common/geometry';
import { anchorToPixel } from '../common/layout';
import { createDrawing } from '../common/model';
import { getTool } from '../common/registry';
import type { RegisteredTool } from '../common/tool';
import { anchorAt, hasModifier, localPoint, paneAt, type DrawingController, type PointerLike } from '../user-interaction/controller';

/** A drawing being created. */
export interface Creation {
    type: DrawingType;
    pane: DrawingPane;
    anchors: StockChartDrawingPoint[];
    /** Pointer position (next anchor preview). */
    hover: StockChartDrawingPoint | null;
    /** Pointer position in pixels when the button was pressed. */
    pressedAt: PixelPoint | null;
}

/** API of the creation interaction. */
export interface CreationApi {
    creation: Creation | null;
    /** Drawing previewed while creating. */
    preview: StockChartDrawing | null;
    /** Keyboard placement cursor in overlay pixels. */
    cursor: PixelPoint | null;
    onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
    onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
    onKeyDown(e: KeyboardEvent<HTMLElement>): boolean;
    cancel(): void;
}

/**
 * Mutable value that re-renders the component when it changes.
 *
 * @template T
 * @param {*} initial - Initial value.
 * @returns {*} The ref and the setter.
 */
export function useRefState<T>(initial: T): [RefObject<T>, (value: T) => void] {
    const ref: RefObject<T> = useRef<T>(initial);
    const [, setTick] = useState<number>(0);
    const set: (value: T) => void = (value: T): void => {
        ref.current = value;
        setTick((t: number): number => t + 1);
    };
    return [ref, set];
}

/**
 * Drawing creation: click / drag / freehand / multi-point placement, keyboard placement and preview.
 *
 * @param {*} ctrl - Controller.
 * @param {*} type - Active creation tool, `null` when a cursor tool is active.
 * @param {*} onCreated - Called after a drawing was created and committed.
 * @param {*} template - Template applied to new drawings.
 * @returns {*} The creation API.
 */
export function useCreation(ctrl: DrawingController, type: DrawingType | null, onCreated: (drawing: StockChartDrawing) => void,
                            template: StockChartDrawingTemplate | null): CreationApi {
    const [state, setState] = useRefState<Creation | null>(null);
    const [cursor, setCursor] = useRefState<PixelPoint | null>(null);
    const handlers: RefObject<{ move: (e: PointerEvent) => void; up: (e: PointerEvent) => void }> =
        useRef({ move: (): void => undefined, up: (): void => undefined });
    const tool: RegisteredTool | null = type ? getTool(type) : null;
    if (state.current && state.current.type !== type) {
        state.current = null;
    }

    const finish: (creation: Creation, anchors: StockChartDrawingPoint[]) => void =
        (creation: Creation, anchors: StockChartDrawingPoint[]): void => {
            const def: RegisteredTool = getTool(creation.type);
            setState(null);
            const full: StockChartDrawingPoint[] = def.complete(anchors, { scale: creation.pane.scale, bars: creation.pane.bars });
            const top: number = Math.max(-1, ...ctrl.drawings.map((d: StockChartDrawing): number => d.zIndex));
            const drawing: StockChartDrawing = createDrawing(creation.type, full, { paneId: creation.pane.id, colors: ctrl.colors, template,
                zIndex: top + 1 });
            if (ctrl.emit('drawingComplete', 'Create', [...ctrl.drawings, drawing], drawing, [drawing], [drawing.id])) {
                ctrl.announce(def.label + ' created');
                onCreated(drawing);
            }
        };

    const place: (anchor: StockChartDrawingPoint, pane: DrawingPane, at: PixelPoint | null) => void =
        (anchor: StockChartDrawingPoint, pane: DrawingPane, at: PixelPoint | null): void => {
            const current: Creation | null = state.current;
            if (!tool || !type) {
                return;
            }
            if (!current) {
                const first: Creation = { type, pane, anchors: [anchor], hover: anchor, pressedAt: at };
                const probe: StockChartDrawing = createDrawing(type, [anchor], { paneId: pane.id, colors: ctrl.colors, id: '__creating__' });
                if (!ctrl.emit('drawingStart', 'Create', ctrl.drawings, probe, [], ctrl.selectedIds)) {
                    return;
                }
                if (tool.clicks <= 1 && tool.mode !== 'freehand' && tool.mode !== 'multi') {
                    finish(first, [anchor]);
                } else {
                    setState(first);
                    ctrl.announce('Anchor 1 of ' + tool.label + ' placed');
                }
                return;
            }
            const last: StockChartDrawingPoint = current.anchors[current.anchors.length - 1] as StockChartDrawingPoint;
            const lastPx: PixelPoint = anchorToPixel(last, current.pane, tool.screen);
            const herePx: PixelPoint = anchorToPixel(anchor, current.pane, tool.screen);
            if (tool.mode === 'multi' && distance(lastPx, herePx) < 4) {
                if (current.anchors.length >= tool.anchors) {
                    finish(current, current.anchors);
                }
                return;
            }
            const anchors: StockChartDrawingPoint[] = [...current.anchors, anchor];
            if (tool.mode !== 'multi' && anchors.length >= tool.clicks) {
                finish(current, anchors);
            } else {
                setState({ ...current, anchors, hover: anchor, pressedAt: at });
                ctrl.announce('Anchor ' + anchors.length + ' of ' + tool.label + ' placed');
            }
        };

    handlers.current.move = (e: PointerEvent): void => {
        const current: Creation | null = state.current;
        if (!current || !tool) {
            return;
        }
        const p: PixelPoint = localPoint(ctrl.root, e);
        const anchor: StockChartDrawingPoint = anchorAt(ctrl, p, current.pane, tool.screen, hasModifier(e));
        if (tool.mode === 'freehand' && current.pressedAt) {
            const last: PixelPoint = anchorToPixel(
                current.anchors[current.anchors.length - 1] as StockChartDrawingPoint, current.pane, tool.screen);
            if (distance(last, p) >= 2) {
                setState({ ...current, anchors: [...current.anchors, anchor], hover: anchor });
            }
            return;
        }
        setState({ ...current, hover: anchor });
    };

    handlers.current.up = (e: PointerEvent): void => {
        window.removeEventListener('pointermove', onWindowMove);
        window.removeEventListener('pointerup', onWindowUp);
        window.removeEventListener('pointercancel', onWindowCancel);
        const current: Creation | null = state.current;
        if (!current || !tool || !current.pressedAt) {
            return;
        }
        const p: PixelPoint = localPoint(ctrl.root, e);
        if (tool.mode === 'freehand') {
            if (current.anchors.length >= 2) {
                finish(current, current.anchors);
            } else {
                setState(null);
            }
            return;
        }
        setState({ ...current, pressedAt: null });
        if (tool.mode === 'drag' && current.anchors.length === 1 && distance(current.pressedAt, p) > 4) {
            place(anchorAt(ctrl, p, current.pane, tool.screen, hasModifier(e)), current.pane, null);
        }
    };

    const onWindowMove: (e: PointerEvent) => void = useRef((e: PointerEvent): void => handlers.current.move(e)).current;
    const onWindowUp: (e: PointerEvent) => void = useRef((e: PointerEvent): void => handlers.current.up(e)).current;
    // A cancelled pointer abandons the drawing being dragged out (drag and freehand tools) without creating it.
    const onWindowCancel: () => void = useRef((): void => {
        window.removeEventListener('pointermove', onWindowMove);
        window.removeEventListener('pointerup', onWindowUp);
        window.removeEventListener('pointercancel', onWindowCancel);
        if (state.current?.pressedAt) { setState(null); }
    }).current;
    // Unmounting during a drag removes the window listeners.
    useEffect((): (() => void) => (): void => {
        window.removeEventListener('pointermove', onWindowMove);
        window.removeEventListener('pointerup', onWindowUp);
        window.removeEventListener('pointercancel', onWindowCancel);
    }, []);

    return useCreationApi(ctrl, tool, state, setState, cursor, setCursor, place, finish, onWindowMove, onWindowUp, onWindowCancel);
}

/**
 * Builds the pointer and keyboard handlers of the creation interaction.
 *
 * @param {*} ctrl - Controller.
 * @param {*} tool - Active tool.
 * @param {*} state - Creation state.
 * @param {*} setState - State setter.
 * @param {*} cursor - Keyboard cursor.
 * @param {*} setCursor - Cursor setter.
 * @param {*} place - Places an anchor.
 * @param {*} finish - Completes the drawing.
 * @param {*} onWindowMove - Window move listener.
 * @param {*} onWindowUp - Window up listener.
 * @param {*} onWindowCancel - Window pointer-cancel listener.
 * @returns {*} The API.
 */
function useCreationApi(ctrl: DrawingController, tool: RegisteredTool | null, state: RefObject<Creation | null>,
                        setState: (value: Creation | null) => void, cursor: RefObject<PixelPoint | null>,
                        setCursor: (value: PixelPoint | null) => void,
                        place: (anchor: StockChartDrawingPoint, pane: DrawingPane, at: PixelPoint | null) => void,
                        finish: (creation: Creation, anchors: StockChartDrawingPoint[]) => void, onWindowMove: (e: PointerEvent) => void,
                        onWindowUp: (e: PointerEvent) => void, onWindowCancel: () => void): CreationApi {
    const current: Creation | null = state.current;
    let preview: StockChartDrawing | null = null;
    if (current && tool) {
        const anchors: StockChartDrawingPoint[] = current.hover && tool.mode !== 'freehand' ? [...current.anchors, current.hover] : current.anchors;
        preview = createDrawing(current.type, anchors.slice(0, tool.mode === 'multi' ? anchors.length : tool.anchors),
                                { id: '__preview__', paneId: current.pane.id, colors: ctrl.colors });
    }
    const pointerPlace: (p: PixelPoint, e: PointerLike & { ctrlKey: boolean; metaKey: boolean }) => void =
        (p: PixelPoint, e: PointerLike & { ctrlKey: boolean; metaKey: boolean }): void => {
            const pane: DrawingPane | undefined = state.current ? state.current.pane : paneAt(ctrl.panes, p);
            if (!pane || !tool) {
                return;
            }
            place(anchorAt(ctrl, p, pane, tool.screen, hasModifier(e)), pane, p);
        };
    return {
        creation: current,
        preview,
        cursor: cursor.current,
        onPointerDown: (e: ReactPointerEvent<HTMLElement>): void => {
            if (e.button !== 0 || !tool) {
                return;
            }
            e.preventDefault();
            e.stopPropagation();
            pointerPlace(localPoint(ctrl.root, e), e);
            if (state.current) {
                window.addEventListener('pointermove', onWindowMove);
                window.addEventListener('pointerup', onWindowUp);
                window.addEventListener('pointercancel', onWindowCancel);
            }
        },
        onPointerMove: (e: ReactPointerEvent<HTMLElement>): void => {
            if (!state.current || state.current.pressedAt) {
                return;
            }
            onWindowMove(e.nativeEvent);
        },
        onKeyDown: (e: KeyboardEvent<HTMLElement>): boolean => creationKey(e, ctrl, tool, state, setState, cursor, setCursor, place,
                                                                           finish),
        cancel: (): void => {
            setState(null);
        }
    };
}

/**
 * Keyboard handling of the creation interaction: arrows move the placement cursor, Enter / Space place an anchor, Enter
 * finishes multi-point tools, Backspace removes the last anchor and Escape cancels.
 *
 * @param {*} e - Event.
 * @param {*} ctrl - Controller.
 * @param {*} tool - Tool.
 * @param {*} state - State.
 * @param {*} setState - State setter.
 * @param {*} cursor - Cursor.
 * @param {*} setCursor - Cursor setter.
 * @param {*} place - Places an anchor.
 * @param {*} finish - Completes the drawing.
 * @returns {*} `true` when the key was handled.
 */
function creationKey(e: KeyboardEvent<HTMLElement>, ctrl: DrawingController, tool: RegisteredTool | null,
                     state: RefObject<Creation | null>, setState: (value: Creation | null) => void, cursor: RefObject<PixelPoint | null>,
                     setCursor: (value: PixelPoint | null) => void,
                     place: (anchor: StockChartDrawingPoint, pane: DrawingPane, at: PixelPoint | null) => void,
                     finish: (creation: Creation, anchors: StockChartDrawingPoint[]) => void): boolean {
    const current: Creation | null = state.current;
    const pane: DrawingPane | undefined = current ? current.pane : ctrl.panes[0];
    if (!tool || !pane) {
        return false;
    }
    const plot: DrawingPane['scale']['plot'] = pane.scale.plot;
    const at: PixelPoint = cursor.current ?? { x: plot.x + plot.width / 2, y: plot.y + plot.height / 2 };
    const step: number = e.shiftKey ? 20 : 4;
    const moves: Map<string, [number, number]> = new Map<string, [number, number]>([['ArrowLeft', [-step, 0]], ['ArrowRight', [step, 0]],
        ['ArrowUp', [0, -step]], ['ArrowDown', [0, step]]]);
    const move: [number, number] | undefined = moves.get(e.key);
    if (move) {
        const next: PixelPoint = { x: Math.min(Math.max(at.x + move[0], plot.x), plot.x + plot.width),
            y: Math.min(Math.max(at.y + move[1], plot.y), plot.y + plot.height) };
        setCursor(next);
        if (current) {
            setState({ ...current, hover: anchorAt(ctrl, next, pane, tool.screen, false) });
        }
        return true;
    }
    if (e.key === 'Escape') {
        setState(null);
        setCursor(null);
        ctrl.announce('Drawing cancelled');
        return !!current;
    }
    if (e.key === 'Backspace' && current) {
        setState(current.anchors.length > 1 ? { ...current, anchors: current.anchors.slice(0, -1) } : null);
        return true;
    }
    if (e.key === 'Enter' && current && (tool.mode === 'multi' || tool.mode === 'freehand') && current.anchors.length >= tool.anchors) {
        finish(current, current.anchors);
        return true;
    }
    if (e.key === 'Enter' || e.key === ' ') {
        setCursor(at);
        place(anchorAt(ctrl, at, pane, tool.screen, false), pane, null);
        return true;
    }
    return false;
}
