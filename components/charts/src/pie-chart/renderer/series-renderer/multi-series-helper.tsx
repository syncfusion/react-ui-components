import * as React from 'react';
import { degreeToLocation } from '../../utils/helper';
import { PieChartBorderProps, PieChartDataLabelProps, PieChartFontProps, PieChartLocationProps, PieChartSizeProps } from '../../base/interfaces';
import { ArcAngle, Chart, PathElementOption, PieBase, PieSeriesRenderData, Points, Rect, ResolvedPieSeriesGeometry, SeriesProperties } from '../../base/internal-interfaces';
import { renderResolvedDataLabels } from './DataLabelRenderer';
import { angleDelta, computeAngles, getAnimatedAngleSpan, getPathArc, isEmpty, lerpAngleShortest, patternForIndex } from './series-helper';
import { PieSelectionPattern } from '../../base/enum';
import { ensureSelectionPattern } from '../PieHighlightRenderer';

const LABEL_FADE_IN_THRESHOLD: number = 0.8;

/**
 * Resolves the display fill for a point rendered in a multi-series Pie or
 * Doughnut chart.
 *
 * @param {SeriesProperties} series - Series that owns the point.
 * @param {Points} point - Point whose fill is resolved.
 * @returns {string} Point gradient, series gradient, or solid point color.
 * @private
 */
function resolveMultiSeriesPointFill(
    series: SeriesProperties,
    point: Points
): string {
    return point.gradientFill || series.gradientFill || point.color;
}

export interface PieHoverBorderProps {
    seriesIndex: number;
    key: number;
    d: string;
    transform: string;
    fill: string;
    opacity: number;
    style: React.CSSProperties;
}

/**
 * Renders all series of a multi-series (nested donut) chart.
 *
 * @param {Chart} chart - The chart that owns the series.
 * @param {SeriesProperties[]} visibleSeriesArr - The visible series.
 * @param {PieSeriesRenderData[]} seriesRenderCollection - Per-series render data.
 * @param {React.ForwardedRef<SVGGElement>} ref - Ref attached to the first series group.
 * @param {PieHoverBorderProps | null} hoverBorderProps - The active nested-series hover border, if any.
 * @returns {React.JSX.Element} The rendered series elements.
 * @private
 */
export function renderMultiSeries(
    chart: Chart,
    visibleSeriesArr: SeriesProperties[],
    seriesRenderCollection: PieSeriesRenderData[],
    ref: React.ForwardedRef<SVGGElement>,
    hoverBorderProps: PieHoverBorderProps | null = null
): React.JSX.Element {
    return (
        <>
            {visibleSeriesArr.some((s: SeriesProperties) => !!s.applyPattern) && (
                <defs>
                    {visibleSeriesArr.flatMap((s: SeriesProperties): React.JSX.Element[] =>
                        s.applyPattern
                            ? s.points.map((point: Points): React.JSX.Element => {
                                const customPattern: PieSelectionPattern | undefined = (point).pattern;
                                const patternName: PieSelectionPattern = customPattern || patternForIndex(point.index);
                                return ensureSelectionPattern(chart.element.id, patternName, point.color,
                                                              point.index, s.opacity as number, `Initial_S${s.index}`);
                            })
                            : []
                    )}
                </defs>
            )}
            {seriesRenderCollection.map((data: PieSeriesRenderData, seriesOrder: number) => {
                const series: SeriesProperties = data.series;
                const pointCount: number = series.points.length;
                const idRoot: string = `${chart.element.id}_datalabel_Series_${series.index}`;
                const progress: number = data.progress ?? 1;
                return (
                    <g key={`${chart.element.id}_nested_${series.index}`}>
                        <g id={`${chart.element.id}_Series_${series.index}`}
                            ref={seriesOrder === 0 ? ref : undefined}
                            aria-hidden="false" role="region"
                            aria-label={`${series.name ? `${series.name}, ` : ''}${series.innerRadius !== '0%' ? 'Donut' : 'Pie'} ${seriesOrder + 1} of ${seriesRenderCollection.length} with ${pointCount} ${pointCount === 1 ? 'slice' : 'slices'}`}>
                            {series.showBorderOnHover && hoverBorderProps?.seriesIndex === series.index && (
                                <path id={`${chart.element.id}_hover_border_${series.index}`}
                                    key={`${hoverBorderProps.seriesIndex}_${hoverBorderProps.key}`}
                                    d={hoverBorderProps.d}
                                    transform={hoverBorderProps.transform}
                                    fill={hoverBorderProps.fill}
                                    opacity={hoverBorderProps.opacity}
                                    style={hoverBorderProps.style} />
                            )}
                            {data.options.map((option: PathElementOption) => (
                                <path key={option.id} id={option.id} d={option.d}
                                    stroke={option.borderColor || (((chart.theme?.indexOf('Dark') as number) > -1) ? '#000000' : '#FFFFFF')}
                                    strokeWidth={option.borderWidth} fill={option.fill} fillOpacity={option.opacity}
                                    strokeDasharray={option.dashArray}
                                    transform={option.transform} style={{
                                        outline: 'none',
                                        visibility: option.d ? 'visible' : 'hidden',
                                        transition: 'transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
                                    }}
                                    role={series.accessibility?.role || 'img'}
                                    tabIndex={series.accessibility?.focusable ? series.accessibility.tabIndex : -1}
                                    aria-label={series.accessibility?.ariaLabel || `${option.point.x}: ${option.point.y}%. ${series.name}`} />
                            ))}
                        </g>
                        {series.dataLabel?.visible && (
                            <g id={idRoot} opacity={progress < LABEL_FADE_IN_THRESHOLD ? 0 : progress}>
                                {series.points.map((point: Points) =>
                                    renderResolvedLabel(point, series, data.connectorPaths, idRoot, chart)
                                )}
                            </g>
                        )}
                    </g>
                );
            })}
        </>
    );
}

