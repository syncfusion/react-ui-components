
import type {
    StockChartDataTableSettingsProps, StockChartDrawingToolSettingsProps,
    StockChartLegendSettingsProps, StockChartPeriodProps,
    StockChartRangeNavigatorSettingsProps, StockChartToolbarSettingsProps, StockChartTooltipSettingsProps
} from './interfaces';

/**
 * Periods used when no `StockChartPeriods` child is supplied (EJ2 Stock Chart defaults).
 *
 * @private
 */
export const DEFAULT_PERIODS: StockChartPeriodProps[] = [
    { text: '1M', intervalType: 'Months', interval: 1 },
    { text: '3M', intervalType: 'Months', interval: 3 },
    { text: '6M', intervalType: 'Months', interval: 6 },
    { text: 'YTD', intervalType: 'YTD' },
    { text: '1Y', intervalType: 'Years', interval: 1 },
    { text: 'All', intervalType: 'All', selected: true }
];

/** @private */
export const TOOLBAR_DEFAULTS: Omit<Required<StockChartToolbarSettingsProps>, 'tools'> & { tools?: StockChartToolbarSettingsProps['tools'] } = {
    enable: true,
    tools: undefined,
    enablePeriodSelector: true,
    enableDateRangePicker: true,
    enableSeriesTypeSelector: true,
    enableTrendlineSelector: true,
    enableIndicatorSelector: true,
    enableExport: true,
    enablePrint: true,
    overflowMode: 'Scrollable',
    seriesTypes: ['Line', 'Spline', 'Hilo', 'HiloOpenClose', 'Candle'],
    trendlineTypes: ['None', 'Linear', 'Exponential', 'Logarithmic', 'Polynomial', 'Power', 'MovingAverage'],
    indicatorTypes: ['AccumulationDistribution', 'Atr', 'BollingerBands', 'Ema', 'Macd', 'Momentum', 'Rsi', 'Sma',
        'Stochastic', 'Tma'],
    exportTypes: ['PNG', 'JPEG', 'SVG', 'PDF', 'XLSX', 'CSV'],
    dateFormat: 'MMM d, y'
};

/** @private */
export const RANGE_NAVIGATOR_DEFAULTS: Required<Pick<StockChartRangeNavigatorSettingsProps,
'enable' | 'height' | 'seriesType' | 'allowSnapping' | 'enableDeferredUpdate' | 'disableRangeSelector'>> = {
    enable: true,
    height: '90px',
    seriesType: 'Area',
    allowSnapping: false,
    enableDeferredUpdate: false,
    disableRangeSelector: false
};

/** @private */
export const DRAWING_DEFAULTS: Required<Pick<StockChartDrawingToolSettingsProps,
'enable' | 'allowSelection' | 'allowEditing' | 'allowDelete' | 'magnet' | 'snapTarget' | 'snapToIndicators' | 'snapToTime' |
'snapThreshold' | 'stayInDrawingMode' | 'showManager' | 'historyLimit'>> = {
    enable: true,
    allowSelection: true,
    allowEditing: true,
    allowDelete: true,
    magnet: 'None',
    snapTarget: 'OHLC',
    snapToIndicators: true,
    snapToTime: true,
    snapThreshold: 12,
    stayInDrawingMode: false,
    showManager: false,
    historyLimit: 100
};

/**
 * Default Data Table settings.
 *
 * @private
 */
export const DATA_TABLE_DEFAULTS: Required<Omit<StockChartDataTableSettingsProps, 'priceFormat'>> = {
    enable: true,
    title: 'Data Table',
    columns: ['Date', 'Open', 'High', 'Low', 'Close', 'Volume', 'Change', 'ChangePercent'],
    sortDirection: 'Descending',
    allowSorting: true,
    allowFiltering: true,
    allowSearching: true,
    allowResizing: true,
    allowReordering: true,
    showColumnChooser: true,
    enableStickyHeader: true,
    enableVirtualization: true,
    allowSelection: true,
    allowCopy: true,
    allowExport: true,
    syncSelection: true,
    height: 360
};

/**
 * Default legend settings.
 *
 * @private
 */
export const LEGEND_DEFAULTS: Required<Omit<StockChartLegendSettingsProps, 'priceFormat' | 'volumeFormat' | 'dateFormat' |
'background' | 'color' | 'fontSize' | 'template'>> = {
    visible: true,
    mode: 'Detailed',
    position: 'TopLeft',
    expanded: true,
    showOhlc: true,
    showVolume: true,
    showChange: true,
    showIndicators: true,
    showIndicatorParameters: true,
    showComparisons: true,
    toggleVisibility: true,
    announceChanges: true
};

/**
 * Tooltip defaults (EJ2 `StockTooltipSettings`).
 *
 * @private
 */
export const TOOLTIP_DEFAULTS: Required<Omit<StockChartTooltipSettingsProps, 'template' | 'location' | 'fill' | 'headerText' | 'format' | 'textStyle'>> = {
    enable: false,
    showMarker: false,
    shared: true,
    opacity: 0.75,
    enableAnimation: true,
    duration: 300,
    fadeOutDuration: 1000,
    fadeOutMode: 'Move',
    enableTextWrap: false,
    showNearestPoint: true,
    border: { width: 0 },
    position: 'Fixed',
    showNearestTooltip: false,
    showHeaderLine: true
};

/**
 * Default scale state for the primary price axis.
 *
 * @private
 */
export const DEFAULT_SCALE: { scaleMode: 'Regular'; autoScale: boolean; invertScale: boolean } =
    { scaleMode: 'Regular', autoScale: true, invertScale: false };

/** @private */
export const DEFAULT_DISPLAY: { timeZone: string; showSessions: boolean; showInactivityGaps: boolean } =
    { timeZone: 'Local', showSessions: false, showInactivityGaps: true };

/** @private */
export const ROOT_DEFAULTS: {
    width: string | undefined; height: string | undefined; theme: 'Material'; locale: string; symbol: string; interval: string;
} = {
    width: undefined,
    height: undefined,
    theme: 'Material',
    locale: 'en-US',
    symbol: '',
    interval: ''
};
