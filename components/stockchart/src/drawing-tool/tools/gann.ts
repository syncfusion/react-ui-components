import type {
    DrawingBar, DrawingLevel, DrawingOf, StockChartDrawingPoint, GannAngle, GannBoxParams, GannSquareParams, PitchforkParams
} from '../base/interfaces';
import { gannAngles, levels, levelsStyle } from '../common/defaults';
import { ellipsePoints, extendSegment, lerp, midpoint, type PixelPoint, type Segment } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { anchor, area, ICONS, line, pt, text } from './common';
import { visibleLevels } from './fibonacci';

/**
 * Builds Gann box primitives.
 *
 * @param {DrawingOf<'GannBox'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildGannBox(d: DrawingOf<'GannBox'>, ctx: BuildContext): Primitive[] {
    const p: GannBoxParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const out: Primitive[] = [];
    const prices: DrawingLevel[] = visibleLevels(p.priceLevels);
    prices.forEach((level: DrawingLevel, i: number): void => {
        const y: number = a.y + (b.y - a.y) * level.value;
        const next: DrawingLevel | undefined = prices[i + 1];
        if (p.showBackground && next) {
            const y2: number = a.y + (b.y - a.y) * next.value;
            out.push(area('band', [{ x: a.x, y }, { x: b.x, y }, { x: b.x, y: y2 }, { x: a.x, y: y2 }],
                          { color: next.color, opacity: d.style.fill.opacity }));
        }
        out.push(line('level', { x: a.x, y }, { x: b.x, y }, { ...d.style.level, color: level.color }));
        if (p.showLabels) {
            out.push(text('levelLabel', { x: Math.min(a.x, b.x) - 4, y }, String(level.value), { ...d.style.text, color: level.color },
                          'end', 'middle'));
        }
    });
    for (const level of visibleLevels(p.timeLevels)) {
        const x: number = a.x + (b.x - a.x) * level.value;
        out.push(line('level', { x, y: a.y }, { x, y: b.y }, { ...d.style.level, color: level.color }));
        if (p.showLabels) {
            out.push(text('levelLabel', { x, y: Math.max(a.y, b.y) + 3 }, String(level.value), { ...d.style.text, color: level.color },
                          'middle', 'top'));
        }
    }
    if (p.showAngles) {
        out.push(line('angle', a, b, d.style.trend), line('angle', { x: a.x, y: b.y }, { x: b.x, y: a.y }, d.style.trend));
    }
    return out;
}

/**
 * Median bar interval of bars.
 *
 * @param {DrawingBar[]} bars - Bars.
 * @returns {number} The interval (one day when unknown).
 */
export function barInterval(bars: DrawingBar[]): number {
    const gaps: number[] = [];
    for (let i: number = 1; i < bars.length; i++) {
        gaps.push((bars.slice(i, i + 1)[0] as DrawingBar).x - (bars[i - 1] as DrawingBar).x);
    }
    gaps.sort((x: number, y: number): number => x - y);
    return gaps[Math.floor(gaps.length / 2)] ?? 86400000;
}

