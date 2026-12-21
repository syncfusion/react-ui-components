import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useLayout, useChartIdGetter } from '../../layout/LayoutContext';
import { ChartMultiLevelLabelCategoryProps, ChartSeriesProps, Column, Row } from '../../base/interfaces';
import { drawXAxisLabels, drawYAxisLabels, drawAxisTitle, drawBottomLines, drawMajorGridLines, drawXAxisMinorGridLines, drawXAxisMinorTicks, drawXAxisTickLines, drawYAxisMinorGridLines, drawYAxisMinorTicks, drawYAxisTickLines, measureAxis, renderAxis, drawAxisLine } from './CartesianLayoutRender';
import { measurePolarRadarAxis, renderPolarVerticalAxisGroup, renderPolarHorizontalAxisGroup } from './PolarRadarLayoutRender';
import { DateFormatOptions, extend, getDateFormat, getDateParser } from '@syncfusion/react-base';
import { calculateStackValues, pushCategoryData } from '../SeriesRenderer/ProcessData';
import { useAxisRenderVersion, useClipRectSetter, useRegisterAxesRender, useRegisterAxieOutsideRender } from '../../hooks/useClipRect';
import { AxisModel, Chart, ChartMultiLevelLabelsProps, ColumnProps, LazyLoadRange, LazyLoadScrollbarState, Rect,
    RowProps, SeriesProperties, VisibleRangeProps } from '../../chart-area/chart-interfaces';
import { isSecondaryAxis } from '../LegendRenderer/CommonLegend';
import { defaultChartConfigs } from '../../base/default-properties';
import { normalizeScrollbarPosition } from '../Zooming/scrollbarUtils';
import { drawXAxisMultiLevelLabels, drawYAxisMultiLevelLabels } from './ChartMultiLevelLabelRender';

/**
 * Represents the properties required to configure chart axes.
 *
 * @private
 */
export type ChartAxesProps = {
    /**
     * An array of axis models that define the configuration for each axis in the chart.
     */
    axes: AxisModel[];
};

// cubic easing function for smooth animation
const ease: (t: number) => number = (t: number) => 1 - Math.pow(1 - t, 3);
/**
 * Converts a configured DateTime scrollbar value to a timestamp.
 *
 * @param {Date | string | number | null | undefined} value - Configured range value.
 * @returns {number | null} The timestamp, or null when the value is invalid.
 * @private
 */
function getLazyLoadDateValue(value: Date | string | number | null | undefined): number | null {
    if (value === null || value === undefined) { return null; }
    const timestamp: number = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
}
/**
 * Creates an internal lazy-loading range.
 *
 * @param {number} minimum - Minimum range value.
 * @param {number} maximum - Maximum range value.
 * @returns {LazyLoadRange} The normalized range.
 * @private
 */
function createLazyLoadRange(minimum: number, maximum: number): LazyLoadRange {
    return { minimum, maximum, delta: maximum - minimum };
}
/**
 * Detects lazy-loading configuration before axis measurement.
 *
 * @param {AxisModel} axis - Axis to evaluate.
 * @returns {void}
 * @private
 */
function prepareLazyLoadAxis(axis: AxisModel): void {
    const pointsLength: number | null | undefined = axis.scrollbarSettings?.pointsLength;
    const dateMinimum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.minimum);
    const dateMaximum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.maximum);
    const hasDateTimeRange: boolean = axis.valueType === 'DateTime' && dateMinimum !== null &&
        dateMaximum !== null && dateMaximum > dateMinimum;
    const hasPointsLength: boolean = (axis.valueType === 'Double' || axis.valueType === 'Logarithmic') &&
        typeof pointsLength === 'number' && Number.isFinite(pointsLength) && pointsLength > 0;
    axis.isLazyLoad = axis.scrollbarSettings?.enable === true && (hasDateTimeRange || hasPointsLength);
    if (!axis.isLazyLoad) {
        axis.lazyLoadScrollbarState = undefined;
    }
}
/**
 * Creates a stable identity for an axis lazy-loading configuration.
 *
 * @param {AxisModel} axis - Axis with lazy-loading settings.
 * @returns {string | null} The configuration identity, or null when invalid.
 * @private
 */
function getLazyLoadConfigurationKey(axis: AxisModel): string | null {
    const axisName: string = axis.name as string;
    const pointsLength: number | null | undefined = axis.scrollbarSettings?.pointsLength;
    if ((axis.valueType === 'Double' || axis.valueType === 'Logarithmic') &&
        typeof pointsLength === 'number' && Number.isFinite(pointsLength) && pointsLength > 0) {
        return `${axisName}|${axis.valueType}|points|${pointsLength}`;
    }
    const minimum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.minimum);
    const maximum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.maximum);
    if (axis.valueType === 'DateTime' && minimum !== null && maximum !== null && maximum > minimum) {
        return `${axisName}|DateTime|range|${minimum}|${maximum}`;
    }
    return null;
}

/**
 * Restores cached lazy-loading state before axis measurement.
 *
 * @param {AxisModel} axis - Axis whose cached state should be restored.
 * @param {Map<string, LazyLoadScrollbarState>} stateCache - Cache for lazy-loading scrollbar states.
 * @returns {void}
 * @private
 */
