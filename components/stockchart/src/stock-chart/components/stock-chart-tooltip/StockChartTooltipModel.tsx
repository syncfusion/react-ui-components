/**
 * Tooltip model: hit-testing of the hovered bar, shared / non-shared content, token formatting and the tooltip
 * render events. Pure functions; the root owns the state and the renderer only draws the model.
 */
import type {
    StockChartFontProps, StockChartPointData, StockChartSharedTooltipRenderEvent, StockChartSeriesProps, StockChartTooltipItem,
    StockChartTooltipPointInfo, StockChartTooltipRenderEvent, StockChartTooltipSeriesInfo, StockChartTooltipSettingsProps
} from '../../base/interfaces';
import type { StockChartIndicatorType, StockChartScaleMode, StockChartSeriesType } from '../../base/enum';
import type { TOOLTIP_DEFAULTS } from '../../base/default-properties';
import type { FinancialRow, PaneLayout } from '../../base/internal-interfaces';
import type { IndicatorLine } from '../stock-chart-indicators/StockChartIndicatorMath';
import { formatInZone, indicatorName, pointFormat, valueAt, type PriceTransform, type XMapping } from '../../utils/helper';

/** @private */
export type ResolvedTooltipSettings = StockChartTooltipSettingsProps & typeof TOOLTIP_DEFAULTS;

/** @private */
export interface TooltipSeries {
    name: string;
    rows: FinancialRow[];
    props: StockChartSeriesProps;
}

/** @private */
export interface TooltipContext {
    settings: ResolvedTooltipSettings;
    locale: string;
    timeZone: string;
    spacing: number;
    scaleMode: StockChartScaleMode;
    transform: PriceTransform;
    seriesType: StockChartSeriesType;
    xMapping: XMapping | null;
    /** Plot area relative to the chart container. */
    plot: { x: number; y: number; width: number; height: number } | null;
    toPixelX: ((time: number) => number) | null;
    toPixelY: ((price: number) => number) | null;
    /** Time under a pixel X (preferred over the chart's axis data, which lags behind zoom changes). */
    toTimeX: ((px: number) => number) | null;
    paneLayout: PaneLayout;
    series: TooltipSeries[];
    indicators: StockChartIndicatorType[];
    indicatorLines: Map<StockChartIndicatorType, IndicatorLine[]> | Partial<Record<StockChartIndicatorType, IndicatorLine[]>>;
    raw: (seriesIndex: number, time: number) => object | null;
    bull: string;
    bear: string;
    /** Number format of prices and indicator values (the legend's price format, so both show the same digits). */
    priceFormat?: Intl.NumberFormatOptions;
    /** Color of each indicator, keyed by type (the same colors as the legend and the drawn indicator). */
    indicatorColors: Map<StockChartIndicatorType, string>;
    onTooltipRender?: (args: StockChartTooltipRenderEvent) => void;
    onSharedTooltipRender?: (args: StockChartSharedTooltipRenderEvent) => void;
}

/**
 * What the renderer draws.
 *
 * @private
 */
