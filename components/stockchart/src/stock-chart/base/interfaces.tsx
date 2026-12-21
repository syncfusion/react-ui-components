import type { JSX, ReactNode } from 'react';
import type { DataManager, Query } from '@syncfusion/react-data';
import type { ChartMouseEvent, PointClickEvent, ZoomEndEvent, ZoomStartEvent } from '@syncfusion/react-charts';
import type { HorizontalAlignment, VerticalAlignment } from '@syncfusion/react-base';
import type {
    StockChartDataTableColumn, StockChartDrawingPersistenceScope, StockChartDrawingToolType,
    StockChartExportType, StockChartFadeOutMode, StockChartIndicatorType, StockChartLegendMode, StockChartLegendPosition,
    StockChartMagnetMode, StockChartNavigatorSeriesType, StockChartOverflowMode,
    StockChartPeriodIntervalType, StockChartPointSelectSource, StockChartRangeSource, StockChartScaleMode,
    StockChartSeriesType, StockChartSnapTarget, StockChartTheme, StockChartTooltipPosition, StockChartTooltipSeriesCategory,
    StockChartTopToolbarToolType, StockChartTrendlineType, StockChartZoomToolbarItem, StockChartLabelIntersectMode,
    StockChartAxisLabelPosition, StockChartLabelPlacement,
    StockChartSortDirection, StockChartIndicatorPane, StockChartEdgeLabelPlacement,
    StockChartMarkerShape, StockChartCrosshairLineType, StockChartZoomMode, StockChartStripLineSizeType, StockChartZIndex,
    StockChartVerticalAlignment, StockChartToolbarVerticalAlignment, StockChartHorizontalAlignment,
    StockChartAxisValueType, StockChartAxisIntervalType,
    StockChartAxisSkeletonType, StockChartTextOverflow, StockChartFinancialField, StockChartDataLabelPosition,
    StockChartDataLabelIntersectMode,
    StockChartHighlightMode, StockChartAnnotationCoordinateUnit, StockChartTrendlineLegendShape, StockChartMacdType,
    StockChartEventMarkerType as EventMarkerType,
    StockChartEventMarkerPriceField,
    StockChartIndicatorChangeAction
} from './enum';
export type { StockChartEventMarkerType } from './enum';
import type { StockChartDrawingEvent, StockChartDrawingInput, StockChartDrawingTemplate } from '../../drawing-tool';
import type { StockChartNavigatorStyleProps, StockChartNavigatorTooltipProps } from './navigator-public';

/* ------------------------------------------------------------------ */
/* Shared models                                                       */
/* ------------------------------------------------------------------ */

/**
 * Defines animation settings for Stock Chart series and the Range Navigator series.
 */
export interface StockChartAnimationProps {
    /**
     * Enables or disables animated transitions when the associated series is rendered or updated.
     * When disabled, the associated content is displayed in its final state without an animation.
     *
     * @default true
     */
    enable?: boolean;
    /**
     * Specifies how long the animation runs, in milliseconds, before reaching its final rendered state.
     * This duration applies to the animation itself, separate from the configured start delay.
     *
     * @default 1000
     */
    duration?: number;
    /**
     * Specifies how long to wait, in milliseconds, after rendering begins before starting the animation.
     * The delay does not change the duration of the animation once it starts.
     *
     * @default 0
     */
    delay?: number;
}

/**
 * Defines the rendered width and height of a chart-sized element, in pixels.
 */
export interface StockChartSize {
    /**
     * Specifies the horizontal size of the chart, in pixels.
     */
    width: number;
    /**
     * Specifies the vertical size of the chart, in pixels.
     */
    height: number;
}

/**
 * Defines the empty space, in pixels, between the chart's outer bounds and its content.
 */
export interface StockChartMarginProps {
    /**
     * Specifies the empty space above the chart content, in pixels.
     * Increasing this value moves the chart content farther from the top edge of its container.
     *
     * @default 10
     */
    top?: number;
    /**
     * Specifies the empty space to the right of the chart content, in pixels.
     * Increasing this value moves the chart content farther from the right edge of its container.
     *
     * @default 10
     */
    right?: number;
    /**
     * Specifies the empty space below the chart content, in pixels.
     * Increasing this value moves the chart content farther from the bottom edge of its container.
     *
     * @default 10
     */
    bottom?: number;
    /**
     * Specifies the empty space to the left of the chart content, in pixels.
     * Increasing this value moves the chart content farther from the left edge of its container.
     *
     * @default 10
     */
    left?: number;
}

/**
 * Defines accessibility options for the Stock Chart.
 */
export interface StockChartAccessibilityProps {
    /**
     * Specifies the accessible label for the chart.
     * This value is automatically mapped to the DOM `aria-label` attribute and provides the chart description for screen readers.
     *
     * @default ''
     */
    ariaLabel?: string;
    /**
     * Specifies whether the chart container can receive keyboard focus.
     * Set this to `false` to exclude the chart container from the keyboard tab sequence, such as for a decorative chart.
     *
     * @default true
     */
    focusable?: boolean;
    /**
     * Specifies the ARIA role of the Stock Chart element. Helps assistive technologies understand the semantic purpose
     * of the chart (e.g., "img", "figure", "application"). If not set, the default role is inferred based on the element type.
     *
     * @default ''
     */
    role?: string;
    /**
     * Specifies the tab order of the chart container.
     * A value of `0` places the chart in the natural keyboard navigation sequence.
     *
     * @default 0
     */
    tabIndex?: number;
}

/**
 * Defines the configuration options for the focus outline displayed when the chart receives keyboard focus.
 */
export interface StockChartFocusOutlineProps {
    /**
     * Specifies the width of the focus outline, in pixels.
     * It controls the thickness of the outline rendered around the chart when it receives keyboard focus.
     *
     * @default 1.5
     */
    width?: number;
    /**
     * Specifies the color of the focus outline.
     * The value is used for the outline stroke when keyboard focus is visible.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the distance between the focus outline and the chart container, in pixels.
     * Positive values create additional visible separation around the container.
     *
     * @default 0
     */
    offset?: number;
}


/* ------------------------------------------------------------------ */
/* Declarative children                                                */
/* ------------------------------------------------------------------ */

/**
 * A Stock Chart series. The first series is the primary financial series: the range navigator, the trendline and the
 * technical indicators are bound to it.
 */
export interface StockChartSeriesProps {
    /**
     * Series name shown in the tooltip.
     * It identifies the financial series in tooltips and legend-related presentation.
     *
     * @default 'Price' for the primary series
     */
    name?: string;
    /**
     * Defines the type of series used to visualize the financial data. Supported Stock Chart series types include:
     * - `Line` - Renders the close price as a line.
     * - `Spline` - Renders the close price as a smooth curve.
     * - `Hilo` - Renders each bar as a high-low line.
     * - `HiloOpenClose` - Renders each bar as a high-low line with open and close ticks.
     * - `Candle` - Renders each bar as a candlestick.
     *
     * Changing this property updates the configured type; users can subsequently select another available type from the toolbar.
     *
     * @default 'Candle'
     */
    type?: StockChartSeriesType;
    /**
     * Supplies the financial records used to render the series, either directly as an array or through a `DataManager`.
     * The series maps each record's time and financial values through the configured field-name properties.
     *
     * @default ''
     */
    dataSource?: Object | DataManager;
    /**
     * Specifies the query applied to a `DataManager` data source to retrieve records for this series.
     * The query is used only when `dataSource` is a `DataManager`.
     *
     * @default ''
     */
    query?: Query | string;
    /**
     * Specifies the name of the field in the data source that maps values to the x-axis of the Stock Chart. This property
     * is essential for identifying which data dimension is plotted horizontally, such as categories, timestamps, or
     * numerical values.
     *
     * @default ''
     */
    xField?: string;
    /**
     * Specifies the data field name that contains the opening price value for each data point in the financial chart.
     * This value represents the price at the beginning of the time interval.
     *
     * @default 'open'
     */
    open?: string;
    /**
     * Specifies the data field name that contains the high price value for each data point in the financial chart.
     * This value represents the highest price reached during the time interval.
     *
     * @default 'high'
     */
    high?: string;
    /**
     * Specifies the data field name that contains the low price value for each data point in the financial chart.
     * This value represents the lowest price reached during the time interval.
     *
     * @default 'low'
     */
    low?: string;
    /**
     * Specifies the data field name that contains the closing price value for each data point in the financial chart.
     * This value represents the price at the end of the time interval.
     *
     * @default 'close'
     */
    close?: string;
    /**
     * Specifies the data source field that contains the volume value. This property supplies the Stock Chart's volume
     * presentation and legend and is used by technical indicators that require volume data.
     *
     * @default 'volume'
     */
    volume?: string;
    /**
     * Specifies the series stroke color, or the rising-bar fill color for financial series that render candles.
     * The color applies to the rendered series line or positive candle bodies, according to the series type.
     *
     * @default ''
     */
    fill?: string | null;
    /**
     * Specifies the fill color for bearish candles or points, where the closing price is lower than the opening price.
     * Commonly used to indicate downward price movement.
     *
     * @default ''
     */
    bearFillColor?: string | null;
    /**
     * Specifies the stroke thickness of the series, in pixels.
     * It controls the rendered line weight for series strokes.
     *
     * @default 1
     */
    width?: number;
    /**
     * Series opacity from `0` (transparent) to `1` (opaque).
     * The value affects the transparency of rendered series shapes and strokes.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Determines whether this series is rendered in the chart.
     * A hidden series is excluded from the visible plot while its configuration remains available.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Specifies the dash-and-gap pattern used for the series stroke; an empty value renders a solid stroke.
     * The pattern changes the appearance of line strokes without changing the plotted data.
     *
     * @default ''
     */
    dashArray?: string;
    /**
     * Drawing order of the series; higher values render above lower values.
     * Use it to control which overlapping series remains visually in front.
     *
     * @default 0
     */
    zOrder?: number;
    /**
     * Associates the series with a declared horizontal axis by its `name`; an unset value uses the primary axis.
     * The referenced axis must be declared as a Stock Chart child.
     *
     * @default null
     */
    xAxisName?: string | null;
    /**
     * Associates the series with a declared Stock Chart axis by its `name`; an unset value uses the primary price axis.
     * The referenced axis must be declared as a Stock Chart child.
     *
     * @default null
     */
    yAxisName?: string | null;
    /**
     * Specifies the fill color for bullish candles or points, where the closing price is higher than the opening price.
     * Commonly used to indicate upward price movement.
     *
     * @default ''
     */
    bullFillColor?: string | null;
    /**
     * Configures the border stroke drawn around supported financial series shapes.
     * The border settings affect shape outlines independently of the series fill color.
     *
     * @default { color: '', width: 0 }
     */
    border?: StockChartBorderProps;
    /**
     * Specifies animation settings for the Stock Chart series, including whether animation is enabled and its duration
     * and delay for smooth visual transitions.
     *
     * @default { enable: true, duration: 1000, delay: 0 }
     */
    animation?: StockChartAnimationProps;
    /**
     * Determines whether this series contributes an entry to the chart tooltip.
     * Disabling it leaves the series plotted but omits its tooltip entry.
     *
     * @default true
     */
    enableTooltip?: boolean;
    /**
     * Specifies a record field whose value is displayed in place of the configured series name in tooltip entries.
     * The field is read from the corresponding data record for each tooltip entry.
     *
     * @default ''
     */
    tooltipMappingName?: string;
    /**
     * Overrides the chart-level `tooltip.showNearestTooltip` setting for this series when deciding whether to show its nearest point.
     * This override affects this series only; other series continue to use their own or the chart-level setting.
     *
     * @default false
     */
    showNearestTooltip?: boolean;
}

/**
 * Defines one selectable period button and its interval for the Stock Chart period selector.
 */
export interface StockChartPeriodProps {
    /**
     * Label displayed on the period button.
     * This text identifies the selectable period in the toolbar.
     */
    text: string;
    /**
     * Unit used to calculate the period range.
     * Combined with `interval`, it determines the start of the displayed period.
     */
    intervalType: StockChartPeriodIntervalType;
    /**
     * Specifies the count of `intervalType` units used to calculate the period start; `YTD` and `All` do not use this count.
     * The count is interpreted in the selected unit, such as days, months, or years.
     *
     * @default 1
     */
    interval?: number;
    /**
     * Determines whether this button is selected when the period selector is first initialized.
     * The selected period determines the initial visible range.
     *
     * @default false
     */
    selected?: boolean;
    /**
     * Prevents interaction with this period button while it is disabled.
     * Disabled periods cannot be selected from the toolbar.
     *
     * @default false
     */
    disabled?: boolean;
}

/**
 * Configures visibility, contents, and overflow handling for the Stock Chart's top toolbar.
 */
export interface StockChartToolbarSettingsProps {
    /**
     * Determines whether the top toolbar is rendered.
     * When disabled, its period, date, series, indicator, trendline, and output controls are omitted.
     *
     * @default true
     */
    enable?: boolean;
    /**
     * Top toolbar tools to render. When omitted, all supported tools are rendered. When an empty array is provided, no tools are rendered. Invalid or duplicate values are safely ignored.
     *
     * @default ['DataTable', 'PeriodSelector', 'DateRangePicker', 'SeriesType', 'Trendline', 'Indicators', 'Export', 'Print']
     */
    tools?: StockChartTopToolbarToolType[];
    /**
     * Determines whether the period selector is shown in the toolbar.
     * This setting has an effect only when the top toolbar and the `PeriodSelector` tool are enabled.
     *
     * @default true
     */
    enablePeriodSelector?: boolean;
    /**
     * Determines whether the date-range picker is shown in the toolbar.
     * This setting has an effect only when the top toolbar and the `DateRangePicker` tool are enabled.
     *
     * @default true
     */
    enableDateRangePicker?: boolean;
    /**
     * Determines whether users can choose the financial series type from the toolbar.
     * The available choices are limited to the types listed in `seriesTypes`.
     *
     * @default true
     */
    enableSeriesTypeSelector?: boolean;
    /**
     * Determines whether the toolbar includes controls for adding or changing trendlines.
     * The available models are limited to the types listed in `trendlineTypes`.
     *
     * @default true
     */
    enableTrendlineSelector?: boolean;
    /**
     * Determines whether the toolbar includes controls for adding or changing technical indicators.
     * The available indicators are limited to the types listed in `indicatorTypes`.
     *
     * @default true
     */
    enableIndicatorSelector?: boolean;
    /**
     * Determines whether the toolbar includes the export-format menu.
     * The menu offers the formats listed in `exportTypes`.
     *
     * @default true
     */
    enableExport?: boolean;
    /**
     * Determines whether the toolbar includes the print command.
     * When omitted, users cannot invoke printing from the top toolbar.
     *
     * @default true
     */
    enablePrint?: boolean;
    /**
     * Specifies how period buttons are presented when they do not fit in the available toolbar space.
     * This setting applies to the period selector and does not change overflow handling for other toolbar items.
     *
     * @default 'Scrollable'
     */
    overflowMode?: StockChartOverflowMode;
    /**
     * Specifies the financial series types available for selection in the toolbar.
     * These choices populate the series-type selector when it is enabled.
     *
     * @default ['Line', 'Spline', 'Hilo', 'HiloOpenClose', 'Candle']
     */
    seriesTypes?: StockChartSeriesType[];
    /**
     * Specifies the trendline models available for selection in the toolbar.
     * These choices populate the trendline selector when it is enabled.
     *
     * @default ['None', 'Linear', 'Exponential', 'Logarithmic', 'Polynomial', 'Power', 'MovingAverage']
     */
    trendlineTypes?: StockChartTrendlineType[];
    /**
     * Specifies the technical indicators available for selection in the toolbar.
     * These choices populate the indicator selector when it is enabled.
     *
     * @default ['AccumulationDistribution', 'Atr', 'BollingerBands', 'Ema', 'Macd', 'Momentum', 'Rsi', 'Sma', 'Stochastic', 'Tma']
     */
    indicatorTypes?: StockChartIndicatorType[];
    /**
     * Specifies the file formats offered by the toolbar's export command.
     * The list determines which export options appear to the user.
     *
     * @default ['PNG', 'JPEG', 'SVG', 'PDF', 'XLSX', 'CSV']
     */
    exportTypes?: StockChartExportType[];
    /**
     * Specifies the date pattern used to format dates in the toolbar's date-range picker.
     * The pattern affects displayed date text, not the underlying selected dates.
     *
     * @default 'MMM d, y'
     */
    dateFormat?: string;
}

