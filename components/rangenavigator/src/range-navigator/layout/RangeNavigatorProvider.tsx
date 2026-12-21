/**
 * Range Navigator provider: merges root properties with registered declarative children,
 * resolves (async) data, runs the EJ2-equivalent render pipeline (bounds → data → axes →
 * series → grid / labels) and shares the resulting render model.
 */
import {
    createContext, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type ReactNode,
    type RefObject
} from 'react';
import { useProviderContext } from '@syncfusion/react-base';
import { DataManager, Query } from '@syncfusion/react-data';
import type {
    DataManagerLike, MarginModel, NavigatorStyleSettingsProps,
    RangeNavigatorModel, RangeNavigatorRef, RangeNavigatorSeriesProps,
    RangeNavigatorTooltipProps, Rect, Size, ThumbSettingsProps, BorderModel, FontModel, MajorGridLinesModel, MajorTickLinesModel
} from '../base/interfaces';
import type {
    AxisModel, AxisRenderModel, IRangeStyle, ProcessedData, RangeNavigatorEvents, RenderModel, ResolvedConfig,
    SeriesRenderModel
} from '../base/internal-interfaces';
import type { RangeNavigatorThemeValue } from '../base/enum';
import {
    LABEL_STYLE_DEFAULTS, MAJOR_GRID_LINES_DEFAULTS, MAJOR_TICK_LINES_DEFAULTS, MARGIN_DEFAULTS, NAVIGATOR_BORDER_DEFAULTS,
    ROOT_DEFAULTS, clean, resolveSeries, resolveStyleSettings, resolveTooltip
} from '../base/default-properties';
import {
    clearMeasureCache, measureText, RegistrationContext, removeMeasureElement, stringToNumber, valueKey,
    type RangeDataValue, type RegistrationApi
} from '../utils/helper';
import { getRangeThemeColor, isDevice } from '../utils/theme';
import { calculateGroupingBounds, computeAxisRender, processXAxis, processYAxis } from '../renderer/RangeAxisRenderer';
import { buildSeriesModels, processData, seriesBorderPath } from '../renderer/RangeSeriesRenderer';
import { LayoutContext, type LayoutContextValue, type SelectionState } from './LayoutContext';
import type { RangeTooltipHandle } from '../renderer/RangeTooltipRenderer';
import type { RangeSliderHandle } from '../renderer/RangeSliderRenderer';

/* ------------------------------------------------------------------ */
/* Registration (declarative children)                                 */
/* ------------------------------------------------------------------ */

interface SeriesRegistration {
    key: string;
    order: number;
    props: RangeNavigatorSeriesProps;
}

export { RegistrationContext, useRegistration } from '../utils/helper';
export type { RegistrationApi } from '../utils/helper';

/** Order of a `Series` inside its `SeriesCollection`. */
/** @private */
export const SeriesOrderContext: React.Context<number> = createContext<number>(0);

/** Render model shared with the renderer. */
/** @private */
export const ModelContext: React.Context<RenderModel | null> = createContext<RenderModel | null>(null);

/* ------------------------------------------------------------------ */
/* Pipeline helpers                                                    */
/* ------------------------------------------------------------------ */

/**
 * Checks if value is a thenable (Promise-like).
 *
 * @param {object | null | undefined} value - The value to check.
 *
 * @returns {boolean} True if value is thenable.
 */
function isThenable(value: object | null | undefined): value is PromiseLike<object[]> {
    return !!value && typeof (value as PromiseLike<object[]>).then === 'function';
}

/**
 * Checks if value is a DataManager.
 *
 * @param {object | null | undefined} value - The value to check.
 *
 * @returns {boolean} True if value is a DataManager.
 */
function isDataManager(value: object | null | undefined): value is DataManagerLike {
    return !!value && typeof (value as DataManagerLike).executeQuery === 'function';
}

interface RemoteResult {
    result?: object[] | { result?: object[]; value?: object[] };
    count?: number;
    records?: object[];
    value?: object[];
    d?: { results?: object[]; __count?: number };
}

/**
 * Normalizes a remote result (`{ result, count }` or array).
 *
 * @param {object[] | RemoteResult | null | undefined} value - The remote result to normalize.
 *
 * @returns {object[]} Normalized array of rows.
 */
