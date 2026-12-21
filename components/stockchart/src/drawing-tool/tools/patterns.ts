import type { DrawingOf, StockChartDrawingPoint, ElliottParams, HarmonicParams } from '../base/interfaces';
import type { ElliottDegree } from '../base/enum';
import { cycleStyle, patternStyle } from '../common/defaults';
import { ellipsePoints, extendSegment, midpoint, type PixelPoint, type Segment } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { anchor, area, ICONS, line, poly, pt, text } from './common';

/** A Fibonacci ratio between two legs of a pattern. */
export interface LegRatio {
    /** Index of the anchor where the ratio label is drawn from. */
    from: number;
    /** Index of the anchor the ratio line goes to. */
    to: number;
    value: number;
}

/**
 * Ratio of the vertical size of leg (c→d) to leg (a→b).
 *
 * @param {StockChartDrawingPoint[]} anchors - Anchors.
 * @param {number} a - Start of the reference leg.
 * @param {number} b - End of the reference leg.
 * @param {number} c - Start of the measured leg.
 * @param {number} d - End of the measured leg.
 * @returns {number} The ratio (0 for a zero reference leg).
 */
function legRatio(anchors: StockChartDrawingPoint[], a: number, b: number, c: number, d: number): number {
    const reference: number = Math.abs(anchor(anchors, b).y - anchor(anchors, a).y);
    return reference ? Math.abs(anchor(anchors, d).y - anchor(anchors, c).y) / reference : 0;
}

/**
 * Leg ratios of a harmonic pattern.
 *
 * @param {*} type - Pattern type.
 * @param {*} anchors - Anchors.
 * @returns {*} The ratios.
 */
export function harmonicRatios(type: DrawingOf<'XABCDPattern' | 'CypherPattern' | 'ABCDPattern' | 'ThreeDrives'>['type'],
                               anchors: StockChartDrawingPoint[]): LegRatio[] {
    switch (type) {
    case 'ABCDPattern':
        return [{ from: 0, to: 2, value: legRatio(anchors, 0, 1, 1, 2) }, { from: 1, to: 3, value: legRatio(anchors, 1, 2, 2, 3) }];
    case 'ThreeDrives':
        return [{ from: 1, to: 3, value: legRatio(anchors, 1, 2, 2, 3) }, { from: 3, to: 5, value: legRatio(anchors, 3, 4, 4, 5) },
            { from: 2, to: 4, value: legRatio(anchors, 0, 1, 1, 2) }];
    case 'CypherPattern':
        return [{ from: 0, to: 2, value: legRatio(anchors, 0, 1, 1, 2) }, { from: 1, to: 3, value: legRatio(anchors, 0, 1, 2, 3) },
            { from: 0, to: 4, value: legRatio(anchors, 0, 3, 3, 4) }];
    default:
        return [{ from: 0, to: 2, value: legRatio(anchors, 0, 1, 1, 2) }, { from: 1, to: 3, value: legRatio(anchors, 1, 2, 2, 3) },
            { from: 2, to: 4, value: legRatio(anchors, 2, 3, 3, 4) }, { from: 0, to: 4, value: legRatio(anchors, 0, 1, 1, 4) }];
    }
}

/**
 * Point labels drawn above highs and below lows.
 *
 * @param {*} ctx - Build context.
 * @param {*} labels - Label per anchor.
 * @param {*} style - Style.
 * @returns {*} The label primitives.
 */
function pointLabels(ctx: BuildContext, labels: string[], style: DrawingOf<'XABCDPattern'>['style']): Primitive[] {
    const out: Primitive[] = [];
    ctx.points.forEach((p: PixelPoint, i: number): void => {
        const label: string = labels.slice(i, i + 1)[0] ?? '';
        if (!label) {
            return;
        }
        const prev: PixelPoint = ctx.points[i - 1 < 0 ? i + 1 : i - 1] ?? p;
        const high: boolean = p.y <= prev.y;
        const at: PixelPoint = { x: p.x, y: p.y + (high ? -6 : 6) };
        out.push(text('pointLabel', at, label, style.text, 'middle', high ? 'bottom' : 'top', style.label));
    });
    return out;
}