/**
 * Builds Gann square primitives (fixed and free).
 *
 * @param {DrawingOf<'GannSquare' | 'GannSquareFixed'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildGannSquare(d: DrawingOf<'GannSquare' | 'GannSquareFixed'>, ctx: BuildContext): Primitive[] {
    const p: GannSquareParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    let b: PixelPoint = pt(ctx.points, 1);
    if (d.type === 'GannSquareFixed') {
        const origin: StockChartDrawingPoint = anchor(d.anchors, 0);
        b = { x: ctx.scale.toPixelX(origin.x + p.bars * barInterval(ctx.bars)), y: ctx.scale.toPixelY(origin.y + p.bars * p.pricePerBar) };
    }
    const rect: Segment = { from: a, to: b };
    const out: Primitive[] = [];
    if (p.showBackground) {
        out.push(area('background', [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], d.style.fill));
    }
    out.push(line('border', a, { x: b.x, y: a.y }, d.style.level), line('border', { x: b.x, y: a.y }, b, d.style.level),
             line('border', b, { x: a.x, y: b.y }, d.style.level), line('border', { x: a.x, y: b.y }, a, d.style.level));
    for (const level of visibleLevels(p.levels)) {
        const y: number = a.y + (b.y - a.y) * level.value;
        const x: number = a.x + (b.x - a.x) * level.value;
        const color: { color: string } = { color: level.color };
        out.push(line('level', { x: a.x, y }, { x: b.x, y }, { ...d.style.level, ...color, width: 0.5 }),
                 line('level', { x, y: a.y }, { x, y: b.y }, { ...d.style.level, ...color, width: 0.5 }));
        if (p.showFan) {
            out.push(line('fan', a, { x: b.x, y }, { ...d.style.level, ...color }),
                     line('fan', a, { x, y: b.y }, { ...d.style.level, ...color }));
        }
        if (p.showArcs && level.value > 0) {
            const rx: number = Math.abs(b.x - a.x) * level.value;
            const ry: number = Math.abs(b.y - a.y) * level.value;
            const sx: number = Math.sign(b.x - a.x) || 1;
            const sy: number = Math.sign(a.y - b.y) || 1;
            const quarter: PixelPoint[] = ellipsePoints({ x: 0, y: 0 }, rx, ry, 0, Math.PI / 2, 16)
                .map((q: PixelPoint): PixelPoint => ({ x: a.x + q.x * sx, y: a.y + q.y * sy }));
            out.push({ kind: 'poly', part: 'arc', points: quarter, closed: false, stroke: { ...d.style.level, ...color }, fill: null });
        }
    }
    out.push(line('trend', rect.from, rect.to, d.style.trend));
    return out;
}

/**
 * Builds Gann fan primitives.
 *
 * @param {DrawingOf<'GannFan'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildGannFan(d: DrawingOf<'GannFan'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const dx: number = b.x - a.x;
    const dy: number = b.y - a.y;
    const angles: GannAngle[] = d.params.angles.filter((g: GannAngle): boolean => g.visible && g.time > 0 && g.price > 0);
    const ends: PixelPoint[] = angles.map((g: GannAngle): PixelPoint => ({ x: a.x + dx, y: a.y + dy * g.price / g.time }));
    const out: Primitive[] = [];
    angles.forEach((g: GannAngle, i: number): void => {
        const end: PixelPoint = ends.slice(i, i + 1)[0] as PixelPoint;
        const next: PixelPoint | undefined = ends[i + 1];
        const seg: Segment = extendSegment(a, end, ctx.plot, false, true);
        if (d.params.showBackground && next) {
            out.push(area('band', [a, end, next], { color: g.color, opacity: d.style.fill.opacity }));
        }
        out.push(line('level', seg.from, seg.to, { ...d.style.level, color: g.color }));
        if (d.params.showLabels) {
            out.push(text('levelLabel', end, g.price + '/' + g.time, { ...d.style.text, color: g.color }, 'start', 'middle'));
        }
    });
    return out;
}

/** Pitchfork geometry: pivot of the median line, the two handle points and the median direction. */
export interface PitchforkGeometry {
    pivot: PixelPoint;
    b: PixelPoint;
    c: PixelPoint;
    median: PixelPoint;
}

/**
 * Pitchfork geometry of a variant.
 *
 * @param {*} type - Variant.
 * @param {*} points - Anchors in pixels.
 * @returns {*} The geometry.
 */
