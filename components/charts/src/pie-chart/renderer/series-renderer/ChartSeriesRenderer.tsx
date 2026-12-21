
// Pie chart series renderer
import { forwardRef, useEffect, useLayoutEffect, useMemo, useReducer, useState, useRef, useContext, Fragment, JSX } from 'react';
import { PieChartBorderProps, PieChartLocationProps, PieChartSeriesProps, PieChartDataLabelProps, PieChartFontProps } from '../../base/interfaces';
import { ChartGradientColorStopProps, ChartLinearGradientProps, ChartRadialGradientProps } from '../../../chart/base/interfaces';
import { useLayout, useChartIdGetter } from '../../layout/LayoutContext';
import { stringToNumber } from '../../utils/helper';
import { runWithTextMeasureCache, TextMeasureCache } from '../../../common/text-measure-cache';
import { degreeToLocation, indexFinder } from '../../utils/helper';
import { ChartEventArg, registerChartEventHandler, useChartRenderVersion, useRegisterCenterLabelRender, useSeriesRenderVersion, useRegisterLegendUpdate, useRegisterPieAnnotationRender } from '../../hooks/events';
import { addPoint, generateClubPoint, getPoints, pushPoints, removePoint, refreshDataManager, DataPoint } from './ProcessData';
import { AccPointData, angleDelta, computeAngles, findCenter, getPathArc, getPieData, initAngles, isEmpty, lerpAngleShortest, patternForIndex } from './series-helper';
import { buildSeriesRenderData, buildSeriesRenderDataWithAngles, interpolateAngles, renderMultiSeries, resolveTotalAngle, PieHoverBorderProps } from './multi-series-helper';
import { getSeriesColor } from '../../utils/theme';
import { extend, getValue } from '@syncfusion/react-base';
import { ChartContext } from '../../layout/ChartProvider';
import { renderCenterLabel } from '../ChartCenterLabelRender';
import { ArcAngle, Chart, PathElementOption, PieBase, PieSeriesRenderData, Points, Rect, SeriesProperties } from '../../base/internal-interfaces';
import { buildConnectorPath, renderDataLabels } from './DataLabelRenderer';
import { calculateVisibleSeries } from '../ChartRenderer';
import { Animation } from '../../../common/interfaces';
import { TextAnchor } from '../../../common';
import { PieSelectionPattern } from '../../base/enum';
import { ensureSelectionPattern } from '../PieHighlightRenderer';
import { getGradientId } from '../../../chart/utils/gradient/gradientPipeline';
import { GradientDefSpec, renderGradientDefs } from '../../../chart/renderer/SeriesRenderer/GradientDefs';
import { useSameItemsArray } from '../../../common/use-same-items-array';


/**
 * Resolves the base paint value for a rendered slice, following the fill
 * priority: point gradient → series gradient → point solid color.
 *
 * @param {SeriesProperties} series - Series carrying optional gradient data.
 * @param {Points} point - Pie point carrying its own optional gradient and the solid color fallback.
 * @returns {string} The paint value (`url(#…)` or solid color).
 * @private
 */
function resolveBasePointFill(series: SeriesProperties, point: Points): string {
    return point.gradientFill || series.gradientFill || point.color;
}

/**
 * Multiplier used to derive a chart-and-series-scoped, stable index for a
 * point-level gradient definition, keeping point gradient IDs unique across
 * every series/point combination without colliding with the series-level
 * gradient IDs (which are keyed off the series index alone).
 *
 * @private
 */
const POINT_GRADIENT_INDEX_MULTIPLIER: number = 100000;

/**
 * Derives a stable, unique numeric index for a point's gradient definition
 * by combining the owning series index with the point's own index.
 *
 * @param {SeriesProperties} series - Series that owns the point.
 * @param {Points} point - Pie point the gradient belongs to.
 * @returns {number} A stable, unique index for this point's gradient.
 * @private
 */
function pointGradientIndex(series: SeriesProperties, point: Points): number {
    return (series.index * POINT_GRADIENT_INDEX_MULTIPLIER) + point.index;
}

/**
 * Assigns an equal-width radial band to a series in an automatic nested layout.
 *
 * @param {number} plotRadius - The largest available plot radius.
 * @param {number} ringIndex - The series position, outermost first.
 * @param {number} ringCount - The number of visible series.
 * @returns {Object} The ring's radial bounds.
 * @private
 */
function getAutomaticRingGeometry(plotRadius: number, ringIndex: number, ringCount: number): {
    outerRadius: number;
    innerRadius: number;
} {
    const ringWidth: number = plotRadius / ringCount;
    const outerRadius: number = plotRadius - (ringWidth * ringIndex);
    return { outerRadius, innerRadius: Math.max(0, outerRadius - ringWidth) };
}

/**
 * Resolves and caches the point-level gradient URL. No-op when the point has
 * no valid gradient of its own, leaving `point.gradientFill` `undefined` so
 * rendering falls back to the series gradient or the point's solid color.
 *
 * @param {Chart} asc - Chart containing the series and element id.
 * @param {SeriesProperties} series - Series that owns the point.
 * @param {Points} point - Pie point carrying optional gradient data.
 * @returns {void}
 * @private
 */
function ensurePointGradientFill(asc: Chart, series: SeriesProperties, point: Points): void {
    if (!point.gradientStops || !point.gradientKind || !point.gradientProps || point.gradientStops.length < 2) {
        point.gradientFill = undefined;
        return;
    }
    const id: string = getGradientId(asc.element.id, 'point', pointGradientIndex(series, point), point.gradientKind);
    point.gradientFill = `url(#${id})`;
}

/**
 * Builds the `GradientDefSpec` consumed by the shared
 * `renderGradientDefs(...)` helper for a single point's gradient. Returns
 * `null` when the supplied point does not carry a valid gradient of its own.
 *
 * @param {Chart} asc - Chart containing the series and element id.
 * @param {SeriesProperties} series - Series that owns the point.
 * @param {Points} point - Pie point carrying optional gradient data.
 * @returns {GradientDefSpec | null} The definition spec or `null`.
 * @private
 */
function buildPointGradientDef(asc: Chart, series: SeriesProperties, point: Points): GradientDefSpec | null {
    if (!point.gradientStops || !point.gradientKind || !point.gradientProps || point.gradientStops.length < 2) {
        return null;
    }
    const index: number = pointGradientIndex(series, point);
    return {
        id: getGradientId(asc.element.id, 'point', index, point.gradientKind),
        owner: 'point',
        index,
        kind: point.gradientKind,
        gradientProps: point.gradientProps as ChartLinearGradientProps | ChartRadialGradientProps,
        stops: point.gradientStops as ChartGradientColorStopProps[],
        strokeEndpoints: null,
        radialCenterPx: null,
        target: 'Pie'
    };
}

/**
 * Returns the rendered SVG gradient definitions for every point in the
 * supplied series that carries a valid gradient of its own, or `null` when
 * none do. Each fragment is placed as a sibling of the existing pattern
 * `<defs>` block to avoid nested `<defs>`.
 *
 * @param {SeriesProperties} series - Series whose points may carry optional gradient data.
 * @returns {JSX.Element | null} The rendered gradient definitions, or `null`.
 * @private
 */
function renderPointGradientDefs(series: SeriesProperties): JSX.Element | null {
    const chart: Chart | undefined = series.chart;
    if (!chart || !series.points || !series.points.length) { return null; }
    const defs: JSX.Element[] = [];
    for (const point of series.points) {
        const spec: GradientDefSpec | null = buildPointGradientDef(chart, series, point);
        if (!spec) { continue; }
        const rendered: JSX.Element | null = renderGradientDefs(spec);
        if (rendered) {
            defs.push(<Fragment key={`point-gradient-${point.index}`}>{rendered}</Fragment>);
        }
    }
    return defs.length ? <>{defs}</> : null;
}

/**
 * Resolves and caches the series gradient URL. No-op when the series has
 * no valid gradient.
 *
 * @param {Chart} asc - Chart containing the series and element id.
 * @param {SeriesProperties} series - Series carrying optional gradient data.
 * @returns {void}
 * @private
 */
function ensureSeriesGradientFill(asc: Chart, series: SeriesProperties): void {
    if (!series.gradientStops || !series.gradientKind || !series.gradientProps) {
        series.gradientFill = undefined;
        return;
    }
    if (series.gradientStops.length < 2) {
        series.gradientFill = undefined;
        return;
    }
    const id: string = getGradientId(asc.element.id, 'series', series.index ?? 0, series.gradientKind);
    series.gradientFill = `url(#${id})`;
}

/**
 * Builds the `GradientDefSpec` consumed by the shared
 * `renderGradientDefs(...)` helper. Returns `null` when the supplied
 * series does not carry a valid gradient.
 *
 * @param {Chart} asc - Chart containing the series and element id.
 * @param {SeriesProperties} series - Series carrying optional gradient data.
 * @returns {GradientDefSpec | null} The definition spec or `null`.
 * @private
 */
function buildSeriesGradientDef(asc: Chart, series: SeriesProperties): GradientDefSpec | null {
    if (!series.gradientStops || !series.gradientKind || !series.gradientProps) {
        return null;
    }
    if (series.gradientStops.length < 2) {
        return null;
    }
    return {
        id: getGradientId(asc.element.id, 'series', series.index ?? 0, series.gradientKind),
        owner: 'series',
        index: series.index ?? 0,
        kind: series.gradientKind,
        gradientProps: series.gradientProps as ChartLinearGradientProps | ChartRadialGradientProps,
        stops: series.gradientStops as ChartGradientColorStopProps[],
        strokeEndpoints: null,
        radialCenterPx: null,
        target: 'Pie'
    };
}

/**
 * Returns the rendered SVG gradient definition for the supplied series,
 * or `null` when the series has no gradient. The returned fragment is
 * placed as a sibling of the existing pattern `<defs>` block to avoid
 * nested `<defs>`.
 *
 * @param {SeriesProperties} series - Series carrying optional gradient data.
 * @returns {JSX.Element | null} The rendered gradient definition or `null`.
 * @private
 */
function renderGradientDefSibling(series: SeriesProperties): JSX.Element | null {
    const chart: Chart | undefined = series.chart;
    if (!chart) { return null; }
    const spec: GradientDefSpec | null = buildSeriesGradientDef(chart, series);
    if (!spec) { return null; }
    return renderGradientDefs(spec);
}

/**
 * ChartSeriesRenderer is a React component responsible for rendering circular chart series.
 * It uses forwardRef to expose the underlying SVG group element for external manipulation.
 *
 * @param props - An array of CircularChartSeriesProps defining each series to be rendered.
 * @param ref - A forwarded ref to the SVG group element (`<g>`) that wraps the chart series.
 * @returns A rendered SVG group element containing the circular chart series.
 */
