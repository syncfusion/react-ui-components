/**
 * Stock Chart top toolbar: Series, Trendline, Indicators, Period Selector, Date Range Picker,
 * Print & Export (combined), and Table (compact, final position).
 * Controls are rendered in the approved order and emit actions; the toolbar owns no committed state.
 */
import { useCallback, useEffect, useRef, useState, type JSX, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';
import { DateRangePicker } from '@syncfusion/react-calendars';
import { PeriodSelector, type PeriodChangeEvent, type PeriodProps } from '../../period-selector';
import { pickedDayRange } from '../../period-selector/utils/period-utils';
import { moveToolbarFocus } from '../../drawing-tool/utils/toolbar-keys';
import type {
    StockChartExportType, StockChartIndicatorType, StockChartOverflowMode, StockChartSeriesType, StockChartTrendlineType
} from '../base/enum';
import { indicatorName, seriesTypeName, trendlineName } from '../utils/helper';
import { ToolbarMenu, type ToolbarMenuItem } from './ToolbarMenu';

/** @private */
export interface StockChartTopToolbarProps {
    id: string;
    enableRtl: boolean;
    locale: string;
    /* data table */
    showDataTable: boolean;
    dataTableOpen: boolean;
    onDataTable: () => void;
    /* period selector */
    showPeriodSelector: boolean;
    showDateRangePicker: boolean;
    dateFormat: string;
    overflowMode: StockChartOverflowMode;
    minimum: number | null;
    maximum: number | null;
    start: number | null;
    end: number | null;
    periods: PeriodProps[];
    onPeriodChange: (args: PeriodChangeEvent) => void;
    /* tools */
    showSeriesType: boolean;
    seriesTypes: StockChartSeriesType[];
    seriesType: StockChartSeriesType;
    onSeriesTypeChange: (type: StockChartSeriesType) => void;
    showTrendline: boolean;
    trendlineTypes: StockChartTrendlineType[];
    trendlineType: StockChartTrendlineType;
    onTrendlineChange: (type: StockChartTrendlineType) => void;
    showIndicators: boolean;
    indicatorTypes: StockChartIndicatorType[];
    indicators: StockChartIndicatorType[];
    onIndicatorToggle: (type: StockChartIndicatorType) => void;
    onClearIndicators: () => void;
    showExport: boolean;
    exportTypes: StockChartExportType[];
    onExport: (type: StockChartExportType) => void;
    showPrint: boolean;
    onPrint: () => void;
    /** No valid data: data-dependent tools are disabled. */
    hasData: boolean;
}

/** Properties of a toolbar icon. */
interface IconProps {
    d: string;
}

/**
 * Toolbar icon.
 *
 * @param {IconProps} props - Properties.
 * @returns {JSX.Element} The icon.
 */
function Icon(props: IconProps): JSX.Element {
    return (
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round">
            <path d={props.d} />
        </svg>
    );
}

/** Add (circled plus) icon of the Trendline, Indicators and series-type menus (StockChartOverall mockup). */
const ADD_ICON: string = 'M16 9 A7 7 0 1 1 2 9 A7 7 0 1 1 16 9 Z M9 5.5 V12.5 M5.5 9 H12.5';

/** Icon of the compact grid/table button. */
const TABLE_ICON: string = 'M2 3 H16 V15 H2 Z M2 7 H16 M2 11 H16 M7 3 V15';
const DATE_RANGE_ICON: string = 'M3 4 H15 V16 H3 Z M6 2 V6 M12 2 V6 M3 8 H15';
const TOOLBAR_SCROLL_DISTANCE: number = 120;

/** Whether the toolbar viewport can scroll in either direction. */
interface ToolbarScrollState {
    overflow: boolean;
    canScrollLeft: boolean;
    canScrollRight: boolean;
}

const EMPTY_TOOLBAR_SCROLL_STATE: ToolbarScrollState = { overflow: false, canScrollLeft: false, canScrollRight: false };

/**
 * Menu items of the technical indicator menu.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {ToolbarMenuItem[]} The items.
 */
function indicatorItems(props: StockChartTopToolbarProps): ToolbarMenuItem[] {
    const isOverlay: (t: StockChartIndicatorType) => boolean = (t: StockChartIndicatorType): boolean =>
        t === 'Sma' || t === 'Ema' || t === 'Tma' || t === 'BollingerBands';
    const item: (type: StockChartIndicatorType, group: string) => ToolbarMenuItem = (type: StockChartIndicatorType, group: string):
    ToolbarMenuItem => ({ id: type, text: indicatorName(type), type: 'checkbox', checked: props.indicators.indexOf(type) > -1, group });
    return [
        ...props.indicatorTypes.filter(isOverlay).map((type: StockChartIndicatorType): ToolbarMenuItem => item(type, 'Overlays')),
        ...props.indicatorTypes.filter((t: StockChartIndicatorType): boolean => !isOverlay(t))
            .map((type: StockChartIndicatorType): ToolbarMenuItem => item(type, 'Separate panes')),
        { id: '__clear', text: 'Remove all indicators', type: 'action', disabled: props.indicators.length === 0, group: ' ' }
    ];
}

/**
 * Combined Print & Export menu items.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {ToolbarMenuItem[]} The items.
 */
function printExportItems(props: StockChartTopToolbarProps): ToolbarMenuItem[] {
    const exportMenuItems: ToolbarMenuItem[] = props.showExport ? props.exportTypes.map((type: StockChartExportType): ToolbarMenuItem =>
        ({ id: type, text: type, type: 'action', disabled: !props.hasData })) : [];
    const printItem: ToolbarMenuItem | null = props.showPrint ? { id: '__print', text: 'Print', type: 'action', disabled: !props.hasData } : null;

    return [...exportMenuItems, ...(printItem ? [printItem] : [])];
}

/**
 * Series type, trendline, indicator, period selector, and table tools - in approved order.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {JSX.Element} The tools.
 */
function ChartTools(props: StockChartTopToolbarProps): JSX.Element {
    const seriesItems: ToolbarMenuItem[] = props.seriesTypes.map((type: StockChartSeriesType): ToolbarMenuItem => ({
        id: type, text: seriesTypeName(type), type: 'radio', checked: type === props.seriesType
    }));
    const trendItems: ToolbarMenuItem[] = props.trendlineTypes.map((type: StockChartTrendlineType): ToolbarMenuItem => ({
        id: type, text: trendlineName(type), type: 'radio', checked: type === props.trendlineType
    }));
    const count: string = props.indicators.length ? ' (' + props.indicators.length + ')' : '';
    const hasPrintOrExport: boolean = props.showPrint || props.showExport;
    const printExportMenuItems: ToolbarMenuItem[] = printExportItems(props);

    return (
        <>
            {/* Left group: Trendline, Indicators, Series, and Period Selector */}
            <div className="sf-stock-chart-toolbar-left" role="group" aria-label="Chart tools">
                {/* 1. Trendline */}
                {props.showTrendline && (
                    <ToolbarMenu id={props.id + '_trendline'} ariaLabel={'Trendline: ' + trendlineName(props.trendlineType)} title="Trendline"
                        active={props.trendlineType !== 'None'} label={<><Icon d={ADD_ICON} />
                            <span className="sf-stock-chart-tool-text">Trendline</span></>} items={trendItems} enableRtl={props.enableRtl}
                        disabled={!props.hasData}
                        onSelect={(item: ToolbarMenuItem): void => props.onTrendlineChange(item.id as StockChartTrendlineType)} />
                )}

                {/* 2. Indicators */}
                {props.showIndicators && (
                    <ToolbarMenu id={props.id + '_indicators'} title="Technical indicators" active={props.indicators.length > 0}
                        ariaLabel={'Technical indicators' + (props.indicators.length ? ', ' + props.indicators.length + ' active' : '')}
                        label={<><Icon d={ADD_ICON} />
                            <span className="sf-stock-chart-tool-text">{'Indicators' + count}</span></>}
                        items={indicatorItems(props)} keepOpenOnCheck={true} enableRtl={props.enableRtl} disabled={!props.hasData}
                        onSelect={(item: ToolbarMenuItem): void => (item.id === '__clear' ? props.onClearIndicators() :
                            props.onIndicatorToggle(item.id as StockChartIndicatorType))} />
                )}

                {/* 3. Series */}
                {props.showSeriesType && (
                    <ToolbarMenu id={props.id + '_seriesType'} ariaLabel={'Series type: ' + seriesTypeName(props.seriesType)}
                        title="Series type"
                        label={<><Icon d={ADD_ICON} /><span className="sf-stock-chart-tool-text">
                            {seriesTypeName(props.seriesType)}</span></>} items={seriesItems} enableRtl={props.enableRtl}
                        disabled={!props.hasData}
                        onSelect={(item: ToolbarMenuItem): void => props.onSeriesTypeChange(item.id as StockChartSeriesType)} />
                )}

                {/* 4. Period Selector */}
                {props.showPeriodSelector && (
                    <PeriodSelectorHost {...props} />
                )}
            </div>

            {/* Flexible spacer */}
            <div className="sf-stock-chart-toolbar-spacer" />

            {/* Right group: Date Range, Export/Print, Table */}
            <div className="sf-stock-chart-toolbar-right" role="group" aria-label="Export and data tools">
                {props.showDateRangePicker && (
                    <DateRangePickerHost {...props} />
                )}

                {/* Export and Print */}
                {hasPrintOrExport && printExportMenuItems.length > 0 && (
                    <ToolbarMenu id={props.id + '_printexport'}
                        ariaLabel={props.showExport && props.showPrint ? 'Export and Print' : props.showExport ? 'Export' : 'Print'}
                        title={props.showExport && props.showPrint ? 'Export and Print' : props.showExport ? 'Export' : 'Print'}
                        label={<span className="sf-stock-chart-tool-text">{props.showExport ? 'Export' : 'Print'}</span>}
                        items={printExportMenuItems} enableRtl={props.enableRtl}
                        disabled={!props.hasData}
                        onSelect={(item: ToolbarMenuItem): void => {
                            if (item.id === '__print') {
                                props.onPrint();
                            } else {
                                props.onExport(item.id as StockChartExportType);
                            }
                        }} />
                )}

                {/* Data Table */}
                {props.showDataTable && (
                    <button type="button" id={props.id + '_datatable'} className={'sf-stock-chart-tool-button sf-stock-chart-datatable-button sf-stock-chart-compact' +
                        (props.dataTableOpen ? ' sf-stock-chart-active' : '')} aria-label="Open data table" title="Data table" aria-haspopup="dialog"
                    aria-expanded={props.dataTableOpen} disabled={!props.hasData} onClick={props.onDataTable}>
                        <Icon d={TABLE_ICON} />
                        <span className="sf-stock-chart-tool-text">Table</span>
                    </button>
                )}
            </div>
        </>
    );
}

/**
 * Period Selector wrapper with date range picker.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {JSX.Element} The period selector.
 */
function PeriodSelectorHost(props: StockChartTopToolbarProps): JSX.Element {
    const hasBounds: boolean = props.minimum !== null && props.maximum !== null;
    if (!hasBounds) {
        return <></>;
    }
    return (
        <div className="sf-stock-chart-period-host">
            <PeriodSelector id={props.id + '_periodselector'} minimum={props.minimum as number} maximum={props.maximum as number}
                start={props.start} end={props.end} periods={props.periods} showDateRangePicker={false}
                width="max-content" dateFormat={props.dateFormat} overflowMode={props.overflowMode} locale={props.locale} enableRtl={props.enableRtl}
                ariaLabel="Period selector" onPeriodChange={props.onPeriodChange} />
        </div>
    );
}

/**
 * Date range picker aligned with the toolbar's right-side controls.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {JSX.Element | null} The picker.
 */
function DateRangePickerHost(props: StockChartTopToolbarProps): JSX.Element | null {
    if (props.minimum === null || props.maximum === null || props.maximum <= props.minimum) {
        return null;
    }

    const minimum: number = props.minimum;
    const maximum: number = props.maximum;
    const start: number = Math.max(minimum, Math.min(props.start ?? minimum, maximum));
    const end: number = Math.max(start, Math.min(props.end ?? maximum, maximum));
    const onChange: (value: [Date | null, Date | null]) => void = (value: [Date | null, Date | null]): void => {
        if (!value[0] || !value[1]) {
            return;
        }
        // Whole days: the end day is included and a single day is a valid range (SC-FUNC-10).
        const picked: { start: number; end: number } | null = pickedDayRange(value[0], value[1], minimum, maximum);
        if (picked) {
            props.onPeriodChange({
                cancel: false, period: null, index: -1, start: new Date(picked.start), end: new Date(picked.end), isInteraction: true
            });
        }
    };

    return (
        <div className="sf-stock-chart-date-range-host">
            <DateRangePicker id={props.id + '_dateRange'} className="sf-stock-chart-date-range-picker"
                value={[new Date(start), new Date(end)]} minDate={new Date(minimum)} maxDate={new Date(maximum)}
                format={props.dateFormat} dir={props.enableRtl ? 'rtl' : 'ltr'}
                placeholder="Date Range" clearButton={false} openOnFocus={false} pickerIcon={<Icon d={DATE_RANGE_ICON} />}
                inputProps={{ 'aria-label': 'Date Range' }} onChange={onChange} />
            <span className="sf-stock-chart-date-range-label" aria-hidden="true"
                onMouseDown={(event: ReactMouseEvent<HTMLSpanElement>): void => event.stopPropagation()}
                onClick={(event: ReactMouseEvent<HTMLSpanElement>): void => {
                    event.currentTarget.parentElement?.querySelector<HTMLElement>(
                        '.sf-stock-chart-date-range-picker .sf-input-icon[aria-label="select date range"]'
                    )?.click();
                }}>Date Range</span>
        </div>
    );
}

/**
 * The top toolbar: chart tools on the left and Date Range, Export/Print, and Table on the right.
 *
 * @param {StockChartTopToolbarProps} props - Properties.
 * @returns {JSX.Element} The toolbar.
 * @private
 */
export function StockChartTopToolbar(props: StockChartTopToolbarProps): JSX.Element {
    const viewportRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const trackRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const [scrollState, setScrollState] = useState<ToolbarScrollState>(EMPTY_TOOLBAR_SCROLL_STATE);
    const updateScrollState: () => void = useCallback((): void => {
        const viewport: HTMLDivElement | null = viewportRef.current;
        if (!viewport) { return; }
        const maxScroll: number = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        const scrollLeft: number = Math.max(0, viewport.scrollLeft);
        setScrollState({
            overflow: maxScroll > 1,
            canScrollLeft: scrollLeft > 1,
            canScrollRight: scrollLeft < maxScroll - 1
        });
    }, []);
    const scrollToolbar: (direction: -1 | 1) => void = useCallback((direction: -1 | 1): void => {
        const viewport: HTMLDivElement | null = viewportRef.current;
        if (!viewport) { return; }
        const maxScroll: number = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        viewport.scrollLeft = Math.min(maxScroll, Math.max(0, viewport.scrollLeft + (direction * Math.max(
            TOOLBAR_SCROLL_DISTANCE, Math.floor(viewport.clientWidth * 0.75)
        ))));
        updateScrollState();
    }, [updateScrollState]);

    useEffect((): (() => void) | void => {
        const viewport: HTMLDivElement | null = viewportRef.current;
        const track: HTMLDivElement | null = trackRef.current;
        if (!viewport) { return; }
        updateScrollState();
        const resizeObserver: ResizeObserver | null = typeof ResizeObserver === 'undefined' ? null :
            new ResizeObserver(updateScrollState);
        resizeObserver?.observe(viewport);
        if (track) { resizeObserver?.observe(track); }
        window.addEventListener('resize', updateScrollState);
        return (): void => {
            resizeObserver?.disconnect();
            window.removeEventListener('resize', updateScrollState);
        };
    }, [updateScrollState]);

    return (
        <div className="sf-stock-chart-top-toolbar" role="toolbar" aria-label="Stock chart toolbar"
            onKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => { moveToolbarFocus(e); }}>
            {scrollState.overflow && (
                <button type="button" className="sf-stock-chart-toolbar-nav-button" aria-label="Scroll toolbar left"
                    disabled={!scrollState.canScrollLeft} onClick={(): void => scrollToolbar(-1)}>
                    <Icon d="M11 3 L5 9 L11 15" />
                </button>
            )}
            <div ref={viewportRef} className="sf-stock-chart-toolbar-viewport" onScroll={updateScrollState}>
                <div ref={trackRef} className="sf-stock-chart-toolbar-track" dir={props.enableRtl ? 'rtl' : 'ltr'}>
                    <ChartTools {...props} />
                </div>
            </div>
            {scrollState.overflow && (
                <button type="button" className="sf-stock-chart-toolbar-nav-button" aria-label="Scroll toolbar right"
                    disabled={!scrollState.canScrollRight} onClick={(): void => scrollToolbar(1)}>
                    <Icon d="M7 3 L13 9 L7 15" />
                </button>
            )}
        </div>
    );
}
