import type { StockChartDrawingAction } from '../base/enum';
import type { StockChartDrawing, DrawingPane, StockChartDrawingPoint, DrawingStroke, StockChartDrawingTemplate } from '../base/interfaces';
import {
    cloneDrawings, groupDrawings, removeDrawings, reorderDrawings, ungroupDrawings, updateDrawings, type LayerCommand
} from '../common/commands';
import { anchorToPixel, paneOf, pixelToAnchor, translateDrawing } from '../common/layout';
import { applyTemplate, patchPrimaryStroke, recolor } from '../common/model';
import { getTool } from '../common/registry';
import type { DrawingController } from './controller';

/** Commands available on drawings (context toolbar, keyboard and manager). */
export interface DrawingActions {
    remove(ids: string[]): boolean;
    clone(ids: string[]): boolean;
    layer(ids: string[], command: LayerCommand): boolean;
    lock(ids: string[], locked: boolean): boolean;
    hide(ids: string[], hidden: boolean): boolean;
    group(ids: string[]): boolean;
    ungroup(ids: string[]): boolean;
    recolor(ids: string[], color: string): boolean;
    stroke(ids: string[], patch: Partial<DrawingStroke>): boolean;
    template(ids: string[], template: StockChartDrawingTemplate): boolean;
    replace(drawing: StockChartDrawing, action: StockChartDrawingAction): boolean;
    rename(id: string, name: string): boolean;
    nudge(ids: string[], dx: number, dy: number): boolean;
    add(drawings: StockChartDrawing[], action: StockChartDrawingAction): boolean;
}

/**
 * Creates the drawing commands of a controller.
 *
 * @param {DrawingController} ctrl - Controller.
 * @returns {DrawingActions} The commands.
 */
