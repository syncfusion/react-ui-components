import type { JSX } from 'react';
import type { DrawingPrimitiveTextAlign } from '../base/enum';
import type { DrawingFill, DrawingRect, DrawingStroke } from '../base/interfaces';
import type { PixelPoint } from '../common/geometry';
import { LINE_HEIGHT, textRect, wrapText, type Primitive, type TextPrimitive } from '../common/primitives';

/** SVG presentation attributes of a stroke. */
interface StrokeAttributes {
    stroke: string;
    strokeWidth: number;
    strokeOpacity: number;
    strokeDasharray?: string;
}

/**
 * SVG dash array of a stroke.
 *
 * @param {DrawingStroke} stroke - Stroke.
 * @returns {string | undefined} The dash array.
 */
export function dashArray(stroke: DrawingStroke): string | undefined {
    const w: number = Math.max(stroke.width, 1);
    return stroke.dash === 'Dashed' ? 6 * w + ' ' + 4 * w : stroke.dash === 'Dotted' ? w + ' ' + 2.5 * w : undefined;
}

/**
 * SVG attributes of a stroke (transparent when absent).
 *
 * @param {DrawingStroke | null} stroke - Stroke.
 * @returns {StrokeAttributes} The attributes.
 */
function strokeAttributes(stroke: DrawingStroke | null): StrokeAttributes {
    if (!stroke || stroke.width <= 0) {
        return { stroke: 'none', strokeWidth: 0, strokeOpacity: 0 };
    }
    return { stroke: stroke.color, strokeWidth: stroke.width, strokeOpacity: stroke.opacity, strokeDasharray: dashArray(stroke) };
}

/**
 * Points attribute of a polyline.
 *
 * @param {PixelPoint[]} points - Points.
 * @returns {string} The attribute value.
 */
export function pointsAttribute(points: PixelPoint[]): string {
    return points.map((p: PixelPoint): string => round(p.x) + ',' + round(p.y)).join(' ');
}

/**
 * Rounds a coordinate for compact markup.
 *
 * @param {number} value - Coordinate.
 * @returns {number} The rounded value (0 for non-finite values).
 */
function round(value: number): number {
    return isFinite(value) ? Math.round(value * 100) / 100 : 0;
}

/**
 * Arrow head polygon at the end of a segment.
 *
 * @param {PixelPoint} from - Segment start.
 * @param {PixelPoint} to - Arrow tip.
 * @param {DrawingStroke} stroke - Stroke.
 * @returns {JSX.Element | null} The arrow head.
 */
function arrowHead(from: PixelPoint, to: PixelPoint, stroke: DrawingStroke): JSX.Element | null {
    const length: number = Math.hypot(to.x - from.x, to.y - from.y);
    if (length < 1e-6) {
        return null;
    }
    const size: number = 6 + stroke.width * 2;
    const ux: number = (to.x - from.x) / length;
    const uy: number = (to.y - from.y) / length;
    const points: PixelPoint[] = [to, { x: to.x - ux * size - uy * size * 0.5, y: to.y - uy * size + ux * size * 0.5 },
        { x: to.x - ux * size + uy * size * 0.5, y: to.y - uy * size - ux * size * 0.5 }];
    return <polygon className="sf-drawing-arrow" points={pointsAttribute(points)} fill={stroke.color} fillOpacity={stroke.opacity} />;
}

/**
 * Fill attributes.
 *
 * @param {*} fill - Fill.
 * @returns {*} The attributes.
 */
function fillAttributes(fill: DrawingFill | null): { fill: string; fillOpacity: number } {
    return fill && fill.opacity > 0 ? { fill: fill.color, fillOpacity: fill.opacity } : { fill: 'none', fillOpacity: 0 };
}

/**
 * Renders a text primitive.
 *
 * @param {TextPrimitive} t - Text primitive.
 * @param {string} key - React key.
 * @returns {JSX.Element} The text group.
 */
function renderText(t: TextPrimitive, key: string): JSX.Element {
    const rect: DrawingRect = textRect(t);
    const pad: number = t.box ? t.box.padding : 0;
    const lines: string[] = wrapText(t.text, t.font, t.wrapWidth);
    const lineHeight: number = t.font.size * LINE_HEIGHT;
    const anchor: DrawingPrimitiveTextAlign = t.align;
    const x: number = anchor === 'start' ? rect.x + pad : anchor === 'middle' ? rect.x + rect.width / 2 : rect.x + rect.width - pad;
    return (
        <g key={key} className={'sf-drawing-part sf-drawing-' + t.part}
            transform={t.rotation ? 'rotate(' + round(t.rotation) + ' ' + round(t.at.x) + ' ' + round(t.at.y) + ')' : undefined}>
            {t.box && (t.box.fill.opacity > 0 || t.box.border.opacity > 0 && t.box.border.color !== 'transparent') ?
                <rect x={round(rect.x)} y={round(rect.y)} width={round(rect.width)} height={round(rect.height)} rx={t.box.radius}
                    {...fillAttributes(t.box.fill)} {...strokeAttributes(t.box.border.color === 'transparent' ? null : t.box.border)} /> :
                null}
            <text x={round(x)} y={round(rect.y + pad)} textAnchor={anchor} fill={t.font.color} fontSize={t.font.size}
                fontFamily={t.font.family} fontWeight={t.font.bold ? 700 : 400} fontStyle={t.font.italic ? 'italic' : 'normal'}>
                {lines.map((line: string, i: number): JSX.Element => (
                    <tspan key={i} x={round(x)} y={round(rect.y + pad + lineHeight * i + t.font.size * 0.95)}>{line || ' '}</tspan>
                ))}
            </text>
        </g>
    );
}

