import type { DrawingLineDash } from '../base/enum';
import type {
    AxisLineStyle, BarsStyle, CalloutStyle, ChannelStyle, CycleStyle, DrawingBox, DrawingColors, DrawingFill, DrawingFont,
    DrawingFormatter, DrawingInteractionStyle, DrawingLevel, DrawingPriceFormat, DrawingSnapSettings, DrawingStroke, FreehandStyle,
    GannAngle, HorizontalLineStyle, LevelsStyle, LineToolStyle, MarkerStyle, MarkStyle, MeasureStyle, NoteStyle, PatternStyle,
    PositionStyle, PriceLabelStyle, ShapeStyle, TextToolStyle, VolumeProfileStyle
} from '../base/interfaces';

/** Default theme colors of the drawing overlay. */
export const DEFAULT_DRAWING_COLORS: DrawingColors = {
    stroke: '#2962ff',
    selection: '#2962ff',
    handleFill: '#ffffff',
    text: '#131722',
    fill: '#2962ff',
    positive: '#089981',
    negative: '#f23645',
    surface: '#ffffff'
};

/** Default snapping configuration. */
export const DEFAULT_SNAP: DrawingSnapSettings = { magnet: 'None', target: 'OHLC', toIndicators: true, toTime: true, threshold: 12 };

/** Default font family of drawing texts. */
export const DRAWING_FONT_FAMILY: string = 'Roboto, "Segoe UI", "Helvetica Neue", sans-serif';

/** Standard Fibonacci retracement ratios. */
export const FIB_RATIOS: number[] = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236];

/** Palette used to color levels. */
export const LEVEL_PALETTE: string[] = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86', '#2962ff',
    '#f23645', '#9c27b0', '#e91e63'];

/**
 * Creates a stroke.
 *
 * @param {string} color - Color.
 * @param {number} [width] - Width in pixels.
 * @param {DrawingLineDash} [dash] - Dash pattern.
 * @param {number} [opacity] - Opacity.
 * @returns {DrawingStroke} The stroke.
 */
export function stroke(color: string, width: number = 1.5, dash: DrawingLineDash = 'Solid', opacity: number = 1): DrawingStroke {
    return { color, width, dash, opacity };
}

/**
 * Creates a fill.
 *
 * @param {string} color - Color.
 * @param {number} [opacity] - Opacity.
 * @returns {DrawingFill} The fill.
 */
export function fill(color: string, opacity: number = 0.15): DrawingFill {
    return { color, opacity };
}

/**
 * Creates a font.
 *
 * @param {string} color - Color.
 * @param {number} [size] - Size in pixels.
 * @param {boolean} [bold] - Bold weight.
 * @returns {DrawingFont} The font.
 */
export function font(color: string, size: number = 12, bold: boolean = false): DrawingFont {
    return { color, size, family: DRAWING_FONT_FAMILY, bold, italic: false };
}

/**
 * Creates a label box.
 *
 * @param {string} background - Background color.
 * @param {number} [opacity] - Background opacity.
 * @param {string} [border] - Border color (transparent when omitted).
 * @returns {DrawingBox} The box.
 */
export function box(background: string, opacity: number = 1, border: string = 'transparent'): DrawingBox {
    return { fill: fill(background, opacity), border: stroke(border, 1), radius: 3, padding: 4 };
}

/**
 * Creates the interaction style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {DrawingInteractionStyle} The style.
 */
export function interaction(c: DrawingColors): DrawingInteractionStyle {
    return { hoverColor: c.selection, selectionColor: c.selection, handleFill: c.handleFill, handleSize: 8 };
}

/**
 * Default price format.
 *
 * @returns {DrawingPriceFormat} The format.
 */
export function priceFormat(): DrawingPriceFormat {
    return { kind: 'Number', decimals: 2, currency: 'USD', pattern: '{value}' };
}

/**
 * Creates level definitions from ratios.
 *
 * @param {number[]} values - Level values.
 * @returns {DrawingLevel[]} The levels.
 */
export function levels(values: number[]): DrawingLevel[] {
    return values.map((value: number, index: number): DrawingLevel => ({
        value, color: LEVEL_PALETTE[index % LEVEL_PALETTE.length] as string, visible: value <= 1.618 || values.length < 8
    }));
}