export function pitchforkGeometry(type: DrawingOf<'Pitchfork' | 'SchiffPitchfork' | 'ModifiedSchiffPitchfork' | 'InsidePitchfork' |
'Pitchfan'>['type'], points: PixelPoint[]): PitchforkGeometry {
    const a: PixelPoint = pt(points, 0);
    const b: PixelPoint = pt(points, 1);
    const c: PixelPoint = pt(points, 2);
    const median: PixelPoint = midpoint(b, c);
    let pivot: PixelPoint = a;
    if (type === 'SchiffPitchfork') {
        pivot = { x: a.x, y: (a.y + b.y) / 2 };
    } else if (type === 'ModifiedSchiffPitchfork') {
        pivot = midpoint(a, b);
    } else if (type === 'InsidePitchfork') {
        pivot = midpoint(a, median);
    }
    return { pivot, b, c, median };
}

/**
 * Builds pitchfork primitives (Andrews, Schiff, modified Schiff and inside variants).
 *
 * @param {DrawingOf<'Pitchfork' | 'SchiffPitchfork' | 'ModifiedSchiffPitchfork' | 'InsidePitchfork'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildPitchfork(d: DrawingOf<'Pitchfork' | 'SchiffPitchfork' | 'ModifiedSchiffPitchfork' | 'InsidePitchfork'>,
                        ctx: BuildContext): Primitive[] {
    const g: PitchforkGeometry = pitchforkGeometry(d.type, ctx.points);
    const dir: PixelPoint = { x: g.median.x - g.pivot.x, y: g.median.y - g.pivot.y };
    const half: PixelPoint = { x: g.b.x - g.median.x, y: g.b.y - g.median.y };
    const out: Primitive[] = [line('handle', pt(ctx.points, 0), g.median, d.style.trend), line('handle', g.b, g.c, d.style.trend)];
    const fork: (ratio: number) => Segment = (ratio: number): Segment => {
        const start: PixelPoint = { x: g.median.x + half.x * ratio, y: g.median.y + half.y * ratio };
        return extendSegment(start, { x: start.x + dir.x, y: start.y + dir.y }, ctx.plot, false, d.params.extendLines);
    };
    const list: DrawingLevel[] = visibleLevels(d.params.levels);
    const sides: { level: DrawingLevel; ratio: number }[] = [...list.map((level: DrawingLevel): { level: DrawingLevel; ratio: number } =>
        ({ level, ratio: -level.value })).reverse(), ...list.map((level: DrawingLevel): { level: DrawingLevel; ratio: number } =>
        ({ level, ratio: level.value }))];
    const median: Segment = extendSegment(g.pivot, g.median, ctx.plot, false, d.params.extendLines);
    out.push(line('median', median.from, median.to, d.style.level));
    sides.forEach((side: { level: DrawingLevel; ratio: number }, i: number): void => {
        const seg: Segment = fork(side.ratio);
        const next: { level: DrawingLevel; ratio: number } | undefined = sides[i + 1];
        if (d.params.showBackground && next) {
            const other: Segment = fork(next.ratio);
            out.push(area('band', [seg.from, seg.to, other.to, other.from], { color: side.level.color, opacity: d.style.fill.opacity }));
        }
        if (side.ratio !== 0) {
            out.push(line('level', seg.from, seg.to, { ...d.style.level, color: side.level.color }));
        }
    });
    return out;
}

/**
 * Builds pitchfan primitives: rays from the pivot through level points between the handle anchors.
 *
 * @param {DrawingOf<'Pitchfan'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildPitchfan(d: DrawingOf<'Pitchfan'>, ctx: BuildContext): Primitive[] {
    const g: PitchforkGeometry = pitchforkGeometry(d.type, ctx.points);
    const out: Primitive[] = [line('handle', g.b, g.c, d.style.trend)];
    const median: Segment = extendSegment(g.pivot, g.median, ctx.plot, false, d.params.extendLines);
    out.push(line('median', median.from, median.to, d.style.level));
    for (const level of visibleLevels(d.params.levels)) {
        for (const target of [lerp(g.median, g.b, level.value), lerp(g.median, g.c, level.value)]) {
            const seg: Segment = extendSegment(g.pivot, target, ctx.plot, false, d.params.extendLines);
            out.push(line('level', seg.from, seg.to, { ...d.style.level, color: level.color }));
        }
    }
    return out;
}

/**
 * Default pitchfork parameters.
 *
 * @returns {PitchforkParams} The parameters.
 */
