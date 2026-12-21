import type {
    BarsPatternParams, BarsStyle, DrawingBar, DrawingOf, StockChartDrawingPoint, VolumeProfileParams
} from '../base/interfaces';
import { barsStyle, levels, levelsStyle, volumeProfileStyle } from '../common/defaults';
import type { PixelPoint } from '../common/geometry';
import type { Primitive } from '../common/primitives';
import { register, type BuildContext, type RegisteredTool } from '../common/tool';
import { anchor, area, barsInRange, ICONS, line, poly, pt, text } from './common';
import { extensionPrices, type LevelValue } from './fibonacci';
import { barInterval } from './gann';

/** A row of a volume profile. */
export interface ProfileRow {
    low: number;
    high: number;
    up: number;
    down: number;
}

/** Volume profile of a range. */
export interface VolumeProfile {
    rows: ProfileRow[];
    /** Index of the point of control (row with the largest volume). */
    poc: number;
    /** Inclusive index range of the value area. */
    valueArea: [number, number];
    total: number;
}

/**
 * Computes the volume profile of the bars in a time range; each bar's volume is spread over the rows its range covers.
 *
 * @param {DrawingBar[]} bars - Bars.
 * @param {number} x1 - Range start.
 * @param {number} x2 - Range end.
 * @param {number} rowCount - Number of price rows.
 * @param {number} valueAreaPercent - Share of the volume in the value area (0..100).
 * @returns {VolumeProfile | null} The profile, or `null` without bars.
 */
export function volumeProfile(bars: DrawingBar[], x1: number, x2: number, rowCount: number,
                              valueAreaPercent: number): VolumeProfile | null {
    const range: DrawingBar[] = barsInRange(bars, x1, x2);
    if (!range.length) {
        return null;
    }
    const count: number = Math.max(1, Math.min(Math.round(rowCount), 500));
    const low: number = Math.min(...range.map((b: DrawingBar): number => b.low));
    const high: number = Math.max(...range.map((b: DrawingBar): number => b.high));
    const step: number = (high - low) / count || 1;
    const rows: ProfileRow[] = Array.from({ length: count }, (_: unknown, i: number): ProfileRow =>
        ({ low: low + step * i, high: low + step * (i + 1), up: 0, down: 0 }));
    for (const bar of range) {
        const span: number = bar.high - bar.low;
        // A bar without range puts its whole volume into the row of its price.
        const flatRow: number = Math.min(Math.floor((bar.low - low) / step), count - 1);
        rows.forEach((row: ProfileRow, i: number): void => {
            const share: number = span > 0 ? bar.volume * Math.max(0, Math.min(bar.high, row.high) - Math.max(bar.low, row.low)) / span :
                i === flatRow ? bar.volume : 0;
            if (bar.close >= bar.open) { row.up += share; } else { row.down += share; }
        });
    }
    const totals: number[] = rows.map((r: ProfileRow): number => r.up + r.down);
    const total: number = totals.reduce((s: number, v: number): number => s + v, 0);
    const poc: number = totals.indexOf(Math.max(...totals));
    let lo: number = poc;
    let hi: number = poc;
    let inside: number = totals.slice(poc, poc + 1)[0] ?? 0;
    while (inside < total * valueAreaPercent / 100 && (lo > 0 || hi < count - 1)) {
        const below: number = lo > 0 ? totals[lo - 1] ?? 0 : -1;
        const above: number = hi < count - 1 ? totals[hi + 1] ?? 0 : -1;
        if (above >= below) { hi++; inside += above; } else { lo--; inside += below; }
    }
    return { rows, poc, valueArea: [lo, hi], total };
}