/**
 * Configures the Stock Chart's overview navigator and its range-selection interactions.
 */
export interface StockChartRangeNavigatorSettingsProps {
    /**
     * Determines whether the overview navigator is rendered below the main chart.
     * When disabled, the navigator overview and its range-selection controls are not displayed.
     *
     * @default true
     */
    enable?: boolean;
    /**
     * Specifies the rendered height of the Range Navigator, including its selected-range controls.
     * Changing it adjusts the vertical space reserved for the navigator beneath the plot.
     *
     * @default '90px'
     */
    height?: string;
    /**
     * Specifies the financial series style used to draw the overview in the navigator.
     * This changes the navigator preview without changing the primary series type in the main chart.
     *
     * @default 'Area'
     */
    seriesType?: StockChartNavigatorSeriesType;
    /**
     * Configures the Range Navigator series reveal animation.
     * The animation settings apply to the navigator preview when it is rendered or updated.
     *
     * @default { enable: true, duration: 1000, delay: 0 }
     */
    animation?: StockChartAnimationProps;
    /**
     * Specifies the controlled visible time range as its start and end dates. When supplied, apply `rangeChange` values to this prop to keep external state synchronized.
     *
     * @default null
     */
    selectedRange?: [Date, Date] | null;
    /**
     * Determines whether the navigator's range handles snap to the nearest available data point while being dragged.
     * The selected range therefore ends on data-backed time values.
     *
     * @default false
     */
    allowSnapping?: boolean;
    /**
     * Determines whether visible-range updates are committed only after the user finishes dragging a navigator handle.
     * While dragging, the committed chart range remains unchanged until the interaction ends.
     *
     * @default false
     */
    enableDeferredUpdate?: boolean;
    /**
     * Hides the controls used to select the visible range while retaining the navigator overview.
     * The overview remains visible for context but cannot be used to adjust the range.
     *
     * @default false
     */
    disableRangeSelector?: boolean;
    /**
     * Configures the tooltip displayed during Range Navigator interaction, including its content and appearance.
     * The tooltip is shown in response to interaction with the navigator's range handles.
     *
     * @default { enable: false, fill: '', textStyle: { color: '', size: '12px', fontFamily: '', fontWeight: '' }, format: '', displayMode: 'OnDemand' }
     */
    tooltip?: StockChartNavigatorTooltipProps;
    /**
     * Configures the colors and dimensions of navigator handles and selected or unselected regions.
     * These styles affect the navigator controls and selection overlay, not the main chart series.
     *
     * @default { thumbColor: '', thumbWidth: 20, thumbBorder: { width: 1, color: '' }, selectedRegionColor: '', unselectedRegionColor: '' }
     */
    navigatorStyleSettings?: StockChartNavigatorStyleProps;
}

/**
 * Defines the configuration options for drawing tools and drawing interactions.
 */
export interface StockChartDrawingToolSettingsProps {
    /**
     * Determines whether the drawing toolbar is rendered and users can create or interact with drawings.
     * When disabled, drawing tools are unavailable for chart interaction.
     *
     * @default true
     */
    enable?: boolean;
    /**
     * Specifies the collection of drawings displayed in the chart.
     *
     * This property can be used to programmatically manage drawings.
     *
     * @default [] (unless restored from persistence)
     */
    drawings?: StockChartDrawingInput[];
    /**
     * Specifies the active drawing tool.
     *
     * When this property changes, the corresponding tool is activated. Users can subsequently change the active tool through the drawing toolbar.
     *
     * @default 'Select'
     */
    activeTool?: StockChartDrawingToolType;
    /**
     * Specifies the drawing tools displayed in the toolbar.
     *
     * When omitted, all supported drawing tools are rendered. When an empty array is provided, no drawing tools are displayed. Invalid or duplicate values are ignored.
     *
     * @default All registered drawing tools
     */
    tools?: StockChartDrawingToolType[];
    /**
     * Determines whether users can select drawings on the chart.
     * This controls selection interactions independently of whether drawings are displayed.
     *
     * @default true
     */
    allowSelection?: boolean;
    /**
     * Determines whether users can move drawing anchors or change drawing properties.
     * When disabled, drawings can still be displayed but cannot be edited through the drawing interactions.
     *
     * @default true
     */
    allowEditing?: boolean;
    /**
     * Determines whether users can remove drawings through drawing interactions.
     * When disabled, the delete interaction is unavailable for displayed drawings.
     *
     * @default true
     */
    allowDelete?: boolean;
    /**
     * Specifies the magnet mode used when placing and editing drawing anchors.
     *
     * Users can temporarily toggle the configured magnet behavior by using the `Ctrl` or `Cmd` key.
     *
     * @default 'None'
     */
    magnet?: StockChartMagnetMode;
    /**
     * Specifies the price value to which drawing anchors snap.
     *
     * When set to `OHLC`, anchors snap to the nearest open, high, low, or close value.
     *
     * @default 'OHLC'
     */
    snapTarget?: StockChartSnapTarget;
    /**
     * Determines whether drawing anchors can snap to rendered technical-indicator values.
     * This setting is used together with the configured magnet mode and snap target.
     *
     * @default true
     */
    snapToIndicators?: boolean;
    /**
     * Determines whether drawing anchors align to available data-point times on the time axis.
     * It affects anchor placement and editing without changing the chart's time scale.
     *
     * @default true
     */
    snapToTime?: boolean;
    /**
     * Specifies the capture distance, in pixels, used by the weak magnet mode.
     * An anchor snaps when it is within this distance of a snap target.
     *
     * @default 12
     */
    snapThreshold?: number;
    /**
     * Enables or disables continuous drawing mode.
     *
     * When enabled, the active drawing tool remains selected after a drawing is completed.
     *
     * @default false
     */
    stayInDrawingMode?: boolean;
    /**
     * Determines whether the panel for reviewing and managing chart drawings is available.
     * When enabled, users can open the drawing manager alongside the drawing toolbar.
     *
     * @default false
     */
    showManager?: boolean;
    /**
     * Specifies the maximum number of undo and redo operations maintained in the drawing history.
     * Older history entries are discarded when the configured limit is exceeded.
     *
     * @default 100
     */
    historyLimit?: number;
    /**
     * Specifies the collection of drawing templates available to users.
     *
     * A template named `Default` is automatically applied to newly created drawings of the corresponding type.
     *
     * @default []
     */
    templates?: StockChartDrawingTemplate[];
    /**
     * Specifies the persistence settings used to store and restore drawings.
     * Persistence is disabled when this setting is omitted.
     */
    persistence?: StockChartDrawingPersistence;
}

/**
 * Defines the configuration options for persisting chart drawings across sessions.
 *
 * Drawings can be automatically stored and restored based on the configured persistence scope.
 */