/**
 * Builds the per-series render collection for a single visible series using its
 * resolved geometry. Used by the multi-series path of the unified renderer.
 *
 * @param {Chart} chart - The chart that owns the series.
 * @param {SeriesProperties} series - The visible series to render.
 * @param {number} progress - The animation progress used to resolve the rendered geometry.
 * @returns {PieSeriesRenderData} The paths, labels, and connectors for the series.
 * @private
 */
export function buildSeriesRenderData(chart: Chart, series: SeriesProperties, progress: number = 1): PieSeriesRenderData {
    const geometry: ResolvedPieSeriesGeometry = series.resolvedGeometry as ResolvedPieSeriesGeometry;
    const animationProgress: number = Math.max(0, Math.min(progress, 1));
    const animatedGeometry: ResolvedPieSeriesGeometry = {
        ...geometry,
        outerRadius: geometry.outerRadius * animationProgress,
        innerRadius: geometry.innerRadius * animationProgress,
        labelRadius: geometry.labelRadius * animationProgress
    };
    const pieSeries: PieBase = createResolvedPieBase(animatedGeometry);
    const angles: ArcAngle[] = computeAngles(series);
    const options: PathElementOption[] = [];
    series.elementOptions = options;
    const firstStartAngle: number = angles[0]?.start ?? geometry.startAngle;
    let accumulatedAngle: number = 0;
    series.points.forEach((point: Points, pointIndex: number) => {
        const angle: ArcAngle = angles[pointIndex as number];
        const degree: number = angleDelta(angle.start, angle.end);
        const isFullCirclePoint: boolean = degree === 0 && point.visible;
        const fullDegree: number = isFullCirclePoint ? geometry.totalAngle : degree;
        const startAngle: number = firstStartAngle + accumulatedAngle * animationProgress;
        const animatedDegree: number = fullDegree * animationProgress;
        const endAngle: number = startAngle + (isFullCirclePoint && animationProgress === 1
            ? geometry.totalAngle - 0.001
            : animatedDegree);
        const midAngle: number = startAngle + animatedDegree / 2;
        accumulatedAngle += fullDegree;
        const border: PieChartBorderProps = isEmpty(point, series) ? {
            width: series.emptyPointSettings?.border?.width, color: series.emptyPointSettings?.border?.color,
            dashArray: series.emptyPointSettings?.border?.dashArray
        } : { width: series.border?.width, color: series.border?.color, dashArray: series.border?.dashArray };
        point.percentage = +(point.y / (series.sumOfPoints || 1) * 100).toFixed(2);
        point.startAngle = startAngle; point.endAngle = endAngle % 360;
        point.midAngle = point.originalMidAngle = midAngle % 360;
        point.symbolLocation = degreeToLocation(midAngle, animatedGeometry.labelRadius, geometry.center);
        options.push({
            id: `${chart.element.id}_Series_${series.index}_Point_${point.index}`,
            borderWidth: border.width as number,
            borderColor: border.color as string,
            opacity: series.opacity as number,
            dashArray: border.dashArray as string,
            d: point.visible && animatedDegree > 0.001
                ? getPathArc(
                    pieSeries,
                    startAngle,
                    endAngle,
                    animatedGeometry.outerRadius,
                    animatedGeometry.innerRadius,
                    series.borderRadius || 0,
                    false,
                    series.points
                )
                : '',
            fill: resolveMultiSeriesPointFill(series, point),
            transform: resolvePointTransform(point, series, geometry, geometry.ringIndex === chart.visibleSeries.length - 1),
            borderDirection: getPathArc(
                pieSeries,
                startAngle % 360,
                endAngle % 360,
                animatedGeometry.outerRadius + 10,
                animatedGeometry.innerRadius > 0 ? animatedGeometry.innerRadius + 10 : 0,
                series.borderRadius || 0,
                false,
                series.points
            ),
            point
        });
    });
    if (series.dataLabel?.visible) { renderResolvedDataLabels(chart, series); }
    const connectorPaths: string[] = series.points.map(
        (point: Points): string => createResolvedConnectorPath(point, series, animationProgress));
    return { series, geometry, options, connectorPaths, progress: animationProgress };
}