/**
 * Builds fixed range volume profile primitives.
 *
 * @param {DrawingOf<'FixedRangeVolumeProfile'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildProfile(d: DrawingOf<'FixedRangeVolumeProfile'>, ctx: BuildContext): Primitive[] {
    const p: VolumeProfileParams = d.params;
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const left: number = Math.min(a.x, b.x);
    const right: number = Math.max(a.x, b.x);
    const out: Primitive[] = [line('boundary', { x: left, y: ctx.plot.y }, { x: left, y: ctx.plot.y + ctx.plot.height }, d.style.boundary),
        line('boundary', { x: right, y: ctx.plot.y }, { x: right, y: ctx.plot.y + ctx.plot.height }, d.style.boundary)];
    const profile: VolumeProfile | null = volumeProfile(ctx.bars, anchor(d.anchors, 0).x, anchor(d.anchors, 1).x, p.rows,
                                                        p.valueAreaPercent);
    if (!profile) {
        return out;
    }
    const max: number = Math.max(...profile.rows.map((r: ProfileRow): number => r.up + r.down), 1e-12);
    const width: number = (right - left) * Math.min(Math.max(p.widthPercent, 1), 100) / 100;
    const origin: number = p.placement === 'Left' ? left : right;
    const dir: number = p.placement === 'Left' ? 1 : -1;
    profile.rows.forEach((row: ProfileRow, i: number): void => {
        const y1: number = ctx.scale.toPixelY(row.high);
        const y2: number = ctx.scale.toPixelY(row.low);
        const inArea: boolean = i >= profile.valueArea[0] && i <= profile.valueArea[1];
        const upWidth: number = width * row.up / max;
        const downWidth: number = width * row.down / max;
        if (p.showValueArea && inArea) {
            const band: PixelPoint[] = [{ x: left, y: y1 }, { x: right, y: y1 }, { x: right, y: y2 }, { x: left, y: y2 }];
            out.push(area('valueArea', band, d.style.valueArea));
        }
        const bar: (from: number, size: number, part: string) => Primitive = (from: number, size: number, part: string): Primitive =>
            area(part, [{ x: from, y: y1 + 0.5 }, { x: from + size * dir, y: y1 + 0.5 }, { x: from + size * dir, y: y2 - 0.5 },
                { x: from, y: y2 - 0.5 }], part === 'up' ? d.style.up : d.style.down);
        out.push(bar(origin, upWidth, 'up'), bar(origin + upWidth * dir, downWidth, 'down'));
    });
    if (p.showPoc) {
        const row: ProfileRow = profile.rows[profile.poc] as ProfileRow;
        const y: number = ctx.scale.toPixelY((row.low + row.high) / 2);
        out.push(line('poc', { x: left, y }, { x: right, y }, d.style.poc),
                 text('pocLabel', { x: right + 3, y }, 'POC ' + ctx.formatter.price((row.low + row.high) / 2), d.style.text, 'start', 'middle'));
    }
    return out;
}

/**
 * Candle primitives of bars mapped to pixels.
 *
 * @param {*} bars - Bars in pixels.
 * @param {*} width - Body width.
 * @param {*} style - Style.
 * @param {*} mode - Rendering mode.
 * @returns {*} The primitives.
 */
function candles(bars: DrawingBar[], width: number, style: BarsStyle, mode: BarsPatternParams['mode']): Primitive[] {
    if (mode === 'Line') {
        return [poly('line', bars.map((b: DrawingBar): PixelPoint => ({ x: b.x, y: b.close })), { ...style.wick, opacity: 1 })];
    }
    const out: Primitive[] = [];
    for (const b of bars) {
        const up: boolean = b.close <= b.open;
        out.push(line('wick', { x: b.x, y: b.high }, { x: b.x, y: b.low }, style.wick));
        if (mode === 'OpenClose') {
            const half: number = Math.max(width / 2, 1);
            const top: number = Math.min(b.open, b.close);
            const bottom: number = Math.max(b.open, b.close, top + 1);
            out.push(area(up ? 'up' : 'down', [{ x: b.x - half, y: top }, { x: b.x + half, y: top }, { x: b.x + half, y: bottom },
                { x: b.x - half, y: bottom }], up ? style.up : style.down));
        }
    }
    return out;
}