function pitchforkParams(): PitchforkParams {
    return { levels: levels([0.25, 0.382, 0.5, 0.618, 0.75, 1, 1.5, 1.75, 2]).map((l: DrawingLevel): DrawingLevel =>
        ({ ...l, visible: l.value === 0.5 || l.value === 1 })), showBackground: true, extendLines: true };
}

/**
 * Default Gann square parameters.
 *
 * @returns {GannSquareParams} The parameters.
 */
function gannSquareParams(): GannSquareParams {
    return { levels: levels([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]), showArcs: true, showFan: true, showBackground: true, bars: 20,
        pricePerBar: 1 };
}

/**
 * Completes a fixed Gann square: the second anchor is derived from the parameters.
 *
 * @param {StockChartDrawingPoint[]} anchors - Placed anchors.
 * @returns {StockChartDrawingPoint[]} The anchors.
 */
function completeFixedSquare(anchors: StockChartDrawingPoint[]): StockChartDrawingPoint[] {
    return anchors.slice(0, 1);
}

/** Gann and pitchfork tools. */
export const GANN_TOOLS: RegisteredTool[] = [
    register({ type: 'Pitchfork', group: 'GannFibonacci', label: 'Pitchfork', icon: ICONS.pitchfork, anchors: 3, mode: 'click',
        createParams: pitchforkParams, createStyle: levelsStyle, build: buildPitchfork }),
    register({ type: 'SchiffPitchfork', group: 'GannFibonacci', label: 'Schiff Pitchfork', icon: ICONS.pitchfork, anchors: 3,
        mode: 'click', createParams: pitchforkParams, createStyle: levelsStyle, build: buildPitchfork }),
    register({ type: 'ModifiedSchiffPitchfork', group: 'GannFibonacci', label: 'Modified Schiff Pitchfork', icon: ICONS.pitchfork,
        anchors: 3, mode: 'click', createParams: pitchforkParams, createStyle: levelsStyle, build: buildPitchfork }),
    register({ type: 'InsidePitchfork', group: 'GannFibonacci', label: 'Inside Pitchfork', icon: ICONS.pitchfork, anchors: 3,
        mode: 'click', createParams: pitchforkParams, createStyle: levelsStyle, build: buildPitchfork }),
    register({ type: 'GannBox', group: 'GannFibonacci', label: 'Gann Box', icon: ICONS.gann, anchors: 2, mode: 'drag',
        createParams: (): GannBoxParams => ({ priceLevels: levels([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]),
            timeLevels: levels([0, 0.25, 0.382, 0.5, 0.618, 0.75, 1]), showAngles: true, showBackground: true, showLabels: true }),
        createStyle: levelsStyle, build: buildGannBox }),
    register({ type: 'GannSquare', group: 'GannFibonacci', label: 'Gann Square', icon: ICONS.gann, anchors: 2, mode: 'drag',
        createParams: gannSquareParams, createStyle: levelsStyle, build: buildGannSquare }),
    register({ type: 'GannSquareFixed', group: 'GannFibonacci', label: 'Gann Square Fixed', icon: ICONS.gann, anchors: 1,
        mode: 'click', createParams: gannSquareParams, createStyle: levelsStyle, build: buildGannSquare, complete: completeFixedSquare }),
    register({ type: 'GannFan', group: 'GannFibonacci', label: 'Gann Fan', icon: ICONS.fan, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'GannFan'>['params'] => ({ angles: gannAngles(), showLabels: true, showBackground: true }),
        createStyle: levelsStyle, build: buildGannFan }),
    register({ type: 'Pitchfan', group: 'GannFibonacci', label: 'Pitchfan', icon: ICONS.fan, anchors: 3, mode: 'click',
        createParams: pitchforkParams, createStyle: levelsStyle, build: buildPitchfan })
];
