import type { RefObject } from 'react';
import type { StockChartDrawingAction } from '../base/enum';
import type {
    StockChartDrawing, DrawingColors, StockChartDrawingEvent, DrawingFormatter, DrawingPane,
    StockChartDrawingPoint, DrawingSnapSettings, DrawingToolProps
} from '../base/interfaces';
import type { PixelPoint } from '../common/geometry';
import { pixelToAnchor, type DrawingLayout } from '../common/layout';
import { snapPoint, type SnapResult } from '../common/snapping';

/** Shared state and services of the drawing overlay, passed to the interaction hooks. */
export interface DrawingController {
    /** Latest properties. */
    props: RefObject<DrawingToolProps>;
    drawings: StockChartDrawing[];
    selectedIds: string[];
    panes: DrawingPane[];
    snap: DrawingSnapSettings;
    colors: DrawingColors;
    formatter: DrawingFormatter;
    layouts: DrawingLayout[];
    root: RefObject<HTMLDivElement | null>;
    /** Proposes a change through an event; returns `false` when the handler cancelled it. */
    emit(
        name: StockChartDrawingEvent['name'], action: StockChartDrawingAction, next: StockChartDrawing[],
        drawing: StockChartDrawing | null, affected: StockChartDrawing[],
        selectedIds: string[]): boolean;
    /** Announces a message to assistive technologies. */
    announce(message: string): void;
}

/** Pointer coordinates of DOM pointer, mouse and keyboard-simulated events. */
export interface PointerLike {
    clientX: number;
    clientY: number;
}

/** Modifier key state of an event. */
export interface ModifierLike {
    ctrlKey: boolean;
    metaKey: boolean;
}

/**
 * Converts client coordinates to overlay pixels.
 *
 * @param {RefObject<HTMLDivElement | null>} root - Overlay root.
 * @param {PointerLike} e - Pointer event.
 * @returns {PixelPoint} The overlay point.
 */
export function localPoint(root: RefObject<HTMLDivElement | null>, e: PointerLike): PixelPoint {
    const rect: DOMRect | undefined = root.current?.getBoundingClientRect();
    return { x: e.clientX - (rect ? rect.left : 0), y: e.clientY - (rect ? rect.top : 0) };
}

/**
 * Pane whose plot area contains a point.
 *
 * @param {DrawingPane[]} panes - Panes.
 * @param {PixelPoint} p - Point.
 * @returns {DrawingPane | undefined} The pane.
 */
export function paneAt(panes: DrawingPane[], p: PixelPoint): DrawingPane | undefined {
    return panes.find((pane: DrawingPane): boolean => p.x >= pane.scale.plot.x && p.x <= pane.scale.plot.x + pane.scale.plot.width &&
        p.y >= pane.scale.plot.y && p.y <= pane.scale.plot.y + pane.scale.plot.height);
}

/**
 * Converts a pointer position to an anchor, applying snapping for data-anchored tools.
 *
 * @param {DrawingController} ctrl - Controller.
 * @param {PixelPoint} p - Point in overlay pixels.
 * @param {DrawingPane} pane - Pane.
 * @param {boolean} screen - The tool stores plot fractions.
 * @param {boolean} modifier - Modifier key (toggles the magnet).
 * @returns {StockChartDrawingPoint} The anchor.
 */
export function anchorAt(
    ctrl: DrawingController, p: PixelPoint, pane: DrawingPane, screen: boolean, modifier: boolean
): StockChartDrawingPoint {
    if (screen) {
        return pixelToAnchor(p, pane, true);
    }
    const result: SnapResult = snapPoint(p.x, p.y, pane, ctrl.snap, modifier);
    return result.point;
}

/**
 * Tells whether a keyboard or pointer event carries the platform modifier.
 *
 * @param {ModifierLike} e - Event.
 * @returns {boolean} `true` when Ctrl or Cmd is pressed.
 */
export function hasModifier(e: ModifierLike): boolean {
    return e.ctrlKey || e.metaKey;
}