/**
 * Builds bars pattern primitives: the source bars copied to the placement anchor.
 *
 * @param {DrawingOf<'BarsPattern'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildBarsPattern(d: DrawingOf<'BarsPattern'>, ctx: BuildContext): Primitive[] {
    const s0: StockChartDrawingPoint = anchor(d.anchors, 0);
    const s1: StockChartDrawingPoint = anchor(d.anchors, 1);
    const origin: StockChartDrawingPoint = anchor(d.anchors, 2);
    const source: DrawingBar[] = barsInRange(ctx.bars, s0.x, s1.x);
    const first: DrawingBar | undefined = source[0];
    if (!first) {
        return [line('source', pt(ctx.points, 0), pt(ctx.points, 1), { ...d.style.wick, dash: 'Dashed' })];
    }
    const lo: number = Math.min(s0.x, s1.x);
    const hi: number = Math.max(s0.x, s1.x);
    const sign: number = d.params.flipped ? -1 : 1;
    const mapped: DrawingBar[] = source.map((b: DrawingBar): DrawingBar => {
        const t: number = d.params.mirrored ? hi - (b.x - lo) : b.x;
        const y: (v: number) => number = (v: number): number => ctx.scale.toPixelY(origin.y + (v - first.close) * sign);
        return { x: ctx.scale.toPixelX(origin.x + (t - lo)), open: y(b.open), high: y(b.high), low: y(b.low), close: y(b.close),
            volume: b.volume };
    });
    const spacing: number = mapped.length > 1 ? Math.abs((mapped[mapped.length - 1] as DrawingBar).x - (mapped[0] as DrawingBar).x) /
        (mapped.length - 1) : 6;
    return candles(mapped, spacing * 0.6, d.style, d.params.mode);
}

/**
 * Deterministic pseudo random generator seeded from a string.
 *
 * @param {*} seed - Seed.
 * @returns {*} Generator of values in [0, 1).
 */
export function seededRandom(seed: string): () => number {
    let h: number = 2166136261;
    for (const ch of seed) {
        h = Math.imul(h ^ (ch.codePointAt(0) as number), 16777619);
    }
    return (): number => {
        h = Math.imul(h ^ h >>> 15, 2246822507);
        h = Math.imul(h ^ h >>> 13, 3266489909);
        h ^= h >>> 16;
        return (h >>> 0) / 4294967296;
    };
}

/**
 * Synthetic bars of a ghost feed from the first to the second anchor.
 *
 * @param {DrawingOf<'GhostFeed'>} d - Drawing.
 * @param {number} interval - Bar interval.
 * @returns {DrawingBar[]} The synthetic bars in data units.
 */
export function ghostBars(d: DrawingOf<'GhostFeed'>, interval: number): DrawingBar[] {
    const a: StockChartDrawingPoint = anchor(d.anchors, 0);
    const b: StockChartDrawingPoint = anchor(d.anchors, 1);
    const count: number = Math.max(1, Math.min(Math.round(Math.abs(b.x - a.x) / Math.max(interval, 1)) || d.params.barsPerSegment, 500));
    const random: () => number = seededRandom(d.id);
    const range: number = Math.abs(b.y - a.y) || Math.abs(a.y) * 0.01 || 1;
    const out: DrawingBar[] = [];
    let open: number = a.y;
    for (let i: number = 1; i <= count; i++) {
        const trend: number = a.y + (b.y - a.y) * i / count;
        const close: number = trend + (random() - 0.5) * range * d.params.volatility * 0.5;
        const wick: number = range * d.params.volatility * 0.15 * random();
        out.push({ x: a.x + (b.x - a.x) * i / count, open, high: Math.max(open, close) + wick, low: Math.min(open, close) - wick, close,
            volume: 0 });
        open = close;
    }
    return out;
}

/**
 * Builds ghost feed primitives.
 *
 * @param {DrawingOf<'GhostFeed'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildGhost(d: DrawingOf<'GhostFeed'>, ctx: BuildContext): Primitive[] {
    const bars: DrawingBar[] = ghostBars(d, barInterval(ctx.bars)).map((b: DrawingBar): DrawingBar => ({
        x: ctx.scale.toPixelX(b.x), open: ctx.scale.toPixelY(b.open), high: ctx.scale.toPixelY(b.high), low: ctx.scale.toPixelY(b.low),
        close: ctx.scale.toPixelY(b.close), volume: 0
    }));
    const spacing: number = bars.length > 1 ? Math.abs((bars[1] as DrawingBar).x - (bars[0] as DrawingBar).x) : 6;
    return [line('guide', pt(ctx.points, 0), pt(ctx.points, 1), { ...d.style.wick, dash: 'Dotted' }),
        ...candles(bars, spacing * 0.6, d.style, 'OpenClose')];
}

/**
 * Builds projection primitives: the A→B move projected from C at the configured levels.
 *
 * @param {DrawingOf<'Projection'>} d - Drawing.
 * @param {BuildContext} ctx - Build context.
 * @returns {Primitive[]} The primitives.
 */
