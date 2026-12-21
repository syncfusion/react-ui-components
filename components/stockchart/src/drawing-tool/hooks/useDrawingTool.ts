import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { StockChartDrawingAction, DrawingType } from '../base/enum';
import type {
    StockChartDrawing, DrawingColors, StockChartDrawingEvent, DrawingFormatter, DrawingSnapSettings,
    StockChartDrawingTemplate, DrawingToolProps
} from '../base/interfaces';
import { createFormatter, DEFAULT_DRAWING_COLORS, DEFAULT_SNAP } from '../common/defaults';
import { layoutDrawings, type DrawingLayout } from '../common/layout';
import { drawingText } from '../common/model';
import { createActions, type DrawingActions } from '../user-interaction/actions';
import { localPoint, paneAt, type DrawingController } from '../user-interaction/controller';
import { useCreation, type CreationApi } from './useCreation';
import { useEditing, type EditingApi } from './useEditing';

/** Tools whose text editor opens right after creation. */
const TEXT_FIRST: DrawingType[] = ['Text', 'AnchoredText', 'Note', 'AnchoredNote', 'Callout', 'Comment'];

/** State and services of the drawing overlay. */
export interface DrawingToolModel {
    ctrl: DrawingController;
    layouts: DrawingLayout[];
    creation: CreationApi | null;
    editing: EditingApi;
    actions: DrawingActions;
    announcement: string;
    textEditId: string | null;
    setTextEditId: (id: string | null) => void;
    settingsId: string | null;
    setSettingsId: (id: string | null) => void;
    templates: StockChartDrawingTemplate[];
}

/**
 * Proposes a change through the matching event handler.
 *
 * @param {DrawingToolProps} p - Properties.
 * @param {StockChartDrawingEvent} args - Event arguments.
 * @returns {boolean} `false` when the handler cancelled the change.
 */
function dispatch(p: DrawingToolProps, args: StockChartDrawingEvent): boolean {
    switch (args.name) {
    case 'drawingStart': p.onDrawingStart?.(args); break;
    case 'drawingChange': p.onDrawingChange?.(args); break;
    case 'drawingComplete': p.onDrawingComplete?.(args); break;
    case 'drawingSelect': p.onDrawingSelect?.(args); break;
    default: p.onDrawingRemove?.(args); break;
    }
    return !args.cancel;
}

/**
 * Creates the controller of the overlay.
 *
 * @param {*} props - Properties.
 * @param {*} root - Overlay root.
 * @param {*} announce - Announcer.
 * @returns {*} The controller.
 */
function useController(props: DrawingToolProps, root: RefObject<HTMLDivElement | null>, announce: (message: string) => void):
DrawingController {
    const propsRef: RefObject<DrawingToolProps> = useRef<DrawingToolProps>(props);
    propsRef.current = props;
    const snap: DrawingSnapSettings = { ...DEFAULT_SNAP, ...props.snap };
    const colors: DrawingColors = useMemo((): DrawingColors => ({ ...DEFAULT_DRAWING_COLORS, ...props.colors }), [props.colors]);
    const formatter: DrawingFormatter = useMemo((): DrawingFormatter => ({ ...createFormatter(props.locale), ...props.formatter }),
                                                [props.locale, props.formatter]);
    const layouts: DrawingLayout[] = useMemo((): DrawingLayout[] => layoutDrawings(props.drawings, props.panes, formatter, colors),
                                             [props.drawings, props.panes, formatter, colors]);
    return {
        props: propsRef, drawings: props.drawings, selectedIds: props.selectedIds, panes: props.panes, snap, colors, formatter, layouts,
        root, announce,
        emit: (name: StockChartDrawingEvent['name'], action: StockChartDrawingAction, next: StockChartDrawing[],
               drawing: StockChartDrawing | null, affected: StockChartDrawing[],
               selectedIds: string[]): boolean => dispatch(propsRef.current, { name, cancel: false, action, drawing, affected,
            drawings: next, selectedIds })
    };
}

