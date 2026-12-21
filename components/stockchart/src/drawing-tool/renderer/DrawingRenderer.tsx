import type { JSX, KeyboardEvent, PointerEvent } from 'react';
import type { DrawingPointerEvents, DragTarget } from '../base/enum';
import type { StockChartDrawing, DrawingColors, DrawingRect, DrawingStroke } from '../base/interfaces';
import { drawingText } from '../common/model';
import { getHandles, type DrawingGeometry, type DrawingHandle } from '../utils/geometry';

interface RendererStyle {
    stroke?: string;
    strokeWidth?: number;
    dashArray?: string;
    fill?: string;
    fillOpacity?: number;
    fontSize?: number;
    textColor?: string;
}

/** Properties of one rendered drawing. */
export interface DrawingRendererProps {
    id: string;
    drawing: StockChartDrawing;
    geometry: DrawingGeometry;
    selected: boolean;
    preview?: boolean;
    colors: DrawingColors;
    defaultStyle?: RendererStyle;
    /** Whether the drawing reacts to the pointer (Select tool active). */
    interactive: boolean;
    /** Whether resize handles can be dragged. */
    editable: boolean;
    ariaLabel: string;
    onPointerDown?: (event: PointerEvent<SVGElement>, drawing: StockChartDrawing, target: DragTarget) => void;
    onKeyDown?: (event: KeyboardEvent<SVGElement>, drawing: StockChartDrawing) => void;
    onFocus?: (drawing: StockChartDrawing) => void;
    onDoubleClick?: (drawing: StockChartDrawing) => void;
}

/**
 * @param {StockChartDrawing} drawing - Drawing to style.
 * @returns {RendererStyle} Styles derived from the drawing.
 */
function styleOf(drawing: StockChartDrawing): RendererStyle {
    let stroke: DrawingStroke | undefined;
    let fill: { color: string; opacity: number } | undefined;
    let font: { color: string; size: number } | undefined;
    switch (drawing.type) {
    case 'TrendLine':
    case 'Ray':
    case 'InfoLine':
    case 'ExtendedLine':
    case 'TrendAngle':
    case 'HorizontalLine':
    case 'HorizontalRay':
    case 'CrossLine':
    case 'VerticalLine':
        stroke = drawing.style.line;
        break;
    case 'Rectangle':
    case 'Ellipse':
        stroke = drawing.style.border;
        fill = drawing.style.fill;
        break;
    case 'Text':
        font = drawing.style.text;
        break;
    }
    return {
        stroke: stroke?.color,
        strokeWidth: stroke?.width,
        dashArray: stroke?.dash === 'Dashed' ? '6 4' : stroke?.dash === 'Dotted' ? '2 3' : undefined,
        fill: fill?.color,
        fillOpacity: fill?.opacity,
        fontSize: font?.size,
        textColor: font?.color
    };
}

const HANDLE_RADIUS: number = 5;

/**
 * Renders a drawing: the visible shape, a wider transparent hit shape and, when selected, its resize handles.
 *
 * @param {DrawingRendererProps} props - Properties.
 * @returns {JSX.Element | null} The SVG group.
 */