/**
 * Builds harmonic pattern primitives.
 *
 * @param {DrawingOf<'XABCDPattern' | 'CypherPattern' | 'ABCDPattern' | 'ThreeDrives'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildHarmonic(d: DrawingOf<'XABCDPattern' | 'CypherPattern' | 'ABCDPattern' | 'ThreeDrives'>, ctx: BuildContext): Primitive[] {
    const p: HarmonicParams = d.params;
    const pts: PixelPoint[] = ctx.points;
    const out: Primitive[] = [];
    if (p.showBackground && d.type !== 'ABCDPattern' && d.type !== 'ThreeDrives') {
        if (pts.length >= 3) { out.push(area('background', pts.slice(0, 3), d.style.fill)); }
        if (pts.length >= 5) { out.push(area('background', pts.slice(2, 5), d.style.fill)); }
    }
    out.push(poly('line', pts, d.style.line));
    if (p.showRatios) {
        for (const ratio of harmonicRatios(d.type, d.anchors)) {
            if (ratio.to < pts.length && ratio.value) {
                const a: PixelPoint = pt(pts, ratio.from);
                const b: PixelPoint = pt(pts, ratio.to);
                out.push(line('ratioLine', a, b, { ...d.style.line, dash: 'Dashed', width: 1 }),
                         text('ratio', midpoint(a, b), ctx.formatter.number(ratio.value, 3), d.style.text, 'middle', 'middle', d.style.label));
            }
        }
    }
    const labels: string[] = d.type === 'ABCDPattern' ? ['A', 'B', 'C', 'D'] :
        d.type === 'ThreeDrives' ? ['', '1', 'A', '2', 'B', '3', ''] : ['X', 'A', 'B', 'C', 'D'];
    return out.concat(pointLabels(ctx, labels, d.style));
}

/**
 * Builds triangle pattern and head and shoulders primitives.
 *
 * @param {DrawingOf<'TrianglePattern' | 'HeadAndShoulders'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildChartPattern(d: DrawingOf<'TrianglePattern' | 'HeadAndShoulders'>, ctx: BuildContext): Primitive[] {
    const pts: PixelPoint[] = ctx.points;
    const out: Primitive[] = [];
    if (d.type === 'TrianglePattern') {
        const upper: Segment = extendSegment(pt(pts, 0), pt(pts, 2), ctx.plot, false, d.params.extendLines);
        const lower: Segment = extendSegment(pt(pts, 1), pt(pts, 3), ctx.plot, false, d.params.extendLines);
        if (d.params.showBackground && pts.length >= 4) {
            out.push(area('background', [pt(pts, 0), pt(pts, 2), pt(pts, 3), pt(pts, 1)], d.style.fill));
        }
        out.push(poly('line', pts, d.style.line), line('boundary', upper.from, upper.to, d.style.line),
                 line('boundary', lower.from, lower.to, d.style.line));
        return d.params.showLabels ? out.concat(pointLabels(ctx, ['A', 'B', 'C', 'D'], d.style)) : out;
    }
    if (d.params.showBackground && pts.length >= 7) {
        out.push(area('background', pts.slice(1, 6), d.style.fill));
    }
    out.push(poly('line', pts, d.style.line));
    if (pts.length >= 5) {
        const neck: Segment = extendSegment(pt(pts, 2), pt(pts, 4), ctx.plot, d.params.extendLines, d.params.extendLines);
        out.push(line('neckline', neck.from, neck.to, { ...d.style.line, dash: 'Dashed' }));
    }
    return d.params.showLabels ? out.concat(pointLabels(ctx, ['', 'Left Shoulder', '', 'Head', '', 'Right Shoulder', ''], d.style)) : out;
}

/**
 * Formats an Elliott wave label for a degree.
 *
 * @param {string} label - Base label.
 * @param {ElliottDegree} degree - Degree.
 * @returns {string} The label.
 */
export function elliottLabel(label: string, degree: ElliottDegree): string {
    const roman: string[] = ['0', 'i', 'ii', 'iii', 'iv', 'v'];
    switch (degree) {
    case 'Primary': return '[' + label + ']';
    case 'Intermediate': return '(' + label + ')';
    case 'Minute': return /^[0-5]$/.test(label) ? roman[Number(label)] as string : label.toLowerCase();
    default: return label;
    }
}