export interface StockChartDrawingPersistence {
    /**
     * Determines whether drawings are saved to and restored from the configured browser storage provider.
     *
     * @default false
     */
    enabled?: boolean;
    /**
     * Specifies the scope used to store and restore drawings.
     *
     * Drawings can be persisted per symbol and interval, per symbol, or as a single shared set for all charts.
     *
     * @default 'SymbolInterval'
     */
    scope?: StockChartDrawingPersistenceScope;
    /**
     * Specifies the prefix used to form storage keys for the persisted drawing data.
     * The configured persistence scope and symbol or interval values are appended as applicable.
     *
     * @default 'sf-stockchart-drawings'
     */
    storageKey?: string;
    /**
     * Specifies the storage provider used to persist drawing data.
     *
     * By default, drawings are stored using `window.localStorage` when available.
     * A custom provider supplies the storage methods used to read, write, and remove persisted drawings.
     *
     * @default window.localStorage when available; null when unavailable
     */
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

/**
 * Defines the configuration options for the Data Table displayed in a modal Syncfusion Grid.
 *
 * The Data Table presents data points from the current visible range of the stock chart.
 */
export interface StockChartDataTableSettingsProps {
    /**
     * Determines whether the Data Table command is available from the top toolbar.
     *
     * The button is displayed at the beginning of the top toolbar.
     *
     * @default true
     */
    enable?: boolean;
    /**
     * Specifies the heading displayed in the Data Table modal dialog.
     * The heading appears above the grid in the opened Data Table.
     *
     * @default 'Data Table'
     */
    title?: string;
    /**
     * Specifies the columns displayed in the Data Table and their display order.
     * The listed columns determine which financial fields and calculated changes appear in the grid.
     *
     * @default ['Date', 'Open', 'High', 'Low', 'Close', 'Volume', 'Change', 'ChangePercent']
     */
    columns?: StockChartDataTableColumn[];
    /**
     * Specifies the initial sort direction of the Date column.
     *
     * When set to `Descending`, the most recent data point is displayed first.
     *
     * @default 'Descending'
     */
    sortDirection?: StockChartSortDirection;
    /**
     * Determines whether users can sort Data Table rows by column values.
     * Sorting changes the row order within the current visible-range data.
     *
     * @default true
     */
    allowSorting?: boolean;
    /**
     * Determines whether users can filter the rows displayed in the Data Table.
     * Filtering narrows the rows shown without changing the chart's underlying data range.
     *
     * @default true
     */
    allowFiltering?: boolean;
    /**
     * Determines whether the Data Table displays a search box for finding rows.
     * Search applies to the grid rows shown for the chart's current visible range.
     *
     * @default true
     */
    allowSearching?: boolean;
    /**
     * Determines whether users can change column widths by resizing the Data Table headers.
     * Resizing affects the grid layout and does not change the underlying column data.
     *
     * @default true
     */
    allowResizing?: boolean;
    /**
     * Determines whether users can change the displayed column order by dragging column headers.
     * Reordering changes the grid's column layout without changing the configured field values.
     *
     * @default true
     */
    allowReordering?: boolean;
    /**
     * Determines whether users can choose which columns are displayed in the Data Table.
     * The chooser affects the grid's visible columns, not the chart's series or data.
     *
     * @default true
     */
    showColumnChooser?: boolean;
    /**
     * Determines whether the column header remains visible as users scroll through Data Table rows.
     * This keeps column labels available while the grid's row viewport is scrolled.
     *
     * @default true
     */
    enableStickyHeader?: boolean;
    /**
     * Determines whether the grid renders only the rows needed in the viewport, reducing rendering work for large datasets.
     * Virtualization changes how rows are rendered, not which visible-range records the table represents.
     *
     * @default true
     */
    enableVirtualization?: boolean;
    /**
     * Determines whether users can select Data Table rows.
     * Selection can be synchronized with chart point selection when `syncSelection` is enabled.
     *
     * @default true
     */
    allowSelection?: boolean;
    /**
     * Determines whether users can copy selected cell content to the clipboard.
     * The command applies to selected grid cells and does not alter their values.
     *
     * @default true
     */
    allowCopy?: boolean;
    /**
     * Determines whether export commands are available from the Data Table.
     * When enabled, users can export the table's displayed data using the grid's export commands.
     *
     * @default true
     */
    allowExport?: boolean;
    /**
     * Enables synchronization between Data Table row selection and chart point selection.
     *
     * Selecting a row highlights the corresponding chart data point, and selecting a chart data point highlights the corresponding row.
     *
     * @default true
     */
    syncSelection?: boolean;
    /**
     * Specifies the height of the Data Table modal content, in pixels.
     * The configured height determines the vertical space available to the table in the dialog.
     *
     * @default 360
     */
    height?: number;
    /**
     * Specifies the number formatting options used for price-related columns. If omitted, prices are displayed with two decimal places.
     *
     * @default { maximumFractionDigits: 2 }
     */
    priceFormat?: Intl.NumberFormatOptions;
}

/**
 * Defines the data provided to a legend template.
 *
 * The legend data represents either the currently hovered, pinned, or latest visible data point along with its associated indicator and comparison values.
 */
export interface StockChartLegendData {
    /**
     * Specifies the time value of the data point represented by the legend.
     *
     * A value of `null` indicates that no data point is currently available.
     */
    time: number | null;
    /**
     * Indicates whether the legend data corresponds to the currently hovered data point.
     *
     * A value of `false` indicates that the legend is displaying information for the latest visible data point.
     */
    hover: boolean;
    /**
     * Indicates whether the legend is pinned to the current data point.
     */
    pinned: boolean;
    /**
     * Specifies the open price of the data point.
     */
    open: number;
    /**
     * Specifies the highest price of the data point.
     */
    high: number;
    /**
     * Specifies the lowest price of the data point.
     */
    low: number;
    /**
     * Specifies the close price of the data point.
     */
    close: number;
    /**
     * Specifies the trading volume of the data point.
     */
    volume: number;
    /**
     * Specifies the absolute price change relative to the previous data point.
     */
    change: number;
    /**
     * Specifies the percentage price change relative to the previous data point.
     */
    changePercent: number;
    /**
     * Specifies the collection of indicator values associated with the data point.
     */
    indicators: StockChartLegendIndicator[];
    /**
     * Specifies the collection of comparison series values associated with the data point.
     *
     * Each item represents the percentage change from the first visible data point in the corresponding comparison series.
     */
    comparisons: StockChartLegendComparison[];
}

/**
 * An indicator entry of the legend.
 */
export interface StockChartLegendIndicator {
    /**
     * Specifies the technical-indicator type represented by this legend entry.
     */
    type: StockChartIndicatorType;
    /**
     * Specifies the display name shown for this indicator in the legend.
     */
    name: string;
    /**
     * Provides the active indicator settings as a display-ready parameter string.
     */
    parameters: string;
    /**
     * Identifies whether this indicator is rendered over the price chart or in a separate pane.
     */
    pane: StockChartIndicatorPane;
    /**
     * Specifies the color used to render and identify this indicator in the legend.
     */
    color: string;
    /**
     * Indicates whether the indicator is visible.
     */
    visible: boolean;
    /**
     * Provides the named output values calculated for the indicator at the selected bar.
     */
    values: { name: string; value: number | null }[];
}

/**
 * A comparison series entry of the legend.
 */
export interface StockChartLegendComparison {
    /**
     * Specifies the comparison series name shown in the legend.
     */
    name: string;
    /**
     * Specifies the rendered color used to identify this comparison series.
     */
    color: string;
    /**
     * Indicates whether the comparison series is visible.
     */
    visible: boolean;
    /**
     * Close price at the selected bar, or `null` when unavailable.
     */
    close: number | null;
    /**
     * Change from the first visible bar, or `null` when unavailable.
     */
    changePercent: number | null;
}

/**
 * Legend configuration.
 */
export interface StockChartLegendSettingsProps {
    /**
     * Determines whether the price legend is rendered in the price pane.
     * When disabled, the legend and its OHLC, volume, change, indicator, and comparison entries are not rendered.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Specifies the amount of detail shown: `Compact` displays values only, while `Detailed` also includes labels, volume, and change.
     * This setting changes the legend presentation without changing the values it reports.
     *
     * @default 'Detailed'
     */
    mode?: StockChartLegendMode;
    /**
     * Specifies the corner of the price pane used to anchor the legend.
     * The legend remains positioned relative to the price pane as the chart layout changes.
     *
     * @default 'TopLeft'
     */
    position?: StockChartLegendPosition;
    /**
     * Specifies whether the legend's collapsible indicator and comparison sections start expanded.
     * Users can collapse or expand these sections from the legend when they are shown.
     *
     * @default true
     */
    expanded?: boolean;
    /**
     * Determines whether the legend includes the selected bar's open, high, low, and close values.
     * These values are shown for the bar represented by the current legend context.
     *
     * @default true
     */
    showOhlc?: boolean;
    /**
     * Determines whether the selected bar's volume is included in the legend.
     * The value follows the hovered, pinned, or latest visible bar shown by the legend.
     *
     * @default true
     */
    showVolume?: boolean;
    /**
     * Determines whether absolute and percentage price change are included in the legend.
     * Both values are presented for the bar represented by the current legend context.
     *
     * @default true
     */
    showChange?: boolean;
    /**
     * Determines whether technical-indicator entries are included in the legend.
     * Disabling it hides indicator entries without removing the indicators from the chart.
     *
     * @default true
     */
    showIndicators?: boolean;
    /**
     * Determines whether each indicator entry includes its active parameter values.
     * The parameter text supplements the entry name and calculated values.
     *
     * @default true
     */
    showIndicatorParameters?: boolean;
    /**
     * Determines whether comparison-series entries are included in the legend.
     * Disabling it hides comparison entries without removing those series from the chart.
     *
     * @default true
     */
    showComparisons?: boolean;
    /**
     * Enables legend interactions that toggle the visibility of indicators and comparison series.
     * These interactions change chart visibility while leaving the legend configuration intact.
     *
     * @default true
     */
    toggleVisibility?: boolean;
    /**
     * Specifies `Intl.NumberFormat` options used for price and change values in the legend.
     * These options affect displayed numeric text and do not change the underlying values.
     *
     * @default { minimumFractionDigits: 2, maximumFractionDigits: 2 }
     */
    priceFormat?: Intl.NumberFormatOptions;
    /**
     * Specifies `Intl.NumberFormat` options used for volume values in the legend.
     * These options affect displayed volume text and do not change the underlying volume data.
     *
     * @default { notation: 'compact', maximumFractionDigits: 2 }
     */
    volumeFormat?: Intl.NumberFormatOptions;
    /**
     * Date formatting options for the bar time. If omitted, daily bars show dates and intraday bars show dates and times.
     * The options affect the time text shown by the legend for its current bar.
     *
     * @default Date-only for daily bars; date and time for intraday bars
     */
    dateFormat?: Intl.DateTimeFormatOptions;
    /**
     * Specifies the legend background color; when unset or transparent, no opaque background is painted.
     * The setting controls the legend panel background, not the chart plot-area background.
     *
     * @default 'transparent'
     */
    background?: string;
    /**
     * Specifies the legend text color; when omitted, text uses the active theme's color.
     * The color applies to legend labels and values.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the CSS font size applied to text in the legend.
     * It changes legend text sizing without affecting axis or tooltip typography.
     *
     * @default '12px'
     */
    fontSize?: string;
    /**
     * Determines whether changes to legend values for keyboard-selected bars are announced to screen readers.
     * This setting controls announcements and does not change the displayed legend values.
     *
     * @default true
     */
    announceChanges?: boolean;
    /**
     * Renders custom price-legend content using the current legend data; when omitted, the built-in price legend is rendered.
     * The callback receives the time, OHLC, volume, change, indicator, and comparison values for the legend context.
     */
    template?: (data: StockChartLegendData) => ReactNode;
}

/**
 * Defines the appearance and behavior of axis labels.
 */
export interface StockChartAxisLabelProps {
    /**
     * Enables or disables rendering of axis labels.
     * It affects the labels generated for this axis without hiding the axis line or tick marks.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Used to format the axis label. This property accepts global string formats such as `C`, `n1`, `P`, etc.
     * It also accepts placeholders like `{value}°C`, where `{value}` represents the axis label (e.g., 20°C).
     *
     * @default ''
     */
    format?: string;
    /**
     * Specifies the font family used to render text on this axis.
     * The setting applies to this axis's labels and not to other chart text.
     *
     * @default ''
     */
    fontFamily?: string;
    /**
     * Specifies the font size used for axis label text, using a CSS size value.
     * It changes the rendered label size while leaving the axis scale unchanged.
     *
     * @default ''
     */
    fontSize?: string;
    /**
     * Specifies the font style applied to the axis labels, such as `Normal` or `Italic`.
     * This setting changes label typography without affecting their values or positions.
     *
     * @default ''
     */
    fontStyle?: string;
    /**
     * Specifies the font weight applied to the axis labels, such as `Normal` or `Bold`.
     * The weight is applied to labels generated for this axis.
     *
     * @default ''
     */
    fontWeight?: string;
    /**
     * Specifies the color used to draw axis label text.
     * The color affects the label text rather than the axis line or grid lines.
     *
     * @default ''
     */
    color?: string;
    /**
     * The `padding` property adjusts the distance to ensure a clear space between the axis labels and the axis line.
     *
     * @default 5
     */
    padding?: number;
    /**
     * Specifies the angle in degrees to rotate the axis label text.
     * A positive value rotates the label clockwise, and a negative value rotates it counterclockwise.
     *
     * @default 0
     */
    rotationAngle?: number;
    /**
     * Specifies the opacity of the axis labels, where `0` is fully transparent and `1` is fully opaque.
     * It affects label visibility only, not the opacity of the axis line or grid lines.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * The `edgeLabelPlacement` property ensures that labels positioned at the edges of the axis do not overlap with the
     * axis boundaries or other chart elements, offering several options to improve Stock Chart readability by managing
     * edge labels effectively. Available options are:
     * - `None`: No action is performed on edge labels.
     * - `Hide`: Edge labels are hidden to prevent overlap.
     * - `Shift`: Edge labels are shifted to fit within the axis bounds without overlapping.
     *
     * @default 'Shift'
     */
    edgeLabelPlacement?: StockChartEdgeLabelPlacement;
    /**
     * Specifies the action to take when axis labels intersect with each other.
     * The available options are:
     * - `None`: Shows all labels without any modification.
     * - `Hide`: Hides the label if it intersects with another label.
     * - `Trim`: Trims the label text to fit within the available space.
     * - `Wrap`: Wraps the label text to fit within the available space.
     * - `MultipleRows`: Displays the label text in multiple rows to avoid intersection.
     * - `Rotate45`: Rotates the label text by 45 degrees to avoid intersection.
     * - `Rotate90`: Rotates the label text by 90 degrees to avoid intersection.
     *
     * @default 'Trim'
     */
    intersectAction?: StockChartLabelIntersectMode;
    /**
     * Specifies the skeleton format used for processing date-time values.
     *
     * @default ''
     */
    skeleton?: string;
    /**
     * The `position` property determines where the Stock Chart axis labels are rendered in relation to the axis line.
     *
     * Available options:
     * - `Inside`: Renders the labels inside the axis line.
     * - `Outside`: Renders the labels outside the axis line.
     *
     * @default 'Outside'
     */
    position?: StockChartAxisLabelPosition;
    /**
     * The `placement` property controls where category-axis labels are rendered in relation to the axis ticks.
     *
     * Available options:
     * - `BetweenTicks`: Renders the label between the axis ticks.
     * - `OnTicks`: Renders the label directly on the axis ticks.
     *
     * @default 'BetweenTicks'
     */
    placement?: StockChartLabelPlacement;
    /**
     * When set to `true`, axis labels automatically wrap to fit within the width defined by `maxLabelWidth`. This helps
     * maintain readability by preventing label overflow, especially when labels are long or the Stock Chart has limited
     * space.
     *
     * @default false
     */
    enableWrap?: boolean;
    /**
     * When set to `true`, axis labels are trimmed based on the `maxLabelWidth` setting. This helps prevent label
     * overflow and ensures a cleaner layout, especially when labels are long or space is limited on the Stock Chart.
     *
     * @default false
     */
    enableTrim?: boolean;
    /**
     * Specifies the maximum width of an axis label.
     *
     * @default 34
     */
    maxLabelWidth?: number;
    /**
     * Determines the alignment of the text within its container.
     *
     * Available options:
     * - `Left`: Aligns the text to the left.
     * - `Center`: Aligns the text to the center.
     * - `Right`: Aligns the text to the right.
     *
     * @default 'Center'
     */
    align?: StockChartHorizontalAlignment;
    /**
     * A callback function that allows for custom rendering of Stock Chart axis labels. It is invoked for each axis
     * label and receives the label's properties: `value` is the numeric value, and `text` is the current formatted
     * text.
     *
     * Available arguments:
     * - `value`: The numeric value of the axis label.
     * - `text`: The current formatted text of the axis label.
     *
     * @param {number} value - The numeric value of the axis label.
     * @param {string} text - The current formatted text of the axis label.
     * @default null
     */
    formatter?: (value: number, text: string) => string | boolean | HTMLElement;
    /**
     * Specifies a custom HTML template for rendering axis labels.
     * The template supports expressions using the axis label value and text.
     *
     * @default ''
     */
    template?: string | Function;
    /**
     * The `border` property allows customization of the border for axis labels.
     * It includes options to set the color, width, and dash pattern of the border.
     *
     * @default {color: '', width: 0, dashArray: ''}
     */
    border?: StockChartBorderProps;
}

/**
 * Configures the appearance of major grid lines drawn across the plot at primary axis intervals.
 */
export interface StockChartMajorGridLinesProps {
    /**
     * Specifies the stroke color of major grid lines.
     * This color is applied to the grid lines at major intervals on the associated axis.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the stroke width of major grid lines, in pixels.
     * It changes line thickness without changing the spacing of major intervals.
     *
     * @default null
     */
    width?: number | null;
    /**
     * Specifies the dash-and-gap pattern used to draw major grid lines.
     * An empty pattern leaves the major grid lines solid.
     *
     * @default ''
     */
    dashArray?: string;
    /**
     * Determines whether major grid lines are drawn across the plot area.
     * This setting applies to the major intervals of the associated axis.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Specifies the opacity of major grid lines, from `0` (transparent) to `1` (opaque).
     * It affects only the major grid-line strokes.
     *
     * @default null
     */
    opacity?: number;
    /**
     * Specifies the blur radius, in pixels, applied to the major grid-line shadow.
     * A larger radius produces a softer shadow around major grid lines.
     *
     * @default null
     */
    shadowBlur?: number;
    /**
     * Specifies the color used to render the major grid-line shadow.
     * The setting changes the shadow color without changing the grid-line stroke.
     *
     * @default null
     */
    shadowColor?: string;
    /**
     * Specifies the horizontal displacement of the major grid-line shadow, in pixels.
     * Positive and negative offsets move the shadow to opposite sides of its grid line.
     *
     * @default null
     */
    shadowOffsetX?: number;
    /**
     * Specifies the vertical displacement of the major grid-line shadow, in pixels.
     * Positive and negative offsets move the shadow above or below its grid line.
     *
     * @default null
     */
    shadowOffsetY?: number;
}

/**
 * Configures the appearance of minor grid lines drawn between primary axis intervals.
 */
export interface StockChartMinorGridLinesProps {
    /**
     * Specifies the stroke color of minor grid lines.
     * This color is applied to grid lines between the associated axis's major intervals.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the stroke width of minor grid lines, in pixels.
     * It changes minor line thickness without changing their placement.
     *
     * @default 0.7
     */
    width?: number;
    /**
     * Specifies the dash-and-gap pattern used to draw minor grid lines.
     * An empty pattern leaves the minor grid lines solid.
     *
     * @default ''
     */
    dashArray?: string;
    /**
     * Determines whether minor grid lines are drawn across the plot area.
     * This setting applies to the subdivisions between major intervals.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Specifies the opacity of minor grid lines, from `0` (transparent) to `1` (opaque).
     * It affects only the minor grid-line strokes.
     *
     * @default null
     */
    opacity?: number;
}

/**
 * Configures the marks drawn at major axis intervals.
 */
export interface StockChartMajorTickLinesProps {
    /**
     * Specifies the stroke color of major tick marks.
     * The color is applied to tick marks at major intervals on the associated axis.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the stroke width of major tick marks, in pixels.
     * It changes the mark thickness without changing axis interval spacing.
     *
     * @default 0
     */
    width?: number;
    /**
     * Specifies the length of major tick marks extending from the axis, in pixels.
     * This controls how far each major mark projects from the axis line.
     *
     * @default 5
     */
    height?: number;
}

/**
 * Configures the marks drawn at minor axis intervals.
 */
export interface StockChartMinorTickLinesProps {
    /**
     * Specifies the stroke color of minor tick marks.
     * The color is applied to tick marks at minor intervals on the associated axis.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the stroke width of minor tick marks, in pixels.
     * It changes the mark thickness without changing minor interval spacing.
     *
     * @default 0.7
     */
    width?: number;
    /**
     * Specifies the length of minor tick marks extending from the axis, in pixels.
     * This controls how far each minor mark projects from the axis line.
     *
     * @default 5
     */
    height?: number;
}

/**
 * Defines the configuration options for an axis title.
 */
export interface StockChartAxisTitleProps extends StockChartFontProps {
    /**
     * Specifies the text content of the axis title.
     *
     * @default ''
     */
    text?: string;
    /**
     * Specifies the padding between the axis title and the axis labels.
     *
     * @default 5
     */
    padding?: number;
    /**
     * Defines an angle for rotating the axis title. By default, the angle is calculated based on the position and orientation of the axis.
     *
     * @default null
     */
    rotationAngle?: number;
    /**
     * Determines the alignment of the axis title within its container.
     *
     * Available options:
     * - `Left`: Aligns the axis title to the left.
     * - `Center`: Aligns the axis title to the center.
     * - `Right`: Aligns the axis title to the right.
     *
     * @default 'Center'
     */
    align?: StockChartHorizontalAlignment;
    /**
     * Controls how the axis title behaves when it overflows its container.
     *
     * Available options:
     * - `Wrap`: Wraps the axis title to the next line.
     * - `Trim`: Trims the overflowed axis title.
     * - `None`: Displays the axis title even if it overlaps other elements.
     *
     * @default 'Wrap'
     */
    overflow?: StockChartTextOverflow;
    /**
     * Determines whether the Stock Chart axis title is rendered.
     * Hiding the title leaves the axis line and its labels visible.
     *
     * @default true
     */
    visible?: boolean;
}

/**
 * Series marker configuration.
 */
export interface StockChartMarkerProps {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * Shows or hides markers.
     * When visible, a marker is rendered for supported data points in the series.
     *
     * @default false
     */
    visible?: boolean;
    /**
     * Specifies the vertical size of each series marker, in pixels.
     * The value controls marker height around each supported data point.
     *
     * @default 5
     */
    height?: number;
    /**
     * Specifies the horizontal size of each series marker, in pixels.
     * The value controls marker width around each supported data point.
     *
     * @default 5
     */
    width?: number;
    /**
     * Specifies the shape of the marker used in the Stock Chart series. Available options:
     * * `Circle` - Circular marker.
     * * `Rectangle` - Rectangular marker.
     * * `Triangle` - Triangular marker.
     * * `Diamond` - Diamond-shaped marker.
     * * `HorizontalLine` - Horizontal line marker.
     * * `VerticalLine` - Vertical line marker.
     * * `Pentagon` - Pentagon-shaped marker.
     * * `InvertedTriangle` - Inverted triangle marker.
     * * `Image` - Custom image marker.
     * * `Star` - Star-shaped marker.
     * * `Cross` - Cross-shaped marker.
     * * `Plus` - Plus-shaped marker.
     * * `None` - Disables the marker.
     *
     * @default null
     */
    shape?: StockChartMarkerShape | null;
    /**
     * Determines whether the marker should be filled with the series color. When set to `true`, the marker is filled
     * using the corresponding series color, enhancing visual distinction. When set to `false`, the marker is rendered
     * with no fill or its default styling.
     *
     * @default false
     */
    filled?: boolean;
    /**
     * Sets the fill color of the marker. Accepts valid CSS color values such as hex codes or RGBA. Defaults to the
     * series color if not specified.
     *
     * @default ''
     */
    fill?: string | null;
    /**
     * When set to `true`, markers are visually emphasized on hover or selection, enhancing visibility and user feedback
     * during data exploration.
     *
     * @default true
     */
    highlightable?: boolean;
    /**
     * Configures the outline color, width, and dash pattern drawn around each marker.
     * The border changes the marker outline without changing its fill color.
     *
     * @default { color: '', width: 2, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Marker opacity from `0` (transparent) to `1` (opaque).
     * The value controls the transparency of rendered markers.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Specifies the horizontal (`x`) and vertical (`y`) displacement of each marker from its data point, in pixels.
     * The offsets move the rendered marker relative to its plotted point.
     *
     * @default { x: 0, y: 0 }
     */
    offset?: { x?: number; y?: number };
    /**
     * Specifies the image URL used to render a marker when `shape` is `Image`.
     * This URL is ignored for other marker shapes.
     *
     * @default ''
     */
    imageUrl?: string;
}

/**
 * Defines the configuration options for the stock chart crosshair.
 */
export interface StockChartCrosshairProps {
    /**
     * Enables or disables the crosshair.
     * When set to `true`, the crosshair lines are visible.
     *
     * @default false
     */
    enable?: boolean;
    /**
     * Specifies the visual style of the crosshair lines.
     * Use `color`, `width`, `dashArray`, and `opacity` to customize the line appearance.
     *
     * @default { color: '', width: 1, dashArray: '' }
     */
    lineStyle?: StockChartCrosshairLineStyleProps;
    /**
     * Specifies whether the crosshair renders a horizontal line, a vertical line, or both.
     *
     * Available options:
     * - `Both`: Displays both vertical and horizontal lines.
     * - `Vertical`: Displays only the vertical line.
     * - `Horizontal`: Displays only the horizontal line.
     *
     * @default 'Both'
     */
    lineType?: StockChartCrosshairLineType;
    /**
     * Highlights the entire category range on hover. This option is applicable only for category axes.
     *
     * @default false
     */
    highlightCategory?: boolean;
    /**
     * Specifies whether the crosshair should snap to the nearest data point or follow the mouse pointer.
     *
     * When `false`, the crosshair freely follows the pointer's X and Y coordinates across the Stock Chart.
     *
     * @default true
     */
    snap?: boolean;
}

/**
 * Configures the color, width, dash pattern, and opacity of the Stock Chart crosshair lines.
 */
export interface StockChartCrosshairLineStyleProps {
    /**
     * Specifies the color of the Stock Chart crosshair lines. Accepts any valid CSS color string, including hexadecimal,
     * RGB, or RGBA formats.
     *
     * @default ''
     */
    color?: string;
    /**
     * Sets the width of the crosshair lines, in pixels.
     *
     * @default 1
     */
    width?: number;
    /**
     * Defines the dash pattern for the Stock Chart crosshair lines. Accepts a string of numbers that specify the lengths
     * of dashes and gaps (e.g., "5,3").
     *
     * @default '5,5'
     */
    dashArray?: string;
    /**
     * Sets the transparency level of the Stock Chart crosshair lines. Accepts a value from `0` (fully transparent) to
     * `1` (fully opaque).
     *
     * @default 1
     */
    opacity?: number;
}

/**
 * Defines the configuration options for a crosshair tooltip.
 */
export interface StockChartCrosshairTooltipProps {
    /**
     * When set to `true`, a tooltip is displayed at the axis intersection point when the crosshair is active.
     *
     * @default false
     */
    enable?: boolean;
    /**
     * Specifies the fill color behind the crosshair tooltip text.
     * The fill is applied to the tooltip background and not to the crosshair lines.
     *
     * @default ''
     */
    fill?: string;
    /**
     * Specifies the text style applied to the crosshair tooltip content.
     * The settings control typography for values shown by the crosshair tooltip.
     *
     * @default { fontStyle: 'Normal', fontSize: '', fontWeight: 'Normal', color: '', fontFamily: '', opacity: 1 }
     */
    textStyle?: StockChartFontProps;
    /**
     * Formatter for the crosshair axis tooltip text.
     *
     * @param {number} value - The numeric value at the crosshair on the axis.
     * @param {string} text - The current formatted text of the axis tooltip.
     * @returns {string | boolean} A string to override the tooltip text, or a boolean to keep it unchanged.
     *
     * @default null
     */
    formatter?: (value: number, text: string) => string | boolean;
}

/**
 * Configures the zooming and panning interactions available on the Stock Chart.
 */
export interface StockChartZoomSettingsProps {
    /**
     * Enables zooming by selecting a rectangular region within the chart area.
     * Users can click and drag to define the region they want to zoom into.
     *
     * @default false
     */
    selectionZoom?: boolean;
    /**
     * Enables zooming with pinch gestures on touch-enabled devices.
     * Users can pinch in to zoom in and pinch out to zoom out.
     *
     * @default false
     */
    pinchZoom?: boolean;
    /**
     * Enables Stock Chart zooming using the mouse wheel for desktop users.
     * Scroll up to zoom in and scroll down to zoom out.
     *
     * @default false
     */
    mouseWheelZoom?: boolean;
    /**
     * Enables chart panning without requiring toolbar interaction.
     * When enabled, users can pan a zoomed chart directly by clicking and dragging.
     *
     * @default false
     */
    pan?: boolean;
    /**
     * Specifies the zooming direction for Stock Chart interactions.
     *
     * This property controls which axes can be zoomed when using the Stock Chart's zoom features. Selecting the
     * appropriate mode allows users to focus on specific dimensions of the data.
     *
     * Available options:
     * - `XY`: Enables both horizontal and vertical zooming, allowing zooming in any direction.
     * - `X`: Enables horizontal zooming only, restricting zoom operations to the X-axis.
     * - `Y`: Enables vertical zooming only, restricting zoom operations to the Y-axis.
     *
     * The `selectionZoom` property must be set to `true` for this setting to take effect.
     *
     * @default 'XY'
     */
    mode?: StockChartZoomMode;
    /**
     * Provides configuration settings for the zoom toolbar displayed on the chart.
     * The toolbar controls the Stock Chart's visible range and stays synchronized with its navigator and period selector.
     *
     * @default { visible: false, items: ['ZoomIn', 'ZoomOut', 'Pan', 'Reset'] }
     */
    toolbar?: StockChartZoomToolbarProps;
}

/**
 * Configures the visibility, commands, and position of the zoom toolbar.
 */
export interface StockChartZoomToolbarProps {
    /**
     * Determines whether the zoom toolbar is displayed.
     *
     * @default false
     */
    visible?: boolean;
    /**
     * Defines the set of interactive tools available in the zoom toolbar.
     *
     * @default ['ZoomIn', 'ZoomOut', 'Pan', 'Reset']
     */
    items?: StockChartZoomToolbarItem[];
    /**
     * Customizes the position of the zoom toolbar within the chart area.
     *
     * @default { hAlign: 'Right', vAlign: 'Top', x: 0, y: 0 }
     */
    position?: {
        hAlign?: StockChartHorizontalAlignment;
        vAlign?: StockChartToolbarVerticalAlignment;
        x?: number;
        y?: number;
    };
}

/**
 * Strip line configuration.
 */
export interface StockChartStripLineProps {
    /**
     * Specifies the range and dimensions of the strip line on the axis. The range defines where the strip line begins,
     * its width or height, and how its size is calculated. For a Stock Chart time axis, `start` and `end` accept dates
     * or timestamps; use `startValue` and `endValue` for numeric axis bounds.
     */
    range?: {
        start: Date | number; end: Date | number; size?: number;
        sizeType?: StockChartStripLineSizeType;
    };
    /**
     * Customizes the visual appearance of the Stock Chart strip line, including its color, dash pattern, and drawing
     * order, so the highlighted range can stand out or blend in with the chart.
     *
     * @default { color: '#808080', dashArray: '', zIndex: 'Behind' }
     */
    style?: { color?: string; dashArray?: string; zIndex?: StockChartZIndex };
    /**
     * Specifies the lower numeric axis value where a value-based strip line begins.
     * Together with `endValue`, it defines the strip-line extent on a numeric axis.
     *
     * @default null
     */
    startValue?: number;
    /**
     * Specifies the upper numeric axis value where a value-based strip line ends.
     * Together with `startValue`, it defines the strip-line extent on a numeric axis.
     *
     * @default null
     */
    endValue?: number;
    /**
     * Specifies the fill color of the strip-line region.
     * This color is used for the region between the configured strip-line bounds.
     *
     * @default '#808080'
     */
    color?: string;
    /**
     * Determines whether the strip-line region or marker is rendered on the axis.
     * When disabled, the configured strip-line bounds remain inactive and are not drawn.
     *
     * @default false
     */
    visible?: boolean;
    /**
     * Specifies the strip-line fill opacity, from `0` (transparent) to `1` (opaque).
     * The value controls the transparency of the strip-line fill.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Specifies the dash-and-gap pattern used for the strip-line border.
     * An empty pattern renders a solid border.
     *
     * @default ''
     */
    dashArray?: string;
    /**
     * Specifies the stroke color of the strip-line border.
     * This color controls the outline independently from the region fill.
     *
     * @default ''
     */
    borderColor?: string;
    /**
     * Specifies the stroke width of the strip-line border, in pixels.
     * It changes the outline thickness without changing the strip-line bounds.
     *
     * @default 1
     */
    borderWidth?: number;
    /**
     * Configures the text displayed alongside the strip line. Use this label to add descriptive text to the highlighted
     * range; its font, rotation, and alignment can be configured with the related text properties.
     *
     * @default ''
     */
    text?: string;
    /**
     * Configures the font and opacity used to render the strip-line label.
     * The style affects label text and not the strip-line border.
     *
     * @default { color: '', fontFamily: '', fontSize: '', fontStyle: '', fontWeight: '', opacity: 1 }
     */
    textStyle?: StockChartFontProps;
    /**
     * Specifies the rotation angle of the strip-line label, in degrees.
     * The angle changes label orientation while leaving the strip-line geometry unchanged.
     *
     * @default null
     */
    rotation?: number;
    /**
     * Specifies the vertical alignment of the strip-line label within the strip-line region.
     * The alignment controls where the label sits between the region's top and bottom.
     *
     * @default 'Middle'
     */
    verticalAlignment?: StockChartVerticalAlignment;
    /**
     * Specifies the horizontal alignment of the strip-line label within the strip-line region.
     * The alignment controls where the label sits between the region's left and right edges.
     *
     * @default 'Center'
     */
    horizontalAlignment?: StockChartHorizontalAlignment;
}

/**
 * Defines the configuration options for a stock chart axis.
 */
export interface StockChartAxisType<TValue extends number | Date = number> {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * A unique identifier for the axis. To associate an axis with a series, set this name in the series' `xAxisName` or
     * `yAxisName`.
     *
     * @default ''
     */
    name?: string;
    /**
     * Specifies the type of data the Stock Chart axis represents to ensure appropriate rendering.
     *
     * Available options:
     * - `Double`: Numeric axis for numerical data.
     * - `DateTime`: Date-time axis for temporal data.
     * - `Category`: Category axis for categorical data.
     * - `Logarithmic`: Logarithmic axis for data with a wide range of values. Logarithmic axes require positive values.
     *
     * @default 'Double'
     */
    valueType?: StockChartAxisValueType;
    /**
     * Defines how intervals are calculated and displayed on a `DateTime` axis.
     *
     * Available options:
     * - `Auto`: Automatically determines the interval based on the data.
     * - `Years`: Uses yearly intervals.
     * - `Months`: Uses monthly intervals.
     * - `Days`: Uses daily intervals.
     * - `Hours`: Uses hourly intervals.
     * - `Minutes`: Uses minute-based intervals.
     * - `Seconds`: Uses second-based intervals.
     *
     * @default 'Auto'
     */
    intervalType?: StockChartAxisIntervalType;
    /**
     * Specifies the date/time skeleton used to format labels on a `DateTime` axis.
     * It controls the displayed date or time components without changing the source timestamps.
     *
     * @default ''
     */
    skeleton?: string;
    /**
     * Specifies the format type used for date-time formatting.
     *
     * Available options:
     * - `Date`: Formats and displays only the date portion.
     * - `DateTime`: Formats and displays both date and time.
     * - `Time`: Formats and displays only the time portion.
     *
     * @default 'DateTime'
     */
    skeletonType?: StockChartAxisSkeletonType;
    /**
     * Specifies the lower bound of the axis range; time axes also accept a `Date`.
     *
     * When not specified, the minimum value is calculated automatically based on the data.
     *
     * @default null
     */
    minimum?: TValue | null;
    /**
     * Specifies the upper bound of the axis range; time axes also accept a `Date`.
     *
     * When not specified, the maximum value is calculated automatically based on the data.
     *
     * @default null
     */
    maximum?: TValue | null;
    /**
     * Specifies the numeric or time interval between successive major axis labels and ticks.
     * It controls the spacing of major marks after the axis range has been established.
     *
     * @default null
     */
    interval?: number;
    /**
     * Specifies the target interval count used when calculating automatic axis bounds and label positions.
     * The chart uses this count as a layout target rather than a fixed data-point count.
     *
     * @default null
     */
    desiredIntervals?: number;
    /**
     * Specifies the zero-based row in which the axis is placed in the chart layout.
     * This setting determines the axis's position relative to other configured rows.
     *
     * @default 0
     */
    rowIndex?: number;
    /**
     * Specifies the zero-based column in which the axis is placed in the chart layout.
     * This setting determines the axis's position relative to other configured columns.
     *
     * @default 0
     */
    columnIndex?: number;
    /**
     * Specifies how many adjacent rows or columns the axis occupies in the chart layout.
     * Increasing the span lets the axis extend across more of the configured chart layout.
     *
     * @default 1
     */
    span?: number;
    /**
     * When set to `true`, the axis is rendered on the opposite side of its default position.
     *
     * @default false
     */
    opposedPosition?: boolean;
    /**
     * When set to `true`, the Stock Chart axis is rendered in reverse order, displaying values from maximum to minimum.
     *
     * @default false
     */
    inverted?: boolean;
    /**
     * Enables or disables rendering of the axis.
     * When hidden, the axis itself is not displayed in the chart.
     *
     * @default true
     */
    visible?: boolean;
    /**
     * Specifies the format string used to convert axis values into visible label text.
     * It changes how values are displayed, not the values used to position series points.
     *
     * @default ''
     */
    labelFormat?: string;
    /**
     * Specifies the time zone used when formatting labels on a time axis.
     * The zone affects the date and time text shown for axis values.
     *
     * @default 'Local'
     */
    timeZone?: string;
    /**
     * Shows market sessions on the time axis.
     * When enabled, supported market session ranges are reflected in axis rendering.
     *
     * @default false
     */
    showSessions?: boolean;
    /**
     * Shows gaps for periods with no market activity.
     * When disabled, the time axis may connect across periods that have no data.
     *
     * @default true
     */
    showInactivityGaps?: boolean;
    /**
     * Price scale used by the primary axis.
     * It selects the Stock Chart price-axis scaling behavior.
     *
     * @default 'Regular'
     */
    scaleMode?: StockChartScaleMode;
    /**
     * Determines whether the Stock Chart automatically calculates the visible price range for this axis.
     *
     * @default true
     */
    autoScale?: boolean;
    /**
     * Reverses the price-axis direction.
     * It places higher and lower values at opposite ends of the vertical scale.
     *
     * @default false
     */
    invertScale?: boolean;
}

/**
 * Main chart title and subtitle.
 */
export interface StockChartTitleProps extends StockChartFontProps {
    /**
     * Specifies the main title text of the Stock Chart. This text provides context or a label for the chart's data.
     *
     * @default ''
     */
    text?: string;
    /**
     * Determines the alignment of the title within its container.
     *
     * Available options:
     * - `Left`: Aligns the text to the left.
     * - `Center`: Aligns the text to the center.
     * - `Right`: Aligns the text to the right.
     *
     * @default 'Center'
     */
    align?: StockChartHorizontalAlignment;
    /**
     * Specifies the fill color painted behind the title or subtitle text.
     * The color is limited to the title area and does not fill the plot area.
     *
     * @default 'transparent'
     */
    background?: string;
    /**
     * Configures the outline drawn around the title or subtitle area.
     * The border surrounds the title area rather than the chart container.
     *
     * @default { color: '', width: 1, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Text opacity from `0` (transparent) to `1` (opaque).
     * The value controls title text transparency without changing its background or border.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Controls how the Stock Chart title behaves when it overflows its container.
     *
     * Available options:
     * - `Wrap`: Wraps the text to the next line.
     * - `Trim`: Trims the overflowed text.
     * - `None`: Displays the text even if it overlaps other elements.
     *
     * @default 'Wrap'
     */
    textOverflow?: StockChartTextOverflow;
}

/**
 * Defines the appearance of the stock chart plot area.
 */
export interface StockChartAreaProps {
    /**
     * Border around the plot area.
     * It controls the border color, width, and dash pattern drawn around the plotting region.
     *
     * @default {color: '', width: 0, dashArray: ''}
     */
    border?: StockChartBorderProps;
    /**
     * Specifies the fill color painted behind data in the plot area.
     * This background is confined to the plotting region inside the chart area.
     *
     * @default 'transparent'
     */
    background?: string;
    /**
     * Specifies the opacity of the plot-area background, from `0` (transparent) to `1` (opaque).
     * It controls background transparency without changing the opacity of plotted series.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Specifies the image URL or path used as the plot-area background.
     * The image is rendered beneath chart data within the plotting region.
     *
     * @default ''
     */
    backgroundImage?: string;
    /**
     * Sets the width of the chart area in pixels, helping maintain consistent chart proportions across different container sizes.
     * Accepts values in pixels (e.g., '500px').
     *
     * @default null
     */
    width?: string;
    /**
     * Specifies the spacing, in pixels, between the plot-area bounds and its contents.
     * The margins reserve inner space around the plotted content.
     *
     * @default {left: 0, right: 0, top: 0, bottom: 0}
     */
    margin?: StockChartMarginProps;
}

/**
 * Per-series trendline configuration.
 */
export interface StockChartTrendlineProps {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * Specifies the type of trendline to be rendered for the Stock Chart series.
     *
     * Available options:
     * - `None`: Does not render a trendline.
     * - `Linear`: A straight line showing the general direction of the data.
     * - `Exponential`: A curve fitting data with exponential growth or decay.
     * - `Polynomial`: A curve fitting data with a polynomial function.
     * - `Power`: A curve representing data with a power function.
     * - `Logarithmic`: A curve fitting data with a logarithmic function.
     * - `MovingAverage`: Smooths data using a moving average calculation.
     *
     * @default 'Linear'
     */
    type?: StockChartTrendlineType;
    /**
     * Specifies the name used to identify this trendline in chart presentation.
     * For a configured Power trendline, this value is used as the series name instead of the generated type label.
     *
     * @default ''
     */
    name?: string;
    /**
     * Specifies how many source data points are included in each moving-average trendline value.
     * A larger period smooths the line over a wider window of source bars.
     *
     * @default 2
     */
    period?: number;
    /**
     * Specifies the polynomial degree used when fitting a polynomial trendline.
     * The degree controls the complexity of the fitted polynomial.
     *
     * @default 2
     */
    polynomialOrder?: number;
    /**
     * Specifies the number of source-point intervals by which the trendline is extrapolated before the first data point.
     * The value extends the rendered trendline toward earlier positions on the chart.
     *
     * @default 0
     */
    backwardForecast?: number;
    /**
     * Specifies the number of source-point intervals by which the trendline is extrapolated beyond the last data point.
     * The value extends the rendered trendline toward later positions on the chart.
     *
     * @default 0
     */
    forwardForecast?: number;
    /**
     * Configures animation for the trendline when it is rendered or updated.
     *
     * @default { enable: true, duration: 1000, delay: 0 }
     */
    animation?: StockChartAnimationProps;
    /**
     * Specifies the fixed Y-intercept used when calculating a linear trendline.
     * The calculation uses this intercept instead of deriving one from the data.
     *
     * @default null
     */
    intercept?: number;
    /**
     * Specifies the color of the trendline stroke.
     * The stroke color applies to the rendered trendline line.
     *
     * @default ''
     */
    stroke?: string;
    /**
     * Specifies the width of the trendline stroke, in pixels.
     * This width is independent of the source series' stroke width.
     *
     * @default 2
     */
    width?: number;
    /**
     * Specifies the dash-and-gap pattern used to draw the trendline stroke.
     * An empty pattern renders the trendline as a solid line.
     *
     * @default ''
     */
    dashArray?: string;
    /**
     * Trendline opacity from `0` (transparent) to `1` (opaque).
     * It affects the rendered trendline independently of the source series opacity.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Determines whether the calculated trendline is drawn in the chart.
     * Hiding a trendline does not remove its configuration from the chart.
     *
     * @default true except when type is None
     */
    visible?: boolean;
    /**
     * Determines whether the trendline contributes an entry to the chart tooltip.
     * Disabling it leaves the trendline visible but omits its tooltip entry.
     *
     * @default true
     */
    enableTooltip?: boolean;
    /**
     * Defines the shape used to represent the trendline in the Stock Chart legend.
     * - When set to `'SeriesType'` (default), the trendline uses a straight line marker regardless of the parent series
     *   type, styled with the trendline's stroke.
     * - Other values, such as `Circle` or `Triangle`, render the corresponding marker shape.
     *
     * @default 'SeriesType'
     */
    legendShape?: StockChartTrendlineLegendShape;
    /**
     * Provides accessibility options for Stock Chart trendline elements to ensure compatibility with assistive technologies.
     *
     * @default { ariaLabel: '', focusable: true, tabIndex: 0, role: '' }
     */
    accessibility?: StockChartAccessibilityProps;
}

/**
 * Technical indicator configuration.
 */
export interface StockChartIndicatorProps {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * Specifies the type of technical indicator to render from the primary financial series. Supported Stock Chart
     * indicator types include:
     * * `Sma` – Simple Moving Average
     * * `Ema` – Exponential Moving Average
     * * `Tma` – Triangular Moving Average
     * * `Atr` – Average True Range
     * * `AccumulationDistribution` – Accumulation / Distribution
     * * `Momentum` – Momentum Indicator
     * * `Rsi` – Relative Strength Index
     * * `Macd` – Moving Average Convergence Divergence
     * * `Stochastic` – Stochastic Oscillator
     * * `BollingerBands` – Bollinger Bands
     *
     * An indicator without a type is ignored.
     */
    type?: StockChartIndicatorType;
    /**
     * Specifies the look back period used to calculate the indicator values.
     *
     * This property is applicable to indicators that rely on rolling window calculations such as moving averages, RSI,
     * ATR, and Momentum.
     *
     * @default 14 (20 for Bollinger Bands)
     */
    period?: number;
    /**
     * Defines the look back period used to calculate the %K value
     * in the Stochastic Oscillator.
     *
     * @default 14
     */
    kPeriod?: number;
    /**
     * Defines the smoothing period used to calculate the %D value
     * in the Stochastic Oscillator.
     *
     * @default 3
     */
    dPeriod?: number;
    /**
     * Specifies the fast period used to calculate the MACD line.
     *
     * @default 26
     */
    fastPeriod?: number;
    /**
     * Specifies the slow period used to calculate the MACD line.
     *
     * @default 12
     */
    slowPeriod?: number;
    /**
     * Specifies the over bought threshold value.
     *
     * This property is applicable to RSI and Stochastic indicators.
     *
     * @default 80
     */
    overBought?: number;
    /**
     * Specifies the over sold threshold value.
     *
     * This property is applicable to RSI and Stochastic indicators.
     *
     * @default 20
     */
    overSold?: number;
    /**
     * Defines the standard deviation multiplier used to calculate the upper and lower Bollinger Bands.
     *
     * @default 2
     */
    standardDeviation?: number;
    /**
     * Specifies the rendering mode of the MACD indicator.
     *
     * @default 'Both'
     */
    macdType?: StockChartMacdType;
    /**
     * Specifies the fill color used for the Bollinger Bands range area.
     *
     * @default 'rgba(211,211,211,0.25)'
     */
    bandColor?: string;
    /**
     * Enables or disables the rendering of over bought and over sold
     * regions for applicable indicators.
     *
     * @default true
     */
    showZones?: boolean;
    /**
     * Specifies the financial data field used to compare the current value with previous values when calculating
     * technical indicators. This property is applicable to indicators that require price-based Comparisons such as RSI,
     * MACD, ATR, and Stochastic.
     *
     * @default 'Close'
     */
    field?: StockChartFinancialField;
    /**
     * Specifies the stroke or fill color of the indicator.
     *
     * For technical indicators, this value represents the color of signal or trend lines.
     *
     * @default ''
     */
    fill?: string;
    /**
     * Specifies the stroke width of indicator lines.
     *
     * @default 1
     */
    width?: number;
    /**
     * Configures the appearance of the upper line
     * in band based technical indicators.
     *
     * @default { type: 'Line', color: '#000', width: 1, length: '', dashArray: '' }
     */
    upperLine?: StockChartBorderProps;
    /**
     * Configures the appearance of the lower line
     * in band based technical indicators.
     *
     * @default { type: 'Line', color: '#000', width: 1, length: '', dashArray: '' }
     */
    lowerLine?: StockChartBorderProps;
    /**
     * Configures the appearance of the central or signal line used in technical indicators.
     *
     * @default { type: 'Line', color: '#000', width: 1, length: '', dashArray: '' }
     */
    periodLine?: StockChartBorderProps;
    /**
     * Configures the visual appearance of the MACD line.
     *
     * @default { color: '#ff9933', width: 2 }
     */
    macdLine?: StockChartBorderProps;
    /**
     * Specifies the fill color for positive histogram bars
     * in the MACD indicator.
     *
     * @default '#2ecd71'
     */
    macdPositiveColor?: string;
    /**
     * Specifies the fill color for negative histogram bars
     * in the MACD indicator.
     *
     * @default '#e74c3d'
     */
    macdNegativeColor?: string;
    /**
     * Specifies accessibility settings for technical indicator elements.
     *
     * @default { ariaLabel: '', focusable: true, tabIndex: 0, role: '' }
     */
    accessibility?: StockChartAccessibilityProps;
}

/**
 * Defines the configuration options for data labels displayed on series markers.
 */
export interface StockChartDataLabelProps {
    /**
     * Controls the visibility of data labels in the series.
     * Set to `true` to display labels for each data point.
     *
     * @default false
     */
    visible?: boolean;
    /**
     * Sets whether to display data labels for zero values in the series. When `true`, labels are shown even when the
     * value is zero. When `false`, labels for zero values are hidden.
     *
     * @default true
     */
    showZero?: boolean;
    /**
     * Maps a specific field from the data source to use as the data label content. The mapped field's value is displayed
     * as the label for each data point.
     *
     * @default ''
     */
    labelField?: string | null;
    /**
     * Specifies the background color of the data label. Use any valid CSS color value, such as a hex code or RGBA value.
     *
     * @default 'transparent'
     */
    fill?: string;
    /**
     * Used to format the data label. This property accepts global string formats such as `C`, `n1`, `P`, etc. It also
     * accepts placeholders like `{value}°C`, where `{value}` represents the data label (e.g., 20°C).
     *
     * @default ''
     */
    format?: string | null;
    /**
     * Specifies the opacity level of the data-label background. Accepts values from `0` (transparent) to `1` (opaque).
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Specifies the rotation angle, in degrees, for the data label. A positive value rotates the label clockwise, while
     * a negative value rotates it counterclockwise. This property is effective only when `enableRotation` is `true`.
     *
     * @default 0
     */
    rotationAngle?: number;
    /**
     * Specifies whether the data label should be rotated based on the provided angle. When set to `true`, the label is
     * rotated according to `rotationAngle`. When set to `false`, the label remains in its default orientation regardless
     * of the angle.
     *
     * @default false
     */
    enableRotation?: boolean;
    /**
     * Sets the position of the data label relative to the data point. Available options:
     * * `Outer` - Outside the data point.
     * * `Top` - Above the data point.
     * * `Bottom` - Below the data point.
     * * `Middle` - Centered on the data point.
     * * `Auto` - Automatically determined based on context.
     *
     * @default 'Auto'
     */
    position?: StockChartDataLabelPosition;
    /**
     * Specifies the horizontal (`x`) and vertical (`y`) corner radius for the data-label background. This controls how
     * rounded the corners of the label background appear.
     *
     * @default { x: 5, y: 5 }
     */
    borderRadius?: StockChartBorderRadiusProps;
    /**
     * Sets the alignment of the data label relative to the data point. Available options:
     * * `Left` - Left-aligned.
     * * `Center` - Center-aligned.
     * * `Right` - Right-aligned.
     *
     * @default 'Center'
     */
    textAlign?: StockChartHorizontalAlignment;
    /**
     * Customizes the border appearance of the data label, including width and color.
     *
     * @default { color: '', width: 1 }
     */
    border?: StockChartBorderProps;
    /**
     * Sets the margin around the data label with top, right, bottom, and left values.
     *
     * @default { left: 5, right: 5, top: 5, bottom: 5 }
     */
    margin?: StockChartMarginProps;
    /**
     * Customizes the font used in the data label, including size, color, style, weight, and family.
     *
     * @default { color: '', fontFamily: '', fontSize: '', fontStyle: 'Normal', fontWeight: '', opacity: 1 }
     */
    font?: StockChartFontProps;
    /**
     * Specifies how overlapping data labels are handled. Available options:
     * * `None` - All labels are shown, even if they overlap.
     * * `Hide` - Overlapping labels are hidden.
     * * `Rotate90` - Labels are rotated 90° to reduce overlap.
     *
     * @default 'Hide'
     */
    intersectMode?: StockChartDataLabelIntersectMode;
    /**
     * Optional function to customize the content of each data label. If provided, this callback is invoked for each
     * label during rendering and receives the following arguments:
     * - `index`: The index of the data point in the series.
     * - `text`: The current formatted text of the data label.
     *
     * @param {number} index - The index of the data point in the series.
     * @param {string} text - The current formatted text of the data label.
     * @returns {string | boolean} A string or boolean value to customize the label rendering.
     *
     * @default null
     */
    formatter?: (index: number, text: string) => string | boolean;
    /**
     * Custom template function for rendering the data label content. The function receives the data point properties
     * and returns a JSX element that can access the data point values.
     *
     * @default null
     */
    template?: (data: StockChartDataLabelTemplateProps) => JSX.Element | null;
}

/**
 * Defines horizontal and vertical corner radii for a data-label background.
 */
export interface StockChartBorderRadiusProps {
    /**
     * Sets the horizontal corner radius for the element background.
     *
     * @default 5
     */
    x?: number;
    /**
     * Sets the vertical corner radius for the element background.
     *
     * @default 5
     */
    y?: number;
}

/**
 * Context data available to a Stock Chart data-label template.
 */
export interface StockChartDataLabelTemplateProps {
    /** The X-coordinate of the data point in the chart. */
    x: number;
    /** The Y-coordinate of the data point in the chart. */
    y: number;
    /** The value displayed as the data label, mapped from the `labelField` in the series configuration. */
    label: string;
    /** The index of the series containing the data point. */
    seriesIndex: number;
    /** The index of the data point within the series. */
    pointIndex: number;
}

/**
 * Inline label for a series.
 */
export interface StockChartSeriesLabelProps {
    /**
     * Determines whether an inline label identifying the series is rendered.
     * Hiding the label does not hide the series itself.
     *
     * @default false
     */
    visible?: boolean;
    /**
     * Specifies the text displayed in the inline series label.
     * This text identifies the series in the plot area.
     *
     * @default ''
     */
    text?: string;
    /**
     * Configures the typography used to render the inline series label.
     * These font settings apply to the inline label rather than axis labels or tooltips.
     *
     * @default { color: '', fontFamily: '', fontSize: '14px', fontStyle: 'Normal', fontWeight: 'Normal', opacity: 1 }
     */
    font?: StockChartFontProps;
    /**
     * Specifies the fill color painted behind the inline series label.
     * The fill is limited to the label background.
     *
     * @default 'transparent'
     */
    background?: string;
    /**
     * Configures the outline drawn around the inline series label.
     * The border affects the label box and does not alter the series stroke.
     *
     * @default { color: '', width: 0, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Label opacity from `0` (transparent) to `1` (opaque).
     * It controls the transparency of the inline series label.
     *
     * @default 1
     */
    opacity?: number;
    /**
     * Determines whether this label may overlap other labels instead of being suppressed to avoid collision.
     * This setting applies to label collision handling, not to the underlying series.
     *
     * @default false
     */
    showOverlapText?: boolean;
}

/**
 * Defines the configuration options for displaying the last value label of a series.
 */
export interface StockChartLastValueLabelProps {
    /**
     * Determines whether the series' latest value is rendered as a label at the edge of its visible range.
     * The label follows the last available value within the current visible range.
     *
     * @default false
     */
    enable?: boolean;
    /**
     * Specifies the fill color painted behind the latest-value label.
     * The background is applied to the label at the series' visible endpoint.
     *
     * @default ''
     */
    background?: string;
    /**
     * Customizes the font styling for the last value label text.
     *
     * @default { fontSize: '12px', fontFamily: 'Roboto', fontWeight: 'Normal', fontStyle: 'Normal', opacity: 1, color: '' }
     */
    font?: StockChartFontProps;
    /**
     * Configures the outline drawn around the latest-value label.
     * The border surrounds the label and is independent of the series stroke.
     *
     * @default { color: '#D3D3D3', width: 1, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Line styling for connector or grid lines behind the last value labels. Contains the line width, color, and dash pattern.
     *
     * @default { width: 1, color: '', dashArray: '' }
     */
    lineStyle?: StockChartLineStyleProps;
    /**
     * Specifies the horizontal corner radius of the last value label background.
     *
     * @default 5
     */
    rx?: number;
    /**
     * Specifies the vertical corner radius of the last value label background.
     *
     * @default 5
     */
    ry?: number;
}

/**
 * Configurable tooltip child.
 */
export interface StockChartTooltipProps extends StockChartTooltipSettingsProps {
    /**
     * @private
     */
    children?: ReactNode;
}

/**
 * Highlight settings.
 */
export interface StockChartHighlightProps {
    /**
     * Enables or disables highlighting.
     * When enabled, the selected highlighting mode determines how hovered chart elements are emphasized.
     *
     * @default false
     */
    enable?: boolean;
    /**
     * Specifies how data points or series can be highlighted.
     *
     * Available options:
     * - `None`: Disables highlighting.
     * - `Series`: Highlights the entire series.
     * - `Point`: Highlights individual data points.
     * - `Cluster`: Highlights a group of related data points at the active category.
     *
     * @default 'None'
     */
    mode?: StockChartHighlightMode;
    /**
     * Specifies the color used to emphasize elements when the configured highlight mode is active.
     * The fill is used for the highlighted target and does not replace the series' normal color.
     *
     * @default ''
     */
    fill?: string;
}

/**
 * Defines an annotation for the stock chart.
 */
export interface StockChartAnnotationProps {
    /**
     * X-axis position of the annotation.
     * - When coordinateUnit is 'Pixel', specify offset in pixels.
     * - When coordinateUnit is 'Point', specify the axis value.
     *
     * @default null
     */
    x?: string | Date | number;

