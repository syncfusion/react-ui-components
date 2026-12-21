import type {
    ChartChildKind, ChartCustomization, RegisteredChartChild, ResolvedAxis, ResolvedGradient, ResolvedSeriesChildren,
    ResolvedWithGradient, StockChartRegistry
} from '../base/internal-interfaces';
import type {
    StockChartAnnotationProps, StockChartAreaProps, StockChartAxisType, StockChartAxisLabelProps,
    StockChartAxisTitleProps, StockChartCrosshairProps, StockChartCrosshairTooltipProps, StockChartDataLabelProps,
    StockChartGradientColorStopProps, StockChartHighlightProps, StockChartIndicatorProps, StockChartLastValueLabelProps,
    StockChartLinearGradientProps, StockChartMajorGridLinesProps, StockChartMajorTickLinesProps, StockChartMarkerProps,
    StockChartMinorGridLinesProps, StockChartMinorTickLinesProps,
    StockChartRadialGradientProps, StockChartSeriesLabelProps, StockChartStripLineProps, StockChartTitleProps,
    StockChartTooltipProps, StockChartTrendlineProps, StockChartZoomSettingsProps
} from '../base/interfaces';
import type { StockChartIndicatorType } from '../base/enum';

type Child = RegisteredChartChild;

const reportedConfigurationIssues: Set<string> = new Set<string>();

/**
 * Reports an invalid declarative configuration once, without interrupting rendering. The Stock Chart keeps rendering
 * with the first valid declaration instead of unmounting the host application.
 *
 * @param {string} message - Description of the invalid configuration.
 * @returns {void}
 * @private
 */
export function reportConfigurationIssue(message: string): void {
    if (reportedConfigurationIssues.has(message)) { return; }
    reportedConfigurationIssues.add(message);
}

/**
 * Forgets the configuration issues already reported, so that they are reported again.
 *
 * @returns {void}
 * @private
 */
export function clearReportedConfigurationIssues(): void {
    reportedConfigurationIssues.clear();
}

/**
 * Registered children of one parent, optionally filtered by kind.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {string | null} parentKey - Parent key, or `null` for root children.
 * @param {ChartChildKind} [kind] - Child kind to keep.
 * @returns {Child[]} Matching children in registration order.
 */
function childrenOf(registry: StockChartRegistry, parentKey: string | null, kind?: ChartChildKind): Child[] {
    return Array.from(registry.chartChildren.values())
        .filter((child: Child): boolean => (child.parent ? child.parent.key : null) === parentKey && (!kind || child.kind === kind))
        .sort((a: Child, b: Child): number => a.order - b.order);
}

/**
 * The single child of a kind, or `null` when none is registered.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {string | null} parentKey - Parent key, or `null` for root children.
 * @param {ChartChildKind} kind - Child kind.
 * @returns {Child | null} The matching child.
 */
function one(registry: StockChartRegistry, parentKey: string | null, kind: ChartChildKind): Child | null {
    const matches: Child[] = childrenOf(registry, parentKey, kind);
    if (matches.length > 1) {
        reportConfigurationIssue('Only one ' + kind + ' child is allowed for each parent; the first one is used.');
    }
    return matches[0] || null;
}

/**
 * Typed properties of a registered child.
 *
 * @param {Child | null} child - Registered child.
 * @returns {object | null} The child properties, or `null`.
 */
function propsOf<T>(child: Child | null): T | null {
    return child ? child.props as T : null;
}

/**
 * Gradient declared under a parent, when one exists.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {string} parentKey - Parent key.
 * @returns {ResolvedGradient | null} The resolved gradient.
 */
function resolveGradient(registry: StockChartRegistry, parentKey: string): ResolvedGradient | null {
    const linear: Child | null = one(registry, parentKey, 'linearGradient');
    const radial: Child | null = one(registry, parentKey, 'radialGradient');
    if (linear && radial) {
        reportConfigurationIssue('An element cannot declare both linear and radial gradients; the linear gradient is used.');
    }
    const gradient: Child | null = linear || radial;
    if (!gradient) { return null; }
    const key: string = findRegisteredKey(registry, gradient);
    return {
        kind: gradient.kind === 'linearGradient' ? 'linear' : 'radial',
        props: gradient.props as StockChartLinearGradientProps | StockChartRadialGradientProps,
        stops: childrenOf(registry, key, 'gradientColorStop').map((stop: Child): StockChartGradientColorStopProps =>
            stop.props as StockChartGradientColorStopProps)
    };
}

