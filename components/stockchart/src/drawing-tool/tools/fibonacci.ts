import type {
    DrawingFill, DrawingLevel, DrawingOf, StockChartDrawingPoint, FibArcParams, FibLevelsParams,
    FibSpeedFanParams, FibTimeParams, LevelsStyle
} from '../base/interfaces';
import { FIB_RATIOS, levels, levelsStyle } from '../common/defaults';
import { angleDegrees, distance, ellipsePoints, extendSegment, lerp, type PixelPoint, type Segment } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { anchor, area, ellipse, ICONS, line, poly, pt, text } from './common';

/** A computed level of a level-based tool. */
export interface LevelValue {
    level: DrawingLevel;
    price: number;
}

/**
 * Visible levels sorted by value.
 *
 * @param {DrawingLevel[]} list - Levels.
 * @returns {DrawingLevel[]} Visible levels.
 */
export function visibleLevels(list: DrawingLevel[]): DrawingLevel[] {
    return list.filter((l: DrawingLevel): boolean => l.visible && isFinite(l.value)).sort((a: DrawingLevel, b: DrawingLevel): number =>
        a.value - b.value);
}

/**
 * Prices of Fibonacci retracement levels: level 0 is at the second anchor and level 1 at the first (reversed swaps them).
 *
 * @param {StockChartDrawingPoint} a - First anchor.
 * @param {StockChartDrawingPoint} b - Second anchor.
 * @param {DrawingLevel[]} list - Levels.
 * @param {boolean} reverse - Swaps the direction.
 * @returns {LevelValue[]} The level prices.
 */
export function retracementPrices(
    a: StockChartDrawingPoint, b: StockChartDrawingPoint, list: DrawingLevel[], reverse: boolean
): LevelValue[] {
    const from: number = reverse ? a.y : b.y;
    const to: number = reverse ? b.y : a.y;
    return visibleLevels(list).map((level: DrawingLevel): LevelValue => ({ level, price: from + (to - from) * level.value }));
}

/**
 * Prices of trend-based Fibonacci extension levels: the A→B move projected from C.
 *
 * @param {StockChartDrawingPoint} a - Start of the move.
 * @param {StockChartDrawingPoint} b - End of the move.
 * @param {StockChartDrawingPoint} c - Projection origin.
 * @param {DrawingLevel[]} list - Levels.
 * @param {boolean} reverse - Projects in the opposite direction.
 * @returns {LevelValue[]} The level prices.
 */
export function extensionPrices(
    a: StockChartDrawingPoint, b: StockChartDrawingPoint, c: StockChartDrawingPoint, list: DrawingLevel[], reverse: boolean
): LevelValue[] {
    const move: number = (b.y - a.y) * (reverse ? -1 : 1);
    return visibleLevels(list).map((level: DrawingLevel): LevelValue => ({ level, price: c.y + move * level.value }));
}

/**
 * Fill of a level band.
 *
 * @param {DrawingLevel} level - Level.
 * @param {LevelsStyle} style - Tool style.
 * @returns {DrawingFill} The fill.
 */
function bandFill(level: DrawingLevel, style: LevelsStyle): DrawingFill {
    return { color: level.color, opacity: style.fill.opacity };
}

/**
 * Builds horizontal Fibonacci levels between two X pixels.
 *
 * @param {DrawingOf<'FibRetracement' | 'FibExtension'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @param {LevelValue[]} values - Level prices.
 * @param {number} x1 - Left pixel.
 * @param {number} x2 - Right pixel.
 * @returns {Primitive[]} The primitives.
 */