/**
 * Builds Elliott wave primitives.
 *
 * @param {DrawingOf<'ElliottImpulse' | 'ElliottTriangle' | 'ElliottTripleCombo' | 'ElliottCorrection' | 'ElliottDoubleCombo'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildElliott(d: DrawingOf<'ElliottImpulse' | 'ElliottTriangle' | 'ElliottTripleCombo' | 'ElliottCorrection' |
'ElliottDoubleCombo'>, ctx: BuildContext): Primitive[] {
    const p: ElliottParams = d.params;
    const base: string[] = d.type === 'ElliottImpulse' ? ['0', '1', '2', '3', '4', '5'] : d.type === 'ElliottTriangle' ?
        ['0', 'A', 'B', 'C', 'D', 'E'] : d.type === 'ElliottTripleCombo' ? ['0', 'W', 'X', 'Y', 'X', 'Z'] :
            d.type === 'ElliottCorrection' ? ['0', 'A', 'B', 'C'] : ['0', 'W', 'X', 'Y'];
    const out: Primitive[] = p.showLines ? [poly('line', ctx.points, d.style.line)] : [];
    if (!p.showLines) {
        ctx.points.forEach((point: PixelPoint): void => {
            out.push({ kind: 'ellipse', part: 'point', center: point, rx: 3, ry: 3, rotation: 0, stroke: null,
                fill: { color: d.style.line.color, opacity: 1 } });
        });
    }
    return p.showLabels ? out.concat(pointLabels(ctx, base.map((l: string, i: number): string => (i === 0 ? '' :
        elliottLabel(l, p.degree))), { ...d.style, label: { ...d.style.label, fill: { ...d.style.label.fill, opacity: 0 },
        border: { ...d.style.label.border, opacity: 0 } } })) : out;
}

/**
 * Builds cyclic lines, time cycles and sine line primitives.
 *
 * @param {DrawingOf<'CyclicLines' | 'TimeCycles' | 'SineLine'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildCycles(d: DrawingOf<'CyclicLines' | 'TimeCycles' | 'SineLine'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const period: number = b.x - a.x;
    const right: number = ctx.plot.x + ctx.plot.width;
    const left: number = ctx.plot.x;
    const out: Primitive[] = [];
    if (d.type === 'SineLine') {
        const points: PixelPoint[] = [];
        const mid: number = (a.y + b.y) / 2;
        const amp: number = (a.y - b.y) / 2;
        for (let x: number = left; x <= right; x += 2) {
            points.push({ x, y: period ? mid + amp * Math.cos(Math.PI * (x - a.x) / period) : a.y });
        }
        return [poly('line', points, d.style.line)];
    }
    const limit: number = Math.max(1, Math.min(d.params.maxCycles, 500));
    for (let k: number = 0; k <= limit && Math.abs(period) > 1; k++) {
        const x: number = a.x + period * k;
        if (x < left - Math.abs(period) || x > right + Math.abs(period)) {
            break;
        }
        if (d.type === 'CyclicLines') {
            out.push(line('level', { x, y: ctx.plot.y }, { x, y: ctx.plot.y + ctx.plot.height }, d.style.line));
        } else if (k < limit) {
            const r: number = period / 2;
            const arc: PixelPoint[] = ellipsePoints({ x: x + r, y: a.y }, Math.abs(r), Math.abs(r), 0, Math.PI, 24);
            out.push(poly('level', arc, d.style.line, d.style.fill.opacity > 0 ? d.style.fill : null));
        }
        if (d.params.showLabels) {
            out.push(text('levelLabel', { x: x + 3, y: ctx.plot.y + ctx.plot.height - 3 }, String(k), d.style.text));
        }
    }
    if (!out.length) {
        out.push(line('level', a, b, d.style.line));
    }
    return out;
}

/**
 * Default harmonic parameters.
 *
 * @returns {HarmonicParams} The parameters.
 */
function harmonicParams(): HarmonicParams {
    return { showRatios: true, showBackground: true };
}

/**
 * Default Elliott parameters.
 *
 * @returns {ElliottParams} The parameters.
 */
function elliottParams(): ElliottParams {
    return { degree: 'Intermediate', showLabels: true, showLines: true };
}