    /**
     * Y-axis position of the annotation.
     * - When coordinateUnit is 'Pixel', specify offset in pixels.
     * - When coordinateUnit is 'Point', specify the axis value.
     *
     * @default null
     */
    y?: string | number;

    /**
     * Content of the annotation. Accepts HTML string, plain text, or DOM element ID.
     * The resolved content is rendered at the annotation's configured position.
     *
     * @default ''
     */
    content?: string;

    /**
     * Horizontal alignment relative to the X-position.
     * Available Options:
     * - `Right`: Aligns the annotation to the right of its anchor/target.
     * - `Center`: Centers the annotation horizontally on its anchor/target.
     * - `Left`: Aligns the annotation to the left of its anchor/target.
     *
     * @default 'Center'
     */
    hAlign?: HorizontalAlignment;

    /**
     * Defines whether position values are axis-based ('Point') or pixel-based ('Pixel').
     * Both `x` and `y` are interpreted using this coordinate system.
     *
     * @default 'Point'
     */
    coordinateUnit?: StockChartAnnotationCoordinateUnit;

    /**
     * Vertical alignment relative to the Y-position.
     * Available options :
     * - `Top`: Aligns the annotation above its anchor/target.
     * - `Center`: Vertically centers the annotation on its anchor/target.
     * - `Bottom`: Aligns the annotation below its anchor/target.
     *
     * @default 'Center'
     */
    vAlign?: VerticalAlignment;

