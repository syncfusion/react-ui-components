import { PieChartLocationProps } from '../../base/interfaces';
import { Chart, SeriesProperties } from '../../base/internal-interfaces';
import { stringToNumber } from '../../utils/helper';

/**
 * Computes the largest plot radius available for the first ring. The value
 * is derived from `chart.clipRect`'s smaller dimension so that the outermost
 * ring fits within the chart area even when title, subtitle, or legend
 * bounds neighbor the plot.
 *
 * @param {Chart} chart - The chart instance.
 * @returns {number} The available plot radius in pixels.
 * @private
 */
export function getPlotRadius(chart: Chart): number {
    const clip: { x: number; y: number; width: number; height: number } = chart.clipRect;
    return Math.max(0, (Math.min(clip.width, clip.height) || 0) / 2);
}

/**
 * Resolves ring geometry for every visible series. Resolved values are
 * stored on `series.resolvedGeometry` and mirror the existing single-series
 * values that `chart.pieSeries` previously provided. The shared
 * `chart.pieSeries` field remains the source of truth for the first series
 * for backward compatibility — multi-ring consumers must read from
 * `series.resolvedGeometry` instead.
 *
 * Geometry is computed in series-major (outermost-first) order so that the
 * outer radius of an inner ring can be clamped to the previous ring's
 * inner radius when overlap is configured.
 *
 * @param {Chart} chart - The chart instance.
 * @returns {void}
 * @private
 */
export function resolveRingGeometry(chart: Chart): void {
    if (!chart || !chart.visibleSeries || chart.visibleSeries.length === 0) { return; }
    const plotRadius: number = getPlotRadius(chart);
    // Reuse the chart-wide pieSeries center so single-series layouts
    // continue to use the same value ChartSeriesRenderer.initProperties
    // assigned. When the chart-wide center is not yet available (for
    // example, before chart.pieSeries has been initialized), fall back
    // to the geometric center of the clip rectangle.
    const sharedCenter: PieChartLocationProps =
        chart.pieSeries && chart.pieSeries.pieBaseCenter
            ? { x: chart.pieSeries.pieBaseCenter.x, y: chart.pieSeries.pieBaseCenter.y }
            : {
                x: chart.clipRect.x + chart.clipRect.width / 2,
                y: chart.clipRect.y + chart.clipRect.height / 2
            };

    let previousInner: number = plotRadius;
    for (let i: number = 0; i < chart.visibleSeries.length; i++) {
        const series: SeriesProperties = chart.visibleSeries[i as number];
        if (!series) { continue; }
        const outer: number = clampRadius(
            stringToNumber(series.radius, plotRadius),
            plotRadius
        );
        const inner: number = clampRadius(
            stringToNumber(series.innerRadius, outer),
            outer
        );
        let safeOuter: number = outer;
        if (i > 0 && outer >= previousInner) {
            safeOuter = Math.max(0, previousInner - 1);
        }
        const labelRadius: number = inner + (safeOuter - inner) / 2;
        const startAngle: number = typeof series.startAngle === 'number' ? series.startAngle : 0;
        const totalAngle: number =
            typeof chart.pieSeries?.totalAngle === 'number'
                ? chart.pieSeries.totalAngle
                : 360;
        const explodeDistance: number =
            stringToNumber(series.explodeOffset, plotRadius) || 0;
        series.resolvedGeometry = {
            center: sharedCenter,
            outerRadius: safeOuter,
            innerRadius: inner,
            labelRadius: labelRadius,
            startAngle: startAngle,
            totalAngle: totalAngle,
            explodeDistance: explodeDistance,
            ringIndex: i
        };
        previousInner = inner;
    }
}

/**
 * Clamps a radius into `[0, max]`. Negative or non-finite values are
 * normalized to zero.
 *
 * @param {number} value - The candidate radius.
 * @param {number} max - The largest allowed value.
 * @returns {number} The clamped radius.
 * @private
 */
function clampRadius(value: number, max: number): number {
    if (!Number.isFinite(value) || value < 0) { return 0; }
    if (max > 0 && value > max) { return max; }
    return value;
}