export function DrawingRenderer(props: DrawingRendererProps): JSX.Element | null {
    const { drawing, geometry, colors, selected, interactive, editable } = props;
    const style: RendererStyle = { ...props.defaultStyle, ...styleOf(drawing) };
    const stroke: string = style.stroke || colors.stroke;
    const strokeWidth: number = style.strokeWidth ?? 2;
    const pointerEvents: DrawingPointerEvents = interactive ? 'stroke' : 'none';
    const down: (target: DragTarget) => (event: PointerEvent<SVGElement>) => void =
        (target: DragTarget) => (event: PointerEvent<SVGElement>): void => {
            props.onPointerDown?.(event, drawing, target);
        };
    const common: { role: string | undefined; tabIndex: number | undefined; 'aria-label': string; 'aria-pressed': boolean | undefined; onKeyDown: ((event: KeyboardEvent<SVGElement>) => void | undefined) | undefined; onFocus: (() => void | undefined) | undefined; onDoubleClick: (() => void | undefined) | undefined; } = {
        role: interactive ? 'button' : undefined,
        tabIndex: interactive ? 0 : undefined,
        'aria-label': props.ariaLabel,
        'aria-pressed': interactive ? selected : undefined,
        onKeyDown: interactive ? (event: KeyboardEvent<SVGElement>) => props.onKeyDown?.(event, drawing) : undefined,
        onFocus: interactive ? () => props.onFocus?.(drawing) : undefined,
        onDoubleClick: interactive ? () => props.onDoubleClick?.(drawing) : undefined
    };
    let shape: JSX.Element | null = null;
    let hit: JSX.Element | null = null;
    const cursor: string = editable && !drawing.locked ? 'move' : 'pointer';

    if (geometry.line) {
        const { from, to } = geometry.line;
        shape = (
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={stroke} strokeWidth={strokeWidth}
                strokeDasharray={style.dashArray || undefined} strokeLinecap="round" pointerEvents="none" />
        );
        hit = (
            <line {...common} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="transparent" strokeWidth={Math.max(strokeWidth, 12)}
                pointerEvents={pointerEvents} style={{ cursor, outline: 'none' }} onPointerDown={down('body')} />
        );
    } else if (geometry.box) {
        const b: DrawingRect = geometry.box;
        const fill: string = style.fill || colors.fill;
        const fillOpacity: number = style.fillOpacity ?? 0.15;
        if (drawing.type === 'Rectangle') {
            shape = (
                <rect x={b.x} y={b.y} width={b.width} height={b.height} stroke={stroke} strokeWidth={strokeWidth}
                    strokeDasharray={style.dashArray || undefined} fill={fill} fillOpacity={fillOpacity} pointerEvents="none" />
            );
            hit = (
                <rect {...common} x={b.x} y={b.y} width={b.width} height={b.height} stroke="transparent" fill="transparent"
                    strokeWidth={Math.max(strokeWidth, 12)} pointerEvents={interactive ? 'all' : 'none'}
                    style={{ cursor, outline: 'none' }} onPointerDown={down('body')} />
            );
        } else {
            const cx: number = b.x + b.width / 2;
            const cy: number = b.y + b.height / 2;
            shape = (
                <ellipse cx={cx} cy={cy} rx={b.width / 2} ry={b.height / 2} stroke={stroke} strokeWidth={strokeWidth}
                    strokeDasharray={style.dashArray || undefined} fill={fill} fillOpacity={fillOpacity} pointerEvents="none" />
            );
            hit = (
                <ellipse {...common} cx={cx} cy={cy} rx={b.width / 2} ry={b.height / 2} stroke="transparent" fill="transparent"
                    strokeWidth={Math.max(strokeWidth, 12)} pointerEvents={interactive ? 'all' : 'none'}
                    style={{ cursor, outline: 'none' }} onPointerDown={down('body')} />
            );
        }
    } else if (drawing.type === 'Text') {
        const fontSize: number = style.fontSize ?? 14;
        const text: string = drawingText(drawing) ?? '';
        const width: number = Math.max(text.length * fontSize * 0.6, fontSize);
        shape = (
            <text x={geometry.p1.x} y={geometry.p1.y} fill={style.textColor || colors.text} fontSize={fontSize}
                fontFamily="Roboto, 'Segoe UI', sans-serif" dominantBaseline="text-after-edge" pointerEvents="none"
                style={{ userSelect: 'none' }}>
                {text}
            </text>
        );
        hit = (
            <rect {...common} x={geometry.p1.x - 2} y={geometry.p1.y - fontSize * 1.3} width={width + 4} height={fontSize * 1.4}
                fill="transparent" stroke={selected ? colors.selection : 'transparent'} strokeDasharray="3 2"
                pointerEvents={interactive ? 'all' : 'none'} style={{ cursor, outline: 'none' }} onPointerDown={down('body')} />
        );
    }
    if (!shape) {
        return null;
    }
    const handles: DrawingHandle[] = selected && !props.preview ? getHandles(drawing, geometry) : [];
    return (
        <g id={props.id} data-drawing-id={drawing.id} opacity={props.preview ? 0.8 : 1}>
            {shape}
            {hit}
            {selected && geometry.line && drawing.type !== 'TrendLine' && drawing.type !== 'Ray' && (
                <circle cx={geometry.p1.x} cy={geometry.p1.y} r={HANDLE_RADIUS - 1} fill={colors.handleFill}
                    stroke={colors.selection} strokeWidth={2} pointerEvents="none" />
            )}
            {handles.map((handle: DrawingHandle) => (
                <circle key={handle.target} cx={handle.x} cy={handle.y} r={HANDLE_RADIUS} fill={colors.handleFill}
                    stroke={colors.selection} strokeWidth={2}
                    pointerEvents={editable && !drawing.locked ? 'all' : 'none'}
                    data-handle={handle.target}
                    data-export="false"
                    style={{ cursor: handle.target === 'start' || handle.target === 'end' ? 'grab' : 'nwse-resize' }}
                    onPointerDown={editable && !drawing.locked ? down(handle.target) : undefined} />
            ))}
        </g>
    );
}