/**
 * State, interactions and commands of the `DrawingTool` overlay.
 *
 * @param {DrawingToolProps} props - Properties.
 * @param {RefObject<HTMLDivElement | null>} root - Overlay root.
 * @returns {DrawingToolModel} The model.
 */
export function useDrawingTool(props: DrawingToolProps, root: RefObject<HTMLDivElement | null>): DrawingToolModel {
    const [announcement, setAnnouncement] = useState<string>('');
    const [textEditId, setTextEditId] = useState<string | null>(null);
    const [settingsId, setSettingsId] = useState<string | null>(null);
    const ctrl: DrawingController = useController(props, root, setAnnouncement);
    const templates: StockChartDrawingTemplate[] = props.templates ?? [];
    const type: DrawingType | null = props.activeTool === 'Select' || props.activeTool === 'Pan' ? null : props.activeTool;
    const template: StockChartDrawingTemplate | null = templates.find((t: StockChartDrawingTemplate): boolean => t.type === type && t.name === 'Default') ??
        null;
    const editing: EditingApi = useEditing(ctrl);
    const creationApi: CreationApi = useCreation(ctrl, type, (drawing: StockChartDrawing): void => {
        if (!ctrl.props.current.stayInDrawingMode) {
            ctrl.props.current.onActiveToolChange?.('Select');
        }
        if (TEXT_FIRST.indexOf(drawing.type) > -1 && drawingText(drawing) !== null) {
            setTextEditId(drawing.id);
        }
    }, template);
    const actions: DrawingActions = createActions(ctrl);
    useSelectionPointer(ctrl, editing, type === null && props.activeTool !== 'Pan' && props.panes.length > 0);
    let layouts: DrawingLayout[] = ctrl.layouts;
    if (editing.preview.size) {
        layouts = layoutDrawings(
            props.drawings.map((d: StockChartDrawing): StockChartDrawing => editing.preview.get(d.id) ?? d),
            props.panes, ctrl.formatter, ctrl.colors);
    }
    return { ctrl, layouts, creation: type ? creationApi : null, editing, actions, announcement, textEditId, setTextEditId, settingsId,
        setSettingsId, templates };
}

/**
 * Listens to presses on the chart under the overlay (Select tool): a press outside the drawings clears the selection and
 * Shift + press starts a marquee selection.
 *
 * @param {DrawingController} ctrl - Controller.
 * @param {EditingApi} editing - Editing API.
 * @param {boolean} enabled - Select tool active.
 * @returns {void}
 */
function useSelectionPointer(ctrl: DrawingController, editing: EditingApi, enabled: boolean): void {
    const latest: RefObject<{ ctrl: DrawingController; editing: EditingApi }> = useRef({ ctrl, editing });
    latest.current = { ctrl, editing };
    const root: RefObject<HTMLDivElement | null> = ctrl.root;
    useEffect((): (() => void) | undefined => {
        const host: HTMLElement | null | undefined = root.current?.parentElement;
        if (!enabled || !host) {
            return undefined;
        }
        const onDown: (e: PointerEvent) => void = (e: PointerEvent): void => {
            const target: Element | null = e.target instanceof Element ? e.target : null;
            if (e.button !== 0 || target && target.closest('[data-drawing-ui], [data-drawing-id], [data-drawing-handle]')) {
                return;
            }
            const c: DrawingController = latest.current.ctrl;
            if (e.shiftKey && c.props.current.allowSelection !== false && paneAt(c.panes, localPoint(c.root, e))) {
                e.preventDefault();
                e.stopPropagation();
                latest.current.editing.startMarquee(e);
            } else if (c.selectedIds.length) {
                latest.current.editing.select([]);
            }
        };
        host.addEventListener('pointerdown', onDown, true);
        return (): void => host.removeEventListener('pointerdown', onDown, true);
    }, [enabled, root]);
}