/**
 * Default cycle parameters.
 *
 * @returns {*} The parameters.
 */
function cycleParams(): DrawingOf<'CyclicLines'>['params'] {
    return { showLabels: false, maxCycles: 100 };
}

/** Pattern, wave and cycle tools. */
export const PATTERN_TOOLS: RegisteredTool[] = [
    register({ type: 'XABCDPattern', group: 'Patterns', label: 'XABCD Pattern', icon: ICONS.pattern, anchors: 5, mode: 'click',
        createParams: harmonicParams, createStyle: patternStyle, build: buildHarmonic }),
    register({ type: 'CypherPattern', group: 'Patterns', label: 'Cypher Pattern', icon: ICONS.pattern, anchors: 5, mode: 'click',
        createParams: harmonicParams, createStyle: patternStyle, build: buildHarmonic }),
    register({ type: 'ABCDPattern', group: 'Patterns', label: 'ABCD Pattern', icon: ICONS.pattern, anchors: 4, mode: 'click',
        createParams: harmonicParams, createStyle: patternStyle, build: buildHarmonic }),
    register({ type: 'TrianglePattern', group: 'Patterns', label: 'Triangle Pattern', icon: ICONS.triangle, anchors: 4, mode: 'click',
        createParams: (): DrawingOf<'TrianglePattern'>['params'] => ({ showBackground: true, extendLines: false, showLabels: true }),
        createStyle: patternStyle, build: buildChartPattern }),
    register({ type: 'ThreeDrives', group: 'Patterns', label: 'Three Drives Pattern', icon: ICONS.pattern, anchors: 7, mode: 'click',
        createParams: harmonicParams, createStyle: patternStyle, build: buildHarmonic }),
    register({ type: 'HeadAndShoulders', group: 'Patterns', label: 'Head and Shoulders', icon: ICONS.pattern, anchors: 7, mode: 'click',
        createParams: (): DrawingOf<'HeadAndShoulders'>['params'] => ({ showBackground: true, extendLines: true, showLabels: true }),
        createStyle: patternStyle, build: buildChartPattern }),
    register({ type: 'ElliottImpulse', group: 'Patterns', label: 'Elliott Impulse Wave (12345)', icon: ICONS.wave, anchors: 6,
        mode: 'click', createParams: elliottParams, createStyle: patternStyle, build: buildElliott }),
    register({ type: 'ElliottTriangle', group: 'Patterns', label: 'Elliott Triangle Wave (ABCDE)', icon: ICONS.wave, anchors: 6,
        mode: 'click', createParams: elliottParams, createStyle: patternStyle, build: buildElliott }),
    register({ type: 'ElliottTripleCombo', group: 'Patterns', label: 'Elliott Triple Combo Wave (WXYXZ)', icon: ICONS.wave,
        anchors: 6, mode: 'click', createParams: elliottParams, createStyle: patternStyle, build: buildElliott }),
    register({ type: 'ElliottCorrection', group: 'Patterns', label: 'Elliott Correction Wave (ABC)', icon: ICONS.wave, anchors: 4,
        mode: 'click', createParams: elliottParams, createStyle: patternStyle, build: buildElliott }),
    register({ type: 'ElliottDoubleCombo', group: 'Patterns', label: 'Elliott Double Combo Wave (WXY)', icon: ICONS.wave, anchors: 4,
        mode: 'click', createParams: elliottParams, createStyle: patternStyle, build: buildElliott }),
    register({ type: 'CyclicLines', group: 'Patterns', label: 'Cyclic Lines', icon: ICONS.vertical, anchors: 2, mode: 'drag',
        createParams: cycleParams, createStyle: cycleStyle, build: buildCycles }),
    register({ type: 'TimeCycles', group: 'Patterns', label: 'Time Cycles', icon: ICONS.cycle, anchors: 2, mode: 'drag',
        createParams: cycleParams, createStyle: cycleStyle, build: buildCycles }),
    register({ type: 'SineLine', group: 'Patterns', label: 'Sine Line', icon: ICONS.wave, anchors: 2, mode: 'drag',
        createParams: cycleParams, createStyle: cycleStyle, build: buildCycles })
];