function restoreCachedLazyLoadState(
    axis: AxisModel,
    stateCache: Map<string, LazyLoadScrollbarState>
): void {
    if (!axis.isLazyLoad) { return; }
    const configurationKey: string | null = getLazyLoadConfigurationKey(axis);
    if (!configurationKey) { return; }
    const cachedState: LazyLoadScrollbarState | undefined = stateCache.get(configurationKey);
    if (cachedState) {
        axis.lazyLoadScrollbarState = cachedState;
    }
}

/**
 * Initializes lazy-loading metadata from the measured loaded-data range.
 *
 * @param {AxisModel} axis - Measured lazy-loading axis.
 * @param {Map<string, LazyLoadScrollbarState>} stateCache - Cache for lazy-loading scrollbar states.
 * @returns {void}
 * @private
 */
function initializeLazyLoadState(
    axis: AxisModel,
    stateCache: Map<string, LazyLoadScrollbarState>
): void {
    if (!axis.isLazyLoad) { return; }
    const configurationKey: string | null = getLazyLoadConfigurationKey(axis);
    if (!configurationKey) { return; }
    const axisName: string = axis.name as string;
    const pointsLength: number | null | undefined = axis.scrollbarSettings?.pointsLength as number;
    const dateMinimum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.minimum);
    const dateMaximum: number | null = getLazyLoadDateValue(axis.scrollbarSettings?.range?.maximum);
    // Drop any cached state for this axis that no longer matches the current
    // configuration (e.g. pointsLength changed from 1000 to 500). Without this,
    // the orphaned entry would stay in the cache forever and could be revived if
    // the user toggles back to the previous config.
    const prefix: string = `${axisName}|`;
    for (const cachedKey of Array.from(stateCache.keys())) {
        if (cachedKey.startsWith(prefix) && cachedKey !== configurationKey) {
            stateCache.delete(cachedKey);
        }
    }
    const cachedState: LazyLoadScrollbarState | undefined = stateCache.get(configurationKey);
    const existingState: LazyLoadScrollbarState | undefined = cachedState ?? axis.lazyLoadScrollbarState;
    if (cachedState) {
        axis.lazyLoadScrollbarState = cachedState;
        return;
    }

    const isPointsLengthMode: boolean = typeof pointsLength === 'number';
    let totalRange: LazyLoadRange;
    if (axis.valueType === 'DateTime' && dateMinimum !== null && dateMaximum !== null) {
        totalRange = createLazyLoadRange(dateMinimum, dateMaximum);
    } else if (isPointsLengthMode) {
        totalRange = createLazyLoadRange(0, pointsLength - 1);
    } else {
        return;
    }
    const sameTotalRange: boolean = existingState?.totalRange.minimum === totalRange.minimum &&
        existingState.totalRange.maximum === totalRange.maximum;
    if (sameTotalRange && existingState) { return; }
    const loadedRange: LazyLoadRange = createLazyLoadRange(axis.visibleRange.minimum, axis.visibleRange.maximum);
    const currentMinimum: number = Math.max(totalRange.minimum, loadedRange.minimum);
    const currentMaximum: number = Math.min(totalRange.maximum, loadedRange.maximum);
    const currentRange: LazyLoadRange = createLazyLoadRange(
        currentMinimum,
        Math.max(currentMinimum, currentMaximum)
    );
    const loadedPointCount: number = Math.max(0, axis.maxPointLength ?? 0);
    const zoomFactor: number = isPointsLengthMode
        ? Math.min(1, loadedPointCount / pointsLength)
        : totalRange.delta > 0 ? Math.min(1, currentRange.delta / totalRange.delta) : 1;
    const zoomPosition: number = isPointsLengthMode ? 0 : totalRange.delta > 0 ? Math.min(
        1 - zoomFactor,
        Math.max(0, (currentRange.minimum - totalRange.minimum) / totalRange.delta)
    ) : 0;
    const lazyState: LazyLoadScrollbarState = {
        totalRange,
        previousRange: { ...currentRange },
        currentRange,
        zoomFactor,
        zoomPosition
    };
    axis.lazyLoadScrollbarState = lazyState;
    stateCache.set(configurationKey, lazyState);
}

/**
 * A React functional component responsible for rendering chart axes.
 *
 * @param {AxisModel[]} axes - An array of AxisModel objects representing the chart's axes.
 * @returns {Element} The rendered axis elements.
 */