function horizontalLevels(d: DrawingOf<'FibRetracement' | 'FibExtension'>, ctx: BuildContext, values: LevelValue[], x1: number,
                          x2: number): Primitive[] {
    const p: FibLevelsParams = d.params;
    const left: number = p.extendLeft ? ctx.plot.x : Math.min(x1, x2);
    const right: number = p.extendRight ? ctx.plot.x + ctx.plot.width : Math.max(x1, x2);
    const out: Primitive[] = [];
    values.forEach((v: LevelValue, i: number): void => {
        const y: number = ctx.scale.toPixelY(v.price);
        const next: LevelValue | undefined = values[i + 1];
        if (p.showBackground && next) {
            const y2: number = ctx.scale.toPixelY(next.price);
            const band: PixelPoint[] = [{ x: left, y }, { x: right, y }, { x: right, y: y2 }, { x: left, y: y2 }];
            out.push(area('band', band, bandFill(next.level, d.style)));
        }
        out.push(line('level', { x: left, y }, { x: right, y }, { ...d.style.level, color: v.level.color }));
        const parts: string[] = [];
        if (p.showLevels) { parts.push(String(v.level.value)); }
        if (p.showPrices) { parts.push('(' + ctx.formatter.price(v.price) + ')'); }
        if (parts.length) {
            const atLeft: boolean = p.labelSide === 'Left';
            out.push(text('levelLabel', { x: atLeft ? left - 4 : right + 4, y }, parts.join(' '), { ...d.style.text, color: v.level.color },
                          atLeft ? 'end' : 'start', 'middle'));
        }
    });
    return out;
}

