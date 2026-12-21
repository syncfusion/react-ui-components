import {
    useRef, type CSSProperties, type JSX, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject
} from 'react';
import type { DrawingRect, DrawingToolProps, StockChartDrawing, StockChartDrawingTemplate } from '../base/interfaces';
import { layoutDrawing, type DrawingLayout } from '../common/layout';
import { createTemplate, drawingText, setDrawingText } from '../common/model';
import type { TextPrimitive } from '../common/primitives';
import { textRect } from '../common/primitives';
import { toolLabel } from '../common/registry';
import { localPoint } from '../user-interaction/controller';
import { handleKeyDown } from '../user-interaction/keyboard';
import type { DrawingToolModel } from '../hooks/useDrawingTool';
import { DrawingShape, PaneClips, SelectionDecorations } from '../renderer/DrawingLayer';
import { ContextToolbar } from '../components/drawing-tool-context-toolbar/DrawingToolContextToolbar';
import { DrawingManager } from '../components/drawing-tool-manager/DrawingToolManager';
import { SettingsDialog } from '../components/drawing-tool-settings-dialog/DrawingToolSettingsDialog';
import { TextEditor } from '../components/drawing-tool-text-editor/DrawingToolTextEditor';

interface DrawingToolLayoutProps {
    id: string;
    model: DrawingToolModel;
    props: DrawingToolProps;
    root: RefObject<HTMLDivElement | null>;
    svg: RefObject<SVGSVGElement | null>;
}

interface LayerArgs {
    id: string;
    model: DrawingToolModel;
    props: DrawingToolProps;
}

/**
 * Returns the text primitive bounds, or the full drawing bounds when it has no text.
 *
 * @param {DrawingLayout} layout - Drawing layout.
 * @returns {DrawingRect} The editor bounds.
 */
function textEditorRect(layout: DrawingLayout): DrawingRect {
    const text: TextPrimitive | undefined = layout.primitives.find((p: { kind: string; part: string }): boolean =>
        p.kind === 'text' && p.part === 'text') as TextPrimitive | undefined;
    return text ? textRect(text) : layout.bounds;
}

/**
 * Renders drawings, previews, selection handles, the marquee and cursor feedback.
 *
 * @param {LayerArgs} args - Layer properties.
 * @returns {JSX.Element} The drawing SVG.
 */
function DrawingSvg(args: LayerArgs & { svg: RefObject<SVGSVGElement | null> }): JSX.Element {
    const { id, model, props } = args;
    const interactive: boolean = !model.creation && props.activeTool !== 'Pan' && props.allowSelection !== false;
    const preview: DrawingLayout | null = model.creation?.preview ? layoutDrawing(model.creation.preview, props.panes, model.ctrl.formatter,
                                                                                  model.ctrl.colors) : null;
    const selected: DrawingLayout[] = model.layouts.filter((l: DrawingLayout): boolean => props.selectedIds.indexOf(l.drawing.id) > -1);
    const marquee: DrawingRect | null = model.editing.marquee;
    const cursor: { x: number; y: number } | null = model.creation ? model.creation.cursor : null;
    return (
        <svg ref={args.svg} className="sf-drawing-svg" width="100%" height="100%" aria-label="Drawings" role="group">
            <PaneClips id={id} panes={props.panes} />
            {model.layouts.map((l: DrawingLayout): JSX.Element => (
                <DrawingShape key={l.drawing.id} layout={l} clipId={id + '_clip_' + l.pane.id} interactive={interactive}
                    selected={props.selectedIds.indexOf(l.drawing.id) > -1} onPointerDown={interactive ?
                        model.editing.onDrawingPointerDown : undefined}
                    onDoubleClick={interactive ? (drawingId: string): void => {
                        const d: StockChartDrawing | undefined = props.drawings.find((x: StockChartDrawing): boolean => x.id === drawingId);
                        if (d && drawingText(d) !== null && !d.locked) {
                            model.setTextEditId(drawingId);
                        } else {
                            model.setSettingsId(drawingId);
                        }
                    } : undefined} />
            ))}
            {preview ? <DrawingShape layout={preview} clipId={id + '_clip_' + preview.pane.id} interactive={false} selected={false}
                preview /> : null}
            {interactive ? selected.map((l: DrawingLayout): JSX.Element => <SelectionDecorations key={l.drawing.id} layout={l}
                editable={!l.drawing.locked && props.allowEditing !== false} onHandlePointerDown={model.editing.onHandlePointerDown} />) :
                null}
            {marquee ? <rect className="sf-drawing-marquee" x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height}
                fill={model.ctrl.colors.selection} fillOpacity={0.08} stroke={model.ctrl.colors.selection} strokeDasharray="4 3" /> : null}
            {cursor ? <g className="sf-drawing-cursor" pointerEvents="none" stroke={model.ctrl.colors.selection}>
                <line x1={cursor.x - 8} y1={cursor.y} x2={cursor.x + 8} y2={cursor.y} /><line x1={cursor.x} y1={cursor.y - 8} x2={cursor.x}
                    y2={cursor.y + 8} /></g> : null}
        </svg>
    );
}

/**
 * Renders the floating context toolbar, editors, settings dialog and manager.
 *
 * @param {LayerArgs} args - Layer properties.
 * @returns {JSX.Element} Floating drawing controls.
 */
