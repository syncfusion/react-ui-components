/**
 * Advanced legend: OHLC, volume and change of the hovered, pinned, keyboard-selected or latest visible bar, overlay
 * indicator and comparison entries in the price pane and pane-local legends of the indicator panes.
 */
import { useMemo, useState, useSyncExternalStore, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { StockChartIndicatorType } from '../../base/enum';
import type {
    StockChartLegendComparison, StockChartLegendData, StockChartLegendIndicator, StockChartLegendSettingsProps
} from '../../base/interfaces';
import { LEGEND_DEFAULTS } from '../../base/default-properties';
import type { DrawingRect } from '../../../drawing-tool/index';
import type { HoverTimeStore } from '../../utils/hover-store';
import { formatInZone } from '../../utils/helper';
import { formatValue, legendData, type LegendInputs } from './StockChartLegendModel';

/**
 * Resolved legend settings.
 *
 * @private
 */
export type LegendSettings = typeof LEGEND_DEFAULTS & Omit<StockChartLegendSettingsProps, keyof typeof LEGEND_DEFAULTS>;

/**
 * Rectangle of an indicator pane.
 *
 * @private
 */
export interface LegendPane {
    type: StockChartIndicatorType;
    rect: DrawingRect;
}

/**
 * Properties of the legend.
 *
 * @private
 */
export interface StockChartLegendProps {
    id: string;
    settings: LegendSettings;
    inputs: LegendInputs;
    hoverStore: HoverTimeStore;
    pinnedTime: number | null;
    selectedTime: number | null;
    seriesName: string;
    mainPane: DrawingRect;
    panes: LegendPane[];
    locale: string;
    timeZone: string;
    dateFormat: Intl.DateTimeFormatOptions;
    /** Message announced to screen readers (keyboard selection and pinning). */
    announcement: string;
    onToggleIndicator: (type: StockChartIndicatorType) => void;
    onToggleComparison: (name: string) => void;
    onPin: (time: number | null) => void;
}

/** Number formats of the legend. */
interface LegendFormats {
    price: Intl.NumberFormat;
    volume: Intl.NumberFormat;
    percent: Intl.NumberFormat;
}

/**
 * Creates the number formats.
 *
 * @param {LegendSettings} s - Settings.
 * @param {string} locale - Locale.
 * @returns {LegendFormats} The formats.
 */
function createFormats(s: LegendSettings, locale: string): LegendFormats {
    return {
        price: new Intl.NumberFormat(locale, s.priceFormat ?? { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        volume: new Intl.NumberFormat(locale, s.volumeFormat ?? { notation: 'compact', maximumFractionDigits: 2 }),
        percent: new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })
    };
}

/**
 * Toggle of the visibility of a legend entry.
 *
 * @param {VisibilityToggleProps} props - Properties.
 * @returns {JSX.Element} The button.
 */
function VisibilityToggle(props: VisibilityToggleProps): JSX.Element {
    return (
        <button type="button" className="sf-stock-chart-legend-toggle" aria-pressed={!props.visible}
            aria-label={(props.visible ? 'Hide ' : 'Show ') + props.label} onClick={props.onToggle}
            style={{ minWidth: 24, minHeight: 24 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d={props.visible ? 'M2 12C5 6 19 6 22 12C19 18 5 18 2 12ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z' :
                    'M2 12C5 6 19 6 22 12C19 18 5 18 2 12ZM4 20L20 4'} />
            </svg>
        </button>
    );
}

/** Properties of a visibility toggle. */
interface VisibilityToggleProps {
    label: string;
    visible: boolean;
    onToggle: () => void;
}

/**
 * Indicator entry: name, parameters and output values.
 *
 * @param {IndicatorEntryProps} props - Properties.
 * @returns {JSX.Element} The entry.
 */
function IndicatorEntry(props: IndicatorEntryProps): JSX.Element {
    const e: StockChartLegendIndicator = props.entry;
    const name: string = e.name + (props.showParameters && e.parameters ? ' (' + e.parameters + ')' : '');
    return (
        <div className={'sf-stock-chart-legend-entry' + (e.visible ? '' : ' sf-stock-chart-legend-hidden')} role="listitem" data-indicator={e.type}>
            <span className="sf-stock-chart-legend-swatch" style={{ background: e.color }} aria-hidden="true" />
            <span className="sf-stock-chart-legend-name">{name}</span>
            {e.values.map((v: { name: string; value: number | null }): JSX.Element => (
                <span key={v.name} className="sf-stock-chart-legend-value" style={{ color: e.color }} dir="auto">
                    {e.values.length > 1 ? <span className="sf-stock-chart-legend-label">{v.name} </span> : null}
                    {formatValue(v.value, props.format)}
                </span>
            ))}
            {props.allowToggle ? <VisibilityToggle label={name} visible={e.visible} onToggle={(): void => props.onToggle(e.type)} /> : null}
        </div>
    );
}

/** Properties of an indicator entry. */
interface IndicatorEntryProps {
    entry: StockChartLegendIndicator;
    showParameters: boolean;
    allowToggle: boolean;
    format: Intl.NumberFormat;
    onToggle: (type: StockChartIndicatorType) => void;
}

/** Text available to assistive technologies only. */
const VISUALLY_HIDDEN: CSSProperties = {
    position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap', border: 0
};

/**
 * Price row: date, OHLC, volume and change.
 *
 * @param {PriceRowProps} props - Properties.
 * @returns {JSX.Element} The row.
 */
function PriceRow(props: PriceRowProps): JSX.Element {
    const d: StockChartLegendData = props.data;
    const s: LegendSettings = props.settings;
    const detailed: boolean = s.mode === 'Detailed';
    const f: LegendFormats = props.formats;
    const tone: string = d.change > 0 ? ' sf-stock-chart-up' : d.change < 0 ? ' sf-stock-chart-down' : '';
    // dir="auto" isolates each label / value / date run, so locale-formatted text keeps its own reading order when the
    // legend is laid out right-to-left (otherwise "31. Dez. 2024" renders as "Dez. 2024 .31").
    const item: (label: string, short: string, value: string, extra?: string) => JSX.Element = (label: string, short: string,
                                                                                                value: string, extra: string | undefined = ''): JSX.Element => (
        // The name and value are read as text: a plain span cannot carry an accessible name (aria-label without a role is
        // prohibited and ignored), so the visible (possibly abbreviated) label is hidden and the full name is visually hidden text.
        <span className={'sf-stock-chart-legend-item' + extra} dir="auto">
            <span className="sf-stock-chart-legend-label" aria-hidden="true">{detailed ? label : short}</span>
            <span style={VISUALLY_HIDDEN}>{label + ' '}</span>
            <span className="sf-stock-chart-legend-value">{value}</span>
        </span>
    );
    return (
        <div className="sf-stock-chart-legend-row">
            <span className="sf-stock-chart-legend-title">{props.seriesName}</span>
            {detailed && d.time !== null ? <span className="sf-stock-chart-legend-date" dir="auto">
                {formatInZone(d.time, props.timeZone, props.locale, props.dateFormat)}</span> : null}
            {s.showOhlc ? <>{item('Open', 'O', formatValue(d.open, f.price), tone)}{item('High', 'H', formatValue(d.high, f.price), tone)}
                {item('Low', 'L', formatValue(d.low, f.price), tone)}{item('Close', 'C', formatValue(d.close, f.price), tone)}</> : null}
            {s.showVolume && detailed ? item('Volume', 'V', formatValue(d.volume, f.volume)) : null}
            {s.showChange ? item('Change', 'Δ', formatValue(d.change, f.price) + ' (' + formatValue(d.changePercent, f.percent) + '%)',
                                 tone) : null}
        </div>
    );
}

/** Properties of the price row. */
interface PriceRowProps {
    data: StockChartLegendData;
    settings: LegendSettings;
    formats: LegendFormats;
    seriesName: string;
    locale: string;
    timeZone: string;
    dateFormat: Intl.DateTimeFormatOptions;
}

/**
 * Comparison series entries.
 *
 * @param {ComparisonsProps} props - Properties.
 * @returns {JSX.Element} The entries.
 */
function Comparisons(props: ComparisonsProps): JSX.Element {
    return (
        <>
            {props.items.map((c: StockChartLegendComparison): JSX.Element => (
                <div key={c.name} className={'sf-stock-chart-legend-entry' + (c.visible ? '' : ' sf-stock-chart-legend-hidden')} role="listitem">
                    <span className="sf-stock-chart-legend-swatch" style={{ background: c.color }} aria-hidden="true" />
                    <span className="sf-stock-chart-legend-name">{c.name}</span>
                    <span className="sf-stock-chart-legend-value" dir="auto">{formatValue(c.close, props.formats.price)}</span>
                    <span className={'sf-stock-chart-legend-value' + ((c.changePercent ?? 0) >= 0 ? ' sf-stock-chart-up' : ' sf-stock-chart-down')} dir="auto">
                        {formatValue(c.changePercent, props.formats.percent) + '%'}</span>
                    {props.allowToggle ? <VisibilityToggle label={c.name} visible={c.visible}
                        onToggle={(): void => props.onToggle(c.name)} /> : null}
                </div>
            ))}
        </>
    );
}

/** Properties of the comparison entries. */
interface ComparisonsProps {
    items: StockChartLegendComparison[];
    formats: LegendFormats;
    allowToggle: boolean;
    onToggle: (name: string) => void;
}

/**
 * Position style of the price legend in the price pane.
 *
 * @param {LegendSettings} s - Settings.
 * @param {DrawingRect} pane - Price pane.
 * @returns {CSSProperties} The style.
 */
function legendPosition(s: LegendSettings, pane: DrawingRect): CSSProperties {
    const style: CSSProperties = { background: s.background, color: s.color, fontSize: s.fontSize,
        maxWidth: Math.max(160, pane.width - 16) };
    const right: boolean = s.position === 'TopRight' || s.position === 'BottomRight';
    const bottom: boolean = s.position === 'BottomLeft' || s.position === 'BottomRight';
    return { ...style, left: right ? undefined : pane.x + 6, top: bottom ? undefined : pane.y + 4,
        right: right ? `calc(100% - ${pane.x + pane.width - 6}px)` : undefined,
        bottom: bottom ? `calc(100% - ${pane.y + pane.height - 4}px)` : undefined };
}

/**
 * The legend.
 *
 * @param {StockChartLegendProps} props - Properties.
 * @returns {JSX.Element | null} The legend.
 * @private
 */
export function StockChartLegend(props: StockChartLegendProps): JSX.Element | null {
    const s: LegendSettings = props.settings;
    const [expanded, setExpanded] = useState<boolean>(s.expanded);
    const hovered: number | null = useSyncExternalStore(props.hoverStore.subscribe, props.hoverStore.get);
    const formats: LegendFormats = useMemo((): LegendFormats => createFormats(s, props.locale), [s, props.locale]);
    const time: number | null = props.pinnedTime ?? hovered ?? props.selectedTime;
    const data: StockChartLegendData = legendData(props.inputs, time, props.pinnedTime === null && hovered !== null,
                                                  props.pinnedTime !== null);
    if (!s.visible) {
        return null;
    }
    const overlays: StockChartLegendIndicator[] = s.showIndicators ? data.indicators.filter((i: StockChartLegendIndicator): boolean =>
        i.pane === 'Price') : [];
    const comparisons: StockChartLegendComparison[] = s.showComparisons ? data.comparisons : [];
    const collapsible: boolean = overlays.length + comparisons.length > 0;
    const content: ReactNode = s.template ? s.template(data) : <PriceRow data={data} settings={s} formats={formats}
        seriesName={props.seriesName} locale={props.locale} timeZone={props.timeZone} dateFormat={props.dateFormat} />;
    return (
        <>
            <div id={props.id} className={'sf-stock-chart-legend sf-stock-chart-legend-' + s.mode.toLowerCase() + (data.pinned ? ' sf-stock-chart-legend-pinned' : '')}
                role="group" aria-label="Price legend" style={legendPosition(s, props.mainPane)} data-drawing-ui="true">
                <div className="sf-stock-chart-legend-head">
                    {content}
                    <button type="button" className="sf-stock-chart-legend-pin" aria-pressed={data.pinned}
                        aria-label={data.pinned ? 'Unpin legend' : 'Pin legend to the current bar'}
                        onClick={(): void => props.onPin(data.pinned ? null : data.time)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                            aria-hidden="true"><path d="M9 3H15L14 9L18 13H6L10 9ZM12 13V21" /></svg>
                    </button>
                    {collapsible ? <button type="button" className="sf-stock-chart-legend-expand" aria-expanded={expanded}
                        aria-controls={props.id + '_entries'} aria-label={expanded ? 'Collapse legend' : 'Expand legend'}
                        onClick={(): void => setExpanded(!expanded)}>{expanded ? '▴' : '▾'}</button> : null}
                </div>
                {collapsible && expanded ? (
                    <div id={props.id + '_entries'} className="sf-stock-chart-legend-entries" role="list" aria-label="Indicators and comparisons">
                        {overlays.map((e: StockChartLegendIndicator): JSX.Element => <IndicatorEntry key={e.type} entry={e}
                            showParameters={s.showIndicatorParameters} allowToggle={s.toggleVisibility} format={formats.price}
                            onToggle={props.onToggleIndicator} />)}
                        <Comparisons items={comparisons} formats={formats} allowToggle={s.toggleVisibility}
                            onToggle={props.onToggleComparison} />
                    </div>
                ) : null}
                <div className="sf-sr-only" role="status" aria-live="polite">{s.announceChanges ? props.announcement : ''}</div>
            </div>
            {s.showIndicators ? props.panes.map((pane: LegendPane): JSX.Element | null => {
                const entry: StockChartLegendIndicator | undefined = data.indicators.find((i: StockChartLegendIndicator): boolean =>
                    i.type === pane.type);
                return entry ? (
                    <div key={pane.type} className="sf-stock-chart-legend sf-stock-chart-legend-pane" role="group" aria-label={entry.name + ' legend'}
                        data-drawing-ui="true" style={{ left: pane.rect.x + 6, top: pane.rect.y + 2, background: s.background,
                            color: s.color, fontSize: s.fontSize }}>
                        <IndicatorEntry entry={entry} showParameters={s.showIndicatorParameters} allowToggle={s.toggleVisibility}
                            format={formats.price} onToggle={props.onToggleIndicator} />
                    </div>
                ) : null;
            }) : null}
        </>
    );
}