export const AxisRenderer: React.FC<ChartAxesProps> = ({ axes }: { axes: AxisModel[] }) => {
    const { layoutRef, phase, setLayoutValue, reportMeasured } = useLayout();
    const chart: Chart = layoutRef.current.chart as Chart;
    const getChartId: () => string | undefined = useChartIdGetter();
    const setClipRect: ((clipRect: Rect) => void) | null = useClipRectSetter(getChartId());
    const [axisVisibleRanges, setAxisVisibleRanges] = useState(() => {
        const initial: { [key: string]: VisibleRangeProps } = {};
        chart?.axisCollection?.forEach((axis: AxisModel) => {
            initial[axis.name as string] = axis.visibleRange;
        });
        return initial;
    });
    const axisAnimationRunIdRef: React.RefObject<number> = React.useRef(0);
    // Stops a running axis range animation when the chart is removed: each animation step updates the state of
    // this component, and a state update for an unmounted component stays queued in React.
    useLayoutEffect(() => {
        return () => {
            axisAnimationRunIdRef.current++;
        };
    }, []);
    const lazyLoadStateRef: React.RefObject<Map<string, LazyLoadScrollbarState>> = React.useRef<Map<string
    , LazyLoadScrollbarState>>(new Map());

    const axisInfo: { version: number; id: string } = useAxisRenderVersion(getChartId);
    // Animate from old axis range to new axis range;
    const animateYAxis: (axes: AxisModel[]) => void = useCallback((axes: AxisModel[]) => {
        const currentRunId: number = ++axisAnimationRunIdRef.current;
        let duration: number = !chart.delayRedraw ? 300 : 1000;
        if (chart.isScrollbarThumbDrag) {
            duration = 0;
            const visibleRangeCollection: { [key: string]: VisibleRangeProps } = {};
            for (let i: number = 0; i < axes.length; i++) {
                const axis: AxisModel = axes[i as number];
                // Snap directly to computed range (no easing timeline)
                visibleRangeCollection[axis.name as string] = axis.visibleRange;
            }
            setAxisVisibleRanges(visibleRangeCollection);
            return;
        }
        const start: number = performance.now();
        const step: (now: number) => void = (now: number) => {
            if (currentRunId !== axisAnimationRunIdRef.current) { return; }
            const elapsed: number = now - start;
            const progress: number = Math.min(1, elapsed / duration);
            const eased: number = ease(progress);
            const visibleRangeCollection: { [key: string]: VisibleRangeProps; } = {};
            for (let i: number = 0; i < axes.length; i++) {
                const axis: AxisModel = axes[i as number];
                const newAxisRange: VisibleRangeProps = axis.visibleRange;
                const oldAxisRange: VisibleRangeProps = extend({}, axisVisibleRanges[axis.name as string]) as VisibleRangeProps;
                const xAxis: VisibleRangeProps = {
                    ...oldAxisRange, minimum: oldAxisRange.minimum + (newAxisRange.minimum - oldAxisRange.minimum) * eased,
                    maximum: oldAxisRange.maximum + (newAxisRange.maximum - oldAxisRange.maximum) * eased,
                    interval: oldAxisRange.interval + (newAxisRange.interval - oldAxisRange.interval) * eased
                };
                visibleRangeCollection[axis.name as string] = xAxis;
            }
            setAxisVisibleRanges(visibleRangeCollection);
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        };
        if (chart.isGestureZooming) {
            const progress: number = 1;
            const eased: number = ease(progress);
            const visibleRangeCollection: { [key: string]: VisibleRangeProps; } = {};
            for (let i: number = 0; i < axes.length; i++) {
                const axis: AxisModel = axes[i as number];
                const newAxisRange: VisibleRangeProps = axis.visibleRange;
                const oldAxisRange: VisibleRangeProps = extend({}, axisVisibleRanges[axis.name as string]) as VisibleRangeProps;
                const xAxis: VisibleRangeProps = {
                    ...oldAxisRange, minimum: oldAxisRange.minimum + (newAxisRange.minimum - oldAxisRange.minimum) * eased,
                    maximum: oldAxisRange.maximum + (newAxisRange.maximum - oldAxisRange.maximum) * eased,
                    interval: oldAxisRange.interval + (newAxisRange.interval - oldAxisRange.interval) * eased
                };
                visibleRangeCollection[axis.name as string] = xAxis;
            }
            setAxisVisibleRanges(visibleRangeCollection);
        }
        else {
            requestAnimationFrame(step);
        }

    }, [axisVisibleRanges, chart, axisAnimationRunIdRef, setAxisVisibleRanges, ease]);

    // Measuring phase: compute layout but render nothing.
    useLayoutEffect(() => {
        if (phase === 'measuring') {
            const chart: Chart = layoutRef.current.chart as Chart;
            chart.axisCollection.forEach(prepareLazyLoadAxis);
            chart.axisCollection.forEach((axis: AxisModel) =>
                restoreCachedLazyLoadState(axis, lazyLoadStateRef.current)
            );
            measure(chart, chart.axisCollection);
            calculateStackValues(chart);
            if (chart.chartAreaType === 'PolarRadar') {
                measurePolarRadarAxis(chart.clipRect, chart);
            } else {
                measureAxis(chart.clipRect, chart);
            }
            chart.clipRect = chart.chartAxislayout.seriesClipRect;
            chart.axisCollection.forEach((axis: AxisModel) =>
                initializeLazyLoadState(axis, lazyLoadStateRef.current)
            );
            renderAxis(chart);
            setLayoutValue('ChartAxis', {});
            reportMeasured('ChartAxis');
            setAxisVisibleRanges(() => {
                const initial: { [key: string]: VisibleRangeProps } = {};
                chart?.axisCollection?.forEach((axis: AxisModel) => {
                    initial[axis.name as string] = axis.visibleRange;
                });
                return initial;
            });
        }
    }, [phase, layoutRef, setLayoutValue, reportMeasured]);


    const memoizedSetClipRect: (rect: Rect) => void = useCallback((rect: Rect) => {
        if (setClipRect) {
            setClipRect(rect);
        }
    }, [setClipRect]);

    const axisReRender: (isLegendClicked?: boolean) => void = (isLegendClicked?: boolean) => {
        const chart: Chart = layoutRef.current.chart as Chart;
        if (!chart) {
            return;
        }
        chart.axisCollection = !chart.delayRedraw || isLegendClicked ? chart.axisCollection : calculateVisibleAxis(
            chart.requireInvertedAxis,
            axes,
            chart.visibleSeries
        );
        for (const runtimeAxis of chart.axisCollection) {
            const propAxis: AxisModel | undefined = axes.find((a: AxisModel) => a.name === runtimeAxis.name);
            if (!propAxis) { continue; }
            // Sync controlled zoom state from props so updates after a pan are honored
            // (internal pan/zoom/scrollbar path passes isLegendClicked=true and is skipped)
            if (!isLegendClicked) {
                runtimeAxis.zoomFactor = propAxis.zoomFactor ?? runtimeAxis.zoomFactor;
                runtimeAxis.zoomPosition = propAxis.zoomPosition ?? runtimeAxis.zoomPosition;
            }
            if (!propAxis.scrollbarSettings) { continue; }
            runtimeAxis.scrollbarSettings = {
                ...(runtimeAxis.scrollbarSettings ?? {}),
                ...(propAxis.scrollbarSettings ?? {})
            };
            prepareLazyLoadAxis(runtimeAxis);
            restoreCachedLazyLoadState(runtimeAxis, lazyLoadStateRef.current);
            const isZoomScrollbar: boolean = chart.zoomSettings?.enableScrollbar === true &&
                ((runtimeAxis.zoomFactor as number) < 1 || (runtimeAxis.zoomPosition as number) > 0);
            const scrollbarEnabled: boolean = runtimeAxis.scrollbarSettings?.enable !== false &&
                (runtimeAxis.isLazyLoad === true || isZoomScrollbar);
            runtimeAxis.scrollbarThickness = scrollbarEnabled ? (runtimeAxis.scrollbarSettings?.thickness ??
                runtimeAxis.scrollbarThickness) : 0;
        }
        (layoutRef.current.chart as Chart).visibleSeries?.map((series: SeriesProperties) => {
            refreshAxisLabel(series);
        });
        const chartRows: RowProps[] = chart.rows.map((r: Row) => {
            const newRow: RowProps = extend({}, r) as RowProps;
            newRow.axes = [];
            return newRow;
        });

        const chartColumns: ColumnProps[] = chart.columns.map((c: Column) => {
            const newColumn: ColumnProps = extend({}, c) as ColumnProps;
            newColumn.axes = [];
            return newColumn;
        });
        chart.rows = chartRows; chart.columns = chartColumns;
        measure(chart, chart.axisCollection);
        calculateStackValues(chart);
        if (chart.chartAreaType === 'PolarRadar') {
            measurePolarRadarAxis(chart.chartAreaRect, chart);
        } else {
            measureAxis(chart.chartAreaRect, chart);
        }
        chart.clipRect = chart.chartAxislayout.seriesClipRect;
        chart.axisCollection.forEach((axis: AxisModel) =>
            initializeLazyLoadState(axis, lazyLoadStateRef.current)
        );
        renderAxis(chart);
        animateYAxis(chart.axisCollection);
        if (setClipRect) {
            memoizedSetClipRect({
                x: chart.clipRect.x, y: chart.clipRect.y,
                width: chart.clipRect.width, height: chart.clipRect.height
            });
        }
    };
    if (chart) {
        chart.axisRender = axisReRender;
    }
    // Rendering phase: recalc axes and trigger animation on prop changes
    useEffect(() => {
        if (phase !== 'measuring') {
            axisReRender();
            const triggerSeriesRender: (chartId?: string) => void = useRegisterAxesRender();
            triggerSeriesRender(chart?.element?.id);
        }
    }, [
        ...axes.flatMap((axis: AxisModel) => [
            axis.minimum,
            axis.maximum,
            axis.interval,
            axis.titleStyle?.fontSize,
            axis.labelStyle?.fontSize,
            axis.valueType,
            axis.majorTickLines.height,
            axis.titleStyle.text,
            axis.plotOffset,
            axis.rangePadding,
            axis.intervalType,
            axis.labelStyle?.intersectAction,
            axis.labelStyle?.padding,
            axis.titleStyle?.padding,
            axis.titleStyle?.text,
            axis.labelStyle.position,
            axis.labelStyle.rotationAngle,
            axis.labelStyle.maxLabelWidth,
            axis.majorTickLines.height,
            axis.minorTickLines.height,
            axis.lineStyle?.width,
            axis.zoomFactor,
            axis.zoomPosition,
            axis.inverted,
            axis.opposedPosition,
            axis.labelStyle.placement,
            axis.labelStyle.align,
            axis.labelStyle.format,
            axis.labelStyle.border?.color,
            axis.labelStyle.border?.dashArray,
            axis.labelStyle.border?.width,
            axis.indexed,
            axis.crossAt?.value,
            axis.crossAt?.axis,
            axis.crossAt?.allowOverlap,
            axis.crosshairTooltip,
            axis.coefficient,
            axis.startAngle,
            axis.crosshairTooltip,
            axis.scrollbarSettings?.enable,
            axis.scrollbarSettings?.pointsLength,
            axis.scrollbarSettings?.range?.minimum,
            axis.scrollbarSettings?.range?.maximum,
            axis.scrollbarSettings?.thickness,
            axis.scrollbarSettings?.thumbColor,
            axis.scrollbarSettings?.thumbRadius,
            axis.scrollbarSettings?.trackColor,
            axis.scrollbarSettings?.trackRadius,
            axis.scrollbarSettings?.position,
            axis.scrollbarSettings?.enableZoom,
            axis.scrollbarSettings?.resizeCircle?.arrowColor,
            axis.scrollbarSettings?.resizeCircle?.borderColor,
            axis.scrollbarSettings?.resizeCircle?.borderWidth,
            axis.scrollbarSettings?.resizeCircle?.circleColor,
            ...(axis.multiLevelLabels?.flatMap((level: ChartMultiLevelLabelsProps) => [
                level.alignment,
                level.overflow,
                level.border?.width,
                level.border?.color,
                level.border?.dashArray,
                level.textStyle?.fontSize,
                level.textStyle?.color,
                level.textStyle?.fontFamily,
                level.textStyle?.fontStyle,
                level.textStyle?.fontWeight,
                level.textStyle?.opacity,
                ...(level.categories?.flatMap((category: ChartMultiLevelLabelCategoryProps) => [
                    category.text,
                    category.start,
                    category.end,
                    category.maximumTextWidth
                ]) ?? [])
            ]) ?? [])
        ])
    ]);

    useEffect(() => {
        if (phase !== 'measuring' && axisInfo.id === (layoutRef.current.chart as Chart)?.element.id) {
            axisReRender(true);
        }
    }, [
        axisInfo.version
    ]);

    useEffect(() => {
        if (phase !== 'measuring') {
            axisReRender();
        }
    }, [
        ...axes.flatMap((axis: AxisModel) => [
            axis.labelStyle.edgeLabelPlacement
        ])
    ]);

    // Don't render while measuring
    if (phase === 'measuring') {
        return null;
    }

    /**
     * Calculates the pixel Y-coordinate on the chart for a given data value,
     * based on the axis visible range and chart area.
     *
     * @param {number} value - The numeric data value to convert.
     * @param {Rect} rect - The rectangle representing the chart's drawing area.
     * @param {AxisModel} axis - The axis model used for computing the scaling.
     * @returns {number} - The computed Y-coordinate in pixels.
     */
    const yScale: (value: number, rect: Rect, axis: AxisModel) => number = (
        value: number, rect: Rect, axis: AxisModel) => {
        const visibleRange: VisibleRangeProps = axisVisibleRanges[axis.name as string];  // yAxisRange;
        const range: number = ((value - visibleRange.minimum) / (visibleRange.maximum - visibleRange.minimum));
        return (
            axis.isAxisInverse ? (rect.y + range * rect.height) : (rect.y + rect.height - range * rect.height)
        );
    };

    /**
     * Calculates the scaled x-coordinate position of a given value based on the axis's visible range
     * and the provided rendering rectangle. This function respects axis inversion settings.
     *
     * @param {number} value - The data value to be converted to a scaled x-coordinate.
     * @param {Rect} rect - The bounding rectangle within which the axis is rendered.
     * @param {AxisModel} axis - The X axis model containing configuration and inversion settings.
     * @returns {number} - The pixel position (x-coordinate) corresponding to the input value within the given rectangle.
     */
    const xScale: (value: number, rect: Rect, axis: AxisModel) => number = (
        value: number, rect: Rect, axis: AxisModel) => {
        const visibleRange: VisibleRangeProps = axisVisibleRanges[axis.name as string];
        const range: number = ((value - visibleRange.minimum) / (visibleRange.maximum - visibleRange.minimum));
        return (
            axis.isAxisInverse ? (rect.x + rect.width - range * rect.width) : (rect.x + range * rect.width)
        );
    };
    const secondaryAxes: AxisModel[] = axes.slice(2);
    return (
        <g id={chart.element.id + '_AxisInsideCollection'}>
            {chart.axisCollection.map((axis: AxisModel, idx: number) => {
                let currentAxis: AxisModel = axis;
                if (axis.name === 'primaryXAxis') {
                    currentAxis = axes[0];
                } else if (axis.name === 'primaryYAxis') {
                    currentAxis = axes[1];
                } else {
                    const secondaryAxis: AxisModel[] = secondaryAxes;
                    const foundAxis: AxisModel | undefined = secondaryAxis.find(
                        (secondaryAxis: AxisModel) => secondaryAxis.name === axis.name
                    );
                    if (foundAxis) {
                        currentAxis = foundAxis;
                    }
                }
                if (axis.labelStyle.position === 'Inside' || axis.tickPosition === 'Inside') {
                    const triggerSeriesRender: (chartId?: string) => void = useRegisterAxieOutsideRender();
                    triggerSeriesRender(chart.element.id);
                }
                return (
                    <g
                        id={chart.element.id + '_AxisGroup_' + idx + '_Inside'}
                        key={idx}
                    >

                        {axis.visible && axis.internalVisibility && axis.orientation === 'Vertical' && (
                            <>{
                                chart.chartAreaType === 'PolarRadar'
                                    ? renderPolarVerticalAxisGroup(axis, idx, chart)
                                    : <>
                                        <defs>
                                            <clipPath id={`${chart.element.id}_Axis_${idx}_Clip`}>
                                                <rect x={0}
                                                    y={chart.chartAreaRect.y - (currentAxis.majorGridLines.width as number)}
                                                    width={chart.chartAreaRect.width + chart.chartAreaRect.x}
                                                    height={chart.chartAreaRect.height + (currentAxis.majorGridLines.width as number)} />
                                            </clipPath>
                                        </defs>
                                        {drawMajorGridLines(idx, axis, chart, currentAxis, yScale)}
                                        {drawYAxisTickLines(axis, idx, yScale, chart, currentAxis)}
                                        {drawYAxisMinorGridLines(axis, idx, chart, yScale, currentAxis)}
                                        {drawYAxisMinorTicks(axis, idx, yScale, chart, currentAxis)}
                                        {drawYAxisLabels(axis, idx, axis.crossAt?.allowOverlap ? axis.updatedRect : axis.rect,
                                                         chart, yScale)}
                                        {axis.labelStyle.position !== 'Inside' && (axis.multiLevelLabels?.length ?? 0) > 0 &&
                                            drawYAxisMultiLevelLabels(
                                                axis.multiLevelLabels ?? [],
                                                axis,
                                                axis.updatedRect,
                                                idx,
                                                chart.element.id,
                                                chart
                                            )
                                        }
                                        {drawAxisTitle(axis, chart, idx, currentAxis)}
                                        {drawAxisLine(axis, currentAxis, chart)}
                                    </>
                            }
                            </>
                        )}

                        {axis.visible && axis.internalVisibility && axis.orientation === 'Horizontal' && (
                            <>
                                {chart.chartAreaType === 'PolarRadar'
                                    ? renderPolarHorizontalAxisGroup(axis, idx, chart)
                                    : <>
                                        <defs>
                                            <clipPath id={`${chart.element.id}_Axis_${idx}_Clip`}>
                                                <rect x={chart.clipRect.x - (currentAxis.majorGridLines.width as number)}
                                                    y={chart.chartAreaRect.y}
                                                    width={chart.chartAreaRect.width} height={chart.chartAreaRect.height} />
                                            </clipPath>
                                        </defs>
                                        {drawMajorGridLines(idx, axis, chart, currentAxis, xScale)}
                                        {drawXAxisTickLines(axis, idx, xScale, chart, currentAxis)}
                                        {drawXAxisMinorGridLines(axis, idx, chart, xScale, currentAxis)}
                                        {drawXAxisMinorTicks(axis, idx, xScale, chart, currentAxis)}
                                        {drawXAxisLabels(axis, idx, axis.crossAt?.allowOverlap ? axis.updatedRect : axis.rect,
                                                         chart, xScale)}
                                        {axis.labelStyle.position !== 'Inside' && (axis.multiLevelLabels?.length ?? 0) > 0 &&
                                            drawXAxisMultiLevelLabels(
                                                axis.multiLevelLabels ?? [],
                                                axis,
                                                axis.updatedRect,
                                                idx,
                                                chart.element.id,
                                                chart
                                            )
                                        }
                                        {drawAxisTitle(axis, chart, idx, currentAxis)}
                                        {drawAxisLine(axis, currentAxis, chart)}
                                    </>
                                }
                            </>
                        )}
                    </g>
                );
            })}
            {drawBottomLines(chart)}
        </g>
    );
};


