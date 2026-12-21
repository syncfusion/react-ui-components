import type { DrawingTextAlign, DrawingTextPosition } from '../base/enum';
import type {
    DrawingBar, DrawingBox, DrawingFill, DrawingFont, DrawingFormatter, StockChartDrawingPoint, DrawingPriceFormat, DrawingStroke
} from '../base/interfaces';
import type { PixelPoint } from '../common/geometry';
import type { EllipsePrimitive, LinePrimitive, PolyPrimitive, TextPrimitive } from '../common/primitives';
import type { BuildContext } from '../common/tool';

/** Icons of the palette (24×24 paths). */
export const ICONS: {
    line: string; ray: string; horizontal: string; vertical: string; cross: string; channel: string; fib: string; pitchfork: string;
    gann: string; fan: string; arc: string; spiral: string; rect: string; circle: string; triangle: string; poly: string; curve: string;
    brush: string; text: string; note: string; callout: string; price: string; arrow: string; flag: string; pattern: string; wave: string;
    cycle: string; long: string; short: string; range: string; bars: string; profile: string; marker: string;
} = {
    line: 'M4 20L20 4', ray: 'M4 20L20 4M4 20m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0', horizontal: 'M2 12H22', vertical: 'M12 2V22',
    cross: 'M2 12H22M12 2V22', channel: 'M3 17L17 3M7 21L21 7',
    fib: 'M3 4H21M3 9H21M3 13H21M3 20H21', pitchfork: 'M3 12L21 5M3 12L21 19M3 12L21 12',
    gann: 'M3 21H21V3H3ZM3 21L21 3', fan: 'M3 21L21 3M3 21L21 10M3 21L21 16M3 21L10 3', arc: 'M3 21A18 18 0 0 1 21 3',
    spiral: 'M12 12a2 2 0 0 1 2 2a4 4 0 0 1-4 4a6 6 0 0 1-6-6a8 8 0 0 1 8-8', rect: 'M4 6H20V18H4Z', circle: 'M12 3a9 9 0 1 0 0.01 0Z',
    triangle: 'M12 3L21 20H3Z', poly: 'M3 18L9 6L15 14L21 4', curve: 'M3 19Q12 -2 21 19', brush: 'M3 17C6 9 9 21 12 13S18 5 21 9',
    text: 'M5 5H19M12 5V20', note: 'M4 4H20V16H10L6 20V16H4Z', callout: 'M4 4H20V14H12L6 20L8 14H4Z', price: 'M3 12L8 6H21V18H8Z',
    arrow: 'M12 3L20 12H15V21H9V12H4Z', flag: 'M5 21V3H19L15 8L19 13H5', pattern: 'M3 18L8 6L13 15L17 8L21 17',
    wave: 'M2 18L6 8L9 13L14 4L17 10L22 2', cycle: 'M2 20A5 5 0 0 1 12 20A5 5 0 0 1 22 20', long: 'M3 4H21V12H3ZM3 12H21V20H3Z',
    short: 'M3 4H21V12H3ZM3 12H21V20H3ZM12 4V20', range: 'M4 4V20M20 4V20M4 12H20', bars: 'M6 4V20M12 7V17M18 3V15',
    profile: 'M3 4H10M3 8H16M3 12H21M3 16H13M3 20H7', marker: 'M12 3L14.5 9H21L16 13L18 20L12 16L6 20L8 13L3 9H9.5Z'
};

/** Members shown by measurement labels. */
export interface StatsVisibility {
    price: boolean;
    percent: boolean;
    bars: boolean;
    date: boolean;
    angle: boolean;
}

/** Measurements between two anchors. */
export interface SpanStats {
    priceChange: number;
    percentChange: number;
    bars: number;
    duration: number;
    angle: number;
}

/**
 * Creates a line primitive.
 *
 * @param {string} part - Part name.
 * @param {PixelPoint} from - Start.
 * @param {PixelPoint} to - End.
 * @param {DrawingStroke} stroke - Stroke.
 * @returns {LinePrimitive} The primitive.
 */
export function line(part: string, from: PixelPoint, to: PixelPoint, stroke: DrawingStroke): LinePrimitive {
    return { kind: 'line', part, from, to, stroke };
}

/**
 * Creates a polyline / polygon primitive.
 *
 * @param {string} part - Part name.
 * @param {PixelPoint[]} points - Points.
 * @param {DrawingStroke | null} stroke - Stroke.
 * @param {DrawingFill | null} [fill] - Fill (closes the shape).
 * @returns {PolyPrimitive} The primitive.
 */
