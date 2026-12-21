import * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SankeyDefaults } from '../base/default-properties';
import type {
    SankeyActiveItem,
    SankeyLegendProps,
    SankeyProps,
    SankeySeriesProps,
    SankeySize,
    SankeyTitleProps,
    SankeyTooltipProps
} from '../base/interfaces';
import { normalizeGraph, type SankeyGraph } from '../utils/data';
import { clampOpacity, mergeDefaults, nonNegative, sankeyWarn } from '../utils/helper';
import { getSankeyTheme, type SankeyThemeStyle } from '../utils/theme';
import { LayoutProvider } from './LayoutContext';

/* ------------------------------------------------------------------ */
/* State shapes                                                        */
/* ------------------------------------------------------------------ */

/** @private */
export interface SankeyConfigurationState {
    title: SankeyTitleProps | null;
    subtitle: SankeyTitleProps | null;
    series: SankeySeriesProps | null;
    legend: SankeyLegendProps;
    tooltip: SankeyTooltipProps;
}

/** @private */
type RegisteredSankeySeries = {
    key: string;
    props: SankeySeriesProps;
};

/** @private */
export type ResolvedRootProps = Omit<SankeyProps, 'children'> & {
    margin: Required<NonNullable<SankeyProps['margin']>>;
    border: Required<NonNullable<SankeyProps['border']>>;
    accessibility: NonNullable<SankeyProps['accessibility']>;
    focusOutline: Required<NonNullable<SankeyProps['focusOutline']>>;
    enableRtl: boolean;
    locale: string;
};

/** @private */
export interface SankeyContextValue {
    sankeyId: string;
    root: ResolvedRootProps;
    /** Latest root props – read at event time so inline handlers never retrigger work. */
    rootRef: React.MutableRefObject<SankeyProps>;
    theme: SankeyThemeStyle;
    config: SankeyConfigurationState;
    graph: SankeyGraph;
    hostSize: SankeySize;
    hostRef: React.RefObject<HTMLDivElement | null>;
    /** Series animation bookkeeping (initial animation plays once per mount). */
    animationRef: React.MutableRefObject<{ played: boolean }>;
}

/** @private */
export interface SankeyDispatch {
    setTitle: (props: SankeyTitleProps) => void;
    setSubtitle: (props: SankeyTitleProps) => void;
    registerSeries: (key: string, props: SankeySeriesProps) => void;
    setLegend: (props: SankeyLegendProps) => void;
    setTooltip: (props: SankeyTooltipProps) => void;
}

/** @private */
export interface SankeyInteractionValue {
    activeItem: SankeyActiveItem | null;
    focusedItem: SankeyActiveItem | null;
    /** 'pointer' when activated by mouse/touch, 'keyboard' when activated via keys. */
    activeSource: 'pointer' | 'keyboard' | null;
    /** True if active item was activated from a legend interaction (hover, focus, etc.). */
    activeFromLegend: boolean;
    setActiveItem: (item: SankeyActiveItem | null, source?: 'pointer' | 'keyboard', fromLegend?: boolean) => void;
    setFocusedItem: (item: SankeyActiveItem | null) => void;
    /** Key ("n:<id>" / "l:<id>") of the series element that owns the roving tab stop. */
    rovingKey: string | null;
    setRovingKey: (key: string | null) => void;
    /** Tracks whether focus was most recently moved by keyboard rather than pointer input. */
    keyboardNavigationRef: React.MutableRefObject<boolean>;
    /** Link group (owner node + direction) the keyboard entered the links from. */
    linkGroupRef: React.MutableRefObject<{ nodeId: string; downstream: boolean } | null>;
}

/**
 * Provides the resolved Sankey configuration, theme,
 * normalized graph, host information, and animation
 * state to descendant components.
 *
 * The context value is `null` when accessed outside the
 * Sankey provider.
 *
 * @private
 */
export const SankeyContext: React.Context<SankeyContextValue | null> = createContext<SankeyContextValue | null>(null);