/**
 * Custom hook that calculates and returns the visible axes based on the chart's orientation
 * and the series that are currently visible.
 *
 * @param {boolean} requireInvertedAxis - Indicates whether the chart orientation is inverted (e.g., horizontal chart).
 * @param {AxisModel[]} axisCollection - The full collection of axis models defined in the chart.
 * @param {SeriesProperties[]} visibleSeries - The list of series that are currently visible in the chart.
 * @param {AxisModel[]} paretoAxes - Axes used for rendering the Pareto line.
 * @returns {AxisModel[]} An array of axis models that are determined to be visible based on the current chart state.
 * @private
 */
export function calculateVisibleAxis(
    requireInvertedAxis: boolean, axisCollection: AxisModel[],
    visibleSeries: SeriesProperties[], paretoAxes: AxisModel[] = []): AxisModel[] {
    const axisCollections: AxisModel[] = [];
    let calculatedAxes: AxisModel[] = [];
    axisCollection.map((axis: AxisModel) => {
        calculatedAxes.push(extend({}, axis) as AxisModel);
    });
    if (visibleSeries.some((seriesItem: SeriesProperties) =>
        seriesItem.type === 'Pareto' || seriesItem.category === 'Pareto' || !!seriesItem.paretoOptions
    )) {
        calculatedAxes = calculatedAxes.concat(paretoAxes);
    }
    calculatedAxes.forEach((axis: AxisModel) => {
        axis.series = [];
        axis.labels = [];
        axis.indexLabels = {};
        axis.axisMajorGridLineOptions = [];
        axis.axisMajorTickLineOptions = [];
        axis.axisMinorGridLineOptions = [];
        axis.axisMinorTickLineOptions = [];
        axis.axislabelOptions = [];
        axis.axisTitleOptions = [];
        axis.internalVisibility = true;
        axis.actualRange = { minimum: 0, maximum: 0, interval: 0, delta: 0 };
        axis.doubleRange = { start: 0, end: 0, delta: 0, median: 0 };
        axis.intervalDivs = [10, 5, 2, 1];
        axis.visibleRange = { minimum: 0, maximum: 0, interval: 0, delta: 0 };
        axis.visibleLabels = [];
        axis.startLabel = '';
        axis.endLabel = '';
        axis.maxLabelSize = { height: 0, width: 0 };
        axis.rect = { x: 0, y: 0, width: 0, height: 0 };
        axis.updatedRect = { x: 0, y: 0, width: 0, height: 0 };
        axis.axisLineOptions = {
            id: '',
            d: '',
            stroke: '',
            strokeWidth: 0,
            dashArray: '',
            fill: ''
        };
        axis.series = [];
        axis.paddingInterval = 0;
        axis.maxPointLength = 0;
        axis.isStack100 = false;
        axis.titleCollection = [];
        axis.titleSize = { height: 0, width: 0 };
        for (const series of visibleSeries) {
            initAxis(requireInvertedAxis, series, axis, true);
            if (series.category === 'Pareto' && series.type === 'Line' && series.yAxis) {
                series.yAxis.internalVisibility = series.paretoOptions?.showAxis ?? true;
            }
        }
        const hasStack100: boolean = axis.series?.some( (series: SeriesProperties) => series.visible && (series.type?.includes('100') || series.drawType?.includes('100'))) ?? false;
        const isValueAxis: boolean = axis.valueType === 'Double' || axis.valueType === 'Logarithmic';
        if (hasStack100 && isValueAxis) {
            axis.isStack100 = true;
            axis.maximum = 100;
        }
        if (axis.orientation != null) {
            axisCollections.push(axis);
        }
        const secondaryAxes: AxisModel[] = axisCollection.slice(2);
        if (isSecondaryAxis(axis, secondaryAxes)) {
            axis.internalVisibility = axis.series.some((value: ChartSeriesProps) => (value.visible));
        }
    });
    return axisCollections;
}