export function poly(part: string, points: PixelPoint[], stroke: DrawingStroke | null, fill: DrawingFill | null = null): PolyPrimitive {
    return { kind: 'poly', part, points, closed: !!fill, stroke, fill };
}

/**
 * Creates a filled polygon without outline that is not hit-tested on its edges only.
 *
 * @param {string} part - Part name.
 * @param {PixelPoint[]} points - Points.
 * @param {DrawingFill} fill - Fill.
 * @returns {PolyPrimitive} The primitive.
 */
export function area(part: string, points: PixelPoint[], fill: DrawingFill): PolyPrimitive {
    return { kind: 'poly', part, points, closed: true, stroke: null, fill };
}

/**
 * Creates an ellipse primitive.
 *
 * @param {string} part - Part name.
 * @param {PixelPoint} center - Center.
 * @param {number} rx - Horizontal radius.
 * @param {number} ry - Vertical radius.
 * @param {DrawingStroke | null} stroke - Stroke.
 * @param {DrawingFill | null} fill - Fill.
 * @param {number} [rotation] - Rotation in degrees.
 * @returns {EllipsePrimitive} The primitive.
 */
export function ellipse(part: string, center: PixelPoint, rx: number, ry: number, stroke: DrawingStroke | null, fill: DrawingFill | null,
                        rotation: number = 0): EllipsePrimitive {
    return { kind: 'ellipse', part, center, rx: Math.abs(rx), ry: Math.abs(ry), rotation, stroke, fill };
}

/**
 * Creates a text primitive.
 *
 * @param {*} part - Part name.
 * @param {*} at - Anchor position.
 * @param {*} value - Text.
 * @param {*} font - Font.
 * @param {*} [align] - Horizontal alignment relative to `at`.
 * @param {*} [baseline] - Vertical alignment relative to `at`.
 * @param {*} [box] - Background box.
 * @returns {*} The primitive.
 */
export function text(part: string, at: PixelPoint, value: string, font: DrawingFont, align: TextPrimitive['align'] = 'start',
                     baseline: TextPrimitive['baseline'] = 'bottom', box: DrawingBox | null = null): TextPrimitive {
    return { kind: 'text', part, at, text: value, font, align, baseline, box, rotation: 0, wrapWidth: 0 };
}

/**
 * Point at index or the last point (tools render while being created with fewer anchors).
 *
 * @param {PixelPoint[]} points - Points.
 * @param {number} index - Index.
 * @returns {PixelPoint} The point.
 */
export function pt(points: PixelPoint[], index: number): PixelPoint {
    return points[Math.min(index, points.length - 1)] ?? { x: 0, y: 0 };
}

/**
 * Anchor at index or the last anchor.
 *
 * @param {StockChartDrawingPoint[]} anchors - Anchors.
 * @param {number} index - Index.
 * @returns {StockChartDrawingPoint} The anchor.
 */
export function anchor(anchors: StockChartDrawingPoint[], index: number): StockChartDrawingPoint {
    return anchors[Math.min(index, anchors.length - 1)] ?? { x: 0, y: 0 };
}

/**
 * Converts a pixel point back to data values.
 *
 * @param {BuildContext} ctx - Build context.
 * @param {PixelPoint} p - Pixel point.
 * @returns {StockChartDrawingPoint} The data point.
 */
export function toData(ctx: BuildContext, p: PixelPoint): StockChartDrawingPoint {
    return { x: ctx.scale.toValueX(p.x), y: ctx.scale.toValueY(p.y) };
}

/**
 * Number of bars between two times (bars of the data when available, else the median bar spacing).
 *
 * @param {DrawingBar[]} bars - Bars sorted by time.
 * @param {number} x1 - First time.
 * @param {number} x2 - Second time.
 * @returns {number} Signed number of bars from x1 to x2.
 */
export function barsBetween(bars: DrawingBar[], x1: number, x2: number): number {
    if (bars.length < 2) {
        return 0;
    }
    const lo: number = Math.min(x1, x2);
    const hi: number = Math.max(x1, x2);
    const first: DrawingBar = bars[0] as DrawingBar;
    const last: DrawingBar = bars[bars.length - 1] as DrawingBar;
    const spacing: number = (last.x - first.x) / (bars.length - 1);
    let count: number = bars.filter((bar: DrawingBar): boolean => bar.x > lo && bar.x <= hi).length;
    if (hi > last.x && spacing > 0) {
        count += Math.round((hi - Math.max(lo, last.x)) / spacing);
    }
    if (lo < first.x && spacing > 0) {
        // Virtual bars before the data; the first bar itself is already counted when the range reaches it.
        count += hi >= first.x ? Math.round((first.x - lo) / spacing) - 1 : Math.round((hi - lo) / spacing);
    }
    return x2 >= x1 ? count : -count;
}

