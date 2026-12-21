/**
 * Registration of the declarative Stock Chart children. The children render nothing: they register their
 * properties with the Stock Chart root, which owns all committed state.
 */
import { createContext, useContext, useMemo, useState, type Context } from 'react';
import type {
    RegisteredChartChild, RegisteredChild, SettingsKind, StockChartCollectionKind, StockChartRegistration, StockChartRegistry
} from '../base/internal-interfaces';
import type { StockChartPeriodProps, StockChartSeriesProps } from '../base/interfaces';

/** @private */
export const RegistrationContext: Context<StockChartRegistration | null> = createContext<StockChartRegistration | null>(null);

/**
 * Order of a child inside its collection.
 *
 * @private
 */
export const OrderContext: Context<number> = createContext<number>(0);

/**
 * Creates an empty registry.
 *
 * @returns {StockChartRegistry} The registry.
 * @private
 */
export function emptyRegistry(): StockChartRegistry {
    return {
        series: new Map<string, RegisteredChild<StockChartSeriesProps>>(),
        periods: new Map<string, RegisteredChild<StockChartPeriodProps>>(),
        hasSeriesCollection: false, hasPeriods: false, toolbar: null, rangeNavigator: null, drawingTool: null,
        dataTable: null, legend: null, tooltip: null, chartChildren: new Map<string, RegisteredChartChild>()
    };
}

/**
 * Entries of an object except `children`.
 *
 * @param {object} value - Object.
 * @returns {Array} The entries.
 */
function entriesOf(value: object): [string, unknown][] {
    return Object.entries(value).filter((entry: [string, unknown]): boolean => entry[0] !== 'children');
}

/**
 * Structural equality for registered properties (Dates by timestamp, functions by reference, data sources by
 * reference: a new array is a data update).
 *
 * @param {*} a - First value.
 * @param {*} b - Second value.
 * @param {string} [key] - Member name of the compared values.
 * @returns {boolean} `true` when equal.
 * @private
 */
export function deepEqual(a: unknown, b: unknown, key: string = ''): boolean {
    if (a === b) { return true; }
    if (key === 'dataSource') { return false; }
    if (a instanceof Date && b instanceof Date) { return a.getTime() === b.getTime(); }
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) { return false; }
    if (Array.isArray(a) && Array.isArray(b)) {
        return key !== 'dataSource' && a.length === b.length && a.every((item: unknown, i: number): boolean => deepEqual(item, b.slice(i, i + 1)[0]));
    }
    const left: [string, unknown][] = entriesOf(a);
    const right: Map<string, unknown> = new Map<string, unknown>(entriesOf(b));
    return left.length === right.size && left.every(([k, v]: [string, unknown]): boolean => right.has(k) && deepEqual(v, right.get(k), k));
}

/**
 * Updates a child map.
 *
 * @template T
 * @param {Map<string, RegisteredChild<T>>} map - Current map.
 * @param {string} key - Child key.
 * @param {number} order - Child order.
 * @param {T | null} props - Properties (`null` removes the child).
 * @returns {Map<string, RegisteredChild<T>>} The same map when nothing changed, otherwise a new map.
 */
function updateChildren<T>(map: Map<string, RegisteredChild<T>>, key: string, order: number, props: T | null):
Map<string, RegisteredChild<T>> {
    const existing: RegisteredChild<T> | undefined = map.get(key);
    if (!props) {
        if (!existing) { return map; }
        const next: Map<string, RegisteredChild<T>> = new Map<string, RegisteredChild<T>>(map);
        next.delete(key);
        return next;
    }
    if (existing && existing.order === order && deepEqual(existing.props, props)) { return map; }
    return new Map<string, RegisteredChild<T>>(map).set(key, { order, props });
}

/**
 * Owns the registry of declarative children.
 *
 * @returns {[StockChartRegistry, StockChartRegistration]} The registry and its registration API.
 * @private
 */