/**
 * Default Gann fan angles (1x8 … 8x1).
 *
 * @returns {GannAngle[]} The angles.
 */
export function gannAngles(): GannAngle[] {
    const pairs: [number, number][] = [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]];
    return pairs.map(([price, time]: [number, number], index: number): GannAngle => ({
        price, time, color: LEVEL_PALETTE[index % LEVEL_PALETTE.length] as string, visible: true
    }));
}

/**
 * Trend line family style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {LineToolStyle} The style.
 */
export function lineStyle(c: DrawingColors): LineToolStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 2), text: font(c.stroke), label: box(c.surface, 0.9, c.stroke),
        labelText: font(c.text, 11) };
}

/**
 * Horizontal line style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {HorizontalLineStyle} The style.
 */
export function horizontalStyle(c: DrawingColors): HorizontalLineStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), title: font(c.stroke), titleBackground: fill(c.surface, 0),
        priceLabel: box(c.stroke), priceText: font('#ffffff', 11) };
}

/**
 * Vertical / cross line style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {AxisLineStyle} The style.
 */
export function axisLineStyle(c: DrawingColors): AxisLineStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), text: font(c.stroke), axisLabel: box(c.stroke),
        axisText: font('#ffffff', 11) };
}

/**
 * Channel style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {ChannelStyle} The style.
 */
export function channelStyle(c: DrawingColors): ChannelStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), middle: stroke(c.stroke, 1, 'Dashed'), fill: fill(c.fill, 0.12),
        text: font(c.stroke) };
}

/**
 * Level-based tool style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {LevelsStyle} The style.
 */
export function levelsStyle(c: DrawingColors): LevelsStyle {
    return { interaction: interaction(c), trend: stroke('#787b86', 1, 'Dashed'), level: stroke(c.stroke, 1), fill: fill(c.fill, 0.08),
        text: font(c.text, 11) };
}

/**
 * Shape style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {ShapeStyle} The style.
 */
export function shapeStyle(c: DrawingColors): ShapeStyle {
    return { interaction: interaction(c), border: stroke(c.stroke, 1.5), fill: fill(c.fill, 0.15), text: font(c.text),
        label: box(c.surface, 0.9, c.stroke) };
}

/**
 * Freehand style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @param {boolean} highlighter - Wide translucent stroke.
 * @returns {FreehandStyle} The style.
 */
export function freehandStyle(c: DrawingColors, highlighter: boolean): FreehandStyle {
    return { interaction: interaction(c), stroke: highlighter ? stroke('#ffeb3b', 14, 'Solid', 0.4) : stroke(c.stroke, 2) };
}

/**
 * Text annotation style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {TextToolStyle} The style.
 */
export function textStyle(c: DrawingColors): TextToolStyle {
    return { interaction: interaction(c), text: font(c.stroke, 14), box: box(c.surface, 0), connector: stroke(c.stroke, 1) };
}

/**
 * Note style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {NoteStyle} The style.
 */
export function noteStyle(c: DrawingColors): NoteStyle {
    return { interaction: interaction(c), icon: fill(c.stroke, 1), text: font(c.text), box: box(c.surface, 0.95, c.stroke) };
}

/**
 * Callout style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {CalloutStyle} The style.
 */
export function calloutStyle(c: DrawingColors): CalloutStyle {
    return { interaction: interaction(c), text: font('#ffffff', 13), body: box(c.stroke, 1, c.stroke), connector: stroke(c.stroke, 1.5),
        tip: fill(c.stroke, 1), tipSize: 6 };
}

/**
 * Price label style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {PriceLabelStyle} The style.
 */
export function priceLabelStyle(c: DrawingColors): PriceLabelStyle {
    return { interaction: interaction(c), text: font('#ffffff', 12), box: box(c.stroke), connector: stroke(c.stroke, 1) };
}

/**
 * Arrow / flag mark style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @param {string} color - Glyph color.
 * @returns {MarkStyle} The style.
 */
export function markStyle(c: DrawingColors, color: string): MarkStyle {
    return { interaction: interaction(c), glyph: fill(color, 1), outline: stroke(color, 1), text: font(color, 12) };
}

/**
 * Pattern style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {PatternStyle} The style.
 */