function buildProjection(d: DrawingOf<'Projection'>, ctx: BuildContext): Primitive[] {
    const a: PixelPoint = pt(ctx.points, 0);
    const b: PixelPoint = pt(ctx.points, 1);
    const c: PixelPoint = pt(ctx.points, 2);
    const out: Primitive[] = [poly('trend', ctx.points.slice(0, 3), d.style.trend)];
    if (ctx.points.length < 3) {
        return out;
    }
    out.push(area('background', [a, b, c], d.style.fill));
    const x: number = c.x + (b.x - a.x);
    const values: LevelValue[] = extensionPrices(anchor(d.anchors, 0), anchor(d.anchors, 1), anchor(d.anchors, 2), d.params.levels, false);
    for (const v of values) {
        const y: number = ctx.scale.toPixelY(v.price);
        out.push(line('level', c, { x, y }, { ...d.style.level, color: v.level.color, dash: 'Dashed' }),
                 line('level', { x: Math.min(c.x, x), y }, { x: Math.max(c.x, x), y }, { ...d.style.level, color: v.level.color }));
        if (d.params.showLabels) {
            out.push(text('levelLabel', { x: Math.max(c.x, x) + 4, y }, v.level.value + ' (' + ctx.formatter.price(v.price) + ')',
                          { ...d.style.text, color: v.level.color }, 'start', 'middle'));
        }
    }
    return out;
}

/** Glyphs offered for icons. */
export const ICON_GLYPHS: string[] = ['★', '♥', '⚑', '✔', '✖', '⚠', '☀', '☁', '⚡', '♦', '●', '▲', '▼', '◆', '✚', '☎'];
/** Glyphs offered for stickers. */
export const STICKER_GLYPHS: string[] = ['🚀', '🐂', '🐻', '💰', '📈', '📉', '🎯', '🔥', '💎', '🌙', '⏰', '🏁'];
/** Glyphs offered for emojis. */
export const EMOJI_GLYPHS: string[] = ['😀', '😂', '😍', '🤔', '😱', '😎', '😭', '😡', '👍', '👎', '👀', '🙏'];

/**
 * Completes a bars pattern: the copy starts at the source position.
 *
 * @param {StockChartDrawingPoint[]} anchors - Source start and end.
 * @returns {StockChartDrawingPoint[]} Source start, source end and placement anchors.
 */
function completeBars(anchors: StockChartDrawingPoint[]): StockChartDrawingPoint[] {
    return anchors.length >= 3 ? anchors.slice(0, 3) : [anchor(anchors, 0), anchor(anchors, 1), anchor(anchors, 1)];
}

/** Bar-based measurement tools. */
export const BAR_TOOLS: RegisteredTool[] = [
    register({ type: 'BarsPattern', group: 'Measurement', label: 'Bars Pattern', icon: ICONS.bars, anchors: 3, clicks: 2, mode: 'drag',
        createParams: (): BarsPatternParams => ({ mode: 'OpenClose', mirrored: false, flipped: false }), createStyle: barsStyle,
        build: buildBarsPattern, complete: completeBars,
        dragAnchors: (part: string): number[] | null => (part === 'source' ? null : [2]) }),
    register({ type: 'GhostFeed', group: 'Measurement', label: 'Ghost Feed', icon: ICONS.bars, anchors: 2, mode: 'drag',
        createParams: (): DrawingOf<'GhostFeed'>['params'] => ({ barsPerSegment: 10, volatility: 1 }), createStyle: barsStyle,
        build: buildGhost }),
    register({ type: 'Projection', group: 'Measurement', label: 'Projection', icon: ICONS.fan, anchors: 3, mode: 'click',
        createParams: (): DrawingOf<'Projection'>['params'] => ({ levels: levels([0.618, 1, 1.618]), showLabels: true }),
        createStyle: levelsStyle, build: buildProjection }),
    register({ type: 'FixedRangeVolumeProfile', group: 'Measurement', label: 'Fixed Range Volume Profile', icon: ICONS.profile,
        anchors: 2, mode: 'drag', createParams: (): VolumeProfileParams => ({ rows: 24, valueAreaPercent: 70, showPoc: true,
            showValueArea: true, placement: 'Left', widthPercent: 30 }), createStyle: volumeProfileStyle, build: buildProfile })
];