/**
 * Bars whose time lies in a range.
 *
 * @param {DrawingBar[]} bars - Bars.
 * @param {number} x1 - Range start.
 * @param {number} x2 - Range end.
 * @returns {DrawingBar[]} The bars.
 */
export function barsInRange(bars: DrawingBar[], x1: number, x2: number): DrawingBar[] {
    const lo: number = Math.min(x1, x2);
    const hi: number = Math.max(x1, x2);
    return bars.filter((bar: DrawingBar): boolean => bar.x >= lo && bar.x <= hi);
}

/**
 * Measures the span between two anchors.
 *
 * @param {StockChartDrawingPoint} a - First anchor.
 * @param {StockChartDrawingPoint} b - Second anchor.
 * @param {DrawingBar[]} bars - Bars.
 * @param {PixelPoint} pa - First anchor in pixels.
 * @param {PixelPoint} pb - Second anchor in pixels.
 * @returns {SpanStats} The measurements.
 */
export function spanStats(
    a: StockChartDrawingPoint, b: StockChartDrawingPoint, bars: DrawingBar[], pa: PixelPoint, pb: PixelPoint
): SpanStats {
    const priceChange: number = b.y - a.y;
    return {
        priceChange,
        percentChange: a.y !== 0 ? priceChange / Math.abs(a.y) * 100 : 0,
        bars: barsBetween(bars, a.x, b.x),
        duration: b.x - a.x,
        angle: Math.atan2(pa.y - pb.y, pb.x - pa.x) * 180 / Math.PI
    };
}

/**
 * Formats a price with a drawing price format.
 *
 * @param {DrawingFormatter} formatter - Formatter.
 * @param {number} value - Price.
 * @param {DrawingPriceFormat} format - Format.
 * @returns {string} The formatted price.
 */
export function formatPrice(formatter: DrawingFormatter, value: number, format: DrawingPriceFormat): string {
    if (!isFinite(value)) {
        return '—';
    }
    const decimals: number = Math.min(Math.max(Math.round(format.decimals), 0), 10);
    switch (format.kind) {
    case 'Currency':
        try {
            return new Intl.NumberFormat(undefined, { style: 'currency', currency: format.currency || 'USD',
                minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
        } catch {
            return value.toFixed(decimals);
        }
    case 'Percentage': {
        const base: number = formatter.percentBase;
        return base ? ((value - base) / Math.abs(base) * 100).toFixed(decimals) + '%' : value.toFixed(decimals);
    }
    case 'Custom':
        return (format.pattern || '{value}').split('{value}').join(value.toFixed(decimals));
    default:
        return value.toFixed(decimals);
    }
}

/**
 * Formats span statistics as a multi-line label.
 *
 * @param {SpanStats} stats - Measurements.
 * @param {DrawingFormatter} f - Formatter.
 * @param {StatsVisibility} show - Visible members.
 * @returns {string} The label (empty when nothing is shown).
 */
export function statsLabel(stats: SpanStats, f: DrawingFormatter,
                           show: StatsVisibility): string {
    const lines: string[] = [];
    const head: string[] = [];
    if (show.price) { head.push(f.price(stats.priceChange)); }
    if (show.percent) { head.push('(' + f.percent(stats.percentChange) + ')'); }
    if (head.length) { lines.push(head.join(' ')); }
    const time: string[] = [];
    if (show.bars) { time.push(stats.bars + ' bars'); }
    if (show.date) { time.push(f.duration(stats.duration)); }
    if (time.length) { lines.push(time.join(', ')); }
    if (show.angle) { lines.push(f.number(stats.angle, 1) + '°'); }
    return lines.join('\n');
}

/**
 * Vertical text offset for a text position relative to a line.
 *
 * @param {*} position - Position.
 * @returns {*} Baseline to use.
 */
export function baselineFor(position: DrawingTextPosition): TextPrimitive['baseline'] {
    return position === 'Above' ? 'bottom' : position === 'Below' ? 'top' : 'middle';
}

/**
 * Text alignment mapping.
 *
 * @param {*} align - Alignment.
 * @returns {*} SVG alignment.
 */
export function alignFor(align: DrawingTextAlign): TextPrimitive['align'] {
    return align === 'Start' ? 'start' : align === 'Center' ? 'middle' : 'end';
}