function toRows(value: unknown): object[] {
    if (!value) { return []; }
    if (Array.isArray(value)) { return value; }
    const result: RemoteResult = value as RemoteResult;
    if (Array.isArray(result.result)) { return result.count === 0 ? [] : result.result; }
    if (Array.isArray(result.records)) { return result.count === 0 ? [] : result.records; }
    if (Array.isArray(result.value)) { return result.count === 0 ? [] : result.value; }
    if (result.result && typeof result.result === 'object' && !Array.isArray(result.result)
        && Array.isArray((result.result as { value?: object[] }).value)) {
        return result.count === 0 ? [] : (result.result as { value: object[] }).value;
    }
    if (result.d && Array.isArray(result.d.results)) { return result.d.__count === 0 ? [] : result.d.results; }
    return [];
}

/**
 * EJ2 `calculateSize` for the Range Navigator.
 *
 * @param {ResolvedConfig} config - The resolved configuration.
 *
 * @param {Size} container - The container size.
 * @param {IRangeStyle} themeStyle - The theme style.
 * @param {number} parentHeight - The parent height.
 * @returns {Size} The calculated size.
 */
function calculateSize(config: ResolvedConfig, container: Size, themeStyle: IRangeStyle, parentHeight: number): Size {
    const tooltipSpace: number = config.tooltip.enable ? 35 : 0;
    const marginHeight: number = config.margin.top + config.margin.bottom + tooltipSpace;
    const labelSize: number = measureText('tempString', config.labelStyle, themeStyle.axisLabelFont).height;
    const labelPadding: number = 15;
    const height: number = config.series.length ? (isDevice() ? 80 : 120) :
        ((config.enableGrouping ? (40 + labelPadding + labelSize) : 40) + marginHeight);
    const containerHeight: number = config.height && config.height.indexOf('%') > -1 ? parentHeight : 0;
    return {
        width: stringToNumber(config.width, container.width) || container.width || 600,
        height: stringToNumber(config.height, containerHeight || height) || containerHeight || height
    };
}

/**
 * EJ2 `RangeNavigator.calculateBounds` (without Period Selector / Stock Chart legend).
 *
 * @param {ResolvedConfig} config - The resolved configuration.
 *
 * @param {Size} availableSize - The available size.
 * @param {IRangeStyle} themeStyle - The theme style.
 * @returns {Rect} The calculated bounds.
 */
function calculateBounds(config: ResolvedConfig, availableSize: Size, themeStyle: IRangeStyle): Rect {
    const labelPadding: number = config.enableGrouping ? 15 : 8;
    const thumb: ResolvedConfig['navigatorStyleSettings']['thumb'] = config.navigatorStyleSettings.thumb;
    const thumbBorder: number = thumb.border?.width || 0;
    const labelSize: number = measureText('tempString', config.labelStyle, themeStyle.axisLabelFont).height;
    const margin: Required<MarginModel> = config.margin;
    const isLeightWeight: boolean = !config.series.length;
    const tooltipSpace: number = isLeightWeight && config.tooltip.enable ? 35 : 0;
    const bounds: Rect = {
        x: themeStyle.thumbWidth / 2 + thumbBorder + margin.left,
        y: margin.top + tooltipSpace,
        width: availableSize.width - themeStyle.thumbWidth - (thumbBorder * 2) - margin.left - margin.right,
        height: availableSize.height - margin.top - margin.bottom - tooltipSpace
    };
    const deductHeight: number = ((config.labelPosition === 'Outside' || isLeightWeight) ? (labelSize + labelPadding) : 0) +
        ((config.tickPosition === 'Outside' || isLeightWeight) ? (config.majorTickLines.height) : 0);
    bounds.height -= deductHeight;
    if (isLeightWeight) {
        const height: number = config.enableGrouping ? bounds.height - ((labelSize) + labelPadding) : bounds.height;
        bounds.y += (themeStyle.thumbHeight > height ? (themeStyle.thumbHeight - height) / 2 : 0);
    }
    return bounds;
}