/**
 * Registry key of a registered child.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {Child} target - Registered child.
 * @returns {string} The registration key.
 */
function findRegisteredKey(registry: StockChartRegistry, target: Child): string {
    for (const [key, child] of registry.chartChildren as Iterable<[string, Child]>) {
        if (child === target) { return key; }
    }
    throw new Error('StockChart child registration was lost before resolution.');
}

/**
 * Properties plus the gradient declared under the child.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {Child} child - Registered child.
 * @param {object} props - Child properties.
 * @returns {ResolvedWithGradient<object>} The resolved child.
 */
function withGradient<T>(registry: StockChartRegistry, child: Child, props: T): ResolvedWithGradient<T> {
    return { props, gradient: resolveGradient(registry, findRegisteredKey(registry, child)) };
}

/**
 * Axis properties and nested axis children.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {Child} child - Registered axis.
 * @param {object} props - Axis properties.
 * @returns {ResolvedAxis<object>} The resolved axis.
 */
function resolveAxis<T>(registry: StockChartRegistry, child: Child, props: T): ResolvedAxis<T> {
    const key: string = findRegisteredKey(registry, child);
    const stripLineGroup: Child | null = one(registry, key, 'stripLines');
    const stripLines: StockChartStripLineProps[] = stripLineGroup ?
        childrenOf(registry, findRegisteredKey(registry, stripLineGroup), 'stripLine')
            .map((item: Child): StockChartStripLineProps => item.props as StockChartStripLineProps) :
        childrenOf(registry, key, 'stripLine').map((item: Child): StockChartStripLineProps => item.props as StockChartStripLineProps);
    return {
        props,
        label: propsOf<StockChartAxisLabelProps>(one(registry, key, 'axisLabel')),
        title: propsOf<StockChartAxisTitleProps>(one(registry, key, 'axisTitle')),
        majorGridLines: propsOf<StockChartMajorGridLinesProps>(one(registry, key, 'majorGridLines')),
        minorGridLines: propsOf<StockChartMinorGridLinesProps>(one(registry, key, 'minorGridLines')),
        majorTickLines: propsOf<StockChartMajorTickLinesProps>(one(registry, key, 'majorTickLines')),
        minorTickLines: propsOf<StockChartMinorTickLinesProps>(one(registry, key, 'minorTickLines')),
        crosshairTooltip: propsOf<StockChartCrosshairTooltipProps>(one(registry, key, 'crosshairTooltip')),
        stripLines
    };
}

/**
 * Marker, labels, gradient and trendlines of one series.
 *
 * @param {StockChartRegistry} registry - Child registry.
 * @param {string} seriesKey - Series registration key.
 * @returns {ResolvedSeriesChildren} The resolved series children.
 */
function resolveSeries(registry: StockChartRegistry, seriesKey: string): ResolvedSeriesChildren {
    const markerChild: Child | null = one(registry, seriesKey, 'marker');
    let marker: ResolvedSeriesChildren['marker'] = null;
    if (markerChild) {
        const key: string = findRegisteredKey(registry, markerChild);
        marker = {
            props: markerChild.props as StockChartMarkerProps,
            dataLabel: propsOf<StockChartDataLabelProps>(one(registry, key, 'dataLabel')),
            gradient: resolveGradient(registry, key)
        };
    }
    const trendlineGroup: Child | null = one(registry, seriesKey, 'trendlines');
    const trendlines: ResolvedWithGradient<StockChartTrendlineProps>[] = trendlineGroup ?
        childrenOf(registry, findRegisteredKey(registry, trendlineGroup), 'trendline')
            .map((child: Child): ResolvedWithGradient<StockChartTrendlineProps> =>
                withGradient(registry, child, child.props as StockChartTrendlineProps)) : [];
    return {
        marker,
        seriesLabel: propsOf<StockChartSeriesLabelProps>(one(registry, seriesKey, 'seriesLabel')),
        lastValueLabel: propsOf<StockChartLastValueLabelProps>(one(registry, seriesKey, 'lastValueLabel')),
        gradient: resolveGradient(registry, seriesKey),
        trendlines
    };
}