/**
 * Renders a primitive as SVG.
 *
 * @param {Primitive} p - Primitive.
 * @param {string} key - React key.
 * @returns {JSX.Element} The SVG element.
 */
export function renderPrimitive(p: Primitive, key: string): JSX.Element {
    const className: string = 'sf-drawing-part sf-drawing-' + p.part;
    switch (p.kind) {
    case 'line':
        return (
            <g key={key} className={className}>
                <line x1={round(p.from.x)} y1={round(p.from.y)} x2={round(p.to.x)} y2={round(p.to.y)} strokeLinecap="round"
                    {...strokeAttributes(p.stroke)} />
                {p.arrowEnd ? arrowHead(p.from, p.to, p.stroke) : null}
                {p.arrowStart ? arrowHead(p.to, p.from, p.stroke) : null}
            </g>
        );
    case 'poly': {
        const props: { className: string; points: string; strokeLinejoin: 'round'; strokeLinecap: 'round' } & StrokeAttributes &
        { fill: string; fillOpacity: number } = { className, points: pointsAttribute(p.points), strokeLinejoin: 'round',
            strokeLinecap: 'round', ...strokeAttributes(p.stroke), ...fillAttributes(p.closed ? p.fill : null) };
        const first: PixelPoint | undefined = p.points[0];
        const second: PixelPoint | undefined = p.points[1];
        const last: PixelPoint | undefined = p.points[p.points.length - 1];
        const beforeLast: PixelPoint | undefined = p.points[p.points.length - 2];
        return (
            <g key={key}>
                {p.closed ? <polygon {...props} /> : <polyline {...props} />}
                {p.arrowEnd && p.stroke && last && beforeLast ? arrowHead(beforeLast, last, p.stroke) : null}
                {p.arrowStart && p.stroke && first && second ? arrowHead(second, first, p.stroke) : null}
            </g>
        );
    }
    case 'ellipse':
        return (
            <ellipse key={key} className={className} cx={round(p.center.x)} cy={round(p.center.y)} rx={round(p.rx)} ry={round(p.ry)}
                transform={p.rotation ? 'rotate(' + round(p.rotation) + ' ' + round(p.center.x) + ' ' + round(p.center.y) + ')' :
                    undefined} {...strokeAttributes(p.stroke)} {...fillAttributes(p.fill)} />
        );
    default:
        return renderText(p, key);
    }
}

/**
 * Renders an invisible, wide hit area of a primitive so thin parts are easy to pick with the pointer.
 *
 * @param {Primitive} p - Primitive.
 * @param {string} key - React key.
 * @param {number} tolerance - Hit tolerance in pixels.
 * @returns {JSX.Element | null} The hit area.
 */
export function renderHitArea(p: Primitive, key: string, tolerance: number): JSX.Element | null {
    if (p.hit === false) {
        return null;
    }
    const common: { className: string; stroke: string; fill: string; strokeWidth: number; 'data-part': string } = {
        className: 'sf-drawing-hit', stroke: 'transparent', fill: 'transparent', strokeWidth: tolerance * 2, 'data-part': p.part
    };
    switch (p.kind) {
    case 'line':
        return <line key={key} {...common} x1={round(p.from.x)} y1={round(p.from.y)} x2={round(p.to.x)} y2={round(p.to.y)}
            pointerEvents="stroke" />;
    case 'poly':
        return p.closed && p.fill && p.fill.opacity > 0 ?
            <polygon key={key} {...common} points={pointsAttribute(p.points)} pointerEvents="all" /> :
            <polyline key={key} {...common} fill="none" points={pointsAttribute(p.points)} pointerEvents="stroke" />;
    case 'ellipse':
        return <ellipse key={key} {...common} cx={round(p.center.x)} cy={round(p.center.y)} rx={round(p.rx)} ry={round(p.ry)}
            pointerEvents={p.fill && p.fill.opacity > 0 ? 'all' : 'stroke'} />;
    default: {
        const r: DrawingRect = textRect(p);
        return <rect key={key} {...common} x={round(r.x)} y={round(r.y)} width={round(r.width)} height={round(r.height)}
            strokeWidth={0} pointerEvents="all"
            transform={p.rotation ? 'rotate(' + round(p.rotation) + ' ' + round(p.at.x) + ' ' + round(p.at.y) + ')' : undefined} />;
    }
    }
}