/**
 * JSON key ignoring functions and data sources (compared by reference elsewhere).
 *
 * @param {object | null | undefined} value - The value to generate key from.
 *
 * @returns {string} The stable key string.
 */
function stableKey(value: object | null | undefined): string {
    if (!value) { return ''; }
    return JSON.stringify(value, (key: string, v: RangeDataValue) => {
        if (key === 'dataSource' || key === 'query' || key === 'children') { return undefined; }
        if (typeof v === 'function') { return 'fn'; }
        if (v instanceof Date) { return 'd' + v.getTime(); }
        return v;
    });
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */
/** @private */

export interface RangeNavigatorProviderProps {
    id: string;
    rootProps: RangeNavigatorModel;
    containerSize: Size | null;
    parentHeight: number;
    rootRef: LayoutContextValue['rootRef'];
    svgRef: LayoutContextValue['svgRef'];
    publicRef: { current: RangeNavigatorRef | null };
    children: ReactNode;
    renderer: ReactNode;
}

const INTERACTION_ONLY_KEYS: Array<keyof ResolvedConfig> = ['enableDeferredUpdate', 'allowSnapping', 'animationDuration', 'allowIntervalData',
    'value', 'tooltip'];

/**
 * The RangeNavigatorProvider component.
 *
 * @param {RangeNavigatorProviderProps} props - The provider props.
 *
 * @returns {JSX.Element} The provider element.
 * @private
 */
export function RangeNavigatorProvider(props: RangeNavigatorProviderProps): JSX.Element {
    const { rootProps, containerSize } = props;

    /* ---------------- registration ---------------- */
    const [seriesRegs, setSeriesRegs] = useState<Map<string, SeriesRegistration>>(() => new Map());
    const [hasCollection, setHasCollection] = useState(false);
    const [tooltipReg, setTooltipReg] = useState<RangeNavigatorTooltipProps | null>(null);
    const [styleReg, setStyleReg] = useState<NavigatorStyleSettingsProps | null>(null);
    const [thumbReg, setThumbReg] = useState<ThumbSettingsProps | null>(null);
    const [marginReg, setMarginReg] = useState<MarginModel | null>(null);
    const [borderReg, setBorderReg] = useState<BorderModel | null>(null);
    const [labelStyleReg, setLabelStyleReg] = useState<FontModel | null>(null);
    const [gridLinesReg, setGridLinesReg] = useState<MajorGridLinesModel | null>(null);
    const [tickLinesReg, setTickLinesReg] = useState<MajorTickLinesModel | null>(null);
    const [ready, setReady] = useState(false);

    const registration: RegistrationApi = useMemo<RegistrationApi>(() => ({
        setSeries: (key: string, order: number, p: RangeNavigatorSeriesProps) => setSeriesRegs((prev: Map<string, SeriesRegistration>) => {
            const existing: SeriesRegistration | undefined = prev.get(key);
            if (existing && existing.order === order && existing.props === p) { return prev; }
            const next: Map<string, SeriesRegistration> = new Map(prev);
            next.set(key, { key, order, props: p });
            return next;
        }),
        removeSeries: (key: string) => setSeriesRegs((prev: Map<string, SeriesRegistration>) => {
            if (!prev.has(key)) { return prev; }
            const next: Map<string, SeriesRegistration> = new Map(prev);
            next.delete(key);
            return next;
        }),
        setCollection: (active: boolean) => setHasCollection(active),
        setTooltip: (p: RangeNavigatorTooltipProps | null) => setTooltipReg(p),
        setStyle: (p: NavigatorStyleSettingsProps | null) => setStyleReg(p),
        setThumb: (p: ThumbSettingsProps | null) => setThumbReg(p),
        setMargin: (p: MarginModel | null) => setMarginReg(p),
        setBorder: (p: BorderModel | null) => setBorderReg(p),
        setLabelStyle: (p: FontModel | null) => setLabelStyleReg(p),
        setGridLines: (p: MajorGridLinesModel | null) => setGridLinesReg(p),
        setTickLines: (p: MajorTickLinesModel | null) => setTickLinesReg(p)
    }), []);

    // Parent layout effects run after the children registered theirs: the first committed frame has all children.
    useLayoutEffect(() => { setReady(true); }, []);

    /* ---------------- events (latest callbacks) ---------------- */
    const events: RefObject<RangeNavigatorEvents> = useRef<RangeNavigatorEvents>({});
    events.current = {
        resized: rootProps.resized,
        changed: rootProps.changed
    };

    /* ---------------- resolved configuration ---------------- */
    const seriesProps: SeriesRegistration[] = useMemo<SeriesRegistration[]>(() => {
        if (hasCollection || seriesRegs.size) {
            return Array.from(seriesRegs.values()).sort((a: SeriesRegistration, b: SeriesRegistration) => a.order - b.order);
        }
        return (rootProps.series || []).map((p: RangeNavigatorSeriesProps, i: number) => ({ key: 'series_' + i, order: i, props: p }));
    }, [hasCollection, seriesRegs, rootProps.series]);

    const { dir } = useProviderContext();
    const rootClean: Partial<RangeNavigatorModel> = clean(rootProps) as Partial<RangeNavigatorModel>;
    // Non-configuration members never enter the resolved configuration.
    delete rootClean.children; delete rootClean.style; delete rootClean.className; delete rootClean.id;
    delete rootClean.series; delete rootClean.tooltip; delete rootClean.navigatorStyleSettings;
    const tooltipProps: RangeNavigatorTooltipProps | undefined = tooltipReg || rootProps.tooltip;
    const styleProps: NavigatorStyleSettingsProps | undefined = styleReg || rootProps.navigatorStyleSettings;
    const thumbProps: ThumbSettingsProps | undefined = thumbReg || styleProps?.thumb;
    const marginProps: MarginModel | undefined = marginReg || rootProps.margin;
    const borderProps: BorderModel | undefined = borderReg || rootProps.navigatorBorder;
    const labelStyleProps: FontModel | undefined = labelStyleReg || rootProps.labelStyle;
    const gridLinesProps: MajorGridLinesModel | undefined = gridLinesReg || rootProps.majorGridLines;
    const tickLinesProps: MajorTickLinesModel | undefined = tickLinesReg || rootProps.majorTickLines;

    const configCandidate: ResolvedConfig = {
        ...ROOT_DEFAULTS,
        ...(rootClean as Partial<ResolvedConfig>),
        rtl: dir === 'rtl',
        labelStyle: { ...LABEL_STYLE_DEFAULTS, ...clean(labelStyleProps) },
        majorGridLines: { ...MAJOR_GRID_LINES_DEFAULTS, ...clean(gridLinesProps) },
        majorTickLines: { ...MAJOR_TICK_LINES_DEFAULTS, ...clean(tickLinesProps) },
        navigatorBorder: { ...NAVIGATOR_BORDER_DEFAULTS, ...clean(borderProps) },
        margin: { ...MARGIN_DEFAULTS, ...clean(marginProps) },
        value: rootProps.value || [],
        series: seriesProps.map((s: SeriesRegistration) => resolveSeries(s.props, s.key)),
        tooltip: resolveTooltip(tooltipProps),
        navigatorStyleSettings: resolveStyleSettings(styleProps?.selectedRegionColor, styleProps?.unselectedRegionColor, thumbProps)
    };

    // Structural key: everything that requires a full EJ2 re-render.
    const fullKey: string = stableKey({
        ...configCandidate,
        ...Object.fromEntries(INTERACTION_ONLY_KEYS.map((key: keyof ResolvedConfig) => [key, undefined])),
        tooltipEnable: configCandidate.tooltip.enable
    });
    const tooltipKey: string = stableKey(configCandidate.tooltip);
    const interactionKey: string = stableKey({
        d: configCandidate.enableDeferredUpdate, s: configCandidate.allowSnapping, a: configCandidate.animationDuration,
        i: configCandidate.allowIntervalData
    });
    const configRef: RefObject<ResolvedConfig> = useRef(configCandidate);
    configRef.current = configCandidate;

    /* ---------------- data resolution ---------------- */
    const sources: Array<{ source: object | null; query?: string | Query }> = useMemo(() => {
        const config: ResolvedConfig = configCandidate;
        if (config.series.length) {
            return seriesProps.map((registration: SeriesRegistration) => ({
                source: registration.props.dataSource === undefined
                    ? config.dataSource : registration.props.dataSource || config.dataSource,
                query: registration.props.query || config.query
            }));
        }
        return [{ source: config.dataSource, query: config.query }];
    }, [seriesProps, rootProps.dataSource, rootProps.query]);
    // Fixed-size dependency: a counter that changes only when the set of source/query references changes
    // (the number of sources varies as Series children register, so the references cannot be spread into deps).
    const sourceRefs: React.RefObject<Array<{ source: object | null; query?: string | Query }>> =
        useRef<Array<{ source: object | null; query?: string | Query }>>([]);
    const sourcesVersionRef: React.RefObject<number> = useRef(0);
    const currentRefs: Array<{ source: object | null; query?: string | Query }> = sources.map(
        (source: typeof sources[number]) => ({ source: source.source ?? null, query: source.query })
    );
    const previousRefs: Array<{ source: object | null; query?: string | Query }> = sourceRefs.current;
    const previousIterator: IterableIterator<{ source: object | null; query?: string | Query }> =
        previousRefs.values();
    let referencesChanged: boolean = currentRefs.length !== previousRefs.length;
    if (!referencesChanged) {
        for (const source of currentRefs) {
            const previous: { source: object | null; query?: string | Query } | undefined =
                previousIterator.next().value;
            if (source.source !== previous?.source || source.query !== previous?.query) {
                referencesChanged = true;
                break;
            }
        }
    }
    if (referencesChanged) {
        sourceRefs.current = currentRefs;
        sourcesVersionRef.current += 1;
    }
    const sourcesVersion: number = sourcesVersionRef.current;
    const [asyncRows, setAsyncRows] = useState<{ token: number; rows: (object[] | null)[] } | null>(null);
    const requestToken: React.RefObject<number> = useRef(0);
    const syncRows: (object[] | null)[] | null = useMemo<(object[] | null)[] | null>(() => {
        const rows: (object[] | null)[] = [];
        for (const s of sources) {
            if (s.source === null || s.source === undefined) { rows.push(null); continue; }
            if (Array.isArray(s.source) && !s.query) { rows.push(s.source); continue; }
            return null; // at least one asynchronous source
        }
        return rows;
    }, [sourcesVersion]);
    const [dataToken, setDataToken] = useState(0);
    useEffect(() => {
        if (syncRows) { return undefined; }
        const token: number = ++requestToken.current;
        let alive: boolean = true;
        Promise.all(sources.map((s: typeof sources[number]) => {
            const src: object | null = s.source;
            if (src === null || src === undefined) {
                return Promise.resolve([]);
            }
            if (Array.isArray(src)) {
                if (s.query instanceof Query) {
                    let dataQuery: Query = s.query.clone();
                    if (typeof dataQuery.requiresCount === 'function') {
                        dataQuery = dataQuery.requiresCount();
                    }
                    return Promise.resolve(new DataManager(src).executeQuery(dataQuery)).then(toRows);
                }
                return Promise.resolve(toRows(src));
            }
            if (isDataManager(src)) {
                let dataQuery: Query | string | undefined = s.query;
                if (dataQuery instanceof Query) {
                    dataQuery = dataQuery.clone();
                    if (typeof dataQuery.requiresCount === 'function') {
                        dataQuery = dataQuery.requiresCount();
                    }
                }
                return Promise.resolve(src.executeQuery(dataQuery)).then(toRows);
            }
            if (isThenable(src)) { return Promise.resolve(src).then(toRows); }
            return Promise.resolve([] as object[]);
        })).then((rows: object[][]) => {
            if (!alive || token !== requestToken.current) { return; } // stale response
            setAsyncRows({ token, rows });
            setDataToken(token);
        }, () => {
            if (!alive || token !== requestToken.current) { return; }
            setAsyncRows({ token, rows: sources.map(() => []) });
            setDataToken(token);
        });
        return () => { alive = false; };
    }, [syncRows, sourcesVersion]);
    const rows: (object[] | null)[] | null = syncRows || (asyncRows && asyncRows.token === requestToken.current ? asyncRows.rows : null);

    /* ---------------- resize lifecycle ---------------- */
    const [renderSize, setRenderSize] = useState<Size | null>(null);
    const resizeFlag: RefObject<boolean> = useRef(false);
    const resizeTimer: RefObject<number | undefined> = useRef<number | undefined>(undefined);
    const modelRef: RefObject<RenderModel | null> = useRef<RenderModel | null>(null);
    const tooltipRef: RefObject<RangeTooltipHandle | null> = useRef<RangeTooltipHandle | null>(null);
    const sliderRef: RefObject<RangeSliderHandle | null> = useRef<RangeSliderHandle | null>(null);
    const prevContainer: RefObject<Size | null> = useRef<Size | null>(null);
    useEffect(() => {
        if (!containerSize) { return; }
        const prev: Size | null = prevContainer.current;
        prevContainer.current = containerSize;
        if (!prev || !modelRef.current) {
            setRenderSize(containerSize);
            return;
        }
        if (prev.width === containerSize.width && prev.height === containerSize.height) { return; }
        // EJ2 rangeResize
        clearMeasureCache();
        if (configRef.current.tooltip.enable && configRef.current.tooltip.displayMode === 'Always') {
            tooltipRef.current?.clear();
        }
        window.clearTimeout(resizeTimer.current);
        resizeTimer.current = window.setTimeout(() => {
            resizeFlag.current = true;
            setRenderSize(containerSize);
        }, 500);
    }, [containerSize]);
    useEffect(() => () => window.clearTimeout(resizeTimer.current), []);

    /* ---------------- render pipeline ---------------- */
    const [model, setModel] = useState<RenderModel | null>(null);
    const version: RefObject<number> = useRef(0);
    const appliedValueKey: RefObject<string> = useRef<string>(valueKey(configCandidate.value));
    const selection: React.RefObject<SelectionState> = useRef<SelectionState>({ startValue: null, endValue: null, lastEmitted: null });
    // The parent height only participates for percentage heights (avoids a content-height feedback loop).
    const parentHeight: number = configCandidate.height && configCandidate.height.indexOf('%') > -1 ? props.parentHeight : 0;

    const runPipeline: (resize: boolean) => RenderModel | null = useCallback((resize: boolean): RenderModel | null => {
        const config: ResolvedConfig = configRef.current;
        if (!renderSize || !rows) { return null; }
        const previous: RenderModel | null = modelRef.current;
        const theme: RangeNavigatorThemeValue = config.theme;
        const hasSeries: boolean = config.series.length > 0;
        const themeStyle: IRangeStyle = getRangeThemeColor(theme, hasSeries, config.navigatorStyleSettings.thumb.width,
                                                           config.navigatorStyleSettings.thumb.height);
        const availableSize: Size = calculateSize(config, renderSize, themeStyle, parentHeight);
        if (resize && previous) {
            events.current.resized?.({
                previousWidth: previous.availableSize.width,
                previousHeight: previous.availableSize.height,
                currentWidth: availableSize.width,
                currentHeight: availableSize.height
            });
        }
        const bounds: Rect = calculateBounds(config, availableSize, themeStyle);
        const data: ProcessedData = processData(config, rows);
        const xAxis: AxisModel = processXAxis(config, data, bounds, availableSize);
        calculateGroupingBounds(config, xAxis, data, bounds, themeStyle, hasSeries);
        const yAxis: AxisModel = processYAxis(config, data, bounds);
        const animateSeries: boolean = !previous || (previous.theme !== theme && !resize);
        const series: SeriesRenderModel[] = buildSeriesModels(config, data, xAxis, yAxis, bounds, theme, animateSeries && !resize);
        const axis: AxisRenderModel = computeAxisRender(
            props.id, config, xAxis, bounds, themeStyle, hasSeries
        );
        removeMeasureElement();
        version.current += 1;
        return {
            version: version.current,
            availableSize,
            bounds,
            themeStyle,
            theme,
            background: config.background || themeStyle.background,
            xAxis,
            yAxis,
            series,
            seriesBorderPath: hasSeries ? seriesBorderPath(bounds) : null,
            seriesBorderColor: config.navigatorBorder.color || (theme.indexOf('Dark') > -1 ? '#49454F' : '#DDDDDD'),
            axis,
            sliderPoints: data.sliderPoints,
            dtcLabels: data.labels,
            isLightWeight: !hasSeries,
            resize,
            config
        };
    }, [renderSize, rows, props.id, parentHeight]);

    // Full render when structure / data / size changes.
    useLayoutEffect(() => {
        if (!ready) { return; }
        const resize: boolean = resizeFlag.current;
        resizeFlag.current = false;
        const newValueKey: string = valueKey(configRef.current.value);
        if (newValueKey !== appliedValueKey.current) {
            appliedValueKey.current = newValueKey;
            if (!isEcho(configRef.current.value, selection.current.lastEmitted)) {
                selection.current.startValue = null;
                selection.current.endValue = null;
                selection.current.lastEmitted = null;
            }
        }
        const next: RenderModel | null = runPipeline(resize);
        if (next) {
            modelRef.current = next;
            setModel(next);
        }
    }, [ready, fullKey, runPipeline, dataToken, sourcesVersion]);

    // Light updates: interaction-only settings take effect without re-rendering the axis or series.
    useLayoutEffect(() => {
        const current: RenderModel | null = modelRef.current;
        if (!current) { return; }
        const updated: RenderModel = { ...current, config: configRef.current };
        modelRef.current = updated;
        setModel(updated);
    }, [interactionKey, tooltipKey]);

    // Tooltip-only changes refresh tooltip nodes.
    const firstTooltip: RefObject<boolean> = useRef(true);
    useLayoutEffect(() => {
        if (firstTooltip.current) { firstTooltip.current = false; return; }
        const current: RenderModel | null = modelRef.current;
        if (current) { sliderRef.current?.refreshTooltip(current); }
    }, [tooltipKey]);

    // `value` changes (EJ2: startValue = endValue = null → setSliderValue → setSlider(trigger)).
    const valueK: string = valueKey(configCandidate.value);
    useLayoutEffect(() => {
        const current: RenderModel | null = modelRef.current;
        if (!current || valueK === appliedValueKey.current) { return; }
        appliedValueKey.current = valueK;
        if (isEcho(configRef.current.value, selection.current.lastEmitted)) { return; }
        const updated: RenderModel = { ...current, config: configRef.current };
        modelRef.current = updated;
        sliderRef.current?.applyValue(updated);
    }, [valueK]);

    const layoutValue: LayoutContextValue = useMemo<LayoutContextValue>(() => ({
        id: props.id,
        rootRef: props.rootRef,
        svgRef: props.svgRef,
        events,
        selection: selection.current,
        tooltipRef,
        sliderRef,
        modelRef,
        publicRef: props.publicRef
    }), [props.id, props.rootRef, props.svgRef, props.publicRef]);

    return (
        <RegistrationContext.Provider value={registration}>
            <LayoutContext.Provider value={layoutValue}>
                <ModelContext.Provider value={model}>
                    {props.children}
                    {props.renderer}
                </ModelContext.Provider>
            </LayoutContext.Provider>
        </RegistrationContext.Provider>
    );
}

/**
 * True when the incoming `value` equals the last range emitted through `changed` (controlled round-trip).
 *
 * @param {Array<number | Date>} value The controlled value range.
 * @param {Array<number | Date> | null} lastEmitted The most recently emitted range.
 * @returns {boolean} Whether the incoming range matches the emitted range.
 */
function isEcho(value: (number | Date)[], lastEmitted: (number | Date)[] | null): boolean {
    if (!lastEmitted || !value || value.length < 2 || lastEmitted.length < 2) { return false; }
    const a0: number = toNum(value[0]); const a1: number = toNum(value[1]);
    const b0: number = toNum(lastEmitted[0]); const b1: number = toNum(lastEmitted[1]);
    // Timestamp comparison; `0` is a valid endpoint, missing/invalid endpoints never match.
    return isFinite(a0) && isFinite(a1) && a0 === b0 && a1 === b1;
}

/**
 * @param {number | Date | null | undefined} v - v.
 * @returns {number} The computed result.
 */
function toNum(v: number | Date | null | undefined): number {
    if (v === null || v === undefined) { return NaN; }
    return v instanceof Date ? v.getTime() : +v;
}