/**
 * Resolves registered declarative children into a renderer-ready customization tree.
 *
 * @param {StockChartRegistry} registry - Registered children.
 * @returns {ChartCustomization} The customization tree.
 * @private
 */
export function resolveChartChildren(registry: StockChartRegistry): ChartCustomization {
    const primaryXChild: Child | null = one(registry, null, 'primaryXAxis');
    const primaryYChild: Child | null = one(registry, null, 'primaryYAxis');
    const axisGroup: Child | null = one(registry, null, 'axes');
    const indicatorGroup: Child | null = one(registry, null, 'indicators');
    const annotationGroup: Child | null = one(registry, null, 'annotations');
    const crosshair: Child | null = one(registry, null, 'crosshair');
    const axes: ResolvedAxis<StockChartAxisType>[] = axisGroup ?
        childrenOf(registry, findRegisteredKey(registry, axisGroup), 'axis')
            .map((child: Child): ResolvedAxis<StockChartAxisType> =>
                resolveAxis(registry, child, child.props as StockChartAxisType)) : [];
    const indicators: Map<StockChartIndicatorType, ResolvedWithGradient<StockChartIndicatorProps>> =
        new Map<StockChartIndicatorType, ResolvedWithGradient<StockChartIndicatorProps>>();
    if (indicatorGroup) {
        childrenOf(registry, findRegisteredKey(registry, indicatorGroup), 'indicator').forEach((child: Child): void => {
            const props: StockChartIndicatorProps = child.props as StockChartIndicatorProps;
            if (!props.type) {
                reportConfigurationIssue('StockChartIndicator requires a type; the indicator is ignored.');
                return;
            }
            if (indicators.has(props.type)) {
                reportConfigurationIssue('Only one ' + props.type + ' indicator can be declared; the first declaration is used.');
                return;
            }
            indicators.set(props.type, withGradient(registry, child, props));
        });
    }
    const series: Map<string, ResolvedSeriesChildren> = new Map<string, ResolvedSeriesChildren>();
    registry.series.forEach((_: unknown, key: string): void => { series.set(key, resolveSeries(registry, key)); });
    const tooltip: Child | null = one(registry, null, 'tooltip');
    return {
        title: propsOf<StockChartTitleProps>(one(registry, null, 'title')),
        subtitle: propsOf<StockChartTitleProps>(one(registry, null, 'subtitle')),
        chartArea: propsOf<StockChartAreaProps>(one(registry, null, 'chartArea')),
        primaryXAxis: primaryXChild ? resolveAxis(registry, primaryXChild, primaryXChild.props as StockChartAxisType<Date | number>) : null,
        primaryYAxis: primaryYChild ? resolveAxis(registry, primaryYChild, primaryYChild.props as StockChartAxisType) : null,
        axes,
        series,
        indicators,
        indicatorsDeclared: indicatorGroup !== null,
        tooltip: tooltip ? withGradient(registry, tooltip, tooltip.props as StockChartTooltipProps) : null,
        crosshair: propsOf<StockChartCrosshairProps>(crosshair),
        crosshairTooltip: crosshair ? propsOf<StockChartCrosshairTooltipProps>(
            one(registry, findRegisteredKey(registry, crosshair), 'crosshairTooltip')) : null,
        zoomSettings: propsOf<StockChartZoomSettingsProps>(one(registry, null, 'zoomSettings')),
        highlight: propsOf<StockChartHighlightProps>(one(registry, null, 'highlight')),
        annotations: annotationGroup ? childrenOf(registry, findRegisteredKey(registry, annotationGroup), 'annotation')
            .map((child: Child): StockChartAnnotationProps => child.props as StockChartAnnotationProps) : []
    };
}