/**
 * Builds Fibonacci retracement primitives.
 *
 * @param {DrawingOf<'FibRetracement'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildRetracement(d: DrawingOf<'FibRetracement'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const values: LevelValue[] = retracementPrices(anchor(d.anchors, 0), anchor(d.anchors, 1), d.params.levels, d.params.reverse);
    const out: Primitive[] = horizontalLevels(d, ctx, values, a.x, b.x);
    if (d.params.showTrendLine) {
        out.push(line('trend', a, b, d.style.trend));
    }
    return out;
}

/**
 * Builds trend-based Fibonacci extension primitives.
 *
 * @param {DrawingOf<'FibExtension'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildExtension(d: DrawingOf<'FibExtension'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = pt(ctx.points, 2);
    const values: LevelValue[] = extensionPrices(anchor(d.anchors, 0), anchor(d.anchors, 1), anchor(d.anchors, 2), d.params.levels,
                                                 d.params.reverse);
    const width: number = Math.max(Math.abs(b.x - a.x), 40);
    const out: Primitive[] = ctx.points.length > 2 ? horizontalLevels(d, ctx, values, c.x, c.x + width) : [];
    if (d.params.showTrendLine) {
        out.push(poly('trend', ctx.points.length > 2 ? [a, b, c] : [a, b], d.style.trend));
    }
    return out;
}

/**
 * Builds Fibonacci channel primitives.
 *
 * @param {DrawingOf<'FibChannel'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildFibChannel(d: DrawingOf<'FibChannel'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = ctx.points.length > 2 ? pt(ctx.points, 2) : b;
    const t: number = b.x === a.x ? 0 : (c.x - a.x) / (b.x - a.x);
    const dy: number = c.y - lerp(a, b, t).y;
    const list: DrawingLevel[] = visibleLevels(d.params.levels);
    const out: Primitive[] = [];
    const segments: Segment[] = list.map((level: DrawingLevel): Segment => {
        const shift: number = dy * (d.params.reverse ? 1 - level.value : level.value);
        return extendSegment({ x: a.x, y: a.y + shift }, { x: b.x, y: b.y + shift }, ctx.plot, d.params.extendLeft, d.params.extendRight);
    });
    segments.forEach((seg: Segment, i: number): void => {
        const level: DrawingLevel = list.slice(i, i + 1)[0] as DrawingLevel;
        const next: Segment | undefined = segments[i + 1];
        if (d.params.showBackground && next) {
            out.push(area('band', [seg.from, seg.to, next.to, next.from], bandFill(list[i + 1] as DrawingLevel, d.style)));
        }
        out.push(line('level', seg.from, seg.to, { ...d.style.level, color: level.color }));
        if (d.params.showLevels) {
            out.push(text('levelLabel', d.params.labelSide === 'Left' ? seg.from : seg.to, String(level.value),
                          { ...d.style.text, color: level.color }, d.params.labelSide === 'Left' ? 'end' : 'start', 'middle'));
        }
    });
    return out;
}

/**
 * Builds Fibonacci time zone and trend-based Fibonacci time primitives.
 *
 * @param {DrawingOf<'FibTimeZone' | 'FibTrendTime'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildTime(d: DrawingOf<'FibTimeZone' | 'FibTrendTime'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const origin: number = d.type === 'FibTrendTime' ? pt(ctx.points, 2).x : a.x;
    const unit: number = b.x - a.x;
    const top: number = ctx.plot.y;
    const bottom: number = ctx.plot.y + ctx.plot.height;
    const out: Primitive[] = [];
    if (d.type === 'FibTrendTime') {
        out.push(poly('trend', ctx.points.slice(0, 3), d.style.trend));
    }
    for (const level of visibleLevels(d.params.levels)) {
        const x: number = origin + unit * level.value;
        out.push(line('level', { x, y: top }, { x, y: bottom }, { ...d.style.level, color: level.color }));
        if (d.params.showLabels) {
            out.push(text('levelLabel', { x: x + 3, y: bottom - 3 }, String(level.value), { ...d.style.text, color: level.color }));
        }
    }
    return out;
}

/**
 * Builds Fibonacci circles, speed resistance arcs and wedge primitives.
 *
 * @param {DrawingOf<'FibCircles' | 'FibSpeedArcs' | 'FibWedge'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildArcs(d: DrawingOf<'FibCircles' | 'FibSpeedArcs' | 'FibWedge'>, ctx: BuildContext): Primitive[] {
    const p: FibArcParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const radius: number = distance(a, b);
    const base: number = angleDegrees(a, b) * Math.PI / 180;
    let start: number = 0;
    let end: number = Math.PI * 2;
    if (d.type === 'FibSpeedArcs' && !p.fullCircles) {
        const up: boolean = b.y < a.y;
        start = up ? 0 : Math.PI;
        end = up ? Math.PI : Math.PI * 2;
    } else if (d.type === 'FibWedge') {
        const c: PixelPoint = ctx.points.length > 2 ? pt(ctx.points, 2) : b;
        start = base;
        end = angleDegrees(a, c) * Math.PI / 180;
        if (end < start) { end += Math.PI * 2; }
    }
    const out: Primitive[] = [line('trend', a, b, d.style.trend)];
    if (d.type === 'FibWedge' && ctx.points.length > 2) {
        out.push(line('trend', a, pt(ctx.points, 2), d.style.trend));
    }
    for (const level of visibleLevels(p.levels)) {
        const r: number = radius * level.value;
        const stroke: LevelsStyle['level'] = { ...d.style.level, color: level.color };
        if (d.type === 'FibCircles' || p.fullCircles && d.type !== 'FibWedge') {
            out.push(ellipse('level', a, r, r, stroke, p.showBackground ? bandFill(level, { ...d.style, fill: { ...d.style.fill,
                opacity: d.style.fill.opacity / 2 } }) : null));
        } else {
            out.push(poly('level', ellipsePoints(a, r, r, start, end, 32), stroke));
        }
        if (p.showLabels) {
            out.push(text('levelLabel', { x: a.x + r * Math.cos(start + 0.0001), y: a.y - r * Math.sin(start + 0.0001) },
                          String(level.value), { ...d.style.text, color: level.color }, 'start', 'bottom'));
        }
    }
    return out;
}

/**
 * Points of a golden spiral around `a` that starts at `b` and winds inwards, shrinking by φ every quarter turn.
 *
 * @param {PixelPoint} a - Center.
 * @param {PixelPoint} b - Point that defines the initial radius and direction.
 * @param {boolean} clockwise - Turning direction on screen.
 * @param {number} turns - Number of quarter-turn growth steps.
 * @returns {PixelPoint[]} The sampled spiral.
 */