/**
 * Measures the dimensions and computes necessary positioning for chart axes.
 * Adjusts axis positions and calculates specific layout measurements required for rendering.
 *
 * @param {Chart} chart - The chart instance containing the configuration and elements to be measured.
 * @param {AxisModel[]} axes - An array of axis models to be measured and processed for layout.
 * @returns {void} This function performs measurements in-place and does not return a value.
 * @private
 */
export function measure(chart: Chart, axes: AxisModel[]): void {
    for (const axis of axes) {
        let actualIndex: number;
        let span: number;
        let definition: RowProps | ColumnProps;
        if (axis.orientation === 'Vertical') {
            chart.verticalAxes.push(axis);
            actualIndex = getActualRow(chart.rows, axis);
            const row: RowProps = chart.rows[actualIndex as number];
            pushAxis(row, axis);
            span = Math.min(actualIndex + (axis.span as number), chart.rows.length);
            for (let j: number = actualIndex + 1; j < span; j++) {
                definition = { ...chart.rows[j as number] };
                definition.axes = [...(definition.axes || [])];
                definition.axes[row.axes.length - 1] = { ...axis };
                chart.rows[j as number] = definition;
            }
            chart.rows[actualIndex as number] = row;
        } else {
            actualIndex = getActualColumn(chart.columns, axis);
            const column: ColumnProps = chart.columns[actualIndex as number];
            pushAxis(chart.columns[actualIndex as number], axis);
            chart.horizontalAxes.push(axis);
            span = Math.min(actualIndex + (axis.span as number), chart.columns.length);
            for (let j: number = actualIndex + 1; j < span; j++) {
                definition = { ...chart.columns[j as number] };
                definition.axes = [...(definition.axes || [])];
                definition.axes[column.axes.length - 1] = { ...axis };
                chart.columns[j as number] = definition;
            }
            chart.columns[actualIndex as number] = column;
        }
        axis.isRTLEnabled = chart.enableRtl || false;
        const isZoomScrollbar: boolean = chart.zoomSettings.enableScrollbar === true &&
            ((axis.zoomFactor as number) < 1 || (axis.zoomPosition as number) > 0);
        const scrollbarEnabled: boolean = axis.scrollbarSettings?.enable !== false &&
            (axis.isLazyLoad === true || isZoomScrollbar);
        axis.scrollbarThickness = scrollbarEnabled ?
            axis.scrollbarSettings?.thickness ?? defaultChartConfigs.ChartScrollBar.thickness : 0;
        setIsInversedAndOpposedPosition(axis);
    }
}