function DrawingUi(args: LayerArgs): JSX.Element {
    const { id, model, props } = args;
    const selection: StockChartDrawing[] = props.drawings.filter((d: StockChartDrawing): boolean =>
        props.selectedIds.indexOf(d.id) > -1 && d.visible);
    const bounds: DrawingRect[] = model.layouts.filter((l: DrawingLayout): boolean => props.selectedIds.indexOf(l.drawing.id) > -1)
        .map((l: DrawingLayout): DrawingRect => l.bounds);
    const top: DrawingRect | undefined = bounds.sort((a: DrawingRect, b: DrawingRect): number => a.y - b.y)[0];
    const textLayout: DrawingLayout | undefined = model.layouts.find((l: DrawingLayout): boolean => l.drawing.id === model.textEditId);
    const settingsDrawing: StockChartDrawing | undefined = props.drawings.find((d: StockChartDrawing): boolean =>
        d.id === model.settingsId);
    const templates: StockChartDrawingTemplate[] = model.templates;
    const width: number = model.ctrl.root.current?.clientWidth ?? 800;
    return (
        <>
            {top && selection.length && !model.creation && !model.editing.dragging && !model.textEditId && props.activeTool !== 'Pan' ?
                <ContextToolbar id={id + '_context'} selection={selection} bounds={top} width={width} templates={templates}
                    allowDelete={props.allowDelete !== false} actions={model.actions} onSettings={model.setSettingsId}
                    onEditText={model.setTextEditId} onSaveTemplate={(d: StockChartDrawing): void => {
                        const name: string = d.name + ' template ' + (templates.filter((t: StockChartDrawingTemplate): boolean =>
                            t.type === d.type).length + 1);
                        props.onTemplatesChange?.([...templates, createTemplate(d, name)]);
                        model.ctrl.announce('Template ' + name + ' saved');
                    }} /> : null}
            {textLayout ? <TextEditor key={textLayout.drawing.id} id={id + '_texteditor'} label={'Text of ' + textLayout.drawing.name}
                value={drawingText(textLayout.drawing) ?? ''} rect={textEditorRect(textLayout)}
                onCommit={(value: string): void => {
                    model.setTextEditId(null);
                    if (value !== drawingText(textLayout.drawing)) {
                        model.actions.replace(setDrawingText(textLayout.drawing, value), 'Text');
                    }
                }} onCancel={(): void => model.setTextEditId(null)} /> : null}
            {settingsDrawing ? <SettingsDialog key={settingsDrawing.id} id={id + '_settings'} drawing={settingsDrawing}
                onClose={(): void => model.setSettingsId(null)} onApply={(d: StockChartDrawing): void => {
                    model.setSettingsId(null);
                    model.actions.replace(d, 'Style');
                }} /> : null}
            {props.managerOpen ? <DrawingManager id={id + '_manager'} drawings={props.drawings} selectedIds={props.selectedIds}
                templates={templates} actions={model.actions} allowDelete={props.allowDelete !== false} select={model.editing.select}
                onClose={(): void => props.onManagerOpenChange?.(false)} onTemplatesChange={props.onTemplatesChange} /> : null}
        </>
    );
}

/**
 * Captures pointer input for pan and drawing creation.
 *
 * @param {LayerArgs} args - Layer properties.
 * @returns {JSX.Element | null} The capture surface.
 */
function CaptureSurface(args: LayerArgs): JSX.Element | null {
    const { model, props } = args;
    const panRef: RefObject<number | null> = useRef<number | null>(null);
    const captureStyle: CSSProperties = {
        position: 'absolute',
        inset: 0,
        pointerEvents: 'auto',
        cursor: props.activeTool === 'Pan' ? 'grab' : 'crosshair',
        outline: 'none'
    };
    if (props.activeTool === 'Pan') {
        return (
            <div className="sf-stock-chart-drawing-capture sf-drawing-pan" data-drawing-ui="true" style={captureStyle}
                onPointerDown={(e: ReactPointerEvent<HTMLDivElement>): void => { panRef.current = localPoint(model.ctrl.root, e).x; }}
                onPointerMove={(e: ReactPointerEvent<HTMLDivElement>): void => {
                    if (panRef.current === null) { return; }
                    const x: number = localPoint(model.ctrl.root, e).x;
                    props.onPan?.(x - panRef.current);
                    panRef.current = x;
                }}
                onPointerUp={(): void => { panRef.current = null; }} onPointerLeave={(): void => { panRef.current = null; }} />
        );
    }
    if (!model.creation) {
        return null;
    }
    return (
        <div className="sf-stock-chart-drawing-capture" data-drawing-ui="true" style={captureStyle} tabIndex={0} role="application"
            aria-label={'Drawing area: ' + toolLabel(props.activeTool) +
                '. Use arrow keys to move, Enter to place a point, Escape to cancel.'}
            onPointerDown={model.creation.onPointerDown} onPointerMove={model.creation.onPointerMove} />
    );
}

/**
 * Composes the drawing overlay layers inside the root element.
 *
 * @param {DrawingToolLayoutProps} args - Layout properties.
 * @returns {JSX.Element} The drawing overlay.
 */
export function DrawingToolLayout(args: DrawingToolLayoutProps): JSX.Element {
    const { id, model, props, root, svg } = args;
    const editors: { editText: (drawingId: string) => void; openSettings: (drawingId: string) => void } = {
        editText: model.setTextEditId, openSettings: model.setSettingsId
    };
    return (
        <div ref={root} id={id} className={'sf-drawing-overlay' + (props.enableRtl ? ' sf-rtl' : '') + (props.className ? ' ' +
            props.className : '')} style={props.style} data-active-tool={props.activeTool}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => handleKeyDown(e, model.ctrl, model.creation, model.actions,
                                                                             model.editing, editors)}>
            <DrawingSvg id={id} model={model} props={props} svg={svg} />
            <CaptureSurface id={id} model={model} props={props} />
            <DrawingUi id={id} model={model} props={props} />
            <div className="sf-sr-only" role="status" aria-live="polite">{model.announcement}</div>
        </div>
    );
}
