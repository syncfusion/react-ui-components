/**
 * Resolution of the Stock Chart configuration: settings children merged with their defaults, theme, series and periods.
 */
import { DataManager, Query } from '@syncfusion/react-data';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { PeriodProps } from '../../period-selector';
import {
    DATA_TABLE_DEFAULTS, DEFAULT_PERIODS, DRAWING_DEFAULTS, LEGEND_DEFAULTS, RANGE_NAVIGATOR_DEFAULTS,
    ROOT_DEFAULTS, TOOLBAR_DEFAULTS, TOOLTIP_DEFAULTS
} from '../base/default-properties';
import type { StockChartTheme } from '../base/enum';
import type {
    StockChartDrawingToolSettingsProps, StockChartPeriodProps, StockChartProps,
    StockChartRangeNavigatorSettingsProps, StockChartSeriesProps, StockChartTooltipSettingsProps, StockChartAxisType
} from '../base/interfaces';
import type { ChartCustomization, FinancialRow, RegisteredChild, ResolvedGradient, StockChartRegistry } from '../base/internal-interfaces';
import type { DataTableSettings } from '../data-table/StockChartDataTable';
import type { LegendSettings } from '../components/stock-chart-legend/StockChartLegend';
import { normalizeData, toTime, valueAt, type FieldMapping } from '../utils/helper';
import { getStockChartThemeStyle, type StockChartThemeStyle } from '../utils/theme';
import { clean } from './state';
import { resolveChartChildren } from './resolveChartChildren';

/**
 * A series resolved from declarative children.
 *
 * @private
 */
export interface ResolvedSeries {
    key: string;
    name: string;
    props: StockChartSeriesProps;
    rows: FinancialRow[];
    rawByTime: Map<number, object>;
}

interface ManagedSeriesData {
    dataManager: DataManager;
    query: Query | string | undefined;
    rows: object[];
}

interface ManagedSeriesRequest {
    key: string;
    dataManager: DataManager;
    query: Query | string | undefined;
}

/**
 * Resolved drawing settings.
 *
 * @private
 */
export type DrawingSettings = typeof DRAWING_DEFAULTS &
    Pick<StockChartDrawingToolSettingsProps, 'activeTool' | 'templates' | 'persistence' | 'tools' | 'drawings'>;

/**
 * Resolved configuration.
 *
 * @private
 */
export interface StockChartConfig {
    toolbar: typeof TOOLBAR_DEFAULTS;
    navigator: typeof RANGE_NAVIGATOR_DEFAULTS & StockChartRangeNavigatorSettingsProps;
    drawing: DrawingSettings;
    dataTable: DataTableSettings;
    legend: LegendSettings;
    tooltip: typeof TOOLTIP_DEFAULTS & StockChartTooltipSettingsProps;
    primaryXAxis: StockChartAxisType<Date | number>;
    primaryYAxis: StockChartAxisType;
    theme: StockChartTheme;
    themeStyle: StockChartThemeStyle;
    background: string;
    locale: string;
    enableRtl: boolean;
    series: ResolvedSeries[];
    periods: PeriodProps[];
    customization: ChartCustomization;
}

/** Name of the primary series when none is configured. */
const PRIMARY_NAME: string = 'Price';

/**
 * CSS gradient background for a resolved chart gradient.
 *
 * @param {ResolvedGradient} gradient - Resolved gradient.
 * @returns {string} The CSS background value.
 */