/**
 * Builds a per-series render collection for the multi-series legend-click
 * animation using an explicit interpolated angle collection.
 *
 * @param {Chart} chart - The chart that owns the series.
 * @param {SeriesProperties} series - The visible series to render.
 * @param {ArcAngle[]} angles - Interpolated angles to render for the current frame.
 * @returns {PieSeriesRenderData} The paths, labels, and connectors for the series.
 * @private
 */
export function buildSeriesRenderDataWithAngles(
    chart: Chart,
    series: SeriesProperties,
    angles: ArcAngle[]
): PieSeriesRenderData {
    const geometry: ResolvedPieSeriesGeometry = series.resolvedGeometry as ResolvedPieSeriesGeometry;
    const pieSeries: PieBase = createResolvedPieBase(geometry);
    const options: PathElementOption[] = [];
    series.elementOptions = options;
    // 1. Update every interpolated point angle and animated slice path.
    series.points.forEach((point: Points, pointIndex: number) => {
        const angle: ArcAngle = angles[pointIndex as number] || { start: 0, end: 0 };
        const degree: number = getAnimatedAngleSpan(angle);
        const endAngle: number = angle.end;
        const midAngle: number = angle.start + degree / 2;
        const border: PieChartBorderProps = isEmpty(point, series) ? {
            width: series.emptyPointSettings?.border?.width, color: series.emptyPointSettings?.border?.color,
            dashArray: series.emptyPointSettings?.border?.dashArray
        } : { width: series.border?.width, color: series.border?.color, dashArray: series.border?.dashArray };
        point.percentage = +(point.y / (series.sumOfPoints || 1) * 100).toFixed(2);
        point.startAngle = angle.start;
        point.endAngle = endAngle % 360;
        point.midAngle = point.originalMidAngle = midAngle % 360;
        point.symbolLocation = degreeToLocation(midAngle, geometry.labelRadius, geometry.center);
        const shouldRenderAnimatedPoint: boolean = degree > 0.001;
        options.push({
            id: `${chart.element.id}_Series_${series.index}_Point_${point.index}`,
            borderWidth: border.width as number,
            borderColor: border.color as string,
            opacity: series.opacity as number,
            dashArray: border.dashArray as string,
            d: shouldRenderAnimatedPoint
                ? getPathArc(
                    pieSeries,
                    angle.start,
                    endAngle,
                    geometry.outerRadius,
                    geometry.innerRadius,
                    series.borderRadius || 0,
                    false,
                    series.points
                )
                : '',
            fill: resolveMultiSeriesPointFill(series, point),
            transform: resolvePointTransform(point, series, geometry, geometry.ringIndex === chart.visibleSeries.length - 1),
            borderDirection: getPathArc(
                pieSeries,
                angle.start % 360,
                endAngle % 360,
                geometry.outerRadius + 10,
                geometry.innerRadius > 0 ? geometry.innerRadius + 10 : 0,
                series.borderRadius || 0,
                false,
                series.points
            ),
            point
        });
    });
    // 2. Recalculate owning series labels once per frame using animated geometry.
    if (series.dataLabel?.visible) { renderResolvedDataLabels(chart, series); }
    // 3. Build connector paths from the same animated frame.
    const connectorPaths: string[] = series.points.map(
        (point: Points): string => createResolvedConnectorPath(point, series));
    return { series, geometry, options, connectorPaths, progress: 1 };
}