export function createActions(ctrl: DrawingController): DrawingActions {
    const changed: (next: StockChartDrawing[], ids: string[], action: StockChartDrawingAction, message: string) => boolean =
        (next: StockChartDrawing[], ids: string[], action: StockChartDrawingAction, message: string): boolean => {
            const affected: StockChartDrawing[] = next.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1);
            const ok: boolean = ctrl.emit('drawingChange', action, next, affected[0] ?? null, affected, ctrl.selectedIds);
            if (ok && message) {
                ctrl.announce(message);
            }
            return ok;
        };
    const editable: (ids: string[]) => string[] = (ids: string[]): string[] =>
        ctrl.drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1 && !d.locked)
            .map((d: StockChartDrawing): string => d.id);
    return {
        remove: (ids: string[]): boolean => {
            const removed: StockChartDrawing[] = ctrl.drawings.filter((d: StockChartDrawing): boolean => ids.indexOf(d.id) > -1);
            if (!removed.length || ctrl.props.current.allowDelete === false) {
                return false;
            }
            const ok: boolean = ctrl.emit('drawingRemove', 'Remove', removeDrawings(ctrl.drawings, ids), removed.length === 1 ?
                removed[0] as StockChartDrawing : null, removed, ctrl.selectedIds.filter((id: string): boolean => ids.indexOf(id) < 0));
            if (ok) {
                ctrl.announce(removed.length === 1 ?
                    (removed[0] as StockChartDrawing).name + ' removed' : removed.length + ' drawings removed');
            }
            return ok;
        },
        clone: (ids: string[]): boolean => {
            const result: { drawings: StockChartDrawing[]; clones: StockChartDrawing[] } =
                cloneDrawings(ctrl.drawings, ids, (p: StockChartDrawingPoint, d: StockChartDrawing): StockChartDrawingPoint =>
                    shiftAnchor(ctrl, d, p, 16, 16));
            if (!result.clones.length) {
                return false;
            }
            const cloneIds: string[] = result.clones.map((d: StockChartDrawing): string => d.id);
            const first: StockChartDrawing = result.clones[0] as StockChartDrawing;
            const ok: boolean = ctrl.emit('drawingChange', 'Clone', result.drawings, first, result.clones, cloneIds);
            if (ok) {
                ctrl.announce(result.clones.length === 1 ? 'Drawing cloned' : result.clones.length + ' drawings cloned');
            }
            return ok;
        },
        layer: (ids: string[], command: LayerCommand): boolean => changed(reorderDrawings(ctrl.drawings, ids, command), ids, 'Layer',
                                                                          'Drawing order changed'),
        lock: (ids: string[], locked: boolean): boolean => changed(
            updateDrawings(ctrl.drawings, ids, (d: StockChartDrawing): StockChartDrawing => ({ ...d, locked })),
            ids, 'Lock', locked ? 'Locked' : 'Unlocked'),
        hide: (ids: string[], hidden: boolean): boolean => changed(
            updateDrawings(ctrl.drawings, ids, (d: StockChartDrawing): StockChartDrawing => ({ ...d, visible: !hidden })),
            ids, 'Visibility', hidden ? 'Hidden' : 'Shown'),
        group: (ids: string[]): boolean => ids.length > 1 && changed(groupDrawings(ctrl.drawings, ids), ids, 'Group', 'Grouped'),
        ungroup: (ids: string[]): boolean => changed(ungroupDrawings(ctrl.drawings, ids), ids, 'Group', 'Ungrouped'),
        recolor: (ids: string[], color: string): boolean => changed(
            updateDrawings(ctrl.drawings, editable(ids), (d: StockChartDrawing): StockChartDrawing => recolor(d, color)),
            ids, 'Style', ''),
        stroke: (ids: string[], patch: Partial<DrawingStroke>): boolean => changed(updateDrawings(ctrl.drawings, editable(ids),
                                                                                                  (d: StockChartDrawing): StockChartDrawing => patchPrimaryStroke(d, patch)), ids, 'Style', ''),
        template: (ids: string[], template: StockChartDrawingTemplate): boolean => changed(updateDrawings(ctrl.drawings, editable(ids),
                                                                                                          (d: StockChartDrawing): StockChartDrawing => applyTemplate(d, template)), ids, 'Template', 'Template ' + template.name + ' applied'),
        replace: (drawing: StockChartDrawing, action: StockChartDrawingAction): boolean => changed(
            ctrl.drawings.map((d: StockChartDrawing): StockChartDrawing => (d.id === drawing.id ? drawing : d)),
            [drawing.id], action, ''),
        rename: (id: string, name: string): boolean => changed(
            updateDrawings(ctrl.drawings, [id], (d: StockChartDrawing): StockChartDrawing => ({ ...d, name })),
            [id], 'Edit', 'Renamed to ' + name),
        nudge: (ids: string[], dx: number, dy: number): boolean => {
            const movable: string[] = editable(ids);
            return movable.length > 0 && changed(updateDrawings(ctrl.drawings, movable, (d: StockChartDrawing): StockChartDrawing => {
                const pane: DrawingPane | undefined = paneOf(d, ctrl.panes);
                return pane ? translateDrawing(d, pane, dx, dy) : d;
            }), movable, 'Move', '');
        },
        add: (drawings: StockChartDrawing[], action: StockChartDrawingAction): boolean => {
            const ok: boolean = ctrl.emit('drawingChange', action, [...ctrl.drawings, ...drawings], drawings[0] ?? null, drawings,
                                          ctrl.selectedIds);
            if (ok) {
                ctrl.announce(drawings.length + ' drawings added');
            }
            return ok;
        }
    };
}

/**
 * Offsets an anchor by pixels (used for clones).
 *
 * @param {DrawingController} ctrl - Controller.
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {StockChartDrawingPoint} p - Anchor.
 * @param {number} dx - Horizontal offset in pixels.
 * @param {number} dy - Vertical offset in pixels.
 * @returns {StockChartDrawingPoint} The moved anchor.
 */
function shiftAnchor(
    ctrl: DrawingController,
    drawing: StockChartDrawing,
    p: StockChartDrawingPoint,
    dx: number,
    dy: number
): StockChartDrawingPoint {
    const pane: DrawingPane | undefined = paneOf(drawing, ctrl.panes);
    if (!pane) {
        return p;
    }
    const screen: boolean = getTool(drawing.type).screen;
    const px: { x: number; y: number } = anchorToPixel(p, pane, screen);
    return pixelToAnchor({ x: px.x + dx, y: px.y + dy }, pane, screen);
}