export function useStockChartRegistry(): [StockChartRegistry, StockChartRegistration] {
    const [registry, setRegistry] = useState<StockChartRegistry>(emptyRegistry);
    const registration: StockChartRegistration = useMemo((): StockChartRegistration => ({
        setSeries: (key: string, order: number, props: StockChartSeriesProps | null): void => setRegistry((prev: StockChartRegistry):
        StockChartRegistry => {
            const series: Map<string, RegisteredChild<StockChartSeriesProps>> = updateChildren(prev.series, key, order, props);
            return series === prev.series ? prev : { ...prev, series };
        }),
        setPeriod: (key: string, order: number, props: StockChartPeriodProps | null): void => setRegistry((prev: StockChartRegistry):
        StockChartRegistry => {
            const periods: Map<string, RegisteredChild<StockChartPeriodProps>> = updateChildren(prev.periods, key, order, props);
            return periods === prev.periods ? prev : { ...prev, periods };
        }),
        setCollection: (kind: StockChartCollectionKind, active: boolean): void => setRegistry((prev: StockChartRegistry):
        StockChartRegistry => {
            if (kind === 'series') {
                return prev.hasSeriesCollection === active ? prev : { ...prev, hasSeriesCollection: active };
            }
            return prev.hasPeriods === active ? prev : { ...prev, hasPeriods: active };
        }),
        setSettings: (kind: SettingsKind, props: object | null): void => setRegistry((prev: StockChartRegistry): StockChartRegistry => {
            const current: object | null = settingsOf(prev, kind);
            if ((current === null) === (props === null) && deepEqual(current, props)) { return prev; }
            return { ...prev, ...withSettings(kind, props) };
        }),
        setChartChild: (key: string, child: RegisteredChartChild | null): void => setRegistry((prev: StockChartRegistry):
        StockChartRegistry => {
            const existing: RegisteredChartChild | undefined = prev.chartChildren.get(key);
            if (!child) {
                if (!existing) { return prev; }
                const chartChildren: Map<string, RegisteredChartChild> = new Map<string, RegisteredChartChild>(prev.chartChildren);
                chartChildren.delete(key);
                return { ...prev, chartChildren };
            }
            if (existing && existing.kind === child.kind && existing.parent?.key === child.parent?.key &&
                existing.parent?.kind === child.parent?.kind && existing.order === child.order &&
                deepEqual(existing.props, child.props)) { return prev; }
            return { ...prev, chartChildren: new Map<string, RegisteredChartChild>(prev.chartChildren).set(key, child) };
        })
    }), []);
    return [registry, registration];
}

/**
 * Registered settings of a kind.
 *
 * @param {StockChartRegistry} registry - Registry.
 * @param {SettingsKind} kind - Settings kind.
 * @returns {object | null} The settings.
 */
function settingsOf(registry: StockChartRegistry, kind: SettingsKind): object | null {
    switch (kind) {
    case 'toolbar': return registry.toolbar;
    case 'rangeNavigator': return registry.rangeNavigator;
    case 'drawingTool': return registry.drawingTool;
    case 'dataTable': return registry.dataTable;
    case 'legend': return registry.legend;
    case 'tooltip': return registry.tooltip;
    }
}

/**
 * Registry patch that sets the settings of a kind.
 *
 * @param {SettingsKind} kind - Settings kind.
 * @param {object | null} props - Settings.
 * @returns {Partial<StockChartRegistry>} The patch.
 */
function withSettings(kind: SettingsKind, props: object | null): Partial<StockChartRegistry> {
    switch (kind) {
    case 'toolbar': return { toolbar: props };
    case 'rangeNavigator': return { rangeNavigator: props };
    case 'drawingTool': return { drawingTool: props };
    case 'dataTable': return { dataTable: props };
    case 'legend': return { legend: props };
    case 'tooltip': return { tooltip: props };
    }
}

/**
 * Registration API of the enclosing Stock Chart.
 *
 * @returns {StockChartRegistration | null} The API, or `null` outside a Stock Chart.
 * @private
 */
export function useRegistration(): StockChartRegistration | null {
    return useContext(RegistrationContext);
}