export interface TooltipModel {
    header: string;
    shared: boolean;
    items: StockChartTooltipItem[];
    textStyle: StockChartFontProps;
    x: Date;
    pointIndex: number;
    marker: { x: number; y: number; color: string } | null;
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

/**
 * Pads a numeric date component to the requested width.
 *
 * @param {number} value - Value to pad.
 * @param {number} size - Output width.
 * @returns {string} Padded value.
 * @private
 */
function pad(value: number, size: number = 2): string {
    return String(value).padStart(size, '0');
}

/**
 * Formats a date with an EJ2-style pattern (`yyyy`, `MMM`, `dd`, `HH`, `mm`, `ss`, `hh`, `a`).
 *
 * @param {number} time - Epoch milliseconds.
 * @param {string} pattern - Date format pattern.
 * @param {string} timeZone - Display time zone.
 * @param {string} locale - Display locale.
 * @returns {string} Formatted date.
 * @private
 */
export function formatDatePattern(time: number, pattern: string, timeZone: string, locale: string): string {
    const get: (opts: Intl.DateTimeFormatOptions) => string =
        (opts: Intl.DateTimeFormatOptions): string => formatInZone(time, timeZone, locale, opts);
    const hour24: number = Number(get({ hour: '2-digit', hourCycle: 'h23' }));
    const tokens: Map<string, () => string> = new Map([
        ['yyyy', (): string => get({ year: 'numeric' })],
        ['yy', (): string => get({ year: '2-digit' })],
        ['MMMM', (): string => get({ month: 'long' })],
        ['MMM', (): string => get({ month: 'short' })],
        ['MM', (): string => get({ month: '2-digit' })],
        ['M', (): string => get({ month: 'numeric' })],
        ['dddd', (): string => get({ weekday: 'long' })],
        ['ddd', (): string => get({ weekday: 'short' })],
        ['dd', (): string => get({ day: '2-digit' })],
        ['d', (): string => get({ day: 'numeric' })],
        ['HH', (): string => pad(hour24)],
        ['H', (): string => String(hour24)],
        ['hh', (): string => pad(hour24 % 12 || 12)],
        ['h', (): string => String(hour24 % 12 || 12)],
        ['mm', (): string => pad(Number(get({ minute: '2-digit' })))],
        ['ss', (): string => pad(Number(get({ second: '2-digit' })))],
        ['a', (): string => (hour24 < 12 ? 'AM' : 'PM')]
    ]);
    return pattern.replace(
        /yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d|HH|H|hh|h|mm|ss|a/g,
        (token: string): string => tokens.get(token)?.() ?? token
    );
}

/**
 * Formats a number with `n<d>` / `c<d>` / `p<d>` (EJ2 numeric format strings).
 *
 * @param {number} value - Value to format.
 * @param {string} pattern - Numeric format pattern.
 * @param {string} locale - Display locale.
 * @returns {string} Formatted number.
 * @private
 */
export function formatNumberPattern(value: number, pattern: string, locale: string): string {
    const m: RegExpExecArray | null = /^([ncp])(\d*)$/i.exec(pattern);
    if (!m) { return String(value); }
    const digits: number = m[2] === '' ? 2 : Number(m[2]);
    const opts: Intl.NumberFormatOptions = { minimumFractionDigits: digits, maximumFractionDigits: digits };
    switch (m[1].toLowerCase()) {
    case 'c': return value.toLocaleString(locale, { ...opts, style: 'currency', currency: 'USD' });
    case 'p': return value.toLocaleString(locale, { ...opts, style: 'percent' });
    default: return value.toLocaleString(locale, opts);
    }
}

/**
 * Formats a tooltip number using the current locale.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} v - Value to format.
 * @returns {string} Formatted value.
 * @private
 */
function num(ctx: TooltipContext, v: number): string {
    return v.toLocaleString(ctx.locale, ctx.priceFormat ?? DEFAULT_PRICE_FORMAT);
}

/**
 * Default number format of prices: two decimals, as in the legend and the price axis.
 *
 * @private
 */
export const DEFAULT_PRICE_FORMAT: Intl.NumberFormatOptions = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

/**
 * Formats an indicator value using the current locale.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} v - Indicator value to format.
 * @returns {string} Formatted value.
 * @private
 */
function indicatorNum(ctx: TooltipContext, v: number): string {
    return v.toLocaleString(ctx.locale, ctx.priceFormat ?? DEFAULT_PRICE_FORMAT);
}

/**
 * Reads a nested property path from an object.
 *
 * @param {*} obj - Source value.
 * @param {string} path - Dot-separated property path.
 * @returns {*} Property value, or `undefined` if the path is unavailable.
 * @private
 */
function getPath(obj: unknown, path: string): unknown {
    let cur: unknown = obj;
    for (const key of path.split('.')) {
        if (cur === null || cur === undefined || typeof cur !== 'object') { return undefined; }
        if (!Object.prototype.hasOwnProperty.call(cur, key)) { return undefined; }
        cur = Reflect.get(cur, key);
    }
    return cur;
}

/**
 * Reads a property only when it belongs directly to the object.
 *
 * @param {Object} obj - Source object.
 * @param {string} key - Property name.
 * @returns {*} Property value, or `undefined` when it is not an own property.
 */
function getOwnValue(obj: object, key: string): unknown {
    return Object.prototype.hasOwnProperty.call(obj, key) ? Reflect.get(obj, key) : undefined;
}

/**
 * Resolves `${...}` tokens of a header / format string. Unknown tokens are kept as they are.
 *
 * @param {string} text - Tooltip header or format.
 * @param {StockChartTooltipItem} item - Tooltip data item.
 * @param {TooltipContext} ctx - Current chart state.
 * @returns {string} Resolved text.
 * @private
 */
export function resolveTokens(text: string, item: StockChartTooltipItem, ctx: TooltipContext): string {
    return text.replace(/\$\{([^{}]+)\}/g, (match: string, token: string): string => {
        const colon: number = token.indexOf(':');
        const path: string = colon < 0 ? token : token.slice(0, colon);
        const fmt: string = colon < 0 ? '' : token.slice(colon + 1).trim();
        if (path !== path.trim() || /\s/.test(path)) { return match; }
        const point: StockChartTooltipPointInfo = item.point;
        let value: unknown;
        if (path === 'series.name') { return item.series.name; }
        if (path === 'series.index') { return String(item.series.index); }
        if (path === 'point.x') {
            const time: number = point.x.getTime();
            return fmt ? formatDatePattern(time, fmt, ctx.timeZone, ctx.locale) :
                formatInZone(time, ctx.timeZone, ctx.locale, pointFormat(ctx.spacing));
        }
        if (path === 'point.index') { return String(point.index); }
        if (path.indexOf('point.data.') === 0) {
            value = getPath(item.data.rawData, path.slice('point.data.'.length));
            if (value === undefined || value === null) { return match; }
            if (value instanceof Date && fmt) { return formatDatePattern(value.getTime(), fmt, ctx.timeZone, ctx.locale); }
        } else if (path.indexOf('point.') === 0) {
            switch (path.slice(6)) {
            case 'y': value = point.y; break;
            case 'open': value = point.open; break;
            case 'high': value = point.high; break;
            case 'low': value = point.low; break;
            case 'close': value = point.close; break;
            case 'volume': value = point.volume; break;
            default: return match;
            }
            if (value === null || value === undefined) { return match; }
        } else {
            return match;
        }
        if (typeof value === 'number') {
            if (fmt) { return formatNumberPattern(value, fmt, ctx.locale); }
            // Volumes are counts: grouped whole numbers; prices use the shared price format.
            return path === 'point.volume' ? value.toLocaleString(ctx.locale, { maximumFractionDigits: 0 }) : num(ctx, value);
        }
        return String(value);
    });
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

/**
 * Finds the row whose X value is nearest to the requested time.
 *
 * @param {FinancialRow[]} rows - Rows in chronological order.
 * @param {number} time - Target time.
 * @returns {number} Nearest row index, or `-1` when there are no rows.
 * @private
 */
function nearestIndex(rows: FinancialRow[], time: number): number {
    let lo: number = 0;
    let hi: number = rows.length - 1;
    if (hi < 0) { return -1; }
    while (lo < hi) {
        const mid: number = (lo + hi) >> 1;
        if (valueAt(rows, mid).x < time) { lo = mid + 1; } else { hi = mid; }
    }
    if (lo > 0 && Math.abs(valueAt(rows, lo - 1).x - time) <= Math.abs(valueAt(rows, lo).x - time)) { lo--; }
    return lo;
}

/**
 * Creates tooltip point details from a financial row.
 *
 * @param {FinancialRow} row - Source row.
 * @param {number} index - Row index.
 * @param {number | null} y - Point's Y value.
 * @returns {StockChartTooltipPointInfo} Tooltip point details.
 * @private
 */
function pointInfo(row: FinancialRow, index: number, y: number | null): StockChartTooltipPointInfo {
    return { index, x: new Date(row.x), open: row.open, high: row.high, low: row.low, close: row.close, volume: row.volume, y };
}

/**
 * Creates raw point data for a tooltip series item.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} seriesIndex - Series index.
 * @param {string} seriesName - Series name.
 * @param {FinancialRow} row - Source row.
 * @param {number} index - Row index.
 * @param {number | null} y - Point's Y value.
 * @returns {StockChartPointData} Tooltip point data.
 * @private
 */
function dataInfo(ctx: TooltipContext, seriesIndex: number, seriesName: string, row: FinancialRow, index: number,
                  y: number | null): StockChartPointData {
    return {
        pointX: new Date(row.x), pointY: y, pointIndex: index, seriesIndex, seriesName,
        pointText: formatInZone(row.x, ctx.timeZone, ctx.locale, pointFormat(ctx.spacing)), rawData: ctx.raw(seriesIndex, row.x)
    };
}

/**
 * Effective type of a series. The primary type can be changed by the Stock Chart toolbar; comparison types are series-owned.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} seriesIndex - Series index.
 * @returns {StockChartSeriesType} The effective series type.
 * @private
 */
function seriesTypeAt(ctx: TooltipContext, seriesIndex: number): StockChartSeriesType {
    return seriesIndex === 0 ? ctx.seriesType : valueAt(ctx.series, seriesIndex).props.type ?? ctx.seriesType;
}

/**
 * Builds the default price tooltip text for the configured series type.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {FinancialRow} row - Source row.
 * @param {boolean} withTime - Whether to include the point time.
 * @param {StockChartSeriesType} type - Effective series type.
 * @returns {string} Tooltip text.
 * @private
 */
function defaultPriceText(ctx: TooltipContext, row: FinancialRow, withTime: boolean, type: StockChartSeriesType): string {
    const lines: string[] = [];
    if (withTime) { lines.push('${point.x}'); }
    if (type === 'Line' || type === 'Spline') {
        lines.push('Close : <b>${point.close}</b>');
    } else {
        lines.push('High : <b>${point.high}</b>', 'Low : <b>${point.low}</b>');
        if (type !== 'Hilo') { lines.push('Open : <b>${point.open}</b>', 'Close : <b>${point.close}</b>'); }
    }
    if (row.volume) { lines.push('Volume : <b>${point.volume}</b>'); }
    if (ctx.scaleMode === 'Percentage') { lines.push('Change : <b>' + ctx.transform.toAxis(row.close).toFixed(2) + '%</b>'); }
    return lines.join('<br/>');
}

/**
 * Creates a tooltip item for a price series row.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} seriesIndex - Series index.
 * @param {number} index - Row index.
 * @param {boolean} withTime - Whether to include the point time.
 * @returns {StockChartTooltipItem | null} Price item, or `null` when the row is unavailable.
 * @private
 */
function priceItem(ctx: TooltipContext, seriesIndex: number, index: number, withTime: boolean): StockChartTooltipItem | null {
    const s: TooltipSeries = valueAt(ctx.series, seriesIndex);
    const row: FinancialRow | undefined = valueAt(s.rows, index);
    if (!row) { return null; }
    const mapped: object | null = s.props.tooltipMappingName ? ctx.raw(seriesIndex, row.x) : null;
    const mappedName: unknown = mapped && s.props.tooltipMappingName ?
        getOwnValue(mapped, s.props.tooltipMappingName) : undefined;
    const type: StockChartSeriesType = seriesTypeAt(ctx, seriesIndex);
    const series: StockChartTooltipSeriesInfo = {
        index: seriesIndex, name: mappedName !== undefined && mappedName !== null ? String(mappedName) : s.name,
        type, category: 'Series', color: s.props.fill || (row.close >= row.open ? ctx.bull : ctx.bear)
    };
    const item: StockChartTooltipItem = {
        series, point: pointInfo(row, index, row.close), data: dataInfo(ctx, seriesIndex, series.name, row, index, row.close), text: ''
    };
    const format: string = ctx.settings.format || defaultPriceText(ctx, row, withTime, type);
    item.text = resolveTokens(format, item, ctx);
    return item;
}

/**
 * Retrieves the indicator lines for a given indicator type.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {StockChartIndicatorType} type - Indicator type.
 * @returns {IndicatorLine[]} Indicator lines for the type.
 * @private
 */
function indicatorLinesAt(
    ctx: TooltipContext,
    type: StockChartIndicatorType
): IndicatorLine[] {
    const lines: typeof ctx.indicatorLines = ctx.indicatorLines;
    if (lines instanceof Map) {
        return lines.get(type) || [];
    }
    if (!Object.prototype.hasOwnProperty.call(lines, type)) {
        return [];
    }
    return (lines[type as keyof typeof lines] as IndicatorLine[]) || [];
}

/**
 * Creates tooltip items for an indicator's available values at a row.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {StockChartIndicatorType} type - Indicator type.
 * @param {number} order - Indicator display order.
 * @param {number} index - Row index.
 * @param {boolean} withTime - Whether to include the point time.
 * @param {Function} [filter] - Optional line filter.
 * @returns {StockChartTooltipItem[]} Indicator items.
 * @private
 */
function indicatorItems(ctx: TooltipContext, type: StockChartIndicatorType, order: number, index: number, withTime: boolean,
                        filter?: (line: IndicatorLine) => boolean): StockChartTooltipItem[] {
    const rows: FinancialRow[] = valueAt(ctx.series, 0).rows;
    const row: FinancialRow | undefined = valueAt(rows, index);
    const lines: IndicatorLine[] = indicatorLinesAt(ctx, type);
    const out: StockChartTooltipItem[] = [];
    if (!row) { return out; }
    for (const line of lines) {
        const value: number | null | undefined = valueAt(line.values, index);
        if (value === null || value === undefined || !isFinite(value) || (filter && !filter(line))) { continue; }
        const series: StockChartTooltipSeriesInfo = {
            index: ctx.series.length + order, name: indicatorName(type), type, category: 'Indicator', lineName: line.name,
            color: ctx.indicatorColors.get(type) ?? '#888888'
        };
        const item: StockChartTooltipItem = {
            series, point: pointInfo(row, index, value), data: dataInfo(ctx, 0, series.name, row, index, value), text: ''
        };
        item.text = (withTime && out.length === 0 ? formatInZone(row.x, ctx.timeZone, ctx.locale, pointFormat(ctx.spacing)) + '<br/>' : '') +
            line.name + ' : <b>' + indicatorNum(ctx, value) + '</b>';
        out.push(item);
    }
    return out;
}

/* ------------------------------------------------------------------ */
/* Hit testing and model                                               */
/* ------------------------------------------------------------------ */

/**
 * Copies the configured tooltip text style.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @returns {StockChartFontProps} Tooltip text style.
 * @private
 */
function textStyleOf(ctx: TooltipContext): StockChartFontProps {
    return { ...(ctx.settings.textStyle || {}) };
}

/**
 * Applies `tooltipRender` / `sharedTooltipRender`; `null` when cancelled or empty.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {boolean} shared - Whether the tooltip is shared.
 * @param {StockChartTooltipItem[]} items - Tooltip items.
 * @param {Date} x - X position.
 * @param {number} pointIndex - Data point index.
 * @param {Object} marker - Marker position and color.
 * @returns {TooltipModel | null} The finalized tooltip model.
 */
function finalize(ctx: TooltipContext, shared: boolean, items: StockChartTooltipItem[], x: Date, pointIndex: number,
                  marker: TooltipModel['marker']): TooltipModel | null {
    if (!items.length) { return null; }
    const first: StockChartTooltipItem = valueAt(items, 0);
    const header: string = ctx.settings.headerText ? resolveTokens(ctx.settings.headerText, first, ctx) :
        (shared ? resolveTokens('${point.x}', first, ctx) : first.series.name);
    let headerText: string = header;
    const textStyle: StockChartFontProps = textStyleOf(ctx);
    let kept: StockChartTooltipItem[] = items;
    if (shared) {
        if (ctx.onSharedTooltipRender) {
            const args: StockChartSharedTooltipRenderEvent = {
                name: 'sharedTooltipRender', cancel: false, text: items.map((i: StockChartTooltipItem): string => i.text),
                textStyle, headerText,
                series: items.map((i: StockChartTooltipItem): StockChartTooltipSeriesInfo => i.series),
                point: items.map((i: StockChartTooltipItem): StockChartTooltipPointInfo => i.point),
                data: items.map((i: StockChartTooltipItem): StockChartPointData => i.data)
            };
            ctx.onSharedTooltipRender(args);
            if (args.cancel) { return null; }
            headerText = args.headerText;
            kept = items.map((item: StockChartTooltipItem, i: number): StockChartTooltipItem => ({
                ...item, text: valueAt(args.text, i) ?? item.text
            })).filter((item: StockChartTooltipItem): boolean => item.text !== '');
        }
    } else if (ctx.onTooltipRender) {
        const result: StockChartTooltipItem[] = [];
        for (const item of items) {
            const args: StockChartTooltipRenderEvent = {
                name: 'tooltipRender', cancel: false, text: item.text, textStyle, headerText, series: item.series, point: item.point, data: item.data
            };
            ctx.onTooltipRender(args);
            if (args.cancel) { continue; }
            headerText = args.headerText;
            if (args.text !== '') { result.push({ ...item, text: args.text }); }
        }
        kept = result;
    }
    if (!kept.length) { return null; }
    return { header: headerText, shared, items: kept, textStyle, x, pointIndex, marker };
}

/**
 * Resolves the tooltip for a pointer position.
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} px - Pointer X relative to the chart container.
 * @param {number} py - Pointer Y relative to the chart container.
 * @param {number} axisValue - Primary X axis value reported by the chart (used when no pixel scale is available).
 * @returns {TooltipModel | null} The model, or `null` when no tooltip applies.
 * @private
 */
export function resolveTooltip(ctx: TooltipContext, px: number, py: number, axisValue: number): TooltipModel | null {
    const { settings, plot, xMapping } = ctx;
    if (!settings.enable || !plot || !xMapping || !ctx.series.length) { return null; }
    if (px < plot.x || px > plot.x + plot.width || py < plot.y || py > plot.y + plot.height) { return null; }
    const time: number = ctx.toTimeX ? ctx.toTimeX(px) : xMapping.toTime(axisValue);
    if (!isFinite(time)) { return null; }
    const primary: FinancialRow[] = valueAt(ctx.series, 0).rows;
    const index: number = nearestIndex(primary, time);
    if (index < 0) { return null; }
    const primaryRow: FinancialRow = valueAt(primary, index);
    const exact: boolean = Math.abs(primaryRow.x - time) <= ctx.spacing / 2 + 1;
    const when: Date = new Date(primaryRow.x);
    const enabledSeries: number[] = ctx.series.reduce((indices: number[], series: TooltipSeries, i: number): number[] => {
        if (series.props.enableTooltip !== false) { indices.push(i); }
        return indices;
    }, []);
    const markerOf: (item: StockChartTooltipItem | undefined) => TooltipModel['marker'] =
        (item: StockChartTooltipItem | undefined): TooltipModel['marker'] => {
            if (!settings.showMarker || !item || !ctx.toPixelX || !ctx.toPixelY || item.series.category !== 'Series') { return null; }
            return { x: ctx.toPixelX(item.point.x.getTime()), y: ctx.toPixelY(item.point.close), color: item.series.color };
        };

    if (settings.shared) {
        if (!exact && !settings.showNearestPoint) { return null; }
        const items: StockChartTooltipItem[] = [];
        enabledSeries.forEach((si: number): void => {
            const idx: number = nearestIndex(valueAt(ctx.series, si).rows, time);
            const item: StockChartTooltipItem | null = priceItem(ctx, si, idx, false);
            if (item) { items.push(item); }
        });
        ctx.indicators.forEach((type: StockChartIndicatorType, order: number): void => {
            items.push(...indicatorItems(ctx, type, order, index, false));
        });
        return finalize(ctx, true, items, when, index, markerOf(valueAt(items, 0)));
    }

    // Non-shared: the pane under the pointer decides.
    const fy: number = (py - plot.y) / plot.height;
    const pane: PaneLayout = ctx.paneLayout;
    if (fy >= pane.mainFraction && pane.paneIndicators.length) {
        const slot: number = Math.min(
            Math.floor((fy - pane.mainFraction) / (pane.indicatorHeight / 100)), pane.paneIndicators.length - 1
        );
        const paneType: string = valueAt(pane.paneIndicators, Math.max(slot, 0));
        const type: StockChartIndicatorType | undefined = ctx.indicators.find(
            (indicator: StockChartIndicatorType): boolean => indicator === paneType
        );
        if (!type) { return null; }
        if (settings.position === 'Fixed') {
            const order: number = ctx.indicators.indexOf(type);
            return finalize(ctx, false, indicatorItems(ctx, type, order, index, true), when, index, null);
        }
        if (!exact && !settings.showNearestTooltip) { return null; }
        const order: number = ctx.indicators.indexOf(type);
        return finalize(ctx, false, indicatorItems(ctx, type, order, index, true), when, index, null);
    }
    if (!ctx.toPixelY) { return null; }
    const toY: NonNullable<TooltipContext['toPixelY']> = ctx.toPixelY;
    for (const si of enabledSeries.slice().reverse()) {
        const s: TooltipSeries = valueAt(ctx.series, si);
        const idx: number = nearestIndex(s.rows, time);
        const row: FinancialRow | undefined = valueAt(s.rows, idx);
        if (!row) { continue; }
        const type: StockChartSeriesType = seriesTypeAt(ctx, si);
        const rowExact: boolean = Math.abs(row.x - time) <= ctx.spacing / 2 + 1;
        if (settings.position === 'Fixed') {
            if (!rowExact) { continue; }
            if (type === 'Line' || type === 'Spline') {
                const hit: boolean = Math.abs(py - toY(row.close)) <= 12;
                if (hit) {
                    const item: StockChartTooltipItem | null = priceItem(ctx, si, idx, true);
                    return finalize(ctx, false, item ? [item] : [], new Date(row.x), idx, markerOf(item || undefined));
                }
            } else {
                const top: number = Math.min(toY(row.high), toY(row.low));
                const bottom: number = Math.max(toY(row.high), toY(row.low));
                const hit: boolean = py >= top - 4 && py <= bottom + 4;
                if (hit) {
                    const item: StockChartTooltipItem | null = priceItem(ctx, si, idx, true);
                    return finalize(ctx, false, item ? [item] : [], new Date(row.x), idx, markerOf(item || undefined));
                }
            }
            continue;
        }
        const nearestAllowed: boolean = s.props.showNearestTooltip ?? settings.showNearestTooltip;
        let hit: boolean = false;
        if (nearestAllowed) {
            hit = true;
        } else if (rowExact) {
            if (type === 'Line' || type === 'Spline') {
                hit = Math.abs(py - toY(row.close)) <= 12;
            } else {
                const top: number = Math.min(toY(row.high), toY(row.low));
                const bottom: number = Math.max(toY(row.high), toY(row.low));
                hit = py >= top - 4 && py <= bottom + 4;
            }
        }
        if (hit) {
            const item: StockChartTooltipItem | null = priceItem(ctx, si, idx, true);
            return finalize(ctx, false, item ? [item] : [], new Date(row.x), idx, markerOf(item || undefined));
        }
    }
    // Overlay indicators (drawn on the price pane): the line under the pointer.
    if (exact) {
        for (let order: number = 0; order < ctx.indicators.length; order++) {
            const type: StockChartIndicatorType = valueAt(ctx.indicators, order) as StockChartIndicatorType;
            if (pane.paneIndicators.indexOf(type) > -1) { continue; }
            const near: (line: IndicatorLine) => boolean = (line: IndicatorLine): boolean => {
                const v: number | null | undefined = valueAt(line.values, index);
                return v !== null && v !== undefined && isFinite(v) && Math.abs(py - toY(v)) <= 6;
            };
            if (indicatorLinesAt(ctx, type).some(near)) {
                return finalize(ctx, false, indicatorItems(ctx, type, order, index, true, near), when, index, null);
            }
        }
    }
    return null;
}

/**
 * Model for a given bar time (programmatic `showTooltip`).
 *
 * @param {TooltipContext} ctx - Current chart state.
 * @param {number} time - Requested bar time.
 * @returns {Object} Resolved tooltip and its position, or `null` when unavailable.
 * @private
 */
export function resolveTooltipAt(ctx: TooltipContext, time: number): { model: TooltipModel; px: number; py: number } | null {
    const { plot, xMapping } = ctx;
    if (!ctx.settings.enable || !plot || !xMapping || !ctx.series.length || !ctx.toPixelX) { return null; }
    const index: number = nearestIndex(valueAt(ctx.series, 0).rows, time);
    if (index < 0) { return null; }
    const row: FinancialRow = valueAt(valueAt(ctx.series, 0).rows, index);
    const px: number = ctx.toPixelX(row.x);
    const py: number = ctx.toPixelY ? ctx.toPixelY(row.close) : plot.y + plot.height / 2;
    const saved: ResolvedTooltipSettings = ctx.settings;
    // Programmatic display always uses the shared content of the bar.
    const model: TooltipModel | null =
        resolveTooltip({ ...ctx, settings: { ...saved, shared: true } }, px, py, xMapping.toAxis(row.x));
    return model ? { model, px, py } : null;
}