    /**
     * Specifies the named X-axis used to interpret `x` when `coordinateUnit` is `Point`.
     * It has no effect when the annotation uses pixel coordinates.
     *
     * @default null
     */
    xAxisName?: string | null;

    /**
     * Specifies the named Y-axis used to interpret `y` when `coordinateUnit` is `Point`.
     * It has no effect when the annotation uses pixel coordinates.
     *
     * @default null
     */
    yAxisName?: string | null;

    /**
     * Enhances accessibility for annotation elements to ensure compatibility with assistive technologies, such as screen readers and keyboard navigation.
     * The settings are applied to the annotation element's accessible attributes.
     *
     * @default { ariaLabel: '', role: 'img', focusable: false, tabIndex: 0 }
     */
    accessibility?: StockChartAccessibilityProps;
}

/**
 * Event marker displayed at a date on the Stock Chart.
 */
export interface StockChartStockEventProps {
    /**
     * Required date associated with this event.
     * The marker is positioned using this date in the chart's time scale.
     */
    date: Date | number | string;
    /**
     * Text displayed inside supported event markers.
     * It is rendered within the marker shape when the selected marker type supports text.
     *
     * @default ''
     */
    text?: string;
    /**
     * Description exposed as the event marker's tooltip and accessible name.
     * It provides contextual information about the event when the marker is inspected.
     *
     * @default ''
     */
    description?: string;
    /**
     * Marker shape.
     * It determines the visual symbol rendered at the event date.
     *
     * @default 'Circle'
     */
    type?: EventMarkerType;
    /**
     * Configures the outline drawn around the event marker.
     * The border controls the event marker's outline independently of its fill.
     *
     * @default { color: 'black', width: 1, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Specifies the fill color painted inside the event marker.
     * The color applies to the marker shape at the event date.
     *
     * @default 'transparent'
     */
    background?: string;
    /**
     * Positions the event at the chosen price on the series. When false, it is placed at the bottom of the price pane.
     *
     * @default true
     */
    showOnSeries?: boolean;
    /**
     * Specifies which price value from the associated bar determines the event marker's vertical position.
     * This setting applies when the event is positioned on a series.
     *
     * @default 'close'
     */
    placeAt?: StockChartEventMarkerPriceField;
    /**
     * Configures the typography used for marker text; unspecified values inherit the active theme's typography.
     * The font settings apply to text rendered inside supported event marker shapes.
     *
     * @default { fontFamily: '', fontSize: '', fontStyle: '', fontWeight: '', color: '', opacity: 1 }
     */
    textStyle?: StockChartFontProps;
    /**
     * Series indexes on which to display the event. An empty or omitted list displays it on every visible series.
     *
     * @default []
     */
    seriesIndexes?: number[];
}

/**
 * Linear gradient used by chart elements.
 */
export interface StockChartLinearGradientProps {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * Specifies the horizontal coordinate at which the linear gradient starts.
     * Together with `y1`, it defines the starting point of the gradient vector.
     *
     * @default 0
     */
    x1?: number | string;
    /**
     * Specifies the vertical coordinate at which the linear gradient starts.
     * Together with `x1`, it defines the starting point of the gradient vector.
     *
     * @default 0
     */
    y1?: number | string;
    /**
     * Specifies the horizontal coordinate at which the linear gradient ends.
     * Together with `y2`, it defines the ending point and direction of the gradient vector.
     *
     * @default 1
     */
    x2?: number | string;
    /**
     * Specifies the vertical coordinate at which the linear gradient ends.
     * Together with `x2`, it defines the ending point and direction of the gradient vector.
     *
     * @default 0
     */
    y2?: number | string;
}

/**
 * Radial gradient used by chart elements.
 */
export interface StockChartRadialGradientProps {
    /**
     * @private
     */
    children?: ReactNode;
    /**
     * Specifies the horizontal coordinate of the radial gradient's outer circle center.
     * The coordinate determines the center of the gradient's outer boundary.
     *
     * @default '50%'
     */
    cx?: number | string;
    /**
     * Specifies the vertical coordinate of the radial gradient's outer circle center.
     * The coordinate determines the center of the gradient's outer boundary.
     *
     * @default '50%'
     */
    cy?: number | string;
    /**
     * Specifies the radius of the radial gradient's outer circle.
     * It controls the extent of the radial gradient around its center.
     *
     * @default '50%'
     */
    r?: number | string;
    /**
     * Specifies the horizontal coordinate of the radial gradient's focal point.
     * The focal point sets where the radial color transition originates horizontally.
     *
     * @default ''
     */
    fx?: number | string;
    /**
     * Specifies the vertical coordinate of the radial gradient's focal point.
     * The focal point sets where the radial color transition originates vertically.
     *
     * @default ''
     */
    fy?: number | string;
}

/**
 * Defines a color stop within a gradient.
 */
export interface StockChartGradientColorStopProps {
    /**
     * Specifies the position of the color stop along the gradient vector. Accepts a number from `0` to `100` or a
     * percentage string; the value is normalized to a percentage string internally.
     *
     * @default ''
     */
    offset?: number | string;
    /**
     * Specifies the color rendered at this position in the gradient.
     * The gradient interpolates between this color and adjacent stops.
     *
     * @default ''
     */
    color: string;
    /**
     * Specifies the opacity of the gradient color stop, where `0` is fully transparent and `1` is fully opaque.
     * The value controls the transparency of this stop's color.
     *
     * @default 1
     */
    opacity?: number;
}

/* ------------------------------------------------------------------ */
/* Tooltip                                                             */
/* ------------------------------------------------------------------ */

/**
 * Defines font-related settings used for chart text elements.
 */
export interface StockChartFontProps {
    /**
     * Specifies the font family used to render the associated chart text.
     * The chosen family is applied to the text element that consumes these settings.
     *
     * @default ''
     */
    fontFamily?: string;
    /**
     * Specifies the font size used to render the associated chart text.
     *
     * The value can be provided using any valid CSS size unit, such as `12px`, `1rem`, or `100%`.
     *
     * @default ''
     */
    fontSize?: string;
    /**
     * Specifies the font style applied to the text, such as `Normal` or `Italic`.
     * This setting changes the text's typographic style without changing its content.
     *
     * @default ''
     */
    fontStyle?: string;
    /**
     * Specifies the font weight applied to the text, such as `Normal` or `Bold`.
     * The weight controls how thick the rendered glyphs appear.
     *
     * @default ''
     */
    fontWeight?: string;
    /**
     * Specifies the color used to draw the associated chart text.
     * The color applies to text and does not change its background or border.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the opacity of the text, where `0` is fully transparent and `1` is fully opaque.
     * It controls text transparency independently of its containing chart element.
     *
     * @default 1
     */
    opacity?: number;
}

/**
 * Defines the configuration options for customizing the appearance of a border.
 */
export interface StockChartLineStyleProps {
    /**
     * Specifies the color of the Stock Chart last value label line. Accepts any valid CSS color string.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the width of the last value label line, in pixels.
     *
     * @default 1
     */
    width?: number;
    /**
     * Defines the dash pattern used to render the Stock Chart last value label line. Accepts a comma-separated string
     * of numbers (e.g., `'2,2'`) to create dashed lines.
     *
     * @default ''
     */
    dashArray?: string;
}

/**
 * Defines the configuration options for customizing the appearance of a border.
 */
export interface StockChartBorderProps {
    /**
     * Specifies the color of the border. Accepts any valid CSS color string, including hexadecimal and RGBA formats.
     * This color is used for the border stroke around the associated chart element.
     *
     * @default ''
     */
    color?: string;
    /**
     * Specifies the border stroke width, in pixels.
     * A value of `0` leaves the associated element without a visible border stroke.
     *
     * @default 0
     */
    width?: number;
    /**
     * Defines the dash pattern for the border stroke. Accepts a string of numbers that specify dash and gap lengths.
     *
     * Use a comma-separated string of pixel values to define alternating dash and gap lengths.
     *
     * @default ''
     */
    dashArray?: string;
}

/**
 * Explicit tooltip location in pixels, relative to the chart area (Fixed position only).
 */
export interface StockChartTooltipLocation {
    /**
     * Specifies the horizontal tooltip position relative to the chart area, in pixels.
     *
     * @default 0
     */
    x: number;
    /**
     * Specifies the vertical tooltip position relative to the chart area, in pixels.
     *
     * @default 0
     */
    y: number;
}

/**
 * Series information handed to tooltip templates and events.
 */
export interface StockChartTooltipSeriesInfo {
    /**
     * Position of the series in the chart.
     */
    index: number;
    /**
     * Display name of the series.
     */
    name: string;
    /**
     * Series type (`Candle`, `Line`, ...) or indicator type (`Ema`, `Macd`, ...).
     */
    type: string;
    /**
     * Whether the entry represents a financial/comparison series or an indicator.
     */
    category: StockChartTooltipSeriesCategory;
    /**
     * Name of the indicator line (`MACD`, `UpperLine`, ...). Only for indicators.
     */
    lineName?: string;
    /**
     * Rendered series or indicator-line color.
     */
    color: string;
}

/**
 * Point information handed to tooltip templates and events.
 */
export interface StockChartTooltipPointInfo {
    /**
     * Index of the bar in its source series.
     */
    index: number;
    /**
     * Time of the bar.
     */
    x: Date;
    /**
     * Open price of the bar.
     */
    open: number;
    /**
     * High price of the bar.
     */
    high: number;
    /**
     * Low price of the bar.
     */
    low: number;
    /**
     * Close price of the bar.
     */
    close: number;
    /**
     * Volume of the bar.
     */
    volume: number;
    /**
     * Plotted value: the close for financial series, the line value for indicators.
     */
    y: number | null;
}

/**
 * Data information of a hovered point (EJ2 `IPointData`).
 */
export interface StockChartPointData {
    /**
     * Time of the hovered point.
     */
    pointX: Date;
    /**
     * Plotted value of the hovered point.
     */
    pointY: number | null;
    /**
     * Index of the hovered point in its series.
     */
    pointIndex: number;
    /**
     * Index of the series containing the hovered point.
     */
    seriesIndex: number;
    /**
     * Name of the series containing the hovered point.
     */
    seriesName: string;
    /**
     * Display text of the hovered point.
     */
    pointText: string;
    /**
     * The underlying data source record, or `null` when it cannot be resolved.
     */
    rawData: object | null;
}

/**
 * One entry of the tooltip: a series (or an indicator line) at the hovered bar.
 */
export interface StockChartTooltipItem {
    /**
     * Series or indicator represented by this entry.
     */
    series: StockChartTooltipSeriesInfo;
    /**
     * Point represented by this entry.
     */
    point: StockChartTooltipPointInfo;
    /**
     * Source point data for this entry.
     */
    data: StockChartPointData;
    /**
     * Text of the entry; supports `<b>`, `<i>` and `<br/>`.
     */
    text: string;
}

/**
 * Context handed to `tooltip.template`.
 */
export interface StockChartTooltipTemplateProps {
    /**
     * Header text shown above the tooltip entries.
     * Use it to render a date or other summary for the hovered bar.
     */
    header: string;
    /**
     * Indicates whether this context is for the shared tooltip.
     * A shared tooltip contains entries for the hovered bar across relevant series.
     */
    shared: boolean;
    /**
     * Provides the tooltip entries in the order they are displayed.
     * Each entry includes its series, point, source data, and formatted text.
     */
    items: StockChartTooltipItem[];
    /**
     * Specifies the time value of the hovered bar.
     * This is the common bar time used by the tooltip entries.
     */
    x: Date;
    /**
     * Specifies the index of the hovered bar in the primary series.
     * Use it to correlate the template context with the primary series data.
     */
    pointIndex: number;
}

/**
 * Tooltip configuration (EJ2 `StockTooltipSettings`).
 */
export interface StockChartTooltipSettingsProps {
    /**
     * Determines whether the chart displays a tooltip when a data point is inspected.
     * The tooltip is shown for supported pointer interactions when enabled.
     *
     * @default false
     */
    enable?: boolean;
    /**
     * Determines whether a marker is rendered at the hovered financial bar's close price.
     * The marker highlights the close value associated with the tooltip context.
     *
     * @default false
     */
    showMarker?: boolean;
    /**
     * Determines whether one tooltip groups all visible series and indicator values for the hovered bar.
     * When disabled, tooltip content is presented for the individual hovered series.
     *
     * @default true
     */
    shared?: boolean;
    /**
     * Background color of the tooltip. If omitted, the active theme's tooltip color is used.
     * The selected fill is applied behind the tooltip content.
     *
     * @default ''
     */
    fill?: string;
    /**
     * Customizes the header text displayed at the top of the tooltip. Supports tokens.
     * By default, the shared tooltip shows `${point.x}` and a non-shared tooltip shows `${series.name}`.
     *
     * @default ''
     */
    headerText?: string;
    /**
     * Specifies the opacity of the tooltip background, from transparent to opaque.
     * It controls tooltip background transparency rather than the opacity of chart series.
     *
     * @default 0.75
     */
    opacity?: number;
    /**
     * Font of the tooltip text. Unspecified values use the active theme's typography.
     * The font settings apply to tooltip entries and header text.
     *
     * @default { fontFamily: '', fontSize: '', fontStyle: '', fontWeight: '', color: '', opacity: 1 }
     */
    textStyle?: StockChartFontProps;
    /**
     * Format of a financial series entry. Tokens: `${point.x}`, `${point.y}`, `${point.open}`, `${point.high}`,
     * `${point.low}`, `${point.close}`, `${point.volume}`, `${point.index}`, `${series.name}`,
     * `${point.data.<field>}`; an inline format may follow a colon, for example `${point.close:n2}`.
     *
     * When omitted, content is generated from the series type and available values; volume and percentage change are included when applicable.
     *
     * @default ''
     */
    format?: string;
    /**
     * Renders custom tooltip content from the current tooltip context instead of the built-in entries.
     * The callback receives the header, displayed items, hovered-bar time, shared state, and primary-series point index.
     *
     * @default null
     */
    template?: (args: StockChartTooltipTemplateProps) => ReactNode;
    /**
     * Determines whether the tooltip transitions are animated as the pointer moves between bars.
     * When disabled, the tooltip moves to the new bar without an animated transition.
     *
     * @default true
     */
    enableAnimation?: boolean;
    /**
     * Specifies the duration of tooltip movement animation, in milliseconds.
     * This value applies to movement between bars rather than the fade-out transition.
     *
     * @default 300
     */
    duration?: number;
    /**
     * Specifies how long the tooltip fade-out takes, in milliseconds.
     * This duration controls the tooltip's fade-out after it is dismissed.
     *
     * @default 1000
     */
    fadeOutDuration?: number;
    /**
     * Specifies when a Stock Chart tooltip is hidden after touch or pen interaction.
     *
     * Available options:
     * - `Click`: Keeps the tooltip visible until the user clicks or taps again.
     * - `Move`: Fades the tooltip after the pointer stops or leaves the chart.
     *
     * @default 'Move'
     */
    fadeOutMode?: StockChartFadeOutMode;
    /**
     * Determines whether long tooltip lines wrap within the tooltip instead of increasing its width.
     * This setting affects tooltip layout when content exceeds its available width.
     *
     * @default false
     */
    enableTextWrap?: boolean;
    /**
     * For a shared tooltip, determines whether the nearest bar is used when the pointer is in a gap between bars.
     * This option affects shared tooltip point selection only.
     *
     * @default true
     */
    showNearestPoint?: boolean;
    /**
     * Configures the tooltip outline, including its color, width, and dash pattern.
     * The border surrounds tooltip content without changing the tooltip's fill.
     *
     * @default { color: '', width: 0, dashArray: '' }
     */
    border?: StockChartBorderProps;
    /**
     * Specifies the tooltip placement behavior, including fixed positioning relative to the chart.
     * Use `location` to set the coordinates when fixed placement is selected.
     *
     * @default 'Fixed'
     */
    position?: StockChartTooltipPosition;
    /**
     * For a non-shared tooltip, determines whether the nearest bar is shown when the pointer is not directly over a point.
     * This option affects non-shared tooltip point selection only.
     *
     * @default false
     */
    showNearestTooltip?: boolean;
    /**
     * Determines whether a divider line is drawn between the tooltip header and its entries.
     * The divider separates the header from the body of the tooltip.
     *
     * @default true
     */
    showHeaderLine?: boolean;
    /**
     * Specifies a fixed position for the tooltip relative to the chart.
     * For example, `x: 20` positions the tooltip 20 pixels to the right.
     *
     * @default { x: 0, y: 0 }
     */
    location?: StockChartTooltipLocation;
}

/**
 * Arguments of `tooltipRender` (non-shared tooltip).
 */
export interface StockChartTooltipRenderEvent {
    /**
     * Event name.
     */
    name: 'tooltipRender';
    /**
     * Set to `true` to cancel tooltip rendering.
     */
    cancel: boolean;
    /**
     * Text of the entry; the handler may change it.
     */
    text: string;
    /**
     * Style of the tooltip text; the handler may change it.
     */
    textStyle: StockChartFontProps;
    /**
     * Header text; the handler may change it.
     */
    headerText: string;
    /**
     * Series represented by the tooltip entry.
     */
    series: StockChartTooltipSeriesInfo;
    /**
     * Point represented by the tooltip entry.
     */
    point: StockChartTooltipPointInfo;
    /**
     * Source point data for the tooltip entry.
     */
    data: StockChartPointData;
}

/**
 * Arguments of `sharedTooltipRender` (shared tooltip).
 */
export interface StockChartSharedTooltipRenderEvent {
    /**
     * Event name.
     */
    name: 'sharedTooltipRender';
    /**
     * Set to `true` to cancel tooltip rendering.
     */
    cancel: boolean;
    /**
     * One text per entry; the handler may change the texts (an empty text removes the entry).
     */
    text: string[];
    /**
     * Style of the tooltip text; the handler may change it.
     */
    textStyle: StockChartFontProps;
    /**
     * Header text; the handler may change it.
     */
    headerText: string;
    /**
     * Series represented by the tooltip entries.
     */
    series: StockChartTooltipSeriesInfo[];
    /**
     * Points represented by the tooltip entries.
     */
    point: StockChartTooltipPointInfo[];
    /**
     * Source point data for the tooltip entries.
     */
    data: StockChartPointData[];
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

/**
 * Arguments supplied when the committed visible range changes. @public
 */
export interface StockChartRangeChangeEvent {
    /**
     * Event name.
     */
    name: 'rangeChange';
    /**
     * Set to `true` to reject the proposed range.
     */
    cancel: boolean;
    /**
     * Start time of the proposed range.
     */
    start: Date;
    /**
     * End time of the proposed range.
     */
    end: Date;
    /**
     * Zoom factor of the proposed range.
     */
    zoomFactor: number;
    /**
     * Zoom position of the proposed range.
     */
    zoomPosition: number;
    /**
     * Interaction or API that produced the range change.
     */
    source: StockChartRangeSource;
    /**
     * Text of the selected period, or `null` when no period is selected.
     */
    selectedPeriod: string | null;
    /**
     * Index of the selected period, or `-1` when none is selected.
     */
    selectedPeriodIndex: number;
    /**
     * Indicates whether the change came from user interaction.
     */
    isInteraction: boolean;
}

/**
 * Arguments supplied when the selected period changes. @public
 */
export interface StockChartPeriodChangeEvent {
    /**
     * Event name.
     */
    name: 'periodChange';
    /**
     * Set to `true` to reject the proposed period.
     */
    cancel: boolean;
    /**
     * Selected period, or `null` when the selection is cleared.
     */
    period: StockChartPeriodProps | null;
    /**
     * Index of the selected period.
     */
    index: number;
    /**
     * Start time of the selected period.
     */
    start: Date;
    /**
     * End time of the selected period.
     */
    end: Date;
    /**
     * Indicates whether the change came from user interaction.
     */
    isInteraction: boolean;
}

/**
 * Arguments supplied when the financial series type changes. @public
 */
export interface StockChartSeriesTypeChangeEvent {
    /**
     * Event name.
     */
    name: 'seriesTypeChange';
    /**
     * Set to `true` to reject the proposed type.
     */
    cancel: boolean;
    /**
     * Series type before the change.
     */
    previousType: StockChartSeriesType;
    /**
     * Proposed series type.
     */
    type: StockChartSeriesType;
}

/**
 * Arguments supplied when the trendline type changes. @public
 */
export interface StockChartTrendlineChangeEvent {
    /**
     * Event name.
     */
    name: 'trendlineChange';
    /**
     * Set to `true` to reject the proposed type.
     */
    cancel: boolean;
    /**
     * Trendline type before the change.
     */
    previousType: StockChartTrendlineType;
    /**
     * Proposed trendline type.
     */
    type: StockChartTrendlineType;
}

/**
 * Defines the event arguments for indicator add and remove operations.
 *
 * This event is triggered before an indicator is added to or removed from the chart.
 *
 * @public
 */
export interface StockChartIndicatorChangeEvent {
    /**
     * Specifies the event name.
     */
    name: 'indicatorChange';
    /**
     * Enables cancellation of the indicator change operation.
     *
     * Set this property to `true` to prevent the indicator from being added or removed.
     */
    cancel: boolean;
    /**
     * Specifies the type of indicator change being performed.
     */
    action: StockChartIndicatorChangeAction;
    /**
     * Specifies the indicator involved in the current operation.
     */
    indicator: StockChartIndicatorType;
    /**
     * Specifies the collection of active indicators that will remain after the change is applied.
     */
    indicators: StockChartIndicatorType[];
}

export interface StockChartResizeEvent {
    /**
     * Event name.
     */
    name: 'resized';
    /**
     * Container size before the resize.
     */
    previousSize: StockChartSize;
    /**
     * Container size after the resize.
     */
    currentSize: StockChartSize;
}

/**
 * Arguments of `pointSelect`.
 */
export interface StockChartPointSelectEvent {
    /**
     * Event name.
     */
    name: 'pointSelect';
    /**
     * Set to `true` to cancel the selection change.
     */
    cancel: boolean;
    /**
     * Index of the bar in the primary series, or `null` when the selection is cleared.
     */
    index: number | null;
    /**
     * Time of the selected bar, or `null` when the selection is cleared.
     */
    time: number | null;
    /**
     * Interaction that produced the selection.
     */
    source: StockChartPointSelectSource;
}

/**
 * Arguments of `legendPinChange`.
 */
export interface StockChartLegendPinEvent {
    /**
     * Event name.
     */
    name: 'legendPinChange';
    /**
     * Set to `true` to cancel the pin change.
     */
    cancel: boolean;
    /**
     * Time of the pinned bar, or `null` when the legend is unpinned.
     */
    time: number | null;
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

/**
 * Properties for the Stock Chart root component.
 *
 * Financial data and chart customization are declared with Stock Chart children. Root properties configure the chart
 * container, culture, accessibility, Stock Chart events, and dated stock event markers.
 *
 * @public
 */
export interface StockChartProps {
    /**
     * Declares Stock Chart child elements that provide series, axes, annotations, and other chart configuration.
     *
     * @private
     */
    children?: ReactNode;
    /**
     * Specifies the unique identifier assigned to the chart's root DOM element, for targeting it in the document.
     *
     * @default ''
     *
     * @example
     * ```tsx
     * <StockChart id='container'>
     * </StockChart>
     * ```
     */
    id?: string;
    /**
     * Sets the width of the chart. Accepts values in pixels (e.g., `'100px'`) or percentages (e.g., `'100%'`).
     * If set to `'100%'`, the chart occupies the full width of its parent container.
     *
     * @default null
     *
     * @example
     * ```tsx
     * <StockChart width='100px'>
     * </StockChart>
     * ```
     */
    width?: string;
    /**
     * Sets the height of the chart. Accepts values in pixels (e.g., `'100px'`) or percentages (e.g., `'100%'`).
     * If set to `'100%'`, the chart occupies the full height of its parent container.
     *
     * @default null
     *
     * @example
     * ```tsx
     * <StockChart height='100px'>
     * </StockChart>
     * ```
     */
    height?: string;
    /**
     * Specifies the background color painted behind the chart content.
     * Accepts valid CSS color strings, including hexadecimal and RGBA formats.
     *
     * @default ''
     *
     * @example
     * ```tsx
     * <StockChart background='#0078D4'>
     * </StockChart>
     * ```
     */
    background?: string;
    /**
     * Specifies the image painted behind the chart content.
     * Accepts an image URL or local image path.
     *
     * @default ''
     *
     * @example
     * ```tsx
     * <StockChart backgroundImage='https://example.com/background.png'>
     * </StockChart>
     * ```
     */
    backgroundImage?: string;
    /**
     * Configures the outline around the chart container using its color, pixel width, and dash pattern.
     *
     * @default { color: '', width: 1, dashArray: '' }
     *
     * @example
     * ```tsx
     * <StockChart border={{ color: '#0078D4', width: 2, dashArray: '2,2' }}>
     * </StockChart>
     * ```
     */
    border?: StockChartBorderProps;
    /**
     * Customizes the margins around the chart.
     * Defines the space between the chart's outer edge and its chart area.
     *
     * @default { top: 10, right: 10, bottom: 10, left: 10 }
     *
     * @example
     * ```tsx
     * <StockChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
     * </StockChart>
     * ```
     */
    margin?: StockChartMarginProps;
    /**
     * Configures the chart container's accessible name, ARIA role, and keyboard focus behavior.
     * The `ariaLabel` maps to the root element's DOM `aria-label`; focus and tab-index settings control keyboard access.
     *
     * @default { ariaLabel: '', focusable: true, role: '', tabIndex: 0 }
     *
     * @example
     * ```tsx
     * <StockChart accessibility={{ ariaLabel: 'Monthly stock prices', focusable: true, role: 'img', tabIndex: 0 }}>
     * </StockChart>
     * ```
     */
    accessibility?: StockChartAccessibilityProps;
    /**
     * Configures the visible outline around the chart container when it receives keyboard focus.
     * Width, color, and offset control the appearance and separation of the focus indicator.
     *
     * @default { width: 1.5, color: null, offset: 0 }
     *
     * @example
     * ```tsx
     * <StockChart focusOutline={{ width: 2, color: '#0078D4', offset: 2 }}>
     * </StockChart>
     * ```
     */
    focusOutline?: StockChartFocusOutlineProps;

