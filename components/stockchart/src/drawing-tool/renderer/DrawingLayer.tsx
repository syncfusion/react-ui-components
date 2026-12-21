import type { JSX, PointerEvent as ReactPointerEvent } from 'react';
import type { StockChartDrawing, DrawingPane, DrawingRect } from '../base/interfaces';
import { HIT_TOLERANCE, type PixelPoint } from '../common/geometry';
import { handlesOf, type DrawingLayout } from '../common/layout';
import type { Primitive } from '../common/primitives';
import { renderHitArea, renderPrimitive } from './PrimitiveRenderer';

/** Properties of a rendered drawing. */
export interface DrawingShapeProps {
    layout: DrawingLayout;
    clipId: string;
    selected: boolean;
    interactive: boolean;
    preview?: boolean;
    onPointerDown?: (e: ReactPointerEvent<SVGGElement>, id: string, part: string) => void;
    onDoubleClick?: (id: string) => void;
}

/**
 * Accessible description of a drawing.
 *
 * @param {StockChartDrawing} d - Drawing.
 * @param {string} label - Tool label.
 * @returns {string} The description.
 */
export function describeDrawing(d: StockChartDrawing, label: string): string {
    const states: string[] = [];
    if (d.locked) { states.push('locked'); }
    if (d.groupId) { states.push('grouped'); }
    return d.name + (d.name !== label ? ' (' + label + ')' : '') + ', ' + d.anchors.length + (d.anchors.length === 1 ? ' anchor' :
        ' anchors') + (states.length ? ', ' + states.join(', ') : '');
}

/**
 * A drawing: visual primitives plus wide invisible hit areas when interactive.
 *
 * @param {DrawingShapeProps} props - Properties.
 * @returns {JSX.Element} The drawing group.
 */
export function DrawingShape(props: DrawingShapeProps): JSX.Element {
    const d: StockChartDrawing = props.layout.drawing;
    const className: string = 'sf-drawing sf-drawing-type-' + d.type + (props.selected ? ' sf-selected' : '') +
        (d.locked ? ' sf-locked' : '') + (props.preview ? ' sf-drawing-preview' : '');
    return (
        <g className={className} clipPath={'url(#' + props.clipId + ')'} data-drawing-id={props.preview ? undefined : d.id}
            role={props.preview ? undefined : 'button'} tabIndex={props.preview ? undefined : 0}
            aria-label={props.preview ? undefined : describeDrawing(d, props.layout.tool.label)}
            aria-pressed={props.preview ? undefined : props.selected}
            onPointerDown={props.onPointerDown ? (e: ReactPointerEvent<SVGGElement>): void => {
                const part: string = e.target instanceof Element ? e.target.getAttribute('data-part') ?? 'body' : 'body';
                props.onPointerDown?.(e, d.id, part);
            } : undefined}
            onDoubleClick={props.onDoubleClick ? (): void => props.onDoubleClick?.(d.id) : undefined}>
            <g pointerEvents="none">
                {props.layout.primitives.map((p: Primitive, i: number): JSX.Element => renderPrimitive(p, String(i)))}
            </g>
            {props.interactive && !props.preview ? (
                <g className="sf-drawing-hits">
                    {props.layout.primitives.map((p: Primitive, i: number): JSX.Element | null => renderHitArea(p, 'h' + i, HIT_TOLERANCE))}
                </g>
            ) : null}
        </g>
    );
}

/** Properties of the selection decorations. */
export interface SelectionProps {
    layout: DrawingLayout;
    editable: boolean;
    onHandlePointerDown: (e: ReactPointerEvent<SVGCircleElement>, id: string, index: number) => void;
}

/**
 * Selection outline and anchor handles of a selected drawing.
 *
 * @param {SelectionProps} props - Properties.
 * @returns {JSX.Element} The decorations.
 */
export function SelectionDecorations(props: SelectionProps): JSX.Element {
    const d: StockChartDrawing = props.layout.drawing;
    const style: { interaction: { selectionColor: string; handleFill: string; handleSize: number } } = d.style;
    const b: DrawingRect = props.layout.bounds;
    const r: number = Math.max(3, style.interaction.handleSize / 2);
    return (
        <g className="sf-drawing-selection">
            <rect x={b.x - 4} y={b.y - 4} width={b.width + 8} height={b.height + 8} fill="none" stroke={style.interaction.selectionColor}
                strokeOpacity={0.5} strokeDasharray="3 3" pointerEvents="none" />
            {handlesOf(props.layout).map((p: PixelPoint, i: number): JSX.Element => (
                <circle key={i} cx={p.x} cy={p.y} r={r} fill={style.interaction.handleFill} stroke={style.interaction.selectionColor}
                    strokeWidth={1.5} className={'sf-drawing-anchor-handle' + (props.editable ? '' : ' sf-disabled')}
                    data-drawing-handle={i} pointerEvents={props.editable ? 'all' : 'none'}
                    onPointerDown={(e: ReactPointerEvent<SVGCircleElement>): void => props.onHandlePointerDown(e, d.id, i)} />
            ))}
        </g>
    );
}

/**
 * Clip paths of the pane plot areas.
 *
 * @param {PaneClipsProps} props - Properties.
 * @returns {JSX.Element} The definitions.
 */
export function PaneClips(props: PaneClipsProps): JSX.Element {
    return (
        <defs>
            {props.panes.map((pane: DrawingPane): JSX.Element => (
                <clipPath key={pane.id} id={props.id + '_clip_' + pane.id}>
                    <rect x={pane.scale.plot.x} y={pane.scale.plot.y} width={Math.max(0, pane.scale.plot.width)}
                        height={Math.max(0, pane.scale.plot.height)} />
                </clipPath>
            ))}
        </defs>
    );
}

/** Properties of the pane clip paths. */
export interface PaneClipsProps {
    id: string;
    panes: DrawingPane[];
}