function gradientBackground(gradient: ResolvedGradient): string {
    const coordinate: (value: number | string | undefined, fallback: number) => number =
        (value: number | string | undefined, fallback: number): number => {
            if (value === undefined) { return fallback; }
            if (typeof value === 'number') { return value >= 0 && value <= 1 ? value * 100 : value; }
            const parsed: number = parseFloat(value);
            return isFinite(parsed) ? (value.trim().endsWith('%') ? parsed : parsed * 100) : fallback;
        };
    const stops: string = gradient.stops.map((stop: import('../base/interfaces').StockChartGradientColorStopProps): string => {
        const offset: string = stop.offset === undefined ? '' :
            (typeof stop.offset === 'number' && stop.offset >= 0 && stop.offset <= 1 ? stop.offset * 100 : stop.offset) + '%';
        const opacity: number = stop.opacity === undefined ? 1 : Math.max(0, Math.min(1, stop.opacity));
        const color: string = opacity === 1 ? stop.color : 'color-mix(in srgb, ' + stop.color + ' ' + opacity * 100 + '%, transparent)';
        return color + (offset ? ' ' + offset : '');
    }).join(', ');
    if (gradient.kind === 'radial') {
        const props: import('../base/interfaces').StockChartRadialGradientProps =
            gradient.props as import('../base/interfaces').StockChartRadialGradientProps;
        const x: number = coordinate(props.cx, 50);
        const y: number = coordinate(props.cy, 50);
        return 'radial-gradient(circle at ' + x + '% ' + y + '%, ' + stops + ')';
    }
    const props: import('../base/interfaces').StockChartLinearGradientProps =
        gradient.props as import('../base/interfaces').StockChartLinearGradientProps;
    const x1: number = coordinate(props.x1, 0);
    const y1: number = coordinate(props.y1, 0);
    const x2: number = coordinate(props.x2, 1);
    const y2: number = coordinate(props.y2, 0);
    const angle: number = (Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI + 90 + 360) % 360;
    return 'linear-gradient(' + angle + 'deg, ' + stops + ')';
}

/**
 * Index of the bar at exactly `time` (binary search over sorted bars).
 *
 * @param {FinancialRow[]} rows - Bars, sorted by time.
 * @param {number} time - Time.
 * @returns {number} The index, or -1 when no bar has that time.
 */
function indexOfTime(rows: FinancialRow[], time: number): number {
    let lo: number = 0;
    let hi: number = rows.length - 1;
    while (lo <= hi) {
        const mid: number = (lo + hi) >> 1;
        const x: number = valueAt(rows, mid).x;
        if (x === time) { return mid; }
        if (x < time) { lo = mid + 1; } else { hi = mid - 1; }
    }
    return -1;
}

/**
 * Source record of each bar, keyed by time (a record is kept when its close matches the normalized bar).
 *
 * @param {object[] | null | undefined} source - Source records.
 * @param {FieldMapping} fields - Field mapping.
 * @param {FinancialRow[]} rows - Normalized bars, sorted by time.
 * @returns {Map<number, object>} The records.
 */
function indexRawRecords(source: object[] | null | undefined, fields: FieldMapping, rows: FinancialRow[]): Map<number, object> {
    const rawByTime: Map<number, object> = new Map<number, object>();
    for (const raw of source ?? []) {
        if (!raw || typeof raw !== 'object') { continue; }
        const record: Record<string, unknown> = raw as Record<string, unknown>;
        const time: number = toTime(record[fields.xName] as Date | number | string | null | undefined);
        const normalized: FinancialRow | undefined = valueAt(rows, indexOfTime(rows, time)) as FinancialRow | undefined;
        const closeValue: unknown = record[fields.close];
        if (!normalized || closeValue === null || closeValue === undefined || closeValue === '') { continue; }
        const close: number = typeof closeValue === 'number' ? closeValue : Number(closeValue);
        if (isFinite(close) && close === normalized.close) { rawByTime.set(time, raw); }
    }
    return rawByTime;
}

/**
 * Series of the chart. The fallback is an empty internal primary series; data and mappings are always series-owned.
 *
 * @param {Map<string, RegisteredChild<StockChartSeriesProps>>} entries - Registered series.
 * @param {Map<string, ManagedSeriesData>} managedData - Data loaded from DataManager sources.
 * @returns {ResolvedSeries[]} The series.
 */