export function spiralPoints(a: PixelPoint, b: PixelPoint, clockwise: boolean, turns: number): PixelPoint[] {
    const phi: number = (1 + Math.sqrt(5)) / 2;
    const r0: number = distance(a, b);
    const start: number = Math.atan2(b.y - a.y, b.x - a.x);
    const steps: number = Math.max(1, Math.round(turns)) * 16;
    const points: PixelPoint[] = [];
    for (let i: number = 0; i <= steps; i++) {
        const theta: number = i / 16 * Math.PI / 2;
        const r: number = r0 / Math.pow(phi, theta / (Math.PI / 2));
        const angle: number = start + (clockwise ? theta : -theta);
        points.push({ x: a.x + r * Math.cos(angle), y: a.y + r * Math.sin(angle) });
    }
    return points;
}

/**
 * Builds Fibonacci spiral primitives.
 *
 * @param {DrawingOf<'FibSpiral'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildSpiral(d: DrawingOf<'FibSpiral'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    return [line('trend', a, b, d.style.trend), poly('level', spiralPoints(a, b, d.params.clockwise, d.params.turns), d.style.level)];
}

/**
 * Builds Fibonacci speed resistance fan primitives.
 *
 * @param {DrawingOf<'FibSpeedFan'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildSpeedFan(d: DrawingOf<'FibSpeedFan'>, ctx: BuildContext): Primitive[] {
    const p: FibSpeedFanParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const origin: PixelPoint = p.reverse ? { x: a.x, y: b.y } : a;
    const dy: number = (p.reverse ? a.y : b.y) - origin.y;
    const dx: number = b.x - a.x;
    const out: Primitive[] = [];
    const rays: { level: DrawingLevel; end: PixelPoint }[] = [
        ...visibleLevels(p.priceLevels).map((level: DrawingLevel): { level: DrawingLevel; end: PixelPoint } =>
            ({ level, end: { x: origin.x + dx, y: origin.y + dy * level.value } })),
        ...visibleLevels(p.timeLevels).filter((level: DrawingLevel): boolean => level.value !== 1)
            .map((level: DrawingLevel): { level: DrawingLevel; end: PixelPoint } =>
                ({ level, end: { x: origin.x + dx * level.value, y: origin.y + dy } }))
    ];
    for (const ray of rays) {
        const seg: Segment = extendSegment(origin, ray.end, ctx.plot, false, true);
        if (p.showBackground) {
            out.push(area('band', [origin, ray.end, { x: origin.x + dx, y: origin.y + dy }], bandFill(ray.level, { ...d.style,
                fill: { ...d.style.fill, opacity: d.style.fill.opacity / 2 } })));
        }
        out.push(line('level', seg.from, seg.to, { ...d.style.level, color: ray.level.color }));
        if (p.showLabels) {
            out.push(text('levelLabel', ray.end, String(ray.level.value), { ...d.style.text, color: ray.level.color }, 'start', 'middle'));
        }
    }
    if (p.showGrid) {
        for (const level of visibleLevels(p.priceLevels)) {
            const y: number = origin.y + dy * level.value;
            out.push(line('grid', { x: origin.x, y }, { x: origin.x + dx, y }, { ...d.style.trend, width: 0.5 }));
        }
        for (const level of visibleLevels(p.timeLevels)) {
            const x: number = origin.x + dx * level.value;
            out.push(line('grid', { x, y: origin.y }, { x, y: origin.y + dy }, { ...d.style.trend, width: 0.5 }));
        }
    }
    return out;
}

/**
 * Default level-based Fibonacci parameters.
 *
 * @returns {FibLevelsParams} The parameters.
 */
function fibParams(): FibLevelsParams {
    return { levels: levels(FIB_RATIOS), reverse: false, showPrices: true, showLevels: true, extendLeft: false, extendRight: false,
        labelSide: 'Left', showBackground: true, showTrendLine: true };
}