/**
 * Provides configuration registration functions to the
 * declarative Sankey child components.
 *
 * The context value is `null` when accessed outside the
 * Sankey provider.
 *
 * @private
 */
export const SankeyDispatchContext: React.Context<SankeyDispatch | null> = createContext<SankeyDispatch | null>(null);

/**
 * Provides the active, focused, and keyboard-navigation
 * state used by Sankey interaction renderers.
 *
 * The context value is `null` when accessed outside the
 * Sankey provider.
 *
 * @private
 */
export const SankeyInteractionContext: React.Context<SankeyInteractionValue | null> = createContext<SankeyInteractionValue | null>(null);

/**
 * Ensures a context value is defined, throwing an error if it's null.
 *
 * @template T - The type of the context value.
 * @param {T | null} value - The context value to check.
 * @param {string} name - The name of the context for error messages.
 * @returns {T} The value if defined.
 * @throws {Error} If the value is null.
 * @private
 */
function required<T>(value: T | null, name: string): T {
    if (value === null) {throw new Error(`${name} must be used inside <Sankey>.`); }
    return value;
}

/**
 * Hook to access the Sankey context.
 *
 * @returns {SankeyContextValue} The Sankey context value.
 * @throws {Error} If used outside a Sankey provider.
 * @private
 */
export const useSankey: () => SankeyContextValue = () => required(useContext(SankeyContext), 'Sankey context');

/**
 * Hook to access the Sankey dispatch context.
 *
 * @returns {SankeyDispatch} The Sankey dispatch functions.
 * @throws {Error} If used outside a Sankey provider.
 * @private
 */
export const useSankeyDispatch: () => SankeyDispatch = () => required(useContext(SankeyDispatchContext), 'Sankey configuration component');

/**
 * Hook to access the Sankey interaction context.
 *
 * @returns {SankeyInteractionValue} The Sankey interaction state and handlers.
 * @throws {Error} If used outside a Sankey provider.
 * @private
 */
export const useSankeyInteraction: () => SankeyInteractionValue = () => required(useContext(SankeyInteractionContext), 'Sankey interaction');

/**
 * Manages the Sankey configuration, normalized graph,
 * resolved root properties, theme, interaction state,
 * and layout state.
 *
 * The provider supplies the internal dispatch, layout,
 * and interaction contexts required by Sankey child
 * components and renderers.
 *
 * @param {SankeyProviderProps} props - The provider properties.
 * @returns {React.ReactElement} The nested Sankey context providers and layout provider.
 *
 * @private
 */
export interface SankeyProviderProps<TChildren extends React.ReactNode = React.ReactNode> {
    sankeyId: string;
    rootProps: SankeyProps;
    hostSize: SankeySize;
    hostRef: React.RefObject<HTMLDivElement | null>;
    children?: TChildren;
}

/**
 * Sanitizes margin values, applying defaults to negative or invalid values.
 *
 * @param {Object} m - The margin object to sanitize.
 * @returns {Object} The sanitized margin object.
 * @private
 */
function sanitizeMargin(m: ResolvedRootProps['margin']): ResolvedRootProps['margin'] {
    return {
        top: nonNegative(m.top, 10),
        right: nonNegative(m.right, 10),
        bottom: nonNegative(m.bottom, 10),
        left: nonNegative(m.left, 10)
    };
}

/**
 * Sanitizes border values, applying defaults and constraints.
 *
 * @param {Object} b - The border object to sanitize.
 * @returns {Object} The sanitized border object.
 * @private
 */
function sanitizeBorder(b: ResolvedRootProps['border']): ResolvedRootProps['border'] {
    return {
        color: b.color ?? '',
        width: nonNegative(b.width, 0),
        opacity: clampOpacity(b.opacity, 1),
        dashArray: b.dashArray ?? ''
    };
}

const EMPTY_GRAPH: SankeyGraph = { nodes: [], links: [], warnings: [] };