/**
 * Initializes the orientation of the axis for a given series, determining if it should be vertical or horizontal.
 * Sets the axis orientation based on the necessity to invert the axis and the association with the series.
 *
 * @param {boolean} requireInvertedAxis - Indicates if the axis should be set to a vertical orientation.
 * @param {SeriesProperties} series - The data series which might dictate the axis orientation.
 * @param {AxisModel} axis - The axis model to be initialized and oriented.
 * @param {boolean} isSeries - Specifies if the axis is related to the series or not.
 * @returns {void} This function modifies the axis directly and does not return a value.
 * @private
 */
function initAxis(requireInvertedAxis: boolean, series: SeriesProperties, axis: AxisModel, isSeries: boolean): void {
    if (series.xAxisName === axis.name || (series.xAxisName == null && axis.name === 'primaryXAxis')) {
        axis.orientation = requireInvertedAxis ? 'Vertical' : 'Horizontal';
        series.xAxis = axis;
        if (isSeries) { axis.series.push(series); }
    } else if (series.yAxisName === axis.name || (series.yAxisName == null && axis.name === 'primaryYAxis')) {
        axis.orientation = requireInvertedAxis ? 'Horizontal' : 'Vertical';
        series.yAxis = axis;
        if (isSeries) { axis.series.push(series); }
    }
    if (axis.scrollbarSettings?.position) {
        axis.scrollbarSettings.position = normalizeScrollbarPosition(axis);
    }
}