/**
 * Interpolates previous and next angle collections for the legend animation.
 *
 * @param {ArcAngle[]} previousAngles - Angles rendered before the legend click.
 * @param {ArcAngle[]} nextAngles - Angles calculated after the visibility update.
 * @param {number} progress - Eased animation progress from zero to one.
 * @returns {ArcAngle[]} The interpolated angle collection.
 * @private
 */
export function interpolateAngles(
    previousAngles: ArcAngle[],
    nextAngles: ArcAngle[],
    progress: number
): ArcAngle[] {
    return nextAngles.map((nextAngle: ArcAngle, index: number): ArcAngle => {
        const previousAngle: ArcAngle | undefined = previousAngles[index as number];
        if (!previousAngle) { return nextAngle; }
        return {
            start: lerpAngleShortest(previousAngle.start, nextAngle.start, progress),
            end: lerpAngleShortest(previousAngle.end, nextAngle.end, progress)
        };
    });
}

/**
 * Renders a single resolved data label node for the multi-series path.
 *
 * @param {Points} point - The point being labeled.
 * @param {SeriesProperties} series - The owning series.
 * @param {string[]} connectorPaths - Pre-built connector paths for the series.
 * @param {string} idRoot - The root id for the data label group.
 * @param {Chart} chart - The chart instance.
 * @returns {React.JSX.Element | null} The label element or null when nothing to render.
 * @private
 */
export function renderResolvedLabel(point: Points, series: SeriesProperties, connectorPaths: string[]
    , idRoot: string, chart: Chart): React.JSX.Element | null {
    if (!point.visible || !point.labelVisible || !point.labelRegion || !point.argsData) { return null; }
    const dataLabel: PieChartDataLabelProps = series.dataLabel as PieChartDataLabelProps;
    const region: Rect = point.labelRegion;
    const size: PieChartSizeProps = point.textSize;
    const lines: string[] = point.labelCollection?.length ? point.labelCollection : [point.text || point.label || ''];
    const margin: number = point.marginValue || 0;
    const textX: number = region.x + margin + 1;
    const textY: number = region.y + (size.height * 3 / (lines.length * 4)) + margin;
    const font: PieChartFontProps = point.argsData.font;
    const border: PieChartBorderProps = point.argsData.border;
    const outside: boolean = point.labelPosition === 'Outside' || dataLabel.position === 'Outside';
    const geometry: ResolvedPieSeriesGeometry = series.resolvedGeometry as ResolvedPieSeriesGeometry;
    const transform: string = resolvePointTransform(
        point, series, geometry, geometry.ringIndex === chart.visibleSeries.length - 1, false);
    return (
        <g id={`${idRoot}_g_${point.index}`} key={`${idRoot}_g_${point.index}`} aria-hidden="true"
            transform={transform}
            style={{ transition: 'transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)' }}>
            <rect id={`${idRoot}_shape_${point.index}`} fill={point.argsData.color || 'transparent'}
                stroke={border.color || ''} strokeWidth={border.width} strokeDasharray={dataLabel.border?.dashArray}
                x={region.x} y={region.y} width={region.width} height={region.height} rx={dataLabel.rx} ry={dataLabel.ry} />
            <text id={`${idRoot}_text_${point.index}`} x={textX} y={textY} fill={font.color} fontSize={font.fontSize}
                fontStyle={font.fontStyle} fontFamily={font.fontFamily} fontWeight={font.fontWeight}
                textAnchor={chart.enableRtl ? 'end' : 'start'} dominantBaseline="auto">
                {lines.length > 1 ? lines.map((line: string, index: number) =>
                    <tspan x={textX} y={textY + (index * size.height / lines.length)} key={index}>{line}</tspan>) : lines[0]}
            </text>
            {outside && connectorPaths[point.index] && <path id={`${idRoot}_connector_${point.index}`} fill="transparent"
                stroke={dataLabel.connectorStyle?.color || point.color} strokeWidth={dataLabel.connectorStyle?.width}
                strokeDasharray={dataLabel.connectorStyle?.dashArray} d={connectorPaths[point.index]} />}
        </g>
    );
}

/**
 * Builds the connector path string for a single point in the multi-series path.
 *
 * @param {Points} point - The point whose connector is being built.
 * @param {SeriesProperties} series - The owning series.
 * @param {number} progress - The animation progress used to scale the connector start point.
 * @returns {string} The connector path string, or an empty string when not applicable.
 * @private
 */