/**
 * Manages the core Sankey state and provides contexts for layout, dispatch, interaction, and pointer tracking.
 *
 * This provider component owns the configuration state (title, subtitle, series, legend, tooltip),
 * graph normalization, theme resolution, and interaction state management.
 *
 * @param {SankeyProviderProps} props - The provider props.
 * @param {string} props.sankeyId - Unique identifier for the Sankey instance.
 * @param {SankeyProps} props.rootProps - Root properties for the Sankey component.
 * @param {SankeySize} props.hostSize - The host container size.
 * @param {React.RefObject<HTMLDivElement | null>} props.hostRef - Reference to the host container.
 * @param {React.ReactNode} [props.children] - Child components.
 * @returns {React.ReactElement} The provider wrapper with nested contexts.
 * @private
 */
export function SankeyProvider<TChildren extends React.ReactNode>(
    { sankeyId, rootProps, hostSize, hostRef, children }: SankeyProviderProps<TChildren>
): React.ReactElement {
    const [title, setTitleState] = useState<SankeyTitleProps | null>(null);
    const [subtitle, setSubtitleState] = useState<SankeyTitleProps | null>(null);
    const [seriesList, setSeriesList] = useState<RegisteredSankeySeries[]>([]);
    const [legend, setLegendState] = useState<SankeyLegendProps>(SankeyDefaults.legend);
    const [tooltip, setTooltipState] = useState<SankeyTooltipProps>(SankeyDefaults.tooltip);

    const rootRef: React.RefObject<SankeyProps> = useRef<SankeyProps>(rootProps);
    rootRef.current = rootProps;
    const animationRef: React.RefObject<{ played: boolean }> = useRef({ played: false });

    const dispatch: SankeyDispatch = useMemo<SankeyDispatch>(
        () => ({
            setTitle: (p: SankeyTitleProps) => setTitleState(p),
            setSubtitle: (p: SankeyTitleProps) => setSubtitleState(p),
            registerSeries: (key: string, props: SankeySeriesProps) =>
                setSeriesList((list: RegisteredSankeySeries[]) => {
                    const idx: number = list.findIndex((s: RegisteredSankeySeries) => s.key === key);
                    if (idx === -1) {return [...list, { key, props }]; }
                    const next: RegisteredSankeySeries[] = list.slice();
                    next.splice(idx, 1, { key, props });
                    return next;
                }),
            setLegend: (p: SankeyLegendProps) => setLegendState(p),
            setTooltip: (p: SankeyTooltipProps) => setTooltipState(p)
        }),
        []
    );

    useEffect(() => {
        if (seriesList.length > 1) {sankeyWarn('Multiple SankeySeries children. Only the first series is rendered.'); }
    }, [seriesList.length]);

    const series: SankeySeriesProps | null = seriesList.length ? seriesList[0]?.props ?? null : null;

    // Normalization is memoized by data reference and field mapping only.
    const dataSource: object[] | undefined = series?.dataSource;
    const sourceField: string | undefined = series?.sourceField as string | undefined;
    const targetField: string | undefined = series?.targetField as string | undefined;
    const valueField: string | undefined = series?.valueField as string | undefined;
    const graph: SankeyGraph = useMemo(() => {
        if (!series) {return EMPTY_GRAPH; }
        return normalizeGraph(dataSource, sourceField ?? '', targetField ?? '', valueField ?? '');
    }, [!!series, dataSource, sourceField, targetField, valueField]);

    useEffect(() => {
        for (const w of graph.warnings) {sankeyWarn(w); }
    }, [graph]);

    const root: ResolvedRootProps = useMemo<ResolvedRootProps>(() => {
        const merged: SankeyProps = mergeDefaults(SankeyDefaults.root as SankeyProps, rootProps);
        return {
            ...merged,
            margin: sanitizeMargin(mergeDefaults(SankeyDefaults.root.margin, rootProps.margin) as ResolvedRootProps['margin']),
            border: sanitizeBorder(mergeDefaults(SankeyDefaults.root.border, rootProps.border) as ResolvedRootProps['border']),
            accessibility: mergeDefaults(SankeyDefaults.root.accessibility, rootProps.accessibility),
            focusOutline: mergeDefaults(SankeyDefaults.root.focusOutline, rootProps.focusOutline) as ResolvedRootProps['focusOutline'],
            enableRtl: !!merged.enableRtl,
            locale: merged.locale || 'en-US'
        };
    }, [
        rootProps,
        rootProps.nodeRender,
        rootProps.linkRender,
        rootProps.labelRender,
        rootProps.nodeEnter,
        rootProps.nodeLeave,
        rootProps.linkEnter,
        rootProps.linkLeave
    ]);

    const theme: SankeyThemeStyle = useMemo(() => getSankeyTheme(root.theme), [root.theme]);

    const config: SankeyConfigurationState = useMemo<SankeyConfigurationState>(
        () => ({ title, subtitle, series, legend, tooltip }),
        [title, subtitle, series, legend, tooltip]
    );

    const contextValue: SankeyContextValue = useMemo<SankeyContextValue>(
        () => ({ sankeyId, root, rootRef, theme, config, graph, hostSize, hostRef, animationRef }),
        [sankeyId, root, theme, config, graph, hostSize, hostRef]
    );

    /* ---- interaction state (never triggers layout) ---- */
    const [activeItem, setActive] = useState<SankeyActiveItem | null>(null);
    const [activeSource, setActiveSource] = useState<'pointer' | 'keyboard' | null>(null);
    const [activeFromLegend, setActiveFromLegend] = useState(false);
    const [focusedItem, setFocusedItem] = useState<SankeyActiveItem | null>(null);
    const setActiveItem: (
        item: SankeyActiveItem | null,
        source?: 'pointer' | 'keyboard',
        fromLegend?: boolean
    ) => void = useCallback(
        (
            item: SankeyActiveItem | null,
            source: 'pointer' | 'keyboard' = 'pointer',
            fromLegend: boolean = false
        ) => {
            setActive(item);
            setActiveSource(item ? source : null);
            setActiveFromLegend(item && fromLegend ? true : false);
        },
        []
    );
    const [rovingKey, setRovingKey] = useState<string | null>(null);
    const keyboardNavigationRef: React.RefObject<boolean> = useRef(true);
    const linkGroupRef: React.RefObject<{
        nodeId: string;
        downstream: boolean;
    } | null> = useRef<{ nodeId: string; downstream: boolean } | null>(null);
    const setFocused: (item: SankeyActiveItem | null) => void = useCallback(
        (item: SankeyActiveItem | null) => {
            setFocusedItem(item);
            if (item?.type === 'Node' && item.node) {setRovingKey(`n:${item.node.id}`); }
            else if (item?.type === 'Link' && item.link) {setRovingKey(`l:${item.link.id}`); }
        },
        []
    );
    const interaction: SankeyInteractionValue = useMemo<SankeyInteractionValue>(
        () => ({
            activeItem,
            focusedItem,
            activeSource,
            activeFromLegend,
            setActiveItem,
            setFocusedItem: setFocused,
            rovingKey,
            setRovingKey,
            keyboardNavigationRef,
            linkGroupRef
        }),
        [activeItem, focusedItem, activeSource, activeFromLegend, setActiveItem, setFocused, rovingKey]
    );

    // Layout changes invalidate model references held by interaction state.
    useEffect(() => {
        setActive(null);
        setFocusedItem(null);
        setRovingKey(null);
    }, [graph]);

    return (
        <SankeyDispatchContext.Provider value={dispatch}>
            <SankeyContext.Provider value={contextValue}>
                <SankeyInteractionContext.Provider value={interaction}>
                    <LayoutProvider>{children}</LayoutProvider>
                </SankeyInteractionContext.Provider>
            </SankeyContext.Provider>
        </SankeyDispatchContext.Provider>
    );
}