/**
 * Determines the actual column index for an axis within a collection of columns.
 * Validates that the column index is within the acceptable range of the supplied columns array.
 *
 * @param {ColumnProps[]} columns - The array of column definitions in which to locate the axis.
 * @param {AxisModel} axis - The axis for which to find the correct column index.
 * @returns {number} The actual column index ensuring it falls within the valid range of columns.
 * @private
 */
function getActualColumn(columns: ColumnProps[], axis: AxisModel): number {
    const position: number = axis.columnIndex as number;
    return position >= columns.length ? columns.length - 1 : Math.max(0, position);
}

/**
 * Determines the actual row index for an axis within a collection of rows.
 * Ensures the row index is within valid bounds of the provided rows array.
 *
 * @param {RowProps[]} rows - The array of row definitions in which to locate the axis.
 * @param {AxisModel} axis - The axis for which to find the correct row index.
 * @returns {number} The actual row index ensuring it falls within the valid range of rows.
 * @private
 */
function getActualRow(rows: RowProps[], axis: AxisModel): number {
    const position: number = axis.rowIndex as number;
    return position >= rows.length ? rows.length - 1 : Math.max(0, position);
}

/**
 * Adds an axis to the specified definition object, which could represent either a row or a column.
 * Finds the first empty slot in the axes array of the definition and assigns the axis to that slot.
 *
 * @param {RowProps | ColumnProps} definition - The row or column definition to which the axis will be added.
 * @param {AxisModel} axis - The axis instance to be inserted into the definition.
 * @returns {void} This function modifies the definition directly and does not return any value.
 * @private
 */