export function createResolvedConnectorPath(point: Points, series: SeriesProperties, progress: number = 1): string {
    const geometry: ResolvedPieSeriesGeometry | undefined = series.resolvedGeometry;
    if (!geometry || !point.labelRegion || point.labelPosition !== 'Outside' || !point.visible) {
        return '';
    }
    // Skip connectors when the animated slice has fully collapsed.
    const collapsed: boolean = Math.abs((point.endAngle - point.startAngle) % 360) < 0.001
        && Math.abs(point.endAngle - point.startAngle) < 0.001;
    if (collapsed) { return ''; }
    const start: PieChartLocationProps = degreeToLocation(
        point.originalMidAngle, geometry.outerRadius * Math.max(0, Math.min(progress, 1)), geometry.center);
    const left: boolean = point.originalMidAngle >= 90 && point.originalMidAngle <= 270;
    const end: PieChartLocationProps = {
        x: left ? point.labelRegion.x + point.labelRegion.width + 10 : point.labelRegion.x - 10,
        y: point.labelRegion.y + point.labelRegion.height / 2
    };
    const middle: PieChartLocationProps = { x: left ? end.x + 10 : end.x - 10, y: end.y };
    return series.dataLabel?.connectorStyle?.type === 'Line'
        ? `M ${start.x} ${start.y} L ${end.x} ${end.y}`
        : `M ${start.x} ${start.y} Q ${middle.x} ${middle.y} ${end.x} ${end.y}`;
}

/**
 * Resolves the configured total angle for a series from its start and end angles.
 *
 * @param {SeriesProperties} series - The series whose total angle is computed.
 * @returns {number} The total angle in degrees.
 * @private
 */
export function resolveTotalAngle(series: SeriesProperties): number {
    const start: number = series.startAngle as number;
    const end: number = isNaN(series.endAngle as number) ? start : series.endAngle as number;
    const total: number = (end - start) % 360;
    return total <= 0 ? 360 + total : total;
}

/**
 * Builds a transient PieBase for the resolved geometry of a series.
 *
 * @param {ResolvedPieSeriesGeometry} geometry - The resolved geometry for the series.
 * @returns {PieBase} The transient PieBase used during multi-series rendering.
 * @private
 */
export function createResolvedPieBase(geometry: ResolvedPieSeriesGeometry): PieBase {
    return {
        startAngle: geometry.startAngle, originalStartAngle: geometry.startAngle,
        totalAngle: geometry.totalAngle - 0.001, innerRadius: geometry.innerRadius,
        pieBaseCenter: geometry.center, pieBaseRadius: geometry.outerRadius,
        pieBaseLabelRadius: geometry.labelRadius, isRadiusMapped: false,
        seriesRadius: geometry.outerRadius, size: geometry.outerRadius * 2,
        pieCenter: geometry.center, pieRadius: geometry.outerRadius,
        pieLabelRadius: geometry.labelRadius, radius: geometry.outerRadius,
        labelRadius: geometry.labelRadius, center: geometry.center
    };
}

/**
 * Computes the explode transform string for a single point in the multi-series path.
 *
 * @param {Points} point - The point being checked.
 * @param {SeriesProperties} series - The owning series.
 * @param {ResolvedPieSeriesGeometry} geometry - The resolved geometry for the series.
 * @param {boolean} isInnermostSeries - Whether this point belongs to the innermost ring.
 * @param {boolean} scaleForFit - Whether to scale the innermost ring to fit the chart.
 * @returns {string} The CSS transform string for the point.
 * @private
 */
export function resolvePointTransform(
    point: Points,
    series: SeriesProperties,
    geometry: ResolvedPieSeriesGeometry,
    isInnermostSeries: boolean = false,
    scaleForFit: boolean = true
): string {
    if (!series.explode || !(series.explodeAll || point.isExplode)) { return 'translate(0, 0)'; }
    if (isInnermostSeries) {
        if (!scaleForFit) { return 'translate(0, 0)'; }
        const scale: number = 0.9;
        const offsetX: number = geometry.center.x * (1 - scale);
        const offsetY: number = geometry.center.y * (1 - scale);
        return `translate(${offsetX}, ${offsetY}) scale(${scale})`;
    }
    const offset: PieChartLocationProps = degreeToLocation(
        point.originalMidAngle,
        geometry.explodeDistance,
        { x: 0, y: 0 }
    );
    return `translate(${offset.x}, ${offset.y})`;
}