    /**
     * Instrument symbol used for symbol-based drawing persistence and as a prefix in the price legend and Data Table titles.
     * For symbol-based persistence scopes, this value distinguishes the drawings stored for each instrument.
     *
     * @default ''
     */
    symbol?: string;
    /**
     * Bar interval label, such as `1D`, used by drawing persistence.
     * It is included in the storage key when persistence is scoped by both symbol and interval.
     *
     * @default ''
     */
    interval?: string;
    /**
     * Event markers displayed at dates on the chart.
     * Each entry can add a text or shape marker at a financial date and optionally associate it with specific series.
     *
     * @default []
     */
    stockEvents?: StockChartStockEventProps[];

    /* appearance and culture */
    /**
     * Specifies the visual theme used to style the chart, including its palette and component colors.
     *
     * Available options:
     * - `Material`: Applies the Material light theme.
     * - `MaterialDark`: Applies the Material dark theme.
     * - `Tailwind`: Applies the Tailwind theme.
     * - `TailwindDark`: Applies the Tailwind dark theme.
     * - `Bootstrap`: Applies the Bootstrap theme.
     * - `BootstrapDark`: Applies the Bootstrap dark theme.
     *
     * @default 'Material'
     *
     * @example
     * ```tsx
     * <StockChart theme='Material'>
     * </StockChart>
     * ```
     */
    theme?: StockChartTheme;
    /**
     * Specifies the locale used to format chart dates, numbers, and labels.
     * Locale-sensitive formatting includes conventions such as date ordering and numeric separators.
     *
     * @default 'en-US'
     */
    locale?: string;
    /* events */
    /**
     * Invoked as the pointer moves over the chart, with pointer and chart-location details in the event arguments.
     * Use this callback to respond to pointer movement without waiting for a click.
     *
     * @event mouseMove
     * @default null
     */
    mouseMove?: (args: ChartMouseEvent) => void;
    /**
     * Invoked when the chart receives a pointer click, with the interaction details in the event arguments.
     * This callback reports chart-level clicks, while `pointClick` reports clicks on data points.
     *
     * @event mouseClick
     * @default null
     */
    mouseClick?: (args: ChartMouseEvent) => void;
    /**
     * Invoked when a rendered data point is clicked, providing the clicked point details in the event arguments.
     * Use the event arguments to identify the point and its series.
     *
     * @event pointClick
     * @default null
     */
    pointClick?: (args: PointClickEvent) => void;
    /**
     * Called before the Cartesian chart applies a zoom operation; set `cancel` to reject it.
     * The handler receives the proposed zoom details before the visible chart range is updated.
     *
     * @event zooming
     * @default null
     */
    zooming?: (args: ZoomStartEvent) => void;
    /**
     * Called after the Cartesian chart completes a zoom operation.
     * The handler receives the resulting zoom details after the visible range has been updated.
     *
     * @event zoomComplete
     * @default null
     */
    zoomComplete?: (args: ZoomEndEvent) => void;
    /**
     * Called when the committed visible range changes; set `cancel` to reject the change.
     * The event supplies the proposed start and end times and the interaction source before the range is committed.
     *
     * @event rangeChange
     * @default null
     */
    rangeChange?: (args: StockChartRangeChangeEvent) => void;
    /**
     * Called when the selected period changes; set `cancel` to reject the change.
     * The event includes the proposed period and its calculated start and end times.
     *
     * @event periodChange
     * @default null
     */
    periodChange?: (args: StockChartPeriodChangeEvent) => void;
    /**
     * Called when the financial series type changes; set `cancel` to reject the change.
     * The event provides the previous and proposed types before the new rendering style is applied.
     *
     * @event seriesTypeChange
     * @default null
     */
    seriesTypeChange?: (args: StockChartSeriesTypeChangeEvent) => void;
    /**
     * Called when the trendline type changes; set `cancel` to reject the change.
     * The event provides the previous and proposed trendline types before the change is applied.
     *
     * @event trendlineChange
     * @default null
     */
    trendlineChange?: (args: StockChartTrendlineChangeEvent) => void;
    /**
     * Called when an indicator is added or removed; set `cancel` to reject the change.
     * The event describes the indicator change before the chart updates its indicator configuration.
     *
     * @event indicatorChange
     * @default null
     */
    indicatorChange?: (args: StockChartIndicatorChangeEvent) => void;
    /**
     * Called when drawing creation starts.
     * The handler receives the proposed drawing and action details and can set `cancel` to reject the operation.
     *
     * @event drawingStart
     * @default null
     */
    drawingStart?: (args: StockChartDrawingEvent) => void;
    /**
     * Called when a drawing is edited or otherwise changed.
     * The handler receives the proposed drawing collection and affected drawings and can set `cancel` to reject the change.
     *
     * @event drawingChange
     * @default null
     */
    drawingChange?: (args: StockChartDrawingEvent) => void;
    /**
     * Called when drawing creation completes.
     * The handler receives the proposed drawing and action details when its creation interaction completes.
     *
     * @event drawingComplete
     * @default null
     */
    drawingComplete?: (args: StockChartDrawingEvent) => void;
    /**
     * Called when a drawing is selected.
     * The handler receives the selected drawing and the resulting selection details.
     *
     * @event drawingSelect
     * @default null
     */
    drawingSelect?: (args: StockChartDrawingEvent) => void;
    /**
     * Called when a drawing is removed.
     * The handler receives the removed drawing and the proposed drawing collection.
     *
     * @event drawingRemove
     * @default null
     */
    drawingRemove?: (args: StockChartDrawingEvent) => void;
    /**
     * Called after the chart container is resized.
     * The callback receives the updated chart dimensions after the resize is applied.
     *
     * @event resized
     * @default null
     */
    resized?: (args: StockChartResizeEvent) => void;
    /**
     * Called when a bar is selected or the selection is cleared.
     * The event reports the selected financial point or the cleared selection and its source.
     *
     * @event pointSelect
     * @default null
     */
    pointSelect?: (args: StockChartPointSelectEvent) => void;
    /**
     * Called when the legend is pinned to or released from a bar.
     * The event reports the affected bar time, or `null` when the pin is cleared.
     *
     * @event legendPinChange
     * @default null
     */
    legendPinChange?: (args: StockChartLegendPinEvent) => void;
    /**
     * Called before a non-shared tooltip is rendered; the handler may modify or cancel it.
     * The event exposes the entry, header, and text style for the current series and point.
     *
     * @event tooltipRender
     * @default null
     */
    tooltipRender?: (args: StockChartTooltipRenderEvent) => void;
    /**
     * Called before a shared tooltip is rendered; the handler may modify or cancel it.
     * The event exposes the header and parallel series, point, and text data for the grouped entries.
     *
     * @event sharedTooltipRender
     * @default null
     */
    sharedTooltipRender?: (args: StockChartSharedTooltipRenderEvent) => void;
}