function resolveSeries(
    entries: Map<string, RegisteredChild<StockChartSeriesProps>>,
    managedData: Map<string, ManagedSeriesData>
): ResolvedSeries[] {
    const sorted: [string, RegisteredChild<StockChartSeriesProps>][] = Array.from(entries.entries())
        .sort((a: [string, RegisteredChild<StockChartSeriesProps>], b: [string, RegisteredChild<StockChartSeriesProps>]): number =>
            a[1].order - b[1].order);
    const list: { key: string; props: StockChartSeriesProps }[] = sorted.length ? sorted.map((e: [string,
        RegisteredChild<StockChartSeriesProps>]): { key: string; props: StockChartSeriesProps } => ({ key: e[0], props: e[1].props })) :
        [{ key: 'primary', props: {} }];
    const used: Set<string> = new Set<string>();
    return list.map((item: { key: string; props: StockChartSeriesProps }, index: number): ResolvedSeries => {
        let name: string = item.props.name || (index === 0 ? PRIMARY_NAME : 'Series ' + (index + 1));
        while (used.has(name)) { name += ' '; }
        used.add(name);
        const fields: FieldMapping = {
            xName: item.props.xField || 'x', open: item.props.open || 'open', high: item.props.high || 'high',
            low: item.props.low || 'low', close: item.props.close || 'close', volume: item.props.volume || 'volume'
        };
        const dataSource: Object | DataManager | undefined = item.props.dataSource;
        const managed: ManagedSeriesData | undefined = managedData.get(item.key);
        const source: object[] | null | undefined = Array.isArray(dataSource) ? dataSource :
            dataSource instanceof DataManager && managed?.dataManager === dataSource && managed.query === item.props.query ?
                managed.rows : undefined;
        const rows: FinancialRow[] = normalizeData(source, fields);
        const resolved: ResolvedSeries = { key: item.key, name, props: item.props, rows } as ResolvedSeries;
        // The source record of each bar is only needed by tooltip / event arguments: the time index is built on first use
        // rather than for every data update (it doubles the cost of large data sources).
        let rawByTime: Map<number, object> | null = null;
        Object.defineProperty(resolved, 'rawByTime', { enumerable: true, configurable: true,
            get: (): Map<number, object> => rawByTime ?? (rawByTime = indexRawRecords(source, fields, rows)) });
        return resolved;
    });
}

/**
 * Loads and caches data from DataManager-backed series.
 *
 * @param {Map<string, RegisteredChild<StockChartSeriesProps>>} entries - Registered series.
 * @returns {Map<string, ManagedSeriesData>} DataManager results keyed by series.
 * @private
 */
function useManagedSeriesData(
    entries: Map<string, RegisteredChild<StockChartSeriesProps>>
): Map<string, ManagedSeriesData> {
    const [managedData, setManagedData] = useState<Map<string, ManagedSeriesData>>(new Map());
    const managedDataRef: RefObject<Map<string, ManagedSeriesData>> = useRef<Map<string, ManagedSeriesData>>(managedData);

    useEffect((): (() => void) => {
        let active: boolean = true;
        const requests: Map<string, ManagedSeriesRequest> = new Map();
        entries.forEach((entry: RegisteredChild<StockChartSeriesProps>, key: string): void => {
            if (entry.props.dataSource instanceof DataManager) {
                requests.set(key, {
                    key,
                    dataManager: entry.props.dataSource,
                    query: entry.props.query
                });
            }
        });

        const previous: Map<string, ManagedSeriesData> = managedDataRef.current;
        const retained: Map<string, ManagedSeriesData> = new Map();
        previous.forEach((data: ManagedSeriesData, key: string): void => {
            const request: ManagedSeriesRequest | undefined = requests.get(key);
            if (request?.dataManager === data.dataManager && request.query === data.query) { retained.set(key, data); }
        });
        if (retained.size !== previous.size) {
            managedDataRef.current = retained;
            setManagedData(retained);
        }

        requests.forEach((request: ManagedSeriesRequest): void => {
            const existing: ManagedSeriesData | undefined = retained.get(request.key);
            if (existing?.dataManager === request.dataManager && existing.query === request.query) { return; }

            const query: Query = request.query instanceof Query ? request.query.clone() : new Query();
            void request.dataManager.executeQuery(query).then((response: Response): void => {
                const rows: unknown = Reflect.get(response, 'result');
                if (!Array.isArray(rows) || !rows.every((row: unknown): row is object => !!row && typeof row === 'object')) {
                    return;
                }
                if (!active) { return; }
                const next: Map<string, ManagedSeriesData> = new Map(managedDataRef.current);
                next.set(request.key, { dataManager: request.dataManager, query: request.query, rows });
                managedDataRef.current = next;
                setManagedData(next);
            }, (): void => undefined);
        });

        return (): void => { active = false; };
    }, [entries]);

    return managedData;
}