const ChartSeriesRenderer: React.ForwardRefExoticComponent<PieChartSeriesProps[] & React.RefAttributes<SVGGElement>> =
    forwardRef<SVGGElement, PieChartSeriesProps[]>((props: PieChartSeriesProps[], ref: React.ForwardedRef<SVGGElement>) => {
        const series: PieChartSeriesProps[] = Object.values(props);
        const triggerCenterLabelRender: (chartId?: string) => void = useRegisterCenterLabelRender();
        const { layoutRef, reportMeasured, phase, setSeriesAnimated } = useLayout();
        const { centerLabel } = useContext(ChartContext);
        const firstSeriesProps: PieChartSeriesProps | undefined = series[0];
        const seriesPropertySignature: string = JSON.stringify(series.map((series: PieChartSeriesProps, index: number) => ({
            index, radius: series.radius, innerRadius: series.innerRadius,
            startAngle: series.startAngle, endAngle: series.endAngle,
            groupMode: series.groupMode, groupTo: series.groupTo,
            xField: series.xField, yField: series.yField,
            colorField: series.colorField, tooltipField: series.tooltipField,
            emptyPointMode: series.emptyPointSettings?.mode,
            borderWidth: series.border?.width, borderRadius: series.borderRadius,
            opacity: series.opacity,
            explode: series.explode, explodeAll: series.explodeAll,
            explodeIndex: series.explodeIndex, explodeOffset: series.explodeOffset,
            dataLabel: series.dataLabel
        })));
        // Serializing every data point is costly, so it is only done when the series collection provides new series
        // objects, which is how every data update reaches this component. The renderer also re-renders on every
        // animation frame and hover with the same series objects; serializing the whole data source on each of those
        // renders slowed the animation down, especially with many Pie Charts on the same page.
        const stableSeries: PieChartSeriesProps[] = useSameItemsArray(series);
        const seriesDataSignature: string = useMemo((): string => JSON.stringify(
            stableSeries.map((series: PieChartSeriesProps, index: number) => ({
                index, xField: series.xField, yField: series.yField,
                dataSource: Array.isArray(series.dataSource) ? series.dataSource : null
            }))), [stableSeries]);
        const seriesAnimationSignature: string = JSON.stringify(series.map((series: PieChartSeriesProps, index: number) => ({
            index, enable: series.animation?.enable, duration: series.animation?.duration
        })));
        /**
         * Interaction-driven render state. Consolidated into a single reducer so
         * the seven fields below can be reasoned about as one cohesive set:
         * hover state, explode state, user-interaction flag, and the
         * initial-sweep animation progress. Render-coupled state (element
         * geometry, tween collection) is intentionally kept out of this reducer
         * so that animation RAF ticks do not over-trigger consumers that only
         * care about interaction state.
         */
        interface InteractionState {
            progres: number;
            isInitialAnimationComplete: boolean;
            startExplodeTransition: boolean;
            explodedPointIndex: number | null | undefined;
            userHasInteracted: boolean;
            hoveredSeriesIndex: number | null | undefined;
            hoveredPointIndex: number | null | undefined;
            hoverBorderProps: PieHoverBorderProps | null;
        }
        /**
         * Discriminated union of all state transitions for the interaction reducer.
         * Each action type targets a single field; the `default` case is a
         * no-op that satisfies the compiler's exhaustiveness check.
         */
        type InteractionAction =
            | { type: 'SET_PROGRES'; value: number }
            | { type: 'SET_INITIAL_ANIMATION_COMPLETE'; value: boolean }
            | { type: 'SET_EXPLODE_TRANSITION'; value: boolean }
            | { type: 'SET_EXPLODED_INDEX'; value: number | null | undefined }
            | { type: 'SET_USER_INTERACTED'; value: boolean }
            | { type: 'SET_HOVERED_SERIES_INDEX'; value: number | null | undefined }
            | { type: 'SET_HOVERED_INDEX'; value: number | null | undefined }
            | { type: 'SET_HOVER_BORDER'; value: InteractionState['hoverBorderProps'] };
        /**
         * Initial values for the interaction reducer. The explode index is
         * seeded from the first series' `explodeIndex` prop so the chart
         * honours any preconfigured exploded slice on first render.
         */
        const initialInteraction: InteractionState = {
            progres: 0,
            isInitialAnimationComplete: false,
            startExplodeTransition: false,
            explodedPointIndex: firstSeriesProps?.explodeIndex ?? undefined,
            userHasInteracted: false,
            hoveredSeriesIndex: null,
            hoveredPointIndex: null,
            hoverBorderProps: null
        };
        /**
         * Pure reducer for interaction-driven render state. Each case
         * produces a new object with one field changed so React can detect
         * the update and trigger the appropriate render path.
         *
         * @param {Object} state - The current interaction state (see InteractionState).
         * @param {Object} action - The dispatched action (see InteractionAction).
         * @returns {Object} The next interaction state.
         */
        const interactionReducer: (state: InteractionState, action: InteractionAction) => InteractionState =
            (state: InteractionState, action: InteractionAction): InteractionState => {
                switch (action.type) {
                case 'SET_PROGRES': return { ...state, progres: action.value };
                case 'SET_INITIAL_ANIMATION_COMPLETE': return { ...state, isInitialAnimationComplete: action.value };
                case 'SET_EXPLODE_TRANSITION': return { ...state, startExplodeTransition: action.value };
                case 'SET_EXPLODED_INDEX': return { ...state, explodedPointIndex: action.value };
                case 'SET_USER_INTERACTED': return { ...state, userHasInteracted: action.value };
                case 'SET_HOVERED_SERIES_INDEX': return { ...state, hoveredSeriesIndex: action.value };
                case 'SET_HOVERED_INDEX': return { ...state, hoveredPointIndex: action.value };
                case 'SET_HOVER_BORDER': return { ...state, hoverBorderProps: action.value };
                default: return state;
                }
            };
        const [interaction, dispatchInteraction] = useReducer(interactionReducer, initialInteraction);
        const progres: number = interaction.progres;
        const isInitialAnimationComplete: boolean = interaction.isInitialAnimationComplete;
        const startExplodeTransition: boolean = interaction.startExplodeTransition;
        const explodedPointIndex: number | null | undefined = interaction.explodedPointIndex;
        const userHasInteracted: boolean = interaction.userHasInteracted;
        const hoveredSeriesIndex: number | null | undefined = interaction.hoveredSeriesIndex;
        const hoveredPointIndex: number | null | undefined = interaction.hoveredPointIndex;
        const hoverBorderProps: InteractionState['hoverBorderProps'] = interaction.hoverBorderProps;
        const [multiSeriesProgress, setMultiSeriesProgress] = useState<Record<number, number>>(() =>
            series.reduce((progress: Record<number, number>, seriesProps: PieChartSeriesProps, index: number) => {
                progress[index as number] = seriesProps.animation?.enable ? 0 : 1;
                return progress;
            }, {}));
        const multiInitialAnimationCompleteRef: React.RefObject<boolean> = useRef<boolean>(false);
        // Convenience dispatchers that mirror the previous setter names so the
        // call sites below read naturally without rewiring every reference.
        const setProgress: (v: number) => void = (v: number): void => dispatchInteraction({ type: 'SET_PROGRES', value: v });
        const setIsInitialAnimationComplete: (v: boolean) => void = (v: boolean): void =>
            dispatchInteraction({ type: 'SET_INITIAL_ANIMATION_COMPLETE', value: v });
        const setStartExplodeTransition: (v: boolean) => void = (v: boolean): void =>
            dispatchInteraction({ type: 'SET_EXPLODE_TRANSITION', value: v });
        const setExplodedPointIndex: (v: number | null | undefined) => void = (v: number | null | undefined): void =>
            dispatchInteraction({ type: 'SET_EXPLODED_INDEX', value: v });
        const setUserHasInteracted: (v: boolean) => void = (v: boolean): void =>
            dispatchInteraction({ type: 'SET_USER_INTERACTED', value: v });
        const setHoveredPointIndex: (v: number | null | undefined) => void = (v: number | null | undefined): void =>
            dispatchInteraction({ type: 'SET_HOVERED_INDEX', value: v });
        const setHoveredSeriesIndex: (v: number | null | undefined) => void = (v: number | null | undefined): void =>
            dispatchInteraction({ type: 'SET_HOVERED_SERIES_INDEX', value: v });
        const setHoverBorderProps: (v: PieHoverBorderProps | null) => void =
            (v: PieHoverBorderProps | null): void => dispatchInteraction({ type: 'SET_HOVER_BORDER', value: v });

        // elementOptions is intentionally NOT in the reducer: it changes on every
        // RAF tick during animation, and coupling it to interaction state would
        // re-render consumers that don't care about slice geometry.
        const [elementOptions, setElementOptions] = useState<PathElementOption[]>([]);
        const borderAnimationTimeoutRef: React.RefObject<NodeJS.Timeout | null> = useRef<NodeJS.Timeout | null>(null);

        const previousExplodeIndex: React.RefObject<number | null> = useRef<number>(null);

        // Angle tweening for pie update morph
        const prevAnglesRef: React.RefObject<ArcAngle[]> = useRef<ArcAngle[]>([]);
        const nextAnglesRef: React.RefObject<ArcAngle[]> = useRef<ArcAngle[]>([]);
        const tweenPointsRef: React.RefObject<Points[] | null> = useRef<Points[] | null>(null);
        const updateAnimRef: React.RefObject<{ start: number; duration: number; } | null> = useRef<{
            start: number; duration: number
        } | null>(null);
        const updateRafRef: React.RefObject<number | null> = useRef<number | null>(null);
        const lastAnglesSnapshotRef: React.RefObject<ArcAngle[]> = useRef<ArcAngle[]>([]);
        const lastVisibilitySnapshotRef: React.RefObject<boolean[]> = useRef<boolean[]>([]);
        const previousPointData: React.RefObject<AccPointData | null> = useRef<AccPointData | null>(null);

        const multiPrevAnglesRef: React.RefObject<Record<number, ArcAngle[]>> = useRef<Record<number, ArcAngle[]>>({});
        const multiNextAnglesRef: React.RefObject<Record<number, ArcAngle[]>> = useRef<Record<number, ArcAngle[]>>({});
        const multiLastAnglesRef: React.RefObject<Record<number, ArcAngle[]>> = useRef<Record<number, ArcAngle[]>>({});
        const multiLastVisibilityRef: React.RefObject<Record<number, boolean[]>> = useRef<Record<number, boolean[]>>({});
        const multiUpdateAnimRef: React.RefObject<{ start: number; duration: number; } | null> =
            useRef<{ start: number; duration: number; } | null>(null);
        const multiUpdateRafRef: React.RefObject<number | null> = useRef<number | null>(null);
        const tweenedCollectionRef: React.RefObject<PieSeriesRenderData[] | null> = useRef<PieSeriesRenderData[] | null>(null);
        const [tweenedCollection, setTweenedCollection] = useState<PieSeriesRenderData[] | null>(null);
        const isMultiTweeningRef: React.RefObject<boolean> = useRef<boolean>(false);
        // const pendingFinalFrameRef: React.RefObject<boolean> = useRef<boolean>(false);

        // Legend update trigger hook
        const triggerLegendUpdate: (chartId?: string) => void = useRegisterLegendUpdate();

        // Unmount cleanup: cancel any in-flight RAF/timeout callbacks so they do not
        // run against a torn-down component (and the closures they capture stay alive).
        useEffect(() => {
            return () => {
                if (updateRafRef.current !== null) {
                    cancelAnimationFrame(updateRafRef.current);
                    updateRafRef.current = null;
                }
                if (multiUpdateRafRef.current !== null) {
                    cancelAnimationFrame(multiUpdateRafRef.current);
                    multiUpdateRafRef.current = null;
                }
                if (borderAnimationTimeoutRef.current !== null) {
                    clearTimeout(borderAnimationTimeoutRef.current);
                    borderAnimationTimeoutRef.current = null;
                }
                // Reset animation state refs so a future remount starts clean.
                updateAnimRef.current = null;
                multiUpdateAnimRef.current = null;
                isMultiTweeningRef.current = false;
            };
        }, []);

        const easeInOutCubic: (t: number) => number = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const easeOutCubic: (t: number) => number = (t: number) => 1 - Math.pow(1 - t, 3);
        const ANGLE_EPS: number = 1e-3;
        const LABEL_FADE_IN_THRESHOLD: number = 0.8;
        const LEGEND_TWEEN_DURATION_MS: number = 350;
        const EXPLODE_TRANSITION_TICK_MS: number = 10;
        const normalizeAngles: (angles: ArcAngle[], pieStart: number, pieTotal: number) => ArcAngle[] =
            (angles: ArcAngle[], pieStart: number, pieTotal: number): ArcAngle[] => {
                const minimumEnd: number = pieStart;
                const maximumEnd: number = pieStart + pieTotal - ANGLE_EPS;
                let previousEnd: number | null = null;
                return angles.map((a: ArcAngle): ArcAngle => {
                    let start: number = ((a.start % 360) + 360) % 360;
                    let end: number = ((a.end % 360) + 360) % 360;
                    // Map into [pieStart, pieStart + pieTotal] in absolute space
                    if (start < pieStart) { start += 360; }
                    if (end < pieStart) { end += 360; }
                    // Maintain sequential order if needed
                    if (previousEnd !== null && start < previousEnd) { start = previousEnd; }
                    // Clamp to bounds
                    start = Math.max(pieStart, Math.min(start, pieStart + pieTotal));
                    end = Math.max(minimumEnd, Math.min(end, pieStart + pieTotal));
                    // Avoid zero-length tiny spans flickering
                    if (Math.abs(end - start) < ANGLE_EPS) { end = start; }
                    // Avoid touching the absolute end to prevent full-arc rounding issues
                    if (end > maximumEnd) { end = maximumEnd; }
                    previousEnd = end;
                    return { start: start, end: end }; // keep absolute, no wrap to 0
                });
            };

        useLayoutEffect(() => {
            if (phase !== 'measuring' || !layoutRef.current?.visibleSeries?.length) { return; }
            const chart: Chart = layoutRef.current;
            if (chart.visibleSeries.length === 1) {
                initProperties(chart, chart.visibleSeries[0]);
                reportMeasured('ChartSeries');
                return;
            }
            const plotRadius: number = Math.min(chart.clipRect.width, chart.clipRect.height) / 2;
            const center: PieChartLocationProps = {
                x: stringToNumber(chart.center?.x, chart.clipRect.width) + chart.clipRect.x,
                y: stringToNumber(chart.center?.y, chart.clipRect.height) + chart.clipRect.y
            };
            const automaticRingLayout: boolean = chart.visibleSeries.every((series: SeriesProperties) => !series.innerRadius);
            let availableOuterRadius: number = plotRadius;
            chart.visibleSeries.forEach((series: SeriesProperties, ringIndex: number) => {
                const automaticGeometry: ReturnType<typeof getAutomaticRingGeometry> | null = automaticRingLayout
                    ? getAutomaticRingGeometry(plotRadius, ringIndex, chart.visibleSeries.length)
                    : null;
                const outerRadius: number = automaticGeometry
                    ? automaticGeometry.outerRadius
                    : Math.max(0, Math.min(stringToNumber(series.radius, plotRadius), availableOuterRadius));
                const innerRadius: number = automaticGeometry
                    ? automaticGeometry.innerRadius
                    : Math.max(0, Math.min(
                        stringToNumber(series.innerRadius, outerRadius), Math.max(0, outerRadius - ANGLE_EPS)));
                series.resolvedGeometry = {
                    center, outerRadius, innerRadius,
                    labelRadius: innerRadius + ((outerRadius - innerRadius) / 2),
                    startAngle: (((series.startAngle as number) - 90) + 360) % 360,
                    totalAngle: resolveTotalAngle(series),
                    explodeDistance: series.explode ? stringToNumber(series.explodeOffset, outerRadius) : 0,
                    ringIndex
                };
                availableOuterRadius = innerRadius;
            });
            chart.pieSeries.pieBaseCenter = center;
            chart.pieSeries.pieBaseRadius = plotRadius;
            chart.pieSeries.innerRadius = 0;
            chart.pieSeries.center = center;
            chart.pieSeries.totalAngle = 360 - ANGLE_EPS;
            chart.origin = center;
            reportMeasured('ChartSeries');
        }, [phase, layoutRef]);

        const getChartId: () => string | undefined = useChartIdGetter();
        const legendClickedInfo: { version: number; id: string } = useSeriesRenderVersion(getChartId);
        const triggerPieAnnotationRender: (chartId?: string) => void = useRegisterPieAnnotationRender();
        const updateLegendSnapshots: (series: SeriesProperties, angles?: ArcAngle[]) => void =
            (series: SeriesProperties, angles?: ArcAngle[]): void => {
                lastAnglesSnapshotRef.current = angles ? angles : computeAngles(series);
                lastVisibilitySnapshotRef.current = series.points.map((p: Points) => !!p.visible);
            };
        const applyLastVisibility: (series: SeriesProperties) => void = (series: SeriesProperties): void => {
            const snap: boolean[] = lastVisibilitySnapshotRef.current;
            if (!snap || snap.length === 0 || !series?.points) { return; }
            const n: number = Math.min(snap.length, series.points.length);
            for (let i: number = 0; i < n; i++) {
                if (snap[i as number] === false) {
                    series.points[i as number].visible = false;
                }
            }
            let sum: number = 0;
            for (const p of series.points) {
                if (p.visible) { sum += Math.abs(p.y as number); }
            }
            series.sumOfPoints = sum;
        };

        /**
         * Seeds the multi-series legend-click snapshot from the current
         * visible-series geometry. Called from every rebuild effect so the
         * very first legend click has a real pre-click state to tween from.
         *
         * @param {SeriesProperties[]} seriesArr - The list of currently visible series.
         * @returns {void} This function does not return a value.
         */
        const seedMultiSeriesSnapshot: (seriesArr: SeriesProperties[]) => void =
            (seriesArr: SeriesProperties[]): void => {
                if (isMultiTweeningRef.current) { return; }
                seriesArr.forEach((s: SeriesProperties) => {
                    multiLastAnglesRef.current[s.index] = computeAngles(s);
                    multiLastVisibilityRef.current[s.index] = s.points.map((p: Points) => !!p.visible);
                });
            };

        /**
         * Animates every visible Pie/Donut series in response to a legend click.
         * Mirrors the single-series legend animation: for each series, snapshot
         * previous angles, compute next angles (full-circle special case when only
         * one slice is visible), and tween between them. A series whose geometry
         * did not change is rendered immediately so unaffected rings stay stable.
         *
         * @param {Chart} chart - The chart that owns the visible series.
         * @param {SeriesProperties[]} seriesArr - The list of currently visible series.
         * @returns {void} This function does not return a value.
         */
        function handleMultiSeriesLegendAnimation(chart: Chart, seriesArr: SeriesProperties[]): void {
            if (multiUpdateRafRef.current) {
                cancelAnimationFrame(multiUpdateRafRef.current);
                multiUpdateRafRef.current = null;
            }
            multiUpdateAnimRef.current = null;
            isMultiTweeningRef.current = false;

            const previousByIndex: Record<number, ArcAngle[]> = {};
            const nextByIndex: Record<number, ArcAngle[]> = {};
            const needsTween: Record<number, boolean> = {};
            const immediateByIndex: Record<number, boolean> = {};

            seriesArr.forEach((series: SeriesProperties) => {
                series.sumOfPoints = series.points.reduce(
                    (sum: number, point: Points): number =>
                        sum + (point.visible ? Math.abs(point.y as number) : 0),
                    0
                );
                const previous: ArcAngle[] = multiLastAnglesRef.current[series.index]?.length
                    ? multiLastAnglesRef.current[series.index]
                    : computeAngles(series);
                const visibleIndex: number = series.points.findIndex((p: Points) => !!p.visible);
                const visibleCount: number = series.points.reduce(
                    (c: number, p: Points) => c + (p.visible ? 1 : 0), 0);
                let next: ArcAngle[];
                if (visibleCount === 1 && visibleIndex >= 0) {
                    const startA: number = (((series.startAngle as number) - 90) + 360) % 360;
                    const total: number = resolveTotalAngle(series);
                    const adjust: number = startA + total - ANGLE_EPS;
                    next = series.points.map((_: Points, idx: number) => idx === visibleIndex
                        ? { start: startA, end: adjust }
                        : { start: startA, end: startA });
                } else {
                    next = computeAngles(series);
                }
                previousByIndex[series.index] = previous;
                nextByIndex[series.index] = next;
                multiPrevAnglesRef.current[series.index] = previous;
                multiNextAnglesRef.current[series.index] = next;
                const anglesChanged: boolean = previous.some((a: ArcAngle, idx: number) => {
                    const n: ArcAngle | undefined = next[idx as number];
                    return !n || Math.abs(a.start - n.start) > ANGLE_EPS || Math.abs(a.end - n.end) > ANGLE_EPS;
                });
                if (!anglesChanged) {
                    immediateByIndex[series.index] = true;
                } else if (visibleCount === 1 && visibleIndex >= 0) {
                    immediateByIndex[series.index] = true;
                } else {
                    needsTween[series.index] = true;
                }
            });

            const buildFrame: (progress: number) => PieSeriesRenderData[] =
                (progress: number): PieSeriesRenderData[] => seriesArr.map((series: SeriesProperties) => {
                    if (immediateByIndex[series.index]) {
                        return buildSeriesRenderDataWithAngles(chart, series, nextByIndex[series.index]);
                    }
                    if (progress >= 1) {
                        return buildSeriesRenderDataWithAngles(chart, series, nextByIndex[series.index]);
                    }
                    const interpolated: ArcAngle[] = interpolateAngles(
                        previousByIndex[series.index], nextByIndex[series.index], progress);
                    return buildSeriesRenderDataWithAngles(chart, series, interpolated);
                });

            const hasTween: boolean = Object.keys(needsTween).length > 0;
            if (!hasTween) {
                const immediateCollection: PieSeriesRenderData[] = buildFrame(1);
                seriesArr.forEach((series: SeriesProperties) => {
                    multiLastAnglesRef.current[series.index] = nextByIndex[series.index];
                    multiLastVisibilityRef.current[series.index] = series.points.map((p: Points) => !!p.visible);
                });
                tweenedCollectionRef.current = immediateCollection;
                setTweenedCollection(immediateCollection);
                triggerPieAnnotationRender(chart.element.id);
                return;
            }

            const startCollection: PieSeriesRenderData[] = buildFrame(0);
            tweenedCollectionRef.current = startCollection;
            setTweenedCollection(startCollection);
            isMultiTweeningRef.current = true;
            multiUpdateAnimRef.current = { start: performance.now(), duration: LEGEND_TWEEN_DURATION_MS };
            const step: (now: number) => void = (now: number) => {
                const state: { start: number; duration: number; } | null = multiUpdateAnimRef.current;
                if (!state) { return; }
                const normalized: number = Math.min(1, (now - state.start) / state.duration);
                const eased: number = easeInOutCubic(normalized);
                const frameCollection: PieSeriesRenderData[] = buildFrame(eased);
                tweenedCollectionRef.current = frameCollection;
                setTweenedCollection(frameCollection);
                if (normalized < 1) {
                    multiUpdateRafRef.current = requestAnimationFrame(step);
                    return;
                }
                const finalCollection: PieSeriesRenderData[] = buildFrame(1);
                tweenedCollectionRef.current = finalCollection;
                setTweenedCollection(finalCollection);
                seriesArr.forEach((series: SeriesProperties) => {
                    multiLastAnglesRef.current[series.index] = nextByIndex[series.index];
                    multiLastVisibilityRef.current[series.index] = series.points.map((p: Points) => !!p.visible);
                });
                multiUpdateAnimRef.current = null;
                multiUpdateRafRef.current = null;
                isMultiTweeningRef.current = false;
                triggerPieAnnotationRender(chart.element.id);
            };
            multiUpdateRafRef.current = requestAnimationFrame(step);
        }

        useEffect(() => {
            if (phase === 'rendering' && layoutRef.current?.visibleSeries?.[0] && legendClickedInfo &&
                legendClickedInfo.id === (layoutRef.current as Chart)?.element.id) {
                const chart: Chart = layoutRef.current;
                const visibleSeriesArrEff: SeriesProperties[] = chart.visibleSeries;
                const isMulti: boolean = visibleSeriesArrEff.length > 1;
                if (isMulti) {
                    handleMultiSeriesLegendAnimation(chart, visibleSeriesArrEff);
                    return;
                }
                const series: SeriesProperties = chart.visibleSeries[0];
                // Ensure pie geometry (start/end/totalAngle) is up-to-date before computing angles
                initAngles(series, chart.pieSeries);
                const previousAnglesRaw: ArcAngle[] = lastAnglesSnapshotRef.current.length
                    ? lastAnglesSnapshotRef.current
                    : computeAngles(series);
                const pieStart: number = (layoutRef.current?.pieSeries?.startAngle ?? series.startAngle) as number;
                const pieTotal: number = (layoutRef.current?.pieSeries?.totalAngle ?? 360);
                const previousAngles: ArcAngle[] = normalizeAngles(previousAnglesRaw, pieStart, pieTotal);
                // previousVisibility no longer needed due to pure tween finalization
                if (updateAnimRef.current) {
                    if (updateRafRef.current) {
                        cancelAnimationFrame(updateRafRef.current);
                        updateRafRef.current = null;
                    }
                }
                const visibleIndex: number = series.points.findIndex((p: Points) => !!p.visible);
                const visibleCount: number = series.points.reduce((c: number, p: Points) => c + (p.visible ? 1 : 0), 0);
                let nextAngles: ArcAngle[];
                if (visibleCount === 1 && visibleIndex >= 0) {
                    const startA: number = ((series.startAngle as number) - 90 + 360) % 360;
                    const total: number = (layoutRef.current?.pieSeries?.totalAngle ?? 360);
                    const adjust: number = (startA + total - ANGLE_EPS) % 360;
                    nextAngles = series.points.map((_: Points, idx: number) => idx === visibleIndex ? { start: startA, end: adjust } :
                        { start: startA, end: startA });
                } else {
                    nextAngles = computeAngles(series);
                }
                nextAngles = normalizeAngles(nextAngles, pieStart, pieTotal);
                lastAnglesSnapshotRef.current = nextAngles;

                if (visibleCount === 1 && visibleIndex >= 0) {
                    if (updateRafRef.current) { cancelAnimationFrame(updateRafRef.current); updateRafRef.current = null; }
                    updateAnimRef.current = null;
                    series.points.forEach((p: Points, i: number) => { p.visible = (i === visibleIndex); });
                    series.elementOptions = [];
                    renderPointsWithAngles(chart, nextAngles, series.points);
                    if (!series.elementOptions || series.elementOptions.length === 0) {
                        renderPoints(chart);
                    }
                    if (series.dataLabel && series.dataLabel.visible) {
                        renderDataLabels(chart, series);
                    }
                    setElementOptions(series.elementOptions);
                    updateLegendSnapshots(series, nextAngles.slice());
                    triggerPieAnnotationRender(chart.element.id);
                    return;
                }

                // Cancel previous RAF before starting new animation to prevent queued callbacks
                if (updateRafRef.current) {
                    cancelAnimationFrame(updateRafRef.current);
                    updateRafRef.current = null;
                }
                updateAnimRef.current = { start: performance.now(), duration: LEGEND_TWEEN_DURATION_MS };
                const step: (now: number) => void = (now: number) => {
                    const animState: { start: number; duration: number; } | null = updateAnimRef.current;
                    if (!animState) { return; }
                    const normalized: number = Math.min(1, (now - animState.start) / animState.duration);
                    const eased: number = easeInOutCubic(normalized);
                    let interpolatedAngles: ArcAngle[] = nextAngles.map((angle: ArcAngle, index: number) => {
                        const fromAngle: ArcAngle | undefined = previousAngles[index as number];
                        if (!fromAngle) { return angle; }
                        return {
                            start: lerpAngleShortest(fromAngle.start, angle.start, eased),
                            end: lerpAngleShortest(fromAngle.end, angle.end, eased)
                        };
                    });
                    interpolatedAngles = normalizeAngles(interpolatedAngles, pieStart, pieTotal);
                    renderPointsWithAngles(chart, interpolatedAngles, series.points);
                    setElementOptions(series.elementOptions);
                    updateLegendSnapshots(series, interpolatedAngles.slice());
                    if (normalized < 1) {
                        updateRafRef.current = requestAnimationFrame(step);
                    } else {
                        updateAnimRef.current = null;
                        triggerPieAnnotationRender(chart.element.id);
                    }
                };
                updateRafRef.current = requestAnimationFrame(step);
            }
        }, [legendClickedInfo, phase]);

        const pieInfo: { version: number; id: string } = useChartRenderVersion(getChartId);
        useEffect(() => {
            if (phase !== 'rendering' || series.length <= 1 ||
                !layoutRef.current?.clipRect || !layoutRef.current?.element) { return; }
            // Clear tween flag on data change to ensure geometry is rebuilt even if tween was in progress
            if (isMultiTweeningRef.current) {
                isMultiTweeningRef.current = false;
            }
            const chart: Chart = layoutRef.current;
            calculateVisibleSeries(chart, series);
            chart.visibleSeries.forEach((series: SeriesProperties) => {
                if (!series.query && Array.isArray(series.dataSource)) {
                    getPoints(series.dataSource as Object[], series);
                } else if (!series.points?.length) {
                    refreshDataManager(series);
                }
            });
            const plotRadius: number = Math.min(chart.clipRect.width, chart.clipRect.height) / 2;
            const center: PieChartLocationProps = {
                x: stringToNumber(chart.center?.x, chart.clipRect.width) + chart.clipRect.x,
                y: stringToNumber(chart.center?.y, chart.clipRect.height) + chart.clipRect.y
            };
            const automaticRingLayout: boolean = chart.visibleSeries.every((series: SeriesProperties) => !series.innerRadius);
            let availableOuterRadius: number = plotRadius;
            chart.visibleSeries.forEach((series: SeriesProperties, ringIndex: number) => {
                const automaticGeometry: ReturnType<typeof getAutomaticRingGeometry> | null = automaticRingLayout
                    ? getAutomaticRingGeometry(plotRadius, ringIndex, chart.visibleSeries.length)
                    : null;
                const outerRadius: number = automaticGeometry
                    ? automaticGeometry.outerRadius
                    : Math.max(0, Math.min(stringToNumber(series.radius, plotRadius), availableOuterRadius));
                const innerRadius: number = automaticGeometry
                    ? automaticGeometry.innerRadius
                    : Math.max(0, Math.min(
                        stringToNumber(series.innerRadius, outerRadius), Math.max(0, outerRadius - ANGLE_EPS)));
                series.resolvedGeometry = {
                    center, outerRadius, innerRadius,
                    labelRadius: innerRadius + ((outerRadius - innerRadius) / 2),
                    startAngle: (((series.startAngle as number) - 90) + 360) % 360,
                    totalAngle: resolveTotalAngle(series),
                    explodeDistance: series.explode ? stringToNumber(series.explodeOffset, outerRadius) : 0,
                    ringIndex
                };
                availableOuterRadius = innerRadius;
            });
            chart.pieSeries.pieBaseCenter = center;
            chart.pieSeries.pieBaseRadius = plotRadius;
            chart.pieSeries.innerRadius = 0;
            chart.pieSeries.center = center;
            chart.pieSeries.totalAngle = 360 - ANGLE_EPS;
            chart.origin = center;
            seedMultiSeriesSnapshot(chart.visibleSeries);
            const collection: PieSeriesRenderData[] = chart.visibleSeries.map(
                (series: SeriesProperties): PieSeriesRenderData => buildSeriesRenderData(chart, series));
            tweenedCollectionRef.current = collection;
            setTweenedCollection(collection);
            triggerLegendUpdate(chart.element.id);
            triggerPieAnnotationRender(chart.element.id);
        }, [phase, seriesPropertySignature, seriesDataSignature]);
        // Text sizes measured during the animation frames of the initial sweep (see `runWithTextMeasureCache`).
        const animationTextMeasureCacheRef: React.RefObject<TextMeasureCache> = useRef<TextMeasureCache>(new Map());
        // Normal rebuild (skipped while tweening)
        useEffect(() => {
            if (phase === 'rendering' && layoutRef.current?.visibleSeries?.[0]) {
                if (updateAnimRef.current || isMultiTweeningRef.current) { return; } // skip during tween
                const chart: Chart = layoutRef.current;
                if (chart.visibleSeries.length > 1) { return; } // multi-series geometry/labels are built per ring
                const series: SeriesProperties = chart.visibleSeries[0];
                if (!series.query) {
                    getPoints(series.dataSource as Object[], series);
                } else if (!series.points || series.points.length === 0) {
                    // Ensure remote data fetch kicks in if initial process was too early
                    refreshDataManager(series);
                }
                applyLastVisibility(series);
                initAngles(series, chart.pieSeries);
                series.elementOptions = [];
                renderPoints(chart);
                if (series.dataLabel && series.dataLabel.visible) {
                    // The animation frames re-measure the same label texts, so they reuse the sizes measured on
                    // the earlier frames. The final frame (and any rebuild outside the animation) measures again.
                    const textMeasureCache: TextMeasureCache = animationTextMeasureCacheRef.current;
                    if (progres > 0 && progres < 1) {
                        runWithTextMeasureCache(textMeasureCache, () => renderDataLabels(chart, series));
                    } else {
                        textMeasureCache.clear();
                        renderDataLabels(chart, series);
                    }
                }
                setElementOptions(series.elementOptions);
                updateLegendSnapshots(series);
                if (chart.visibleSeries.length > 1) {
                    seedMultiSeriesSnapshot(chart.visibleSeries);
                }
                triggerPieAnnotationRender(chart.element.id);
            }
        }, [phase, progres, userHasInteracted, pieInfo.version]);

        useEffect(() => {
            if (phase === 'rendering' && layoutRef.current?.visibleSeries?.length === 1) {
                if (updateAnimRef.current || isMultiTweeningRef.current) { return; } // skip during tween
                const chart: Chart = layoutRef.current;
                // Pass through the series; calculateVisibleSeries will clone while preserving DataManager/Query
                if (!firstSeriesProps) { return; }
                calculateVisibleSeries(chart, [firstSeriesProps]);
                initProperties(layoutRef.current, chart.visibleSeries[0]);
                const series: SeriesProperties = chart.visibleSeries[0];
                getPoints(series.dataSource as Object[], chart.visibleSeries[0]);
                applyLastVisibility(series);
                initAngles(series, chart.pieSeries);
                series.elementOptions = [];
                renderPoints(chart);
                if (series.dataLabel && series.dataLabel.visible) {
                    renderDataLabels(chart, series);
                }
                setElementOptions(series.elementOptions);
                updateLegendSnapshots(series);
                if (chart.visibleSeries.length > 1) {
                    seedMultiSeriesSnapshot(chart.visibleSeries);
                }
            }
        }, [seriesPropertySignature]);

        useEffect(() => {
            if (phase === 'rendering' && layoutRef.current?.visibleSeries?.length === 1) {
                const firstSeries: SeriesProperties = layoutRef.current.visibleSeries[0] as SeriesProperties;
                firstSeries.dataLabel = firstSeriesProps?.dataLabel;
                if (updateAnimRef.current || isMultiTweeningRef.current) { return; }
                const chart: Chart = layoutRef.current;
                const series: SeriesProperties = chart.visibleSeries[0];
                initProperties(layoutRef.current, layoutRef.current.visibleSeries[0]);
                getPoints(series.dataSource as Object[], series);
                applyLastVisibility(series);
                initAngles(series, chart.pieSeries);
                series.elementOptions = [];
                renderPoints(chart);
                if (series.dataLabel && series.dataLabel.visible) {
                    renderDataLabels(chart, series);
                }
                setElementOptions(series.elementOptions);
                if (chart.visibleSeries.length > 1) {
                    seedMultiSeriesSnapshot(chart.visibleSeries);
                }
            }
        }, [seriesPropertySignature]);

        useEffect(() => {
            if (phase === 'rendering' && layoutRef.current?.visibleSeries?.[0]) {
                if (updateAnimRef.current || isMultiTweeningRef.current) { return; } // skip during tween
                const chart: Chart = layoutRef.current;
                const series: SeriesProperties = chart.visibleSeries[0];
                // If explode is disabled, ensure no stale explode flags remain.
                if (!series?.explode) {
                    if (series?.points?.length) {
                        series.points.forEach((seriesPoints: Points) => { seriesPoints.isExplode = false; });
                    }
                    // Keep internal state consistent as well.
                    if (explodedPointIndex !== null && explodedPointIndex !== undefined) {
                        setExplodedPointIndex(null);
                    }
                    return;
                }
                series.elementOptions = [];
                const explodePoint: Points = series.points[explodedPointIndex as number];
                const points: Points[] = series.points;
                if (explodePoint?.isClubbed) {
                    points.splice(points.length - 1, 1);
                    const previousPoint: Points = series.points[previousExplodeIndex.current as number];
                    series.clubbedPoints.forEach((point: Points) => {
                        point.visible = true;
                        point.isExplode = true;
                    });
                    const clubbedPoints: Points[] = extend([], series.clubbedPoints) as Points[];
                    series.points = points.concat(clubbedPoints);
                    if (previousPoint && !previousPoint.isClubbed) {
                        previousPoint.isExplode = false;
                    }
                    // Ensure CSS transition fires for grouped expand
                    setUserHasInteracted(true);
                    kickExplodeTransition(true);
                } else if (explodePoint) {
                    const clubPointsExploded: boolean = (explodePoint.isSliced || (series.clubbedPoints.length > 0 &&
                        points[points.length - 1].index === series.clubbedPoints[series.clubbedPoints.length - 1].index));
                    if (clubPointsExploded) {
                        points.splice(points.length - series.clubbedPoints.length, series.clubbedPoints.length);
                        const clubPoint: Points = generateClubPoint(series);
                        const colors: string[] = series.palettes?.length ? series.palettes : getSeriesColor(chart.theme || 'Material');
                        pushPoints(clubPoint, colors, series);
                        // Ensure CSS transition fires for grouped collapse back to single "Others"
                        setUserHasInteracted(true);
                        kickExplodeTransition(false);
                    }
                    series.points.forEach((point: Points) => {
                        if (explodePoint.index === point.index) {
                            point.isExplode = true;
                        } else {
                            point.isExplode = false;
                        }
                    });

                } else if (explodedPointIndex === null) {
                    series.points.forEach((point: Points) => {
                        point.isExplode = false;
                    });
                    const newExplodePoint: Points = series.points[previousExplodeIndex.current as number];
                    if (newExplodePoint && newExplodePoint.isSliced) {
                        points.splice(points.length - series.clubbedPoints.length, series.clubbedPoints.length);
                        const clubPoint: Points = generateClubPoint(series);
                        const colors: string[] = series.palettes?.length ? series.palettes : getSeriesColor(chart.theme || 'Material');
                        pushPoints(clubPoint, colors, series);
                        // Restore single "Others" with animated transition
                        setUserHasInteracted(true);
                        kickExplodeTransition(false);
                    }
                }
                previousExplodeIndex.current = explodedPointIndex as number;
                initAngles(series, chart.pieSeries);
                renderPoints(chart);
                if (series.dataLabel && series.dataLabel.visible) {
                    renderDataLabels(chart, series);
                }
                setElementOptions(series.elementOptions);
            }
        }, [explodedPointIndex, phase]);

        useEffect(() => {
            if (phase !== 'rendering' || layoutRef.current?.visibleSeries?.length !== 1) { return; }
            if (isMultiTweeningRef.current) { return; }

            const chart: Chart = layoutRef.current;
            const series: SeriesProperties = chart.visibleSeries[0];
            const prevDataSource: DataPoint[] = series.dataSource as DataPoint[];
            const newDataSource: DataPoint[] = firstSeriesProps?.dataSource as DataPoint[];
            const lengthDiff: number = newDataSource.length - prevDataSource.length;
            let xValueChanged: boolean = false;
            if (prevDataSource && newDataSource && prevDataSource.length < newDataSource.length) {
                for (let id: number = 0; id < newDataSource.length; id++) {
                    if (prevDataSource && id < prevDataSource.length && prevDataSource[id as number] &&
                        getValue(series.xField as string, prevDataSource[id as number]) !==
                            getValue(series.xField as string, newDataSource[id as number])) {
                        xValueChanged = true;
                        break;
                    }
                }
            }

            if (xValueChanged || lengthDiff > 1 || lengthDiff < -1) {
                const chart: Chart = layoutRef.current;
                const series: SeriesProperties = chart.visibleSeries[0];
                series.dataSource = newDataSource; // Set the new data source
                series.points = []; // Clear points to force re-computation
                series.elementOptions = [];
                getPoints(newDataSource as Object[], series);
                applyLastVisibility(series);
                initAngles(series, chart.pieSeries);
                renderPoints(chart);
                if (series.dataLabel && series.dataLabel.visible) {
                    renderDataLabels(chart, series);
                }
                setElementOptions(series.elementOptions);
                requestAnimationFrame(() => {
                    triggerLegendUpdate(layoutRef.current?.element?.id); });
            }
            // Point addition animation
            if (lengthDiff === 1) {
                const addedPoint: DataPoint | undefined = (newDataSource as DataPoint[]).find((np: DataPoint) =>
                    !(prevDataSource as DataPoint[]).some((p: DataPoint) =>
                        getValue(series.xField as string, p) === getValue(series.xField as string, np) &&
                        getValue(series.yField as string, p) === getValue(series.yField as string, np)
                    )
                );
                if (addedPoint) {
                    const prevAngles: ArcAngle[] = computeAngles(series);

                    // Add the point to the series and update points/angles
                    addPoint(addedPoint, series);
                    const nextPoints: Points[] = series.points; // Newly added points array
                    const nextAngles: ArcAngle[] = computeAngles(series);

                    prevAnglesRef.current = prevAngles;
                    nextAnglesRef.current = nextAngles;
                    tweenPointsRef.current = nextPoints;

                    // Prevent scheduling if a tween is already in progress (race condition guard)
                    if (updateAnimRef.current) { return; }

                    // Start tween
                    if (updateRafRef.current) { cancelAnimationFrame(updateRafRef.current); updateRafRef.current = null; }

                    // Set updated flag BEFORE starting animation
                    chart.updated = true;
                    updateAnimRef.current = { start: performance.now(), duration: 300 };

                    const step: (now: number) => void = (now: number) => {
                        if (!updateAnimRef.current) { return; }
                        const tLin: number = Math.min(1, (now - updateAnimRef.current.start) / updateAnimRef.current.duration);
                        const t: number = easeInOutCubic(tLin);

                        const interp: ArcAngle[] = nextAnglesRef.current.map((nextAngle: ArcAngle, i: number) => {
                            const previousAngle: ArcAngle = prevAnglesRef.current[i as number];
                            return previousAngle
                                ? {
                                    start: lerpAngleShortest(previousAngle.start, nextAngle.start, t),
                                    end: lerpAngleShortest(previousAngle.end, nextAngle.end, t)
                                }
                                : nextAngle; // For new points, use nextAngle directly
                        });

                        renderPointsWithAngles(chart, interp, tweenPointsRef.current || []);
                        setElementOptions(series.elementOptions);

                        if (tLin < 1) {
                            updateRafRef.current = requestAnimationFrame(step);
                        } else {
                            updateAnimRef.current = null;
                            chart.updated = false; // Clear flag after animation completes

                            series.elementOptions = [];
                            renderPoints(chart);
                            if (series.dataLabel && series.dataLabel.visible) {
                                renderDataLabels(chart, series);
                            }
                            setElementOptions(series.elementOptions);
                            // Trigger legend update after point addition
                            triggerLegendUpdate(layoutRef.current?.element?.id);
                            tweenPointsRef.current = null;
                        }
                    };
                    updateRafRef.current = requestAnimationFrame(step);
                }
            }
            // Point removal animation
            else if (lengthDiff === -1) {
                const preData: DataPoint[] = prevDataSource as DataPoint[];
                const newData: DataPoint[] = newDataSource as DataPoint[];
                const removedIndex: number = preData.findIndex((p: DataPoint) =>
                    !newData.some((np: DataPoint) =>
                        getValue(series.xField as string, np) === getValue(series.xField as string, p) &&
                        getValue(series.yField as string, np) === getValue(series.yField as string, p)
                    )
                );

                if (removedIndex >= 0) {
                    const prevAngles: ArcAngle[] = computeAngles(series);
                    const nextPoints: Points[] = series.points.filter((_: Points, i: number) => i !== removedIndex);
                    const nextSum: number = Math.max(0, (series.sumOfPoints || 0) -
                        Math.abs(series.points[removedIndex as number]?.y || 0));
                    const nextAngles: ArcAngle[] = computeAngles(series, nextPoints, nextSum);

                    prevAnglesRef.current = prevAngles.filter((_: ArcAngle, i: number) => i !== removedIndex);
                    nextAnglesRef.current = nextAngles;
                    tweenPointsRef.current = nextPoints;

                    if (updateRafRef.current) { cancelAnimationFrame(updateRafRef.current); updateRafRef.current = null; }

                    // Set updated flag BEFORE starting animation
                    chart.updated = true;
                    updateAnimRef.current = { start: performance.now(), duration: 300 };

                    const step: (now: number) => void = (now: number) => {
                        if (!updateAnimRef.current) { return; }
                        const tLin: number = Math.min(1, (now - updateAnimRef.current.start) / updateAnimRef.current.duration);
                        const t: number = easeInOutCubic(tLin);

                        const interp: ArcAngle[] = nextAnglesRef.current.map((na: ArcAngle, i: number) => {
                            const pa: ArcAngle = prevAnglesRef.current[i as number];
                            return pa ? {
                                start: lerpAngleShortest(pa.start, na.start, t),
                                end: lerpAngleShortest(pa.end, na.end, t)
                            } : na;
                        });

                        renderPointsWithAngles(chart, interp, tweenPointsRef.current || []);
                        setElementOptions(series.elementOptions);

                        if (tLin < 1) {
                            updateRafRef.current = requestAnimationFrame(step);
                        } else {
                            updateAnimRef.current = null;
                            chart.updated = false; // Clear flag after animation completes

                            removePoint(removedIndex, series);
                            series.elementOptions = [];
                            renderPoints(chart);
                            if (series.dataLabel && series.dataLabel.visible) {
                                renderDataLabels(chart, series);
                            }
                            setElementOptions(series.elementOptions);
                            // Trigger legend update after point removal
                            triggerLegendUpdate(layoutRef.current?.element?.id);
                            tweenPointsRef.current = null;
                        }
                    };
                    updateRafRef.current = requestAnimationFrame(step);
                }
            }
            // Data update animation
            else if (prevDataSource.length === newDataSource.length) {
                let dataChanged: boolean = false;
                for (let i: number = 0; i < newDataSource.length; i++) {
                    const prevPoint: DataPoint = prevDataSource[i as number] as DataPoint;
                    const newPoint: DataPoint = newDataSource[i as number] as DataPoint;
                    if (getValue(series.yField as string, prevPoint) !== getValue(series.yField as string, newPoint) ||
                        getValue(series.xField as string, prevPoint) !== getValue(series.xField as string, newPoint)) {
                        dataChanged = true;
                        break;
                    }
                }

                if (dataChanged) {
                    const prevPoints: Points[] = series.points;
                    const prevAngles: ArcAngle[] = computeAngles(series);

                    // Create a new data source array instance to trigger React's change detection
                    const temporaryDataSource: Object[] = [...newDataSource];
                    series.dataSource = temporaryDataSource; // Temporarily update dataSource

                    series.points = []; // Clear points to force re-computation
                    getPoints(newDataSource as Object[], series); // Recompute points based on new data
                    const nextPoints: Points[] = series.points;
                    const nextAngles: ArcAngle[] = computeAngles(series);

                    // Restore original dataSource and points for consistent state prior to tween
                    series.dataSource = prevDataSource;
                    series.points = prevPoints;

                    prevAnglesRef.current = prevAngles;
                    nextAnglesRef.current = nextAngles;
                    tweenPointsRef.current = nextPoints;

                    if (updateRafRef.current) { cancelAnimationFrame(updateRafRef.current); updateRafRef.current = null; }

                    // Set updated flag BEFORE starting animation
                    chart.updated = true;
                    updateAnimRef.current = { start: performance.now(), duration: 500 };

                    const step: (now: number) => void = (now: number) => {
                        if (!updateAnimRef.current) { return; }
                        const tLin: number = Math.min(1, (now - updateAnimRef.current.start) / updateAnimRef.current.duration);
                        const t: number = easeInOutCubic(tLin);

                        const interp: ArcAngle[] = nextAnglesRef.current.map((na: ArcAngle, i: number) => {
                            const pa: ArcAngle = prevAnglesRef.current[i as number];
                            return pa ? {
                                start: lerpAngleShortest(pa.start, na.start, t),
                                end: lerpAngleShortest(pa.end, na.end, t)
                            } : na;
                        });
                        renderPointsWithAngles(chart, interp, tweenPointsRef.current || []);
                        setElementOptions(series.elementOptions);
                        triggerLegendUpdate(layoutRef.current?.element?.id);

                        if (tLin < 1) {
                            updateRafRef.current = requestAnimationFrame(step);
                        } else {
                            updateAnimRef.current = null;
                            chart.updated = false; // Clear flag after animation completes

                            series.dataSource = newDataSource;
                            series.points = [];
                            series.elementOptions = [];
                            getPoints(newDataSource as Object[], series); // Final computation of points
                            renderPoints(chart); // Render the final state
                            if (series.dataLabel && series.dataLabel.visible) {
                                renderDataLabels(chart, series);
                            }
                            setElementOptions(series.elementOptions);
                            // Trigger legend update after data update
                            triggerLegendUpdate(layoutRef.current?.element?.id);
                            tweenPointsRef.current = null;
                        }
                    };
                    updateRafRef.current = requestAnimationFrame(step);
                }
            }

            return () => {
                if (updateRafRef.current) { cancelAnimationFrame(updateRafRef.current); updateRafRef.current = null; }
                updateAnimRef.current = null;
            };
        }, [firstSeriesProps?.dataSource, phase, firstSeriesProps?.yField]);

        // Mouse handlers (hover border, click explode)
        useEffect(() => {
            if (phase !== 'rendering' || !layoutRef.current) { return; }

            const unregisterMouseMove: () => void = registerChartEventHandler('mouseMove', (_e: Event, chart: Chart, ...args: (ChartEventArg | { x?: number; y?: number; targetId?: string })[]) => handleMouseMove(_e, chart, ...args), layoutRef.current?.element?.id);
            const unregisterMouseClick: () => void = registerChartEventHandler('click', (_e: Event) => handleMouseClick(_e), layoutRef.current?.element?.id);
            const unregisterMouseLeave: () => void = registerChartEventHandler('mouseLeave', () => handleMouseOut(), layoutRef.current?.element?.id);

            return () => {
                unregisterMouseClick();
                unregisterMouseMove();
                unregisterMouseLeave();
            };
        }, [phase, layoutRef.current]);

        /**
         * Handles the mouse out event by resetting the hovered point index.
         *
         * @returns {void}
         */
        function handleMouseOut(): void {
            setHoveredSeriesIndex(null);
            setHoveredPointIndex(null);
        }

        /**
         * Handles mouse move events on the chart, updating tooltip visibility and position.
         *
         * @param {Event} event - The chart object containing layout and data details.
         * @param {Chart} _chart - The current chart.
         * @param {ChartEventArg} args - Arguments.
         * @returns {void}
         */
        function handleMouseMove(event: Event, _chart?: Chart,
                                 ...args: (ChartEventArg | { x?: number; y?: number; targetId?: string })[]): void {
            let target: HTMLElement = (event?.target as HTMLElement);

            if (!target || !target.id) {
                const argObj: { targetId?: string; } = args.find((a: ChartEventArg | { x?: number; y?: number; targetId?: string }) => a && typeof a === 'object'
                    && ('targetId' in a || 'x' in a || 'y' in a)) as { targetId?: string };
                if (argObj?.targetId) {
                    target = document.getElementById(argObj.targetId) as HTMLElement;
                }
            }
            if (!target || !target.id) { return; }

            if (target.id.includes('_Series_') && target.id.includes('_Point_')) {
                const targetIndexes: RegExpMatchArray | null = target.id.match(/_Series_(\d+)_Point_(\d+)/);
                const seriesIndex: number = targetIndexes ? Number(targetIndexes[1]) : 0;
                const pointIndex: number = targetIndexes ? Number(targetIndexes[2]) : indexFinder(target.id) as number;
                const targetSeries: SeriesProperties | undefined =
                    layoutRef.current?.visibleSeries?.find((series: SeriesProperties) => series.index === seriesIndex);
                if (targetSeries?.showBorderOnHover) {
                    if (seriesIndex !== hoveredSeriesIndex) { setHoveredSeriesIndex(seriesIndex); }
                    if (!isNaN(pointIndex) && pointIndex !== hoveredPointIndex) { setHoveredPointIndex(pointIndex); }
                } else {
                    setHoveredSeriesIndex(null);
                    setHoveredPointIndex(null);
                }
            } else {
                setHoveredSeriesIndex(null);
                setHoveredPointIndex(null);
            }
            if (centerLabel.hoverTextFormat) {
                updateCenterLabel(event);
            }
        }

        /**
         * Function to get format of pie data on mouse move.
         *
         * @param {Points} point - The point data.
         * @param {SeriesProperties} series - The series to which the point belongs.
         * @param {string} format - The format string for the data.
         * @returns {string} - The formatted data.
         */
        function parseFormat(point: Points, series: SeriesProperties, format: string): string {
            let value: RegExp;
            let textValue: string = '';
            const regExp: RegExpConstructor = RegExp;
            for (const dataValue of Object.keys(point)) {
                value = new regExp('${point' + '.' + dataValue + '}', 'gm');
                if (dataValue in point) {
                    format = format.replace(value.source, point[dataValue as keyof Points]?.toString() as string);
                }
            }
            for (const dataValue of Object.keys(Object.getPrototypeOf(series))) {
                value = new regExp('${series' + '.' + dataValue + '}', 'gm');
                if (dataValue in series) {
                    textValue = series[dataValue as keyof SeriesProperties] as string;
                }
                format = format.replace(value.source, textValue as string);
            }
            return format;
        }

        /**
         * Updates the center label of the chart based on hover events, formatting and rendering dynamic text for the hovered pie slice.
         * This function retrieves pie data from the event, applies formatting, and triggers re-rendering of the center label.
         *
         * @param {Event} event - The mouse move event that triggers the center label update.
         *
         * @returns {void} This function does not return a value; it mutates the chart's format and re-renders the label.
         */
        function updateCenterLabel(event: Event): void {
            const data: AccPointData = getPieData(event as PointerEvent, layoutRef.current);
            if (data.point || previousPointData.current?.point) {
                previousPointData.current = data;
                const hoveredtext: string = data.point === null ? '' :
                    parseFormat(data.point as Points, layoutRef.current?.visibleSeries[0], centerLabel.hoverTextFormat as string);
                layoutRef.current.textHoverRenderResults = data.point === null ? [] : layoutRef.current.textHoverRenderResults;
                renderCenterLabel(centerLabel, layoutRef, hoveredtext);
                triggerCenterLabelRender(layoutRef.current?.element?.id);
            }
        }

        /**
         * Handles the click event on the chart to toggle explode/de-explode behavior for data points.
         *
         * @param {Event} event - The mouse click event triggered on the chart.
         * @returns {void}
         */
        function handleMouseClick(event: Event): void {
            const targetElement: HTMLElement = event.target as HTMLElement;
            if (targetElement.id.indexOf('_Series_') > -1 && (layoutRef.current?.visibleSeries[0]?.dataLabel?.position === 'Inside' || targetElement.id.indexOf('_datalabel_') === -1)) {
                const chart: Chart = layoutRef.current as Chart;
                if (chart.visibleSeries.length > 1) {
                    const foundIndex: { series: number; point: number; } =
                        indexFinder(targetElement.id, true) as { series: number; point: number };
                    const targetSeries: SeriesProperties | undefined = chart.visibleSeries[foundIndex.series];
                    const clickedPoint: Points | undefined = targetSeries?.points?.[foundIndex.point];
                    if (!targetSeries?.explode || !clickedPoint) { return; }

                    const shouldExplode: boolean = !clickedPoint.isExplode;
                    targetSeries.points.forEach((point: Points) => {
                        point.isExplode = shouldExplode && point.index === clickedPoint.index;
                    });
                    setUserHasInteracted(true);
                    setStartExplodeTransition(true);
                    return;
                }
                const pointIndex: number = indexFinder(targetElement.id) as number;
                if (!isNaN(pointIndex)) {
                    setUserHasInteracted(true);
                    const series: SeriesProperties = chart.visibleSeries[0];
                    if (!series.explode) { return; }
                    const clickedPoint: Points = series.points[pointIndex as number];
                    setExplodedPointIndex(clickedPoint?.isExplode ? null : pointIndex);
                    setHoveredPointIndex(undefined);
                }
            }
        }


        // Initial sweep animation
        useEffect(() => {
            const chartSeries: SeriesProperties[] = layoutRef.current?.visibleSeries ?? [];
            if (chartSeries.length > 1) {
                const chart: Chart = layoutRef.current as Chart;
                const animatedSeries: SeriesProperties[] = chartSeries.filter(
                    (series: SeriesProperties) => !!series.animation?.enable);
                if (!animatedSeries.length || multiInitialAnimationCompleteRef.current) {
                    setProgress(1);
                    setMultiSeriesProgress(chartSeries.reduce(
                        (progress: Record<number, number>, series: SeriesProperties) => {
                            progress[series.index] = 1;
                            return progress;
                        }, {}));
                    setIsInitialAnimationComplete(true);
                    setSeriesAnimated(true);
                    multiInitialAnimationCompleteRef.current = true;
                    return;
                }
                if (phase !== 'rendering') {
                    setProgress(0);
                    setMultiSeriesProgress(chartSeries.reduce(
                        (progress: Record<number, number>, series: SeriesProperties) => {
                            progress[series.index] = series.animation?.enable ? 0 : 1;
                            return progress;
                        }, {}));
                    setIsInitialAnimationComplete(false);
                    setSeriesAnimated(false);
                    return;
                }
                chart.animateSeries = true;
                setIsInitialAnimationComplete(false);
                setSeriesAnimated(false);
                setMultiSeriesProgress(chartSeries.reduce(
                    (progress: Record<number, number>, series: SeriesProperties) => {
                        progress[series.index] = series.animation?.enable ? 0 : 1;
                        return progress;
                    }, {}));
                let startTime: number | null = null;
                let animationFrameId: number;
                let animationComplete: boolean = false;
                const animate: (time: number) => void = (time: number) => {
                    if (startTime === null) { startTime = time; }
                    const elapsed: number = time - startTime;
                    let allComplete: boolean = true;
                    const progressBySeries: Record<number, number> = {};
                    chartSeries.forEach((series: SeriesProperties) => {
                        const animation: Animation | undefined = series.animation as Animation | undefined;
                        if (!animation?.enable) {
                            progressBySeries[series.index] = 1;
                            return;
                        }
                        const duration: number = animation.duration ?? 1000;
                        const linearProgress: number = duration > 0
                            ? Math.min(Math.max(elapsed / duration, 0), 1)
                            : 1;
                        progressBySeries[series.index] = easeOutCubic(linearProgress);
                        if (linearProgress < 1) { allComplete = false; }
                    });
                    setMultiSeriesProgress(progressBySeries);
                    if (allComplete) {
                        animationComplete = true;
                        multiInitialAnimationCompleteRef.current = true;
                        setIsInitialAnimationComplete(true);
                        setSeriesAnimated(true);
                    } else {
                        animationFrameId = requestAnimationFrame(animate);
                    }
                };
                animationFrameId = requestAnimationFrame(animate);
                return () => {
                    if (!animationComplete) { cancelAnimationFrame(animationFrameId); }
                };
            }
            const animation: Animation = firstSeriesProps?.animation as Animation;
            if (!animation?.enable || layoutRef.current.animateSeries) {
                setProgress(1);
                setIsInitialAnimationComplete(true);
                setSeriesAnimated(true);
                return;
            }
            if (phase !== 'rendering') {
                setProgress(0);
                setIsInitialAnimationComplete(false);
                setSeriesAnimated(false);
                return;
            }
            layoutRef.current.animateSeries = true;
            const duration: number = animation.duration as number;
            const start: number = performance.now();
            let animationFrameId: number;

            const animate: (time: number) => void = (time: number) => {
                const elapsed: number = time - start;
                const easedProgress: number = easeOutCubic(Math.min(elapsed / duration, 1));
                setProgress(easedProgress);
                if (elapsed < duration) {
                    animationFrameId = requestAnimationFrame(animate);
                } else {
                    setIsInitialAnimationComplete(true);
                    setSeriesAnimated(true);
                }
            };

            animationFrameId = requestAnimationFrame(animate);

            return () => { if (animationFrameId) { cancelAnimationFrame(animationFrameId); } };
        }, [phase, firstSeriesProps?.animation?.enable, firstSeriesProps?.animation?.duration,
            seriesAnimationSignature, layoutRef]);

        useEffect(() => {
            if (isInitialAnimationComplete) {
                const timer: NodeJS.Timeout = setTimeout(() => { setStartExplodeTransition(true); }, EXPLODE_TRANSITION_TICK_MS);
                return () => clearTimeout(timer);
            } else {
                setStartExplodeTransition(false);
                return;
            }
        }, [isInitialAnimationComplete]);

        /**
         * Initializes pie chart-specific properties for the given chart and series.
         *
         * This function configures internal pie chart settings such as geometry, animation,
         * and rendering parameters based on the provided chart and series data.
         *
         * @param {Chart} chart - The chart instance that contains the pie series to be initialized.
         * @param {SeriesProperties} series - The configuration object containing values such as data points, colors, and labels for the pie chart.
         * @returns {void} This function does not return a value.
         */
        function initProperties(chart: Chart, series: SeriesProperties): void {
            const pieSeries: PieBase = chart.pieSeries;
            pieSeries.size = Math.min(chart.clipRect.width, chart.clipRect.height);
            initAngles(series, pieSeries);
            const pieCoefficient: number = 0.8;
            const r: number = parseInt(series.radius as string, 10);
            if ((series.radius?.indexOf('%') !== -1 || typeof r === 'number') && !isNaN(r)) {
                pieSeries.isRadiusMapped = false;
                pieSeries.pieBaseRadius = stringToNumber(series.radius, (series.border?.width as number) > 20 ?
                    (0.5 * pieCoefficient * pieSeries.size) : pieSeries.size / 2);
                pieSeries.innerRadius = stringToNumber(series.innerRadius, pieSeries.pieBaseRadius);
                pieSeries.pieBaseLabelRadius = (((pieSeries.pieBaseRadius - pieSeries.innerRadius) / 2) + pieSeries.innerRadius);
            } else {
                const radiusCollection: number[] = [];
                pieSeries.isRadiusMapped = true;
                for (let i: number = 0; i < Object.keys(series.points).length; i++) {
                    if (series.points[i as number].sliceRadius.indexOf('%') !== -1) {
                        radiusCollection[i as number] = stringToNumber(series.points[i as number].sliceRadius, pieSeries.size / 2);
                    } else {
                        radiusCollection[i as number] = parseInt(series.points[i as number].sliceRadius, 10);
                    }
                }
                const minRadius: number = Math.min.apply(null, radiusCollection);
                const maxRadius: number = Math.max.apply(null, radiusCollection);
                pieSeries.pieBaseRadius = pieSeries.seriesRadius = maxRadius;
                pieSeries.innerRadius = stringToNumber(series.innerRadius, pieSeries.seriesRadius);
                pieSeries.innerRadius = pieSeries.innerRadius > minRadius ? (pieSeries.innerRadius / 2) : pieSeries.innerRadius;
            }

            pieSeries.radius = pieSeries.pieBaseRadius;
            pieSeries.labelRadius = pieSeries.pieBaseLabelRadius;
            chart.explodeDistance = series.explode ? stringToNumber(series.explodeOffset, pieSeries.pieBaseRadius) : 0;
            if (phase === 'measuring') { findCenter(chart, series, pieSeries); }
            pieSeries.center = pieSeries.pieBaseCenter;
            pieSeries.totalAngle -= ANGLE_EPS;
        }

        /**
         * Renders chart points based on a set of angular ranges.
         *
         * @param {Chart} accumulation - The chart instance where points will be rendered.
         * @param {ArcAngle[]} angles - An array of angular ranges (start and end angles) used to position each point.
         * @param {Points[]} pointsOverride - Optional array of points to override the default chart data.
         * @returns {void}
         */
        function renderPointsWithAngles(accumulation: Chart, angles: ArcAngle[], pointsOverride?: Points[]): void {
            const series: SeriesProperties = accumulation.visibleSeries[0];
            const pieSeries: PieBase = accumulation.pieSeries;
            const seriesPoints: Points[] = pointsOverride && pointsOverride.length ? pointsOverride : series.points;
            const pointId: string = accumulation.element.id + '_Series_' + series.index + '_Point_';
            ensureSeriesGradientFill(accumulation, series);
            series.elementOptions = [];
            for (let i: number = 0; i < Math.min(seriesPoints.length, angles.length); i++) {
                const point: Points = seriesPoints[i as number];
                point.percentage = (+(point.y / (series.sumOfPoints || 1) * 100).toFixed(2));
                ensurePointGradientFill(accumulation, series, point);
                const border: PieChartBorderProps = isEmpty(point, series) ? {
                    width: series.emptyPointSettings?.border?.width,
                    color: series.emptyPointSettings?.border?.color
                } : { width: series.border?.width, color: series.border?.color };
                const option: PathElementOption = {
                    id: pointId + point.index,
                    borderWidth: border.width as number,
                    borderColor: border.color as string,
                    opacity: series.opacity as number,
                    dashArray: border.dashArray as string,
                    d: '',
                    fill: resolveBasePointFill(series, point),
                    transform: 'translate(0, 0)',
                    borderDirection: '',
                    point: point
                };
                const startA: number = angles[i as number].start;
                const totalAngle: number = pieSeries.totalAngle;
                const rawDeg: number = angles[i as number].end - angles[i as number].start;
                const deg: number = (totalAngle < 359.999)
                    ? Math.max(0, Math.min(totalAngle, rawDeg))
                    : angleDelta(angles[i as number].start, angles[i as number].end);
                const midAngle: number = startA + deg / 2;
                point.originalMidAngle = point.midAngle = midAngle % 360;
                point.endAngle = (startA + deg) % 360;
                let isExplode: boolean = false;
                if (series.explode) {
                    isExplode = userHasInteracted ? (point.isExplode) :
                        (series.explodeAll || point.isExplode);
                }
                if (isExplode) {
                    const offset: PieChartLocationProps = degreeToLocation(midAngle, accumulation.explodeDistance, { x: 0, y: 0 });
                    option.transform = `translate(${offset.x}, ${offset.y})`;
                }
                const finalRadius: number = pieSeries.isRadiusMapped ?
                    stringToNumber(point.sliceRadius, pieSeries.size / 2) : pieSeries.radius;
                const innerR: number = pieSeries.innerRadius;
                const borderRadius: number = series.borderRadius || 0;
                const path: string = getPathArc(
                    pieSeries, startA % 360, (startA + deg) % 360, finalRadius, innerR, borderRadius, false, seriesPoints);
                const hoverRadiusOffset: number = 10;
                const borderPath: string = getPathArc(
                    pieSeries, startA % 360, (startA + deg) % 360, finalRadius + hoverRadiusOffset,
                    innerR > 0 ? innerR + hoverRadiusOffset : 0, borderRadius, false, seriesPoints);
                option.d = path;
                option.borderDirection = borderPath;
                const colorHash: string = point.color.replace(/[^a-zA-Z0-9]/g, '');
                if (series.applyPattern) {
                    const customPattern: PieSelectionPattern = (point).pattern as PieSelectionPattern;
                    const patternName: PieSelectionPattern = customPattern || patternForIndex(point.index);
                    const patternID: string = `${accumulation.element.id}_${patternName}_Initial_${colorHash}_${point.index}`;
                    option.fill = `url(#${patternID})`;
                }
                const animatedRadius: number = ((finalRadius + innerR) / 2);
                point.symbolLocation = degreeToLocation(midAngle, animatedRadius, pieSeries.center);
                series.elementOptions.push(option);
                if (series.dataLabel && series.dataLabel.visible) {
                    const originalPoints: Points[] = series.points;
                    if (pointsOverride && pointsOverride.length) {
                        series.points = seriesPoints;
                    }
                    renderDataLabels(accumulation, series);
                    if (pointsOverride && pointsOverride.length) {
                        const n: number = Math.min(originalPoints.length, seriesPoints.length);
                        for (let i: number = 0; i < n; i++) {
                            originalPoints[i as number].midAngle = seriesPoints[i as number].midAngle;
                            originalPoints[i as number].originalMidAngle = seriesPoints[i as number].originalMidAngle;
                            originalPoints[i as number].endAngle = seriesPoints[i as number].endAngle;
                            originalPoints[i as number].symbolLocation = seriesPoints[i as number].symbolLocation;
                            originalPoints[i as number].labelRegion = seriesPoints[i as number].labelRegion;
                            originalPoints[i as number].labelPosition = seriesPoints[i as number].labelPosition;
                            originalPoints[i as number].labelAngle = seriesPoints[i as number].labelAngle;
                            originalPoints[i as number].textSize = seriesPoints[i as number].textSize;
                            originalPoints[i as number].labelVisible = seriesPoints[i as number].labelVisible;
                            originalPoints[i as number].labelCollection = seriesPoints[i as number].labelCollection;
                            originalPoints[i as number].marginValue = seriesPoints[i as number].marginValue;
                            originalPoints[i as number].argsData = seriesPoints[i as number].argsData;
                        }
                    }
                    series.points = originalPoints;
                }
            }
        }

        /**
         * Renders all points (slices) in the first visible series of the accumulation chart.
         *
         * @param {Chart} accumulation - The chart instance containing series and rendering context.
         * @returns {void} This function does not return a value.
         */
        function renderPoints(accumulation: Chart): void {
            const series: SeriesProperties = accumulation.visibleSeries[0];
            const pointId: string = accumulation.element.id + '_Series_' + series.index + '_Point_';
            ensureSeriesGradientFill(accumulation, series);
            for (const point of series.points) {
                point.percentage = (+(point.y / (series.sumOfPoints || 1) * 100).toFixed(2));
                ensurePointGradientFill(accumulation, series, point);
                const border: PieChartBorderProps = isEmpty(point, series) ? {
                    width: series.emptyPointSettings?.border?.width,
                    color: series.emptyPointSettings?.border?.color,
                    dashArray: series.emptyPointSettings?.border?.dashArray
                } : { width: series.border?.width, color: series.border?.color, dashArray: series.border?.dashArray };
                const pathElementOption: PathElementOption = {
                    id: pointId + point.index,
                    borderWidth: border.width as number,
                    borderColor: border.color as string,
                    opacity: series.opacity as number,
                    dashArray: border.dashArray as string,
                    d: '',
                    fill: resolveBasePointFill(series, point),
                    transform: 'translate(0, 0)',
                    borderDirection: '',
                    point: point
                };
                const elementOption: PathElementOption = renderPoint(point, series, accumulation, pathElementOption);
                series.elementOptions.push(elementOption);
            }
        }

        /**
         * Renders a single chart point (e.g., pie or doughnut slice) using the provided path options.
         *
         * @param {Points} point - The data point to be rendered.
         * @param {SeriesProperties} series - The series configuration containing chart data and settings.
         * @param {Chart} chart - The chart instance where the point will be rendered.
         * @param {PathElementOption} option - The path configuration options for rendering the slice.
         * @returns {PathElementOption} Returns the updated path element options after rendering.
         */
        function renderPoint(point: Points, series: SeriesProperties, chart: Chart, option: PathElementOption): PathElementOption {
            const pieSeries: PieBase = chart.pieSeries;
            const sum: number = series.sumOfPoints;
            const seriesPoints: Points[] = chart.visibleSeries[0].points;
            const borderRadius: number = series.borderRadius || 0;
            point.startAngle = pieSeries.startAngle;
            const yValue: number = point.visible ? point.y : 0;

            const degree: number = (sum) ? ((Math.abs(yValue) / sum) * (pieSeries.totalAngle * progres)) : 0;
            const midAngle: number = pieSeries.startAngle + (degree / 2);

            let isExplode: boolean = false;
            if (series.explode) {
                if (userHasInteracted) {
                    isExplode = point.isExplode;
                } else {
                    isExplode = series.explodeAll || point.isExplode;
                }
            }

            if (isExplode) {
                const offset: PieChartLocationProps = degreeToLocation(midAngle, chart.explodeDistance, { x: 0, y: 0 });
                option.transform = `translate(${offset.x}, ${offset.y})`;
            }

            const start: number = Math.PI / 180 * ((90 - (360 - pieSeries.startAngle)) - 90);
            pieSeries.radius = pieSeries.isRadiusMapped ? stringToNumber(point.sliceRadius, pieSeries.seriesRadius) : pieSeries.radius;
            const pieSlicePaths: { fillPath: string, borderPath: string } =
                getPathOption(pieSeries, point, degree, pieSeries.startAngle % 360, borderRadius, seriesPoints);
            option.d = pieSlicePaths.fillPath;
            pieSeries.originalStartAngle += (sum) ? ((Math.abs(yValue) / sum) * (pieSeries.totalAngle)) : 0;
            option.borderDirection = pieSlicePaths.borderPath;
            point.midAngle = (pieSeries.startAngle - (degree / 2)) % 360;
            point.endAngle = pieSeries.startAngle % 360;
            point.originalMidAngle = (pieSeries.originalStartAngle -
                (((sum) ? ((Math.abs(yValue) / sum) * (pieSeries.totalAngle)) : 0) / 2)) % 360;
            const finalRadius: number = pieSeries.isRadiusMapped ?
                stringToNumber(point.sliceRadius, pieSeries.seriesRadius) : pieSeries.pieBaseRadius;
            const animatedRadius: number = ((finalRadius + pieSeries.innerRadius) / 2) * progres;
            point.symbolLocation = degreeToLocation(midAngle, animatedRadius, pieSeries.center);
            const colorHash: string = point.color.replace(/[^a-zA-Z0-9]/g, '');
            if (series.applyPattern) {
                const customPattern: PieSelectionPattern = (point).pattern as PieSelectionPattern;
                const patternName: PieSelectionPattern = customPattern || patternForIndex(point.index);
                const patternID: string = `${chart.element.id}_${patternName}_Initial_${colorHash}_${point.index}`;
                option.fill = `url(#${patternID})`;
            }
            if (point.degree === undefined) {
                point.degree = degree;
                point.start = start;
            }
            return option;
        }

        /**
         * Generates the SVG path string for a pie slice based on its angle, radius, and corner styling.
         *
         * @param {PieBase} pieSeries - The pie series configuration object.
         * @param {Points} point - The data point representing the slice.
         * @param {number} degree - The angular span of the slice in degrees.
         * @param {number} startAngle - The starting angle of the slice in degrees.
         * @param {number} borderRadius - The radius to apply to the slice corners for rounded edges.
         * @param {Points[]} seriesPoints - Array of point objects representing all slices in the series.
         * @returns {string} Returns the SVG path string representing the pie slice.
         */
        function getPathOption(
            pieSeries: PieBase, point: Points, degree: number, startAngle: number,
            borderRadius: number, seriesPoints: Points[]): { fillPath: string, borderPath: string } {
            const animatedDegree: number = Math.max(degree, 0.0001);
            if (!animatedDegree) {
                return { fillPath: '', borderPath: '' };
            }

            const finalRadius: number = pieSeries.isRadiusMapped
                ? stringToNumber(point.sliceRadius, pieSeries.size / 2)
                : pieSeries.radius;
            const animatedOuterRadius: number = finalRadius * progres;
            const animatedInnerRadius: number = pieSeries.innerRadius * progres;

            // Normalize angles and avoid end==start for single-slice/full-circle cases
            const normStart: number = ((startAngle % 360) + 360) % 360;
            const isFullSweep: boolean = animatedDegree >= (pieSeries.totalAngle - 0.0005);
            const rawEnd: number = isFullSweep ? (startAngle + animatedDegree - 0.001) : (startAngle + animatedDegree);
            const normEnd: number = ((rawEnd % 360) + 360) % 360;

            const path: string = getPathArc(
                pieSeries,
                normStart, normEnd,
                animatedOuterRadius,
                animatedInnerRadius,
                borderRadius,
                false,
                seriesPoints
            );
            const hoverRadiusOffset: number = 10;
            const borderpath: string = getPathArc(
                pieSeries,
                normStart, normEnd,
                animatedOuterRadius + hoverRadiusOffset,
                animatedInnerRadius > 0 ? animatedInnerRadius + hoverRadiusOffset : 0,
                borderRadius,
                false,
                seriesPoints
            );

            pieSeries.startAngle += degree;
            return { fillPath: path, borderPath: borderpath };
        }

        const visibleSeriesArr: SeriesProperties[] = layoutRef.current?.visibleSeries ?? [];
        const visibleSeries: SeriesProperties = visibleSeriesArr[0];
        const isMultiSeries: boolean = visibleSeriesArr.length > 1;

        if (isMultiSeries) {
            for (const series of visibleSeriesArr) {
                ensureSeriesGradientFill(layoutRef.current as Chart, series);
                for (const point of series.points) {
                    ensurePointGradientFill(
                        layoutRef.current as Chart,
                        series,
                        point
                    );
                }
            }
        }

        const seriesRenderCollection: PieSeriesRenderData[] = isMultiSeries
            ? (isMultiTweeningRef.current
                ? (tweenedCollection || tweenedCollectionRef.current || visibleSeriesArr.map(
                    (series: SeriesProperties): PieSeriesRenderData =>
                        buildSeriesRenderData(layoutRef.current as Chart, series)))
                : visibleSeriesArr.map((series: SeriesProperties): PieSeriesRenderData =>
                    buildSeriesRenderData(layoutRef.current as Chart, series,
                                          multiSeriesProgress[series.index] ?? (series.animation?.enable ? 0 : 1))))
            : [];

        const pieSeriesNamePrefix: string = visibleSeries?.name ? `${visibleSeries.name}, ` : '';
        const pieSeriesTypeLabel: string = visibleSeries?.innerRadius !== '0%' ? 'Donut' : 'Pie';
        const piePointCount: number = visibleSeries?.points?.length ?? 0;
        const piePointCountLabel: string = piePointCount === 1 ? 'slice' : 'slices';
        const pieSeriesIndex: number = visibleSeries?.index ?? 0;
        const pieTotalSeriesCount: number = (layoutRef.current as Chart).visibleSeries?.length;
        let pieSeriesAriaLabel: string = '';
        pieSeriesAriaLabel = `${pieSeriesNamePrefix}${pieSeriesTypeLabel} ${pieSeriesIndex + 1} of ${pieTotalSeriesCount} with ${piePointCount} ${piePointCountLabel}`;

        useEffect(() => {
            if (borderAnimationTimeoutRef.current) {
                clearTimeout(borderAnimationTimeoutRef.current);
                borderAnimationTimeoutRef.current = null;
            }

            if (!startExplodeTransition || (!isMultiSeries && !visibleSeries?.showBorderOnHover)) {
                if (hoverBorderProps) {
                    setHoverBorderProps(null);
                }
                return;
            }
            if (isMultiSeries) {
                const hoveredSeries: SeriesProperties | undefined =
                    visibleSeriesArr.find((series: SeriesProperties) => series.index === hoveredSeriesIndex);
                const hoveredPoint: Points | undefined =
                    hoveredSeries?.points.find((point: Points) => point.index === hoveredPointIndex);
                const hoveredOption: PathElementOption | undefined =
                    hoveredSeries?.elementOptions?.find((option: PathElementOption) =>
                        option.point.index === hoveredPointIndex);
                if (hoveredSeries?.showBorderOnHover && hoveredPoint && hoveredOption &&
                    (!hoveredSeries.explode || !hoveredPoint.isExplode)) {
                    if (hoverBorderProps?.seriesIndex === hoveredSeries.index &&
                        hoverBorderProps.key === hoveredPoint.index && hoverBorderProps.opacity > 0) { return; }
                    setHoverBorderProps({
                        seriesIndex: hoveredSeries.index,
                        key: hoveredPoint.index,
                        d: hoveredOption.borderDirection,
                        transform: hoveredOption.transform,
                        fill: hoveredOption.fill,
                        opacity: 0.25,
                        style: { transition: 'opacity 0.1s linear', pointerEvents: 'none' }
                    });
                } else if (hoverBorderProps && hoverBorderProps.opacity > 0) {
                    const lastSeries: SeriesProperties | undefined =
                        visibleSeriesArr.find((series: SeriesProperties) => series.index === hoverBorderProps.seriesIndex);
                    const lastOption: PathElementOption | undefined =
                        lastSeries?.elementOptions?.find((option: PathElementOption) =>
                            option.point.index === hoverBorderProps.key);
                    if (lastOption) {
                        setHoverBorderProps({
                            ...hoverBorderProps,
                            d: lastOption.d,
                            opacity: 0,
                            style: { transition: 'd 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.4s', pointerEvents: 'none' }
                        });
                    } else {
                        setHoverBorderProps(null);
                    }
                }
                return () => {
                    if (borderAnimationTimeoutRef.current) {
                        clearTimeout(borderAnimationTimeoutRef.current);
                    }
                };
            }
            const elementOptions: PathElementOption[] = visibleSeries.elementOptions;

            if (hoveredPointIndex !== null && hoveredPointIndex !== undefined && elementOptions?.[hoveredPointIndex as number] &&
                (!visibleSeries.explode || !visibleSeries.points[hoveredPointIndex as number].isExplode)) {
                const pointOptions: PathElementOption = elementOptions[hoveredPointIndex as number];
                if (hoverBorderProps?.key === hoveredPointIndex && hoverBorderProps.opacity > 0) { return; }
                setHoverBorderProps({
                    seriesIndex: visibleSeries.index,
                    key: hoveredPointIndex,
                    d: pointOptions.borderDirection,
                    transform: pointOptions.transform,
                    fill: pointOptions.fill,
                    opacity: 0.25,
                    style: { transition: 'opacity 0.1s linear', pointerEvents: 'none' }
                });
            } else if (hoverBorderProps && hoverBorderProps.opacity > 0) {
                const lastHoveredIndex: number = hoverBorderProps.key;
                if (elementOptions?.[lastHoveredIndex as number]) {
                    const pointOptions: PathElementOption = elementOptions[lastHoveredIndex as number];
                    setHoverBorderProps({
                        ...hoverBorderProps,
                        d: pointOptions.d,
                        opacity: 0,
                        style: { transition: (hoveredPointIndex !== undefined ? 'd 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.4s' : ''), pointerEvents: 'none' }
                    });
                }
            }

            return () => {
                if (borderAnimationTimeoutRef.current) {
                    clearTimeout(borderAnimationTimeoutRef.current);
                }
            };
        }, [hoveredSeriesIndex, hoveredPointIndex, startExplodeTransition, visibleSeriesArr, visibleSeries?.elementOptions]);

        /**
         * Temporarily disables and re-enables explode CSS transitions across two rAF frames
         * and performs a layout read to force a reflow, ensuring transforms animate even when
         * slices are newly mounted (e.g., when expanding/collapsing grouped points).
         */
        /**
         * Force explode animations to run reliably.
         * - When mounting new slice elements (group expand/collapse to a new set), toggle transitions off then on.
         * - For live updates (de-exploding an existing slice), keep transitions on and just force a reflow.
         *
         * @param {boolean} toggle - Whether to toggle the startExplodeTransition flag (use true for mount cases)
         * @returns {void}
         */
        function kickExplodeTransition(toggle: boolean): void {
            if (toggle) {
                setStartExplodeTransition(false);
                requestAnimationFrame(() => {
                    const el: HTMLElement | undefined = layoutRef.current?.element;
                    if (el && typeof el.getBoundingClientRect === 'function') {
                        void el.getBoundingClientRect(); // layout read to ensure reflow
                    }
                    requestAnimationFrame(() => {
                        setStartExplodeTransition(true);
                    });
                });
            } else {
                // Ensure transitions remain enabled, but force a layout read so transform change animates back to origin
                if (!startExplodeTransition) { setStartExplodeTransition(true); }
                const el: HTMLElement | undefined = layoutRef.current?.element;
                if (el && typeof el.getBoundingClientRect === 'function') {
                    void el.getBoundingClientRect();
                }
            }
        }

        const explodeTransition: string = 'transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)';

        if (phase !== 'rendering' || !visibleSeriesArr.length) { return null; }

        const renderSingleSeries: () => React.JSX.Element = (): React.JSX.Element => (
            <>
                {visibleSeries.gradientStops && visibleSeries.gradientKind && visibleSeries.gradientProps && (
                    renderGradientDefSibling(visibleSeries)
                )}
                {renderPointGradientDefs(visibleSeries)}
                {visibleSeries.applyPattern && (
                    <defs>
                        {visibleSeries.points.map((point: Points) => {
                            const customPattern: PieSelectionPattern | undefined =
                                (point).pattern;
                            const patternName: PieSelectionPattern =
                                customPattern || patternForIndex(point.index);
                            return ensureSelectionPattern(layoutRef.current.element.id, patternName, point.color,
                                                          point.index, visibleSeries.opacity as number, 'Initial'
                            );
                        })}
                    </defs>
                )}
                <g
                    id={layoutRef.current.element.id + '_Series_' + visibleSeries.index}
                    ref={ref}
                    aria-hidden='false'
                    role='region'
                    aria-label={pieSeriesAriaLabel}
                >
                    {visibleSeries.showBorderOnHover && hoverBorderProps && (
                        <path
                            id={`${layoutRef.current.element.id}_hover_border`}
                            key={hoverBorderProps.key}
                            d={hoverBorderProps.d}
                            transform={hoverBorderProps.transform}
                            fill={hoverBorderProps.fill}
                            opacity={hoverBorderProps.opacity}
                            style={hoverBorderProps.style}
                        />
                    )}
                    {elementOptions.map((option: PathElementOption) => (
                        <path
                            key={option.id}
                            id={option.id}
                            d={option.d}
                            stroke={option.borderColor || ((layoutRef.current.theme?.indexOf('Dark') as number) > -1 ? '#000000' : '#FFFFFF')}
                            strokeWidth={option.borderWidth}
                            fill={option.fill}
                            fillOpacity={option.opacity}
                            strokeDasharray={option.dashArray}
                            transform={startExplodeTransition ? option.transform : 'translate(0,0)'}
                            style={{
                                transition: `${startExplodeTransition ? explodeTransition : 'none'}`,
                                outline: 'none',
                                visibility: (((layoutRef.current as Chart)?.isLegendClicked) && option.point && option.point.visible === false) ? 'hidden' : 'visible'
                            }}
                            role={visibleSeries.accessibility?.role ? visibleSeries.accessibility.role : 'img'}
                            tabIndex={visibleSeries.accessibility?.focusable ? visibleSeries.accessibility.tabIndex : -1}
                            aria-label={(visibleSeries.accessibility?.ariaLabel ? visibleSeries.accessibility.ariaLabel : `${option.point.x}: ${option.point.y}%. ${visibleSeries.name} `)}
                        />
                    ))}
                </g>
                {/* DataLabel group */}
                {visibleSeries.dataLabel?.visible && (
                    <g id={`${layoutRef.current.element.id}_datalabel_Series_${visibleSeries.index}`} opacity={progres < LABEL_FADE_IN_THRESHOLD ? 0 : progres} style={{ visibility: 'visible' }}>
                        {visibleSeries.points.map((point: Points) => {
                            if (!point.visible || !point.labelVisible || !point.labelRegion || !point.argsData) { return null; }
                            const idRoot: string = `${layoutRef.current.element.id}_datalabel_Series_${visibleSeries.index}`;
                            const margin: number = point.marginValue || 0;
                            const labelRegion: Rect = point.labelRegion as Rect;
                            const textSize: { width: number; height: number } = point.textSize as { width: number; height: number };
                            const labelLines: string[] = point.labelCollection && point.labelCollection.length ? point.labelCollection : [point.text || point.label || ''];
                            const dataLabel: PieChartDataLabelProps = visibleSeries.dataLabel as PieChartDataLabelProps;
                            const font: PieChartFontProps = point.argsData.font;
                            const fill: string = point.argsData.color || 'transparent';
                            const border: PieChartBorderProps = point.argsData.border || {} as PieChartBorderProps;
                            const rx: number = dataLabel.rx as number;
                            const ry: number = dataLabel.ry as number;
                            const isOutside: boolean = (point.labelPosition === 'Outside' || dataLabel.position === 'Outside');
                            let explodeTransform: string = 'translate(0,0)';
                            if (visibleSeries.explode) {
                                const isExplode: boolean = userHasInteracted ? !!point.isExplode : (visibleSeries.explodeAll ||
                                    !!point.isExplode);
                                if (isExplode) {
                                    const offset: PieChartLocationProps =
                                        degreeToLocation(point.originalMidAngle, layoutRef.current.explodeDistance, { x: 0, y: 0 });
                                    explodeTransform = `translate(${offset.x}, ${offset.y})`;
                                }
                            }
                            const textX: number = labelRegion.x + margin + 1; // +1 to avoid touching border
                            const textYBase: number = labelRegion.y + (textSize.height * 3 / (labelLines.length * 4)) + margin;
                            const textAnchor: string = (layoutRef.current.enableRtl ? 'end' : 'start');
                            const configuredAngle: number = typeof dataLabel.rotationAngle === 'number' ? dataLabel.rotationAngle : 0;
                            const degree: number = (dataLabel.enableRotation && point.labelAngle !== undefined)
                                ? (configuredAngle === 0 ? (isOutside ? 0 : (point.originalMidAngle >= 90 &&
                                    point.originalMidAngle <= 260 ? point.originalMidAngle + 180 : point.originalMidAngle))
                                    : (Math.abs(configuredAngle) > 360 ? (configuredAngle % 360) : configuredAngle)) : 0;
                            const rotate: string = `rotate(${degree}, ${textX + (textSize.width / 2)}, ${textYBase})`;
                            const connectorPath: string = isOutside ? buildConnectorPath(point, layoutRef.current) : '';
                            return (
                                <g id={`${idRoot}_g_${point.index}`} key={`${idRoot}_g_${point.index}`} aria-hidden="true"
                                    transform={startExplodeTransition ? explodeTransform : 'translate(0,0)'}
                                    style={{ transition: `${startExplodeTransition ? explodeTransition : 'none'}` }}>
                                    <rect
                                        id={`${idRoot}_shape_${point.index}`}
                                        opacity={progres < LABEL_FADE_IN_THRESHOLD ? 0 : progres}
                                        fill={fill || 'transparent'}
                                        stroke={border.color as string || ''}
                                        strokeWidth={border.width as number | undefined}
                                        strokeDasharray={visibleSeries.dataLabel?.border?.dashArray as string | undefined}
                                        x={labelRegion.x}
                                        y={labelRegion.y}
                                        width={labelRegion.width}
                                        height={labelRegion.height}
                                        rx={rx as number}
                                        ry={ry as number}
                                        transform={rotate}
                                    />
                                    <text
                                        id={`${idRoot}_text_${point.index}`}
                                        x={textX}
                                        y={textYBase}
                                        fill={font?.color}
                                        fontSize={(font as PieChartFontProps)?.fontSize}
                                        fontStyle={font?.fontStyle as string}
                                        fontFamily={font?.fontFamily as string}
                                        fontWeight={font?.fontWeight as string}
                                        textAnchor={textAnchor as TextAnchor}
                                        transform={rotate}
                                        dominantBaseline="auto"
                                    >
                                        {Array.isArray(labelLines) && labelLines.length > 1 ? (
                                            labelLines.map((ln: string, i: number) => {
                                                const lineHeight: number = (textSize.height && labelLines.length) ?
                                                    (textSize.height / labelLines.length) : 12;
                                                return (
                                                    <tspan x={textX} y={textYBase + (i * lineHeight)} key={i}>{ln}</tspan>
                                                );
                                            })
                                        ) : (
                                            labelLines[0]
                                        )}
                                    </text>
                                    {isOutside && connectorPath && (
                                        <path
                                            id={`${idRoot}_connector_${point.index}`}
                                            opacity={progres < LABEL_FADE_IN_THRESHOLD ? 0 : progres}
                                            fill="transparent"
                                            stroke={(visibleSeries.dataLabel?.connectorStyle?.color as string) || point.color}
                                            strokeWidth={visibleSeries.dataLabel?.connectorStyle?.width as number}
                                            strokeDasharray={visibleSeries.dataLabel?.connectorStyle?.dashArray as string}
                                            d={connectorPath}
                                        />
                                    )}
                                </g>
                            );
                        })}
                    </g>
                )}
            </>
        );

        if (visibleSeries && !isMultiSeries) {
            return renderSingleSeries();
        }
        if (isMultiSeries) {
            return (
                <>
                    {visibleSeriesArr.map((series: SeriesProperties): React.JSX.Element => (
                        <Fragment key={`multi-series-gradient-defs-${series.index}`}>
                            {series.gradientStops && series.gradientKind && series.gradientProps &&
                                renderGradientDefSibling(series)}
                            {renderPointGradientDefs(series)}
                        </Fragment>
                    ))}
                    {renderMultiSeries(
                        layoutRef.current as Chart,
                        visibleSeriesArr,
                        seriesRenderCollection,
                        ref,
                        hoverBorderProps
                    )}
                </>
            );
        }
        return null;
    });

export { ChartSeriesRenderer };