export function patternStyle(c: DrawingColors): PatternStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), fill: fill(c.fill, 0.12), text: font(c.text, 12),
        label: box(c.surface, 0.9, c.stroke) };
}

/**
 * Cycle style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {CycleStyle} The style.
 */
export function cycleStyle(c: DrawingColors): CycleStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), fill: fill(c.fill, 0.06), text: font(c.text, 11) };
}

/**
 * Position style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {PositionStyle} The style.
 */
export function positionStyle(c: DrawingColors): PositionStyle {
    return { interaction: interaction(c), profit: fill(c.positive, 0.2), loss: fill(c.negative, 0.2), entry: stroke('#787b86', 1),
        target: stroke(c.positive, 1), stop: stroke(c.negative, 1), text: font('#ffffff', 11), label: box('#787b86') };
}

/**
 * Measurement style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {MeasureStyle} The style.
 */
export function measureStyle(c: DrawingColors): MeasureStyle {
    return { interaction: interaction(c), line: stroke(c.stroke, 1.5), fill: fill(c.fill, 0.15), text: font('#ffffff', 11),
        label: box(c.stroke), positiveColor: c.positive, negativeColor: c.negative };
}

/**
 * Bars style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {BarsStyle} The style.
 */
export function barsStyle(c: DrawingColors): BarsStyle {
    return {
        interaction: interaction(c), up: fill(c.positive, 0.5), down: fill(c.negative, 0.5), wick: stroke('#787b86', 1, 'Solid', 0.7)
    };
}

/**
 * Volume profile style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {VolumeProfileStyle} The style.
 */
export function volumeProfileStyle(c: DrawingColors): VolumeProfileStyle {
    return { interaction: interaction(c), up: fill(c.positive, 0.35), down: fill(c.negative, 0.35), valueArea: fill(c.fill, 0.08),
        poc: stroke('#ff9800', 1.5), boundary: stroke(c.stroke, 1, 'Dashed'), text: font(c.text, 11) };
}

/**
 * Marker style.
 *
 * @param {DrawingColors} c - Theme colors.
 * @returns {MarkerStyle} The style.
 */
export function markerStyle(c: DrawingColors): MarkerStyle {
    return { interaction: interaction(c), glyph: font(c.stroke, 28), background: fill(c.surface, 0) };
}

/**
 * Creates the default formatter for a locale.
 *
 * @param {string} [locale] - Locale (browser default when omitted).
 * @returns {DrawingFormatter} The formatter.
 */
export function createFormatter(locale?: string): DrawingFormatter {
    const lang: string | undefined = locale || undefined;
    const price: Intl.NumberFormat = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const compact: Intl.NumberFormat = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 2 });
    const date: Intl.DateTimeFormat = new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
    const time: Intl.DateTimeFormat = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
    return {
        price: (value: number): string => (isFinite(value) ? price.format(value) : '—'),
        percent: (value: number): string => (isFinite(value) ? (value > 0 ? '+' : '') + price.format(value) + '%' : '—'),
        date: (t: number): string => (isFinite(t) ? date.format(t) : '—'),
        dateTime: (t: number): string => (isFinite(t) ? date.format(t) + ' ' + time.format(t) : '—'),
        time: (t: number): string => (isFinite(t) ? time.format(t) : '—'),
        duration: (ms: number): string => formatDuration(ms),
        volume: (value: number): string => (isFinite(value) ? compact.format(value) : '—'),
        number: (value: number, decimals: number | undefined = 2): string => (isFinite(value) ? value.toFixed(decimals) : '—'),
        percentBase: 0
    };
}

/**
 * Formats a duration as days / hours / minutes.
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {string} The formatted duration.
 */
export function formatDuration(ms: number): string {
    if (!isFinite(ms)) {
        return '—';
    }
    const sign: string = ms < 0 ? '-' : '';
    const minutes: number = Math.round(Math.abs(ms) / 60000);
    const days: number = Math.floor(minutes / 1440);
    const hours: number = Math.floor(minutes % 1440 / 60);
    const mins: number = minutes % 60;
    const parts: string[] = [];
    if (days) { parts.push(days + 'd'); }
    if (hours) { parts.push(hours + 'h'); }
    if (mins || !parts.length) { parts.push(mins + 'm'); }
    return sign + parts.join(' ');
}