/**
 * Resolves the configuration of the Stock Chart.
 *
 * @param {StockChartProps} props - Properties.
 * @param {StockChartRegistry} registry - Registered children.
 * @param {boolean} enableRtl - Whether the inherited provider direction is RTL.
 * @returns {StockChartConfig} The configuration.
 * @private
 */
export function useStockChartConfig(props: StockChartProps, registry: StockChartRegistry, enableRtl: boolean = false): StockChartConfig {
    const theme: StockChartTheme = props.theme ?? ROOT_DEFAULTS.theme;
    const themeStyle: StockChartThemeStyle = useMemo((): StockChartThemeStyle => getStockChartThemeStyle(theme), [theme]);
    const seriesEntries: Map<string, RegisteredChild<StockChartSeriesProps>> = registry.series;
    const managedData: Map<string, ManagedSeriesData> = useManagedSeriesData(seriesEntries);
    const series: ResolvedSeries[] = useMemo((): ResolvedSeries[] => resolveSeries(seriesEntries, managedData),
                                             [seriesEntries, managedData]);
    const customization: ChartCustomization = useMemo((): ChartCustomization => resolveChartChildren(registry),
                                                      [registry.chartChildren, registry.series]);
    const periodEntries: Map<string, RegisteredChild<StockChartPeriodProps>> = registry.periods;
    const periods: PeriodProps[] = useMemo((): PeriodProps[] => {
        const list: PeriodProps[] = Array.from(periodEntries.values())
            .sort((a: RegisteredChild<StockChartPeriodProps>, b: RegisteredChild<StockChartPeriodProps>): number => a.order - b.order)
            .map((e: RegisteredChild<StockChartPeriodProps>): PeriodProps => e.props);
        return list.length ? list : DEFAULT_PERIODS;
    }, [periodEntries]);
    const drawing: DrawingSettings = { ...DRAWING_DEFAULTS, ...clean(registry.drawingTool) };
    const tooltip: StockChartConfig['tooltip'] = {
        ...TOOLTIP_DEFAULTS, ...clean(registry.tooltip), ...customization.tooltip?.props
    };
    if (customization.tooltip?.gradient) { tooltip.fill = gradientBackground(customization.tooltip.gradient); }
    return {
        toolbar: { ...TOOLBAR_DEFAULTS, ...clean(registry.toolbar) },
        navigator: { ...RANGE_NAVIGATOR_DEFAULTS, ...clean(registry.rangeNavigator) },
        drawing,
        dataTable: { ...DATA_TABLE_DEFAULTS, ...clean(registry.dataTable) },
        legend: { ...LEGEND_DEFAULTS, ...clean(registry.legend) },
        tooltip,
        primaryXAxis: { ...customization.primaryXAxis?.props },
        primaryYAxis: { ...customization.primaryYAxis?.props },
        theme, themeStyle,
        background: props.background || themeStyle.background,
        locale: props.locale || ROOT_DEFAULTS.locale,
        enableRtl,
        series, periods, customization
    };
}