/**
 * Default arc parameters.
 *
 * @returns {FibArcParams} The parameters.
 */
function arcParams(): FibArcParams {
    return { levels: levels([0.236, 0.382, 0.5, 0.618, 0.786, 1]), showLabels: true, showBackground: false, fullCircles: false };
}

/**
 * Default time parameters.
 *
 * @param {number[]} values - Level values.
 * @returns {FibTimeParams} The parameters.
 */
function timeParams(values: number[]): FibTimeParams {
    return { levels: levels(values).map((l: DrawingLevel): DrawingLevel => ({ ...l, visible: true })), showLabels: true };
}

/** Fibonacci tools. */
export const FIBONACCI_TOOLS: RegisteredTool[] = [
    register({ type: 'FibRetracement', group: 'GannFibonacci', label: 'Fib Retracement', icon: ICONS.fib, anchors: 2, mode: 'drag',
        createParams: fibParams, createStyle: levelsStyle, build: buildRetracement }),
    register({ type: 'FibExtension', group: 'GannFibonacci', label: 'Trend-Based Fib Extension', icon: ICONS.fib, anchors: 3,
        mode: 'click', createParams: (): FibLevelsParams => ({ ...fibParams(), levels: levels([0, 0.618, 1, 1.618, 2.618]) }),
        createStyle: levelsStyle, build: buildExtension }),
    register({ type: 'FibChannel', group: 'GannFibonacci', label: 'Fib Channel', icon: ICONS.channel, anchors: 3, mode: 'click',
        createParams: (): FibLevelsParams => ({ ...fibParams(), levels: levels([0, 0.382, 0.618, 1]), labelSide: 'Right' }),
        createStyle: levelsStyle, build: buildFibChannel }),
    register({ type: 'FibTimeZone', group: 'GannFibonacci', label: 'Fib Time Zone', icon: ICONS.vertical, anchors: 2, mode: 'drag',
        createParams: (): FibTimeParams => timeParams([0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89]), createStyle: levelsStyle,
        build: buildTime }),
    register({ type: 'FibSpeedFan', group: 'GannFibonacci', label: 'Fib Speed Resistance Fan', icon: ICONS.fan, anchors: 2,
        mode: 'drag', createParams: (): FibSpeedFanParams => ({ priceLevels: levels([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]),
            timeLevels: levels([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]), showGrid: true, showBackground: true, showLabels: true,
            reverse: false }), createStyle: levelsStyle, build: buildSpeedFan }),
    register({ type: 'FibTrendTime', group: 'GannFibonacci', label: 'Trend-Based Fib Time', icon: ICONS.vertical, anchors: 3,
        mode: 'click', createParams: (): FibTimeParams => timeParams([0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.618]),
        createStyle: levelsStyle, build: buildTime }),
    register({ type: 'FibCircles', group: 'GannFibonacci', label: 'Fib Circles', icon: ICONS.circle, anchors: 2, mode: 'drag',
        createParams: (): FibArcParams => ({ ...arcParams(), fullCircles: true }), createStyle: levelsStyle, build: buildArcs }),
    register({ type: 'FibSpiral', group: 'GannFibonacci', label: 'Fib Spiral', icon: ICONS.spiral, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'FibSpiral'>['params'] => ({ clockwise: true, turns: 4 }), createStyle: levelsStyle,
        build: buildSpiral }),
    register({ type: 'FibSpeedArcs', group: 'GannFibonacci', label: 'Fib Speed Resistance Arcs', icon: ICONS.arc, anchors: 2,
        mode: 'drag', createParams: arcParams, createStyle: levelsStyle, build: buildArcs }),
    register({ type: 'FibWedge', group: 'GannFibonacci', label: 'Fib Wedge', icon: ICONS.fan, anchors: 3, mode: 'click',
        createParams: arcParams, createStyle: levelsStyle, build: buildArcs })
];