function pushAxis(definition: RowProps | ColumnProps, axis: AxisModel): void {
    for (let i: number = 0; i <= definition.axes.length; i++) {
        if (!definition.axes[i as number]) {
            definition.axes[i as number] = axis;
            break;
        }
    }
}

/**
 * Refreshes the axis labels for category axes
 *
 * @param {SeriesProperties} series - The series for which to refresh axis labels
 * @returns {void}
 * @private
 */
export function refreshAxisLabel(series: SeriesProperties): void {
    if (!series.xAxis || (series.xAxis.valueType !== 'Category' &&
        series.xAxis.valueType !== 'DateTimeCategory')) {
        return;
    }
    const isDateTimeCategory: boolean = series.xAxis.valueType === 'DateTimeCategory';
    const dateFormatOptions: DateFormatOptions = { skeleton: 'full', type: 'dateTime' };
    const dateParser: Function = getDateParser(dateFormatOptions);
    const dateFormatter: Function = getDateFormat(dateFormatOptions);
    series.xAxis.labels = [];
    series.xAxis.indexLabels = {};

    const axis: AxisModel = series.xAxis;
    for (const item of axis.series) {
        if (item.visible && item.category !== 'TrendLine' && item.category !== 'Indicator') {
            item.xMin = Infinity;
            item.xMax = -Infinity;

            if (item.points) {
                for (const point of item.points) {
                    const pointX: string = isDateTimeCategory ?
                        Date.parse(dateParser(dateFormatter(point.x))).toString() : point.x as string;
                    pushCategoryData(point, pointX, item, point.index);
                    item.xMin = Math.min(item.xMin, point.xValue as number);
                    item.xMax = Math.max(item.xMax, point.xValue as number);
                }
            }
        }
    }
    if (isDateTimeCategory && !axis.indexed) {
        const categoryLabels: string[] = [...axis.labels];
        axis.labels.sort((first: string, second: string) => Number(first) - Number(second));
        axis.indexLabels = {};
        const categoryIndexes: Map<string, number> = new Map<string, number>();
        axis.labels.forEach((label: string, index: number) => {
            categoryIndexes.set(label, index);
            Object.defineProperty(axis.indexLabels, label, {
                configurable: true,
                enumerable: true,
                value: index,
                writable: true
            });
        });
        for (const item of axis.series) {
            if (item.visible && item.category !== 'TrendLine' && item.category !== 'Indicator') {
                for (const point of item.points ?? []) {
                    const categoryLabel: string = categoryLabels[point.xValue as number];
                    const categoryIndex: number | undefined = categoryIndexes.get(categoryLabel);
                    if (categoryIndex !== undefined) {
                        point.xValue = categoryIndex;
                    }
                }
            }
        }
    }
}

/**
 * Configures the axis position properties such as inverseness and whether it is in an opposed position.
 * Determines the orientation to set properties that influence how the axis is displayed.
 *
 * @param {AxisModel} axis - The axis model to configure inverseness and opposed position properties.
 * @param {boolean} isPolar - Indicates whether the axis is polar or not.
 * @returns {void} This function modifies axis properties directly and does not return any value.
 * @private
 */
function setIsInversedAndOpposedPosition(axis: AxisModel, isPolar: boolean = false): void {
    const isVertical: boolean = axis.orientation === 'Vertical';
    const isHorizontal: boolean = axis.orientation === 'Horizontal';

    // Determine if the axis should be opposed
    axis.isAxisOpposedPosition = (axis.opposedPosition || false) || ((axis.isRTLEnabled || false) && isVertical && !isPolar);
    if (axis.opposedPosition && axis.isRTLEnabled && isVertical && !isPolar) {
        axis.isAxisOpposedPosition = false;
    }

    // Determine if the axis should be inverted
    axis.isAxisInverse = (axis.inverted || (axis.isRTLEnabled && isHorizontal)) || false;
    if (axis.inverted && axis.isRTLEnabled && isHorizontal && !isPolar) {
        axis.isAxisInverse = false;
    }
}
