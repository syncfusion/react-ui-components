import { useState, useEffect, useRef, useContext } from 'react';
import { useLayout } from '../layout/LayoutContext';
import { ChartFontProps, ChartTooltipTemplateProps, ChartLocationProps, ChartTooltipProps, TooltipContentFunction } from '../base/interfaces';
import { Tooltip, TooltipRefHandle } from '@syncfusion/react-svg-tooltip';
import { registerChartEventHandler } from '../hooks/useClipRect';
import { isNullOrUndefined } from '@syncfusion/react-base';
import { AxisModel, BaseZoom, Chart, Points, Rect, SeriesProperties, VisibleRangeProps } from '../chart-area/chart-interfaces';
import { ChartMarkerShape, ChartSeriesType } from '../base/enum';
import { getClosestX, getCommonXValues } from '../utils/helper';
import { ChartContext } from '../layout/ChartProvider';
import { getPolarColumnPoint } from '../utils/polarRadarHelper';
import {
    EMPTY_SPLIT_COLLECTION,
    renderSplitTooltip as renderSplitTooltipCollection
} from './SplitTooltipRenderer';

import type {
    SplitTooltipCollection
} from './SplitTooltipRenderer';

/**
 * Represents data for a specific point in a chart series.
 * Contains information about the point, its associated series, and positioning details.
 *
 * @private
 */
export interface PointData {
    /** Defines the data point object containing values and visualization properties. */
    point: Points;

    /** Defines the series that contains this data point. */
    series: SeriesProperties;
    regionIndex?: number;
    hitType?: 'box' | 'outlier' | 'region';

    /** Optional index when multiple points overlap or are in outlier positions. */
    outlierIndex?: number;

    /** Optional coordinates specifying the position of the point on the chart. */
    location?: { x: number, y: number };
}


/**
 * Checks if the provided coordinates are within the bounds of the rectangle.
 *
 * @param {number} x - The x-coordinate to check.
 * @param {number} y - The y-coordinate to check.
 * @param {Rect} bounds - The bounding rectangle.
 * @param {number} width - The width of the area to include in the bounds check.
 * @param {number} height - The height of the area to include in the bounds check.
 * @returns {boolean} - Returns true if the coordinates are within the bounds; otherwise, false.
 */
function withInBounds(x: number, y: number, bounds: Rect, width: number = 0, height: number = 0): boolean {
    return (
        x >= bounds.x - width &&
        x <= bounds.x + bounds.width + width &&
        y >= bounds.y - height &&
        y <= bounds.y + bounds.height + height
    );
}

const TOOLTIP_MARKER_OFFSET: number = 5;
export const TooltipRenderer: React.FC<ChartTooltipProps> = (props: ChartTooltipProps) => {
    const { layoutRef, phase } = useLayout();
    const {chartCrosshair } = useContext(ChartContext);
    const [tooltipVisible, setTooltipVisible] = useState(false);
    const [tooltipLocation, setTooltipLocation] = useState({ x: 0, y: 0 });
    const [tooltipData, setTooltipData] = useState<{
        header: string;
        content: string[];
        pointData: Points | undefined;
        textStyle: object;
    }>({
        header: '',
        content: [],
        pointData: undefined,
        textStyle: props.textStyle || {}
    });
    const [shapes, setShapes] = useState<ChartMarkerShape[]>([]);
    const [palette, setPalette] = useState<string[]>([]);
    const [currentPoints, setCurrentPoints] = useState<PointData[]>([]);
    const [splitCollection, setSplitCollection] = useState<SplitTooltipCollection>(EMPTY_SPLIT_COLLECTION);

    // Use refs for values that shouldn't trigger re-renders
    const previousPointsRef: React.RefObject<PointData[]> = useRef<PointData[]>([]);
    const tooltipRef: React.RefObject<TooltipRefHandle | null> = useRef<TooltipRefHandle>(null);
    const hideTooltipTimeoutRef: React.RefObject<NodeJS.Timeout | null> = useRef<NodeJS.Timeout | null>(null);
    const lastUpdateTimeRef: React.RefObject<number> = useRef(0);
    const touchTimeoutRef: React.RefObject<NodeJS.Timeout | null> = useRef<NodeJS.Timeout | null>(null);
    const hasFixedLocation: boolean = props.location?.x !== undefined || props.location?.y !== undefined;
    const shouldRenderSplitTooltip: boolean = !!props.split && !hasFixedLocation;
    const shouldUseSharedTooltip: boolean = !shouldRenderSplitTooltip && (!!props.shared || (!!props.split && hasFixedLocation));
    const hasWarnedSplitLocationRef: React.RefObject<boolean> = useRef<boolean>(false);

    useEffect(() => {
        if (phase === 'rendering' && layoutRef.current.chart) {
            // Register tooltip mouse handlers
            const unregisterMouseMove: () => void = registerChartEventHandler(
                'mouseMove',
                (_e: Event, chart: Chart) => handleMouseMove(chart), (layoutRef.current?.chart as Chart)?.element.id
            );

            const unregisterMouseDown: () => void = registerChartEventHandler(
                'mouseDown',
                (e: Event, chart: Chart) => {
                    if (layoutRef.current?.chartZoom && (layoutRef.current?.chartZoom as BaseZoom).isPanning) {
                        return;
                    }
                    handleMouseDown(e, chart);
                }, (layoutRef.current?.chart as Chart)?.element.id
            );

            const unregisterMouseUp: () => void = registerChartEventHandler(
                'mouseUp',
                (e: Event) => handleMouseUp(e), (layoutRef.current?.chart as Chart)?.element.id
            );

            const unregisterMouseLeave: () => void = registerChartEventHandler(
                'mouseLeave',
                () => handleMouseOut(), (layoutRef.current?.chart as Chart)?.element.id
            );
            const chart: Chart = (layoutRef.current.chart as Chart);
            chart.tooltipRef = tooltipRef;
            // Return cleanup function
            return () => {
                unregisterMouseMove();
                unregisterMouseDown();
                unregisterMouseUp();
                unregisterMouseLeave();
            };
        }
        return;
    }, [phase, layoutRef.current.chart, shouldUseSharedTooltip, shouldRenderSplitTooltip, props.followPointer]);

    useEffect(() => {
        if (
            props.enable &&
            props.split &&
            hasFixedLocation &&
            !hasWarnedSplitLocationRef.current
        ) {
            hasWarnedSplitLocationRef.current = true;
            console.warn(
                'Split tooltip does not support a fixed location. Falling back to the shared tooltip.'
            );
        }
    }, [props.enable, props.split, hasFixedLocation]);

    useEffect(() => {
        return () => {
            if (hideTooltipTimeoutRef.current) {
                clearTimeout(hideTooltipTimeoutRef.current);
            }
            if (touchTimeoutRef.current) {
                clearTimeout(touchTimeoutRef.current);
            }
        };
    }, []);

    /**
     * Handle touch start events for tooltip updates - synchronized with trackball
     *
     * @param {Event} event - The touch event that initiates the tooltip interaction
     * @param {Chart} chart - The chart object
     * @returns {void}
     */
    function handleMouseDown(event: Event, chart: Chart): void {
        if (event.type === 'touchstart') {
            if (touchTimeoutRef.current) {
                clearTimeout(touchTimeoutRef.current);
                touchTimeoutRef.current = null;
            }
            if (hideTooltipTimeoutRef.current) {
                clearTimeout(hideTooltipTimeoutRef.current);
                hideTooltipTimeoutRef.current = null;
            }

            if (withInBounds(chart.mouseX, chart.mouseY, chart.chartAxislayout.seriesClipRect) &&
                !chart.zoomRedraw && !chart.startPanning) {
                if (shouldRenderSplitTooltip) {
                    renderSplitTooltip(chart);
                } else if (shouldUseSharedTooltip) {
                    renderGroupedTooltip(chart);
                } else {
                    renderSeriesTooltip();
                }
            }
        }
    }

    /**
     * Handles mouse move events on the chart, updating tooltip visibility and position.
     *
     * @param {Chart} chart - The chart object containing layout and data details.
     * @returns {void}
     */
    function handleMouseMove(chart: Chart): void {
        // Check if mouse is within chart area
        if (chart.chartAxislayout?.seriesClipRect &&
            withInBounds(chart.mouseX, chart.mouseY, chart.chartAxislayout.seriesClipRect) && !chart.zoomRedraw && !chart.startPanning) {
            // Clear any pending hide timeout
            if (hideTooltipTimeoutRef.current) {
                clearTimeout(hideTooltipTimeoutRef.current);
                hideTooltipTimeoutRef.current = null;
            }
            // Handle tooltip display based on shared setting
            if (shouldRenderSplitTooltip) {
                renderSplitTooltip(chart);
            } else if (shouldUseSharedTooltip) {
                renderGroupedTooltip(chart);
            } else {
                renderSeriesTooltip();
            }
        } else {
            // Hide tooltip if mouse is outside chart area
            if (tooltipRef.current) {
                if (hideTooltipTimeoutRef.current) {
                    clearTimeout(hideTooltipTimeoutRef.current);
                }
                hideTooltipTimeoutRef.current = setTimeout(() => {
                    tooltipRef.current?.fadeOut();
                    setTooltipVisible(false);
                    hideTooltipTimeoutRef.current = null;
                }, props.fadeOutDuration);
            }
        }
    }

    /**
     * Handles mouse out events on the chart, hiding the tooltip.
     *
     * @returns {void}
     */
    function handleMouseOut(): void {
        if (tooltipRef.current) {
            setTimeout(() => {
                tooltipRef.current?.fadeOut();
            }, props.fadeOutDuration);
        }
        setTooltipVisible(false);
    }

    /**
     * Handles mouse up events on the chart, hiding the tooltip with timeout for touch events.
     * Synchronized with TrackballRenderer timeout behavior.
     *
     * @param {Event} [event] - The mouse or touch event (optional).
     * @returns {void}
     */
    function handleMouseUp(event?: Event): void {
        if (event && event.type === 'touchend') {
            if (touchTimeoutRef.current) {
                clearTimeout(touchTimeoutRef.current);
                touchTimeoutRef.current = null;
            }

            touchTimeoutRef.current = setTimeout(() => {
                tooltipRef.current?.fadeOut();
                setTooltipVisible(false);
                touchTimeoutRef.current = null;
            }, 2000);
        }
        const data: PointData = getData() as PointData;
        // If no data point found, hide tooltip and return
        if ((!data || !data.point) && props.fadeOutMode === 'Click') {
            if (tooltipRef.current) {
                // Schedule hiding the tooltip after delay
                if (hideTooltipTimeoutRef.current) {
                    clearTimeout(hideTooltipTimeoutRef.current);
                }
                hideTooltipTimeoutRef.current = setTimeout(() => {
                    tooltipRef.current?.fadeOut();
                    setTooltipVisible(false);
                    hideTooltipTimeoutRef.current = null;
                }, props.fadeOutDuration);
            }
            return;
        }
    }

    /**
     * Retrieves data needed for displaying the tooltip based on the current mouse position.
     *
     * @returns {PointData | null} The PointData object containing information for the tooltip, or null if no data is found.
     */
    function getData(): PointData | null {
        const chart: Chart = layoutRef.current.chart as Chart;
        for (let len: number = chart.visibleSeries.length, i: number = len - 1; i >= 0; i--) {
            const series: SeriesProperties = chart.visibleSeries[i as number];
            const width: number = (series.type === 'Scatter' || series.drawType === 'Scatter' || (series.marker?.visible))
                ? (series.marker?.height as number + 5) / 2 : 0;
            const height: number = (series.type === 'Scatter' || series.drawType === 'Scatter' || (series.marker?.visible))
                ? (series.marker?.width as number + 5) / 2 : 0;
            const mouseX: number = chart.mouseX;
            const mouseY: number = chart.mouseY;
            if (chart.chartAreaType === 'PolarRadar' && (series.type as ChartSeriesType).indexOf('Column') > -1) {
                const point: Points  = getPolarColumnPoint(series, mouseX, mouseY) as Points;
                if (point) {
                    // Store tooltip indices for selection/highlight consistency
                    chart.toolTipSeriesIndex = series.index;
                    chart.toolTipPointIndex = point.index ?? -1;
                    return { point, series };
                }
            } else if (series.visible && series.clipRect && withInBounds(mouseX, mouseY, series.clipRect, width, height)) {
                const point: PointData | null = getRectPoint(series, series.clipRect, mouseX, mouseY);
                if (point) {
                    // Store tooltip indices for selection/highlight consistency
                    chart.toolTipSeriesIndex = series.index;
                    chart.toolTipPointIndex = point.point?.index ?? -1;
                    return point;
                }
            }
        }
        return null;
    }

    /**
     * Determines which point, if any, is located within a specified rectangle.
     *
     * @param {SeriesProperties} series - The chart series to evaluate points on.
     * @param {Rect} rect - The rectangle to check points against.
     * @param {number} x - The x-coordinate to check.
     * @param {number} y - The y-coordinate to check.
     * @returns {PointData | null} The found point data or null if no points are within the rectangle.
     */
    function getRectPoint(series: SeriesProperties, rect: Rect, x: number, y: number): PointData | null {
        const insideRegion: boolean = false;
        for (const point of series.visiblePoints as Points[]) {
            if (!point.regionData) {
                if (!point.regions || !point.regions.length) {
                    continue;
                }
            }
            if (!point.regions) {
                continue;
            }

            const matchedRegionIndex: number | null =
                checkRegionContainsPoint(point.regions, rect, x, y);

            if (matchedRegionIndex === null) {
                continue;
            }

            if (series.type === 'BoxAndWhisker') {
                const isOutlierHit: boolean = matchedRegionIndex >= 3;
                const outlierIndex: number | undefined = isOutlierHit
                    ? matchedRegionIndex - 3 : undefined;
                return {
                    point,
                    series,
                    regionIndex: matchedRegionIndex,
                    hitType: isOutlierHit ? 'outlier' : 'box',
                    outlierIndex
                };
            }
            else {
                if (!insideRegion && point.regions && matchedRegionIndex !== null) {
                    return {
                        point,
                        series,
                        outlierIndex: matchedRegionIndex
                    };
                } else if (insideRegion && point.regions && matchedRegionIndex !== null) {
                    return {
                        point,
                        series,
                        outlierIndex: matchedRegionIndex
                    };
                }
            }
        }
        return null;
    }

    /**
     * Checks whether a region rectangle contains a specific point.
     *
     * @param {Rect[]} regionRect - An array of regions describing rectangles.
     * @param {Rect} rect - The parent rectangle area.
     * @param {number} x - The x-coordinate of the point to check.
     * @param {number} y - The y-coordinate of the point to check.
     * @returns {boolean} Returns true if the region contains the point, false otherwise.
     */
    function checkRegionContainsPoint(regionRect: Rect[], rect: Rect, x: number, y: number): number | null {

        for (let index: number = 0; index < regionRect.length; index++) {
            const region: Rect = regionRect[index as number];
            const contains: boolean = withInBounds(

                x, y,
                {
                    x: (rect.x) + region.x,
                    y: (rect.y) + region.y,
                    width: region.width,
                    height: region.height
                }
            );
            if (contains) {
                return index;
            }
        }
        return null;
    }

    /**
     * Generates a tooltip header based on the PointData object.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @returns {string} The formatted header string for the tooltip.
     */
    function findHeader(data: PointData): string {
        const headerTemplate: string = props.headerText === null || props.headerText === undefined ?
            (shouldUseSharedTooltip ? '${point.x}' : '${series.name}') :
            props.headerText!;
        // Parse template
        let header: string = headerTemplate;
        // Replace point values
        Object.entries(data.point).forEach(([key, val]: [string, object]) => {
            const placeholder: string = `\${point.${key}}`;
            const xAxis: AxisModel = data.series.xAxis;
            const yAxis: AxisModel = data.series.yAxis;
            const value: string = formatPointValue(val, placeholder === '${point.x}' ? xAxis : yAxis, placeholder === '${point.x}', placeholder === '${point.y}');
            header = header.split(placeholder).join(value);
        });
        // Replace series values using Object.entries
        Object.entries(data.series).forEach(([key, val]: [string, string]) => {
            const placeholder: string = `\${series.${key}}`;
            const value: string = val?.toString() || '';
            header = header.split(placeholder).join(value);
        });
        if (header.replace(/<b>/g, '').replace(/<\/b>/g, '').trim() !== '') {
            return header;
        }
        return '';
    }

    /**
     * Formats the text content for the tooltip using data from PointData.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @param {boolean} isLast - Specifies whether the point belongs to the last series in a stacking group.
     * @returns {string} The formatted text for the tooltip.
     */
    function getTooltipText(data: PointData, isLast: boolean): string {
        // Get format
        let format: string | undefined = props.format || data.series.tooltipFormat;
        const textX: string =
            data.series.type === 'Histogram' ? '${point.minimum}' + ' - ' + '${point.maximum}' : '${point.x}';
        if (!format && data.series.type === 'BoxAndWhisker') {
            return getBoxAndWhiskerDefaultText(data);
        }

        if (!format) {
            switch (data.series.type) {
            case 'RangeArea':
            case 'RangeStepArea':
            case 'RangeColumn':
            case 'PolarRangeColumn':
            case 'RadarRangeColumn':
            case 'SplineRangeArea':
            case 'Hilo':
                format =
                    '${point.x}  <br/>' +
                    'High : <b>${point.high}</b><br/>' +
                    'Low : <b>${point.low}</b>' ;
                break;
            case 'Candle':
            case 'HiloOpenClose':
                format =
                    '${point.x}  <br/>' +
                    'Open : <b>${point.open}</b><br/>' +
                    'High : <b>${point.high}</b><br/>' +
                    'Low : <b>${point.low}</b><br/>' +
                    'Close : <b>${point.close}</b>';
                break;
            default:
                format = !shouldUseSharedTooltip ? textX : '${series.name}';
                format += ': ' + ('<b>${point.y}</b>');
                break;
            }
        }
        // Parse template
        let text: string = format;
        // Replace point values
        // Replace point values using Object.entries
        Object.entries(data.point).forEach(([key, val]: [string, object]) => {
            const placeholder: string = `\${point.${key}}`;
            const xAxis: AxisModel = data.series.xAxis;
            const yAxis: AxisModel = data.series.yAxis;
            let value: string;
            if (data.series.type === 'BoxAndWhisker') {
                if (
                    key === 'outliers' &&
                    data.hitType === 'outlier' &&
                    typeof data.outlierIndex === 'number' &&
                    Array.isArray(data.point.outliers)
                ) {
                    const hoveredOutlier: number | undefined =
                        data.point.outliers[data.outlierIndex as number];

                    value = !isNullOrUndefined(hoveredOutlier) ? formatPointValue( hoveredOutlier, yAxis, false, true ) : '';
                } else if (key === 'minimum' || key === 'maximum' || key === 'upperQuartile' || key === 'lowerQuartile' || key === 'median')
                {
                    value = formatPointValue(val, yAxis, false, true);
                } else {
                    value = formatPointValue(
                        val,
                        placeholder === '${point.x}' ? xAxis : yAxis,
                        placeholder === '${point.x}',
                        placeholder === '${point.y}'
                    );
                }
            } else {
                value = formatPointValue(
                    val,
                    placeholder === '${point.x}' ? xAxis : yAxis,
                    placeholder === '${point.x}',
                    placeholder === '${point.y}'
                );
            }
            text = text.split(placeholder).join(value);
        });

        // Replace series values using Object.entries
        Object.entries(data.series).forEach(([key, val]: [string, string]) => {
            const placeholder: string = `\${series.${key}}`;
            const value: string = val?.toString() || '';
            text = text.split(placeholder).join(value);
        });
        // Only append stacked total for stacking series that are not 100% stacked
        // and not step-style stacking (StackingStepArea), which should not show totals.
        if (data.series && data.series.type?.includes('Stacking') && !data.series.type.includes('100') && !props.format && !data.series.tooltipFormat && (!shouldUseSharedTooltip || isLast)) {
            const chart: Chart = data.series.chart;
            const stackingGroup: string = data.series.stackingGroup ?? 'undefined';
            if (chart && typeof data.point.index === 'number') {

                const values: number[] | undefined = (data.point.y as number) >= 0
                    ? chart.positiveStackedValues.get(stackingGroup)
                    : chart.negativeStackedValues.get(stackingGroup);
                const total: number | undefined = values?.[data.point.index];

                if (total !== undefined) {
                    const formattedTotal: string = formatPointValue(((Number.isFinite(total) ? ((total % 1 !== 0) ? total.toFixed(2) : String(total)) : '') as Object), data.series.yAxis, false, true);
                    text += `<br/>Total: <b>${formattedTotal}</b>`;
                }
            }
        }
        return text;
    }

    /**
     * Formats the point value based on axis settings and point type.
     *
     * @param {object} pointValue - The value of the point to format.
     * @param {AxisModel} axis - The axis model containing format information.
     * @param {boolean} isXPoint - Whether this is an X-axis point.
     * @param {boolean} isYPoint - Whether this is a Y-axis point.
     * @returns {string} The formatted point value as a string.
     */
    function formatPointValue(pointValue: object | number, axis: AxisModel, isXPoint: boolean, isYPoint: boolean): string {
        let textValue: string;
        let customLabelFormat: boolean;
        let value: string;
        const axisLabelFormat: string = axis.labelStyle?.format || '';
        if (axis.valueType !== 'Category' && isXPoint) {
            customLabelFormat = axisLabelFormat !== '' && axisLabelFormat.match('{value}') !== null;
            const formattedValue: string | number | Object = axis.valueType === 'Double' ? +pointValue : pointValue;
            textValue = customLabelFormat ? axisLabelFormat.replace('{value}', axis.format(formattedValue)) :
                axis.format(formattedValue);
        } else if (isYPoint && !isNullOrUndefined(pointValue)) {
            customLabelFormat = axisLabelFormat !== '' && axisLabelFormat.match('{value}') !== null;
            value = axis.format(+pointValue);
            textValue = customLabelFormat ? axisLabelFormat.replace('{value}', value) : value;
        } else {
            textValue = pointValue?.toString() || '';
        }
        return textValue;
    }

    /**
     * Returns the default tooltip text for a box-and-whisker point.
     *
     * Formats either the hovered outlier value or the full box summary
     * including maximum, upper quartile, median, lower quartile, and minimum.
     *
     * @param {PointData} data - Point hit-test data containing the point, series, hit type, and optional outlier index.
     * @returns {string} Formatted tooltip text for the hovered box-and-whisker element.
     */
    function getBoxAndWhiskerDefaultText(data: PointData): string {
        const point: Points = data.point;
        const series: SeriesProperties = data.series;

        const formattedX: string = formatPointValue(
            point.x,
            series.xAxis,
            true,
            false
        );

        if (
            data.hitType === 'outlier' &&
            typeof data.outlierIndex === 'number' &&
            Array.isArray(point.outliers)
        ) {
            const hoveredOutlier: number | undefined = point.outliers[data.outlierIndex as number];
            const formattedOutlier: string = !isNullOrUndefined(hoveredOutlier) ? formatPointValue(hoveredOutlier, series.yAxis, false, true ) : '';
            return `${formattedX} <br/>Outlier : <b>${formattedOutlier}</b>`;
        }
        const maximumText: string = point.maximum !== null && point.maximum !== undefined ? formatPointValue(point.maximum, series.yAxis, false, true) : '';
        const upperQuartileText: string = point.upperQuartile !== null && point.upperQuartile !== undefined ? formatPointValue(point.upperQuartile, series.yAxis, false, true) : '';
        const medianText: string = point.median !== null && point.median !== undefined ? formatPointValue(point.median, series.yAxis, false, true) : '';
        const lowerQuartileText: string = point.lowerQuartile !== null && point.lowerQuartile !== undefined ? formatPointValue(point.lowerQuartile, series.yAxis, false, true) : '';
        const minimumText: string = point.minimum !== null && point.minimum !== undefined ? formatPointValue(point.minimum, series.yAxis, false, true) : '';

        return (
            `${formattedX} <br/>` +
            `Maximum : <b>${maximumText}</b><br/>` +
            `Q3 : <b>${upperQuartileText}</b><br/>` +
            `Median : <b>${medianText}</b><br/>` +
            `Q1 : <b>${lowerQuartileText}</b><br/>` +
            `Minimum : <b>${minimumText}</b>`
        );
    }

    /**
     * Returns the tooltip anchor location for a box-and-whisker point.
     *
     * Anchors the tooltip to the hovered outlier symbol when an outlier is hit;
     * otherwise uses the center of the main box region.
     *
     * @param {PointData} data - Point hit-test data containing the point, series, hit type, and optional outlier index.
     * @returns {{ x: number, y: number } | null} Tooltip anchor location, or null if no valid location is available.
     */
    function getBoxAndWhiskerLocation(
        data: PointData
    ): { x: number; y: number } | null {
        const point: Points = data.point;
        const series: SeriesProperties = data.series;
        const clipRect: Rect | undefined = series.clipRect;

        if (!clipRect) {
            return null;
        }
        if (data.hitType === 'outlier' && typeof data.outlierIndex === 'number' &&
            point.symbolLocations && point.symbolLocations[data.outlierIndex as number])
        {
            const outlierLocation: ChartLocationProps = point.symbolLocations[data.outlierIndex as number] as ChartLocationProps;
            const markerHeight: number = series.marker?.height ?? 10;
            return {
                x: clipRect.x + outlierLocation.x,
                y: clipRect.y + outlierLocation.y - (markerHeight / 2) - TOOLTIP_MARKER_OFFSET
            };
        }

        if (point.regions && point.regions[0]) {
            const boxRegion: Rect = point.regions[0] as Rect;
            return {
                x: clipRect.x + boxRegion.x + boxRegion.width / 2,
                y: clipRect.y + boxRegion.y + boxRegion.height / 2
            };
        }
        return null;
    }

    /**
     * Renders a series tooltip with the relevant data and styles.
     *
     * @returns {void}
     */
    function renderSeriesTooltip(): void {
        let data: PointData = getData() as PointData;
        let closestPointData: PointData | null = null;
        let smallestDistance: number = Infinity;
        // If no data point found directly under cursor, check for nearest point if enabled
        if (!data || !data.point) {
            const chart: Chart = layoutRef.current.chart as Chart;

            if (props.showNearestTooltip && withInBounds(chart.mouseX, chart.mouseY, chart.chartAxislayout.seriesClipRect)) {
                const commonXvalues: number[] = getCommonXValues(chart.visibleSeries);

                // Find nearest point in any visible series
                for (let i: number = chart.visibleSeries.length - 1; i >= 0; i--) {
                    const series: SeriesProperties = chart.visibleSeries[i as number];
                    if (!series.visible || !series.enableTooltip || series.isRectSeries || series.type === 'Scatter' || series.type === 'Bubble') {
                        continue;
                    }
                    const pointData: PointData | null = getClosestX(chart, series, commonXvalues);
                    if (pointData && pointData.point && series.clipRect && pointData.point.symbolLocations &&
                        pointData.point.symbolLocations[0]) {
                        const symbolX: number = series.clipRect.x + pointData.point.symbolLocations[0].x;
                        const symbolY: number = series.clipRect.y + pointData.point.symbolLocations[0].y;
                        if (!withInBounds(symbolX, symbolY, chart.chartAxislayout.seriesClipRect)) {
                            continue;
                        }
                        const currentDistance: number = Math.sqrt(
                            Math.pow((chart.mouseX - series.clipRect.x) - pointData.point.symbolLocations[0].x, 2) +
                            Math.pow((chart.mouseY - series.clipRect.y) - pointData.point.symbolLocations[0].y, 2)
                        );

                        if (currentDistance < smallestDistance) {
                            smallestDistance = currentDistance;
                            closestPointData = pointData;
                        }
                    }
                }

                if (closestPointData) {
                    data = closestPointData;
                }
                chart.toolTipSeriesIndex = data?.series?.index;
                chart.toolTipPointIndex = data?.point?.index ?? -1;
            }
        }

        // If still no data found or point found but tooltip should hide
        if ((!data || !data.point) || !data.series?.enableTooltip) {
            if (tooltipRef.current && props.fadeOutMode === 'Move') {
                // Schedule hiding the tooltip after delay
                if (hideTooltipTimeoutRef.current) {
                    clearTimeout(hideTooltipTimeoutRef.current);
                }
                hideTooltipTimeoutRef.current = setTimeout(() => {
                    tooltipRef.current?.fadeOut();
                    setTooltipVisible(false);
                    hideTooltipTimeoutRef.current = null;
                }, props.fadeOutDuration);
            }
            return;
        }
        // Check if it's the same point as before
        const previousHit: PointData | undefined = previousPointsRef.current[0];
        const isSamePoint: boolean = previousPointsRef.current.length > 0 &&
            previousHit?.point?.index === data.point.index &&
            previousHit?.series?.index === data.series.index &&
            previousHit?.regionIndex === data.regionIndex &&
            previousHit?.hitType === data.hitType &&
            previousHit?.outlierIndex === data.outlierIndex;
        if (isSamePoint && !props.followPointer) {
            // If it's the same point and tooltip is not visible, make it visible
            void (!tooltipVisible && tooltipRef.current && (
                tooltipRef.current.fadeIn(),
                setTooltipVisible(true)
            ));
            return;
        }
        // Update previous points BEFORE updating tooltip data to prevent blinking
        previousPointsRef.current = [data];

        const header: string = findHeader(data);
        let content: string = getTooltipText(data, false);

        const customText: string | string[] | boolean = applyTooltipContentCallback(content, props);
        if (typeof customText === 'boolean' && !customText) {
            return; // Don't show tooltip if event is canceled
        } else if (typeof customText !== 'boolean') {
            content = customText as string;
        }

        // Get tooltip location
        const location: { x: number, y: number } | null = getSymbolLocation(data);
        if (location) {
            applyTooltipDistance(location, data, layoutRef.current.chart as Chart);
            location.x = props.location?.x ?? location.x;
            location.y = props.location?.y ?? location.y;
        }
        // Update tooltip data
        setTooltipData({
            header,
            content: [content],
            pointData: data.point,
            textStyle: props.textStyle as ChartFontProps
        });
        setTooltipLocation(location!);
        setShapes([getShapeForSeries(data)]);
        setPalette([findColor(data)]);
        setTooltipVisible(true);

        // Show tooltip
        tooltipRef.current?.fadeIn();
        // Update current points
        setCurrentPoints([data]);
    }


    /**
     * Determines the color for a data point in a series.
     *
     * If the series is painted with a gradient, the returned value is the
     * `url(#…)` reference cached on `series.gradientFill` by the series
     * renderer, so the tooltip marker matches the series fill exactly.
     * Otherwise the regular point / marker / interior fallback is used.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @returns {string} The determined color or gradient URL for the data point.
     */
    function findColor(data: PointData): string {
        if (data.series.gradientFill) {
            return data.series.displayGradientFill || data.series.gradientFill;
        }
        return data.point.color && data.point.color !== '#ffffff' ? data.point.color :
            data.point.interior || data.series.marker?.fill || data.series.interior;
    }
    /**
     * Applies intelligent tooltip distance offset based on series type and data point.
     *
     * @param {ChartLocationProps} location - The tooltip location to adjust
     * @param {PointData} point - The point data for which tooltip is rendered
     * @param {Chart} chart - The chart instance
     * @returns {void}
     * @private
     */
    function applyTooltipDistance(location: ChartLocationProps, point: PointData, chart: Chart): void {
        // Don't apply distance when following pointer - tooltip position is driven by pointer
        if (props.followPointer && !props.location) {
            return;
        }
        const distance: number = Math.max(0, props.distance ?? 0);

        if (!location || distance === 0) {
            return;
        }

        const series: SeriesProperties = point.series;
        //  Line / Area / Non-rect series
        if (!series.isRectSeries) {
            location.y -= distance;
            return;
        }
        //  Column / Bar / Rect series
        const isNegative: boolean = (point.point.yValue as number) < 0;

        if (!chart.requireInvertedAxis) {
            location.y += isNegative ? distance : -distance;
        } else {
            const direction: 1 | -1 = chart.enableRtl ? -1 : 1;
            location.x += isNegative ? -distance * direction : distance * direction;
        }
    }

    /**
     * Finds the symbol location for a given data point.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @returns {{x: number, y: number} | null} The calculated symbol location or null if not available.
     */
    function getSymbolLocation(data: PointData): { x: number, y: number } | null {
        if (data.series.type === 'BoxAndWhisker') {
            return getBoxAndWhiskerLocation(data);
        }

        //   Fixed location takes precedence - used when explicitly provided
        if (props.location && (props.location.x !== undefined || props.location.y !== undefined)) {
            return {
                x: props.location.x ?? 0,
                y: props.location.y ?? 0
            };
        }

        //   Follow pointer - tooltip tracks mouse position when enabled
        if (props.followPointer) {
            const chart: Chart = layoutRef.current.chart as Chart;
            const mouseX: number = chart?.mouseX;
            const mouseY: number = chart?.mouseY;

            //  Guard against invalid values (undefined, NaN)
            if (
                typeof mouseX === 'number' &&
                typeof mouseY === 'number' &&
                !isNaN(mouseX) &&
                !isNaN(mouseY)
            ) {
                // Return pointer position - Tooltip component will handle boundary detection
                // and smart positioning (left/right) based on available space
                return { x: mouseX, y: mouseY };
            }
        }

        if (!data.point.symbolLocations || !data.point.symbolLocations[0]) {
            return null;
        }
        const location: ChartLocationProps = {
            x:  data.series.clipRect!.x + data.point.symbolLocations[0].x,
            y: data.series.clipRect!.y + data.point.symbolLocations[0].y
        };
        switch (data.series.type) {
        case 'RangeArea':
        case 'RangeStepArea':
        case 'SplineRangeArea':
        case 'RangeColumn':
        case 'PolarRangeColumn':
        case 'RadarRangeColumn':
            return getRangeArea(data, location);
        case 'Waterfall':
            return getWaterfallRegion(data, location);
        default:
            return location;
        }
    }

    /**
     * Renders tooltip in the interpolated gap between borders of Range Area series.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @param {ChartLocationProps} location - Determines the location of tooltip should indicates the data point.
     * @returns {{x: number, y: number} | null} The calculated symbol location or null if not available.
     * @private
     */
    function getRangeArea(
        data: PointData,
        location: ChartLocationProps
    ): { x: number; y: number } | null {
        const region: Rect = (data.point.regions as Rect[])[0];
        if (!region || !data.series.clipRect) {
            return location;
        }
        const { x: cx, y: cy }: {x: number, y: number} = data.series.clipRect;
        const { x: rx, y: ry, width: rw, height: rh }: {x: number, y: number, width: number, height: number} = region;
        if (!data.series.chart.requireInvertedAxis) {
            // Normal chart: keep X, center Y between high & low
            location.y = cy + ry + rh / 2;
        } else {
            // Transposed chart: keep Y, center X between high & low
            location.x = cx + rx + rw / 2;
        }
        return location;
    }



    /**
     * Determines the shape of the tooltip marker based on the series type.
     *
     * @param {PointData} data - The data object containing point and series information.
     * @returns {ChartMarkerShape} The shape of the tooltip marker.
     */
    function getShapeForSeries(data: PointData): ChartMarkerShape {
        if (!props.showMarker) {
            return 'None';
        }
        const markerShape: ChartMarkerShape = data.series.marker?.shape === 'None' ? 'None' : ((data).point?.marker?.shape || data.series?.marker?.shape || 'Circle');
        return markerShape;
    }

    /**
     * Renders the split-tooltip collection.
     *
     * Split point collection and payload creation are handled by
     * SplitTooltipRenderer.
     *
     * @param {Chart} chart - Chart instance.
     * @returns {void}
     *
     * @private
     */
    function renderSplitTooltip(
        chart: Chart
    ): void {
        renderSplitTooltipCollection(
            chart,
            props,
            {
                getTooltipText,
                getSymbolLocation,
                getShapeForSeries,
                findColor,
                formatPointValue,
                applyTooltipContentCallback,

                fadeOut: () => {
                    tooltipRef.current?.fadeOut();
                },

                fadeIn: () => {
                    tooltipRef.current?.fadeIn();
                },

                setSplitCollection,
                setCurrentPoints,
                setTooltipVisible
            }
        );
    }

    function renderGroupedTooltip(chart: Chart): void {
        // shared tooltip + single series → normal tooltip
        const visibleSeries: SeriesProperties[] = chart.visibleSeries.filter(
            (s: SeriesProperties) => s.visible && s.enableTooltip
        );

        if (visibleSeries.length === 1) {
            renderSeriesTooltip();
            return;
        }
        // Clear current points and prepare for new data
        setCurrentPoints([]);
        const dataCollection: PointData[] = [];
        // const collection: PointData[] = [];
        let lastData: PointData | null = null;
        let tempData: PointData | null = null;
        let closestXValue: number = Number.MAX_VALUE;
        let closetYValue: number = Number.MAX_VALUE;
        let pointXValue: number;
        let pointYValue: number;
        // Get common X values across all visible series
        const commonXValues: number[] = getCommonXValues(chart.visibleSeries);
        // Process each visible series to find points at the same X position
        for (const series of chart.visibleSeries) {
            if (!series.visible || !series.enableTooltip) {
                continue;
            }
            // Get closest point in this series
            const data: PointData | null = getClosestX(chart, series, commonXValues);
            if (data && data.point) {
                // Calculate distance to determine the closest point overall
                pointXValue = (!chart.requireInvertedAxis) ?
                    chart.mouseX - (data.series.clipRect!.x) :
                    chart.mouseY - (data.series.clipRect!.y);
                pointYValue = chart.mouseY - (data.series.clipRect!.y);
                if (data.point.symbolLocations && data.point.symbolLocations.length &&
                    Math.abs(pointXValue - data.point.symbolLocations[0].x) <= closestXValue &&
                    Math.abs(data.point.symbolLocations[0].y - pointYValue) < Math.abs(closetYValue - pointYValue)) {
                    closestXValue = Math.abs(pointXValue - data.point.symbolLocations[0].x);
                    closetYValue = data.point.symbolLocations[0].y;
                    tempData = data;
                }
                lastData = tempData || data;
                dataCollection.push(data);
            }
        }

        // If no data points found, hide tooltip
        if (dataCollection.length === 0) {
            tooltipRef.current?.fadeOut();
            setTooltipVisible(false);
            return;
        }

        // Filter points to only include those at the same X position as the closest point
        let collection: PointData[] = [];
        if (!props.showNearestPoint) {
            for (const data of dataCollection) {
                if (data.point.symbolLocations?.[0].x === lastData?.point?.symbolLocations?.[0].x || ((data.series.type?.indexOf('Column') !== -1 ||
                    lastData?.series.type?.indexOf('Column') !== -1) && (data.point.xValue === lastData?.point.xValue))) {
                    collection.push(data);
                }
            }
        }
        else {
            collection = dataCollection;
        }
        // Prepare tooltip data
        const header: string = findHeader(collection[0]);
        let contentArray: string[] = [];
        const newShapes: ChartMarkerShape[] = [];
        const newPalette: string[] = [];
        // Generate content for each point
        for (let i: number = 0; i < collection.length; i++) {
            const data: PointData = collection[i as number];
            const isLast: boolean = i === collection.length - 1; //last series check
            contentArray.push(getTooltipText(data, isLast));
            newShapes.push(getShapeForSeries(data));
            newPalette.push(findColor(data));
        }

        const customText: string | string[] | boolean = applyTooltipContentCallback(contentArray, props);
        if (typeof customText === 'boolean' && !customText) {
            return; // Don't show tooltip if event is canceled
        }
        else if (typeof customText !== 'boolean') {
            contentArray = customText as string[];
        }

        // Find tooltip location
        let location: { x: number, y: number } | null = null;
        void (lastData && (location = findSharedLocation(collection, lastData)));
        if (!location) {
            location = { x: chart.mouseX, y: chart.mouseY };
        }

        if (location && lastData) {
            applyTooltipDistance(location, lastData, chart);
            location.x = props.location?.x ?? location.x;
            location.y = props.location?.y ?? location.y;
        } else if (location) {
            location.x = props.location?.x ?? location.x;
            location.y = props.location?.y ?? location.y;
        }
        // Update tooltip data
        setTooltipData({
            header,
            content: contentArray,
            pointData: collection.length === 1 ? collection[0].point : lastData?.point,
            textStyle: props.textStyle as ChartFontProps
        });

        const now: number = Date.now();
        const timeSinceLastUpdate: number = now - lastUpdateTimeRef.current;
        const shouldUpdatePosition: boolean = timeSinceLastUpdate > 50; // Only update position every 50ms

        if (shouldUpdatePosition) {
            setTooltipLocation(location);
            lastUpdateTimeRef.current = now;
        }
        setShapes(newShapes);
        setPalette(newPalette);
        setCurrentPoints(collection);
        setTooltipVisible(true);
        // Show tooltip
        tooltipRef.current?.fadeIn();
    }

    /**
     * Finds the shared location of the tooltip when multiple points are grouped.
     *
     * @param {PointData[]} points - An array of PointData representing the grouped points.
     * @param {PointData} lastData - The last data point used for positioning.
     * @returns {{x: number, y: number} | null} The shared tooltip location or null if not available.
     */
    function findSharedLocation(points: PointData[], lastData: PointData): { x: number, y: number } | null {
        const chart: Chart = layoutRef.current.chart as Chart;

        //   Fixed location takes precedence - used when explicitly provided
        if (props.location && (props.location.x !== undefined || props.location.y !== undefined)) {
            return {
                x: props.location.x ?? 0,
                y: props.location.y ?? 0
            };
        }
        //  Follow pointer - tooltip tracks mouse position when enabled
        if (props.followPointer) {
            const mouseX: number = chart?.mouseX;
            const mouseY: number = chart?.mouseY;
            //  Guard against invalid values
            if (
                typeof mouseX === 'number' &&
                typeof mouseY === 'number' &&
                !isNaN(mouseX) &&
                !isNaN(mouseY)
            ) {
                // Return pointer position - Tooltip component will handle boundary detection
                // and smart positioning (left/right) based on available space
                return { x: mouseX, y: mouseY };
            }
        }
        //  Default positioning based on data point(s)
        if (points.length > 1) {
            const mouseValues: { valueX: number, valueY: number } = findMouseValues(lastData, chart);
            return {
                x: mouseValues.valueX,
                y: mouseValues.valueY
            };
        } else {
            return getSymbolLocation(points[0]);
        }
    }


    /**
     * Converts a value to a coefficient based on the axis configuration.
     *
     * @param {number} value - The value to convert to a coefficient.
     * @param {AxisModel} axis - The axis containing the range and scaling information.
     * @returns {number} The coefficient based on the axis configuration.
     */
    function valueToCoefficient(value: number | null, axis: AxisModel): number {
        const range: VisibleRangeProps = axis.visibleRange;
        const result: number = (value! - range.minimum) / (range.delta);
        const isInverse: boolean = axis.isAxisInverse;
        return isInverse ? (1 - result) : result;
    }

    /**
     * Calculates mouse values used for positioning the tooltip.
     *
     * @param {PointData} data - The data point containing X and Y values.
     * @param {Chart} chart - The chart containing layout and axis information.
     * @returns {{valueX: number, valueY: number}} The calculated mouse X and Y values.
     */
    function findMouseValues(data: PointData, chart: Chart): { valueX: number, valueY: number } {
        let valueX: number = 0;
        let valueY: number = 0;

        if (!chart.requireInvertedAxis) {
            valueX = valueToCoefficient(data.point.xValue, data.series.xAxis) * data.series.xAxis.rect.width
                + data.series.xAxis.rect.x;
            valueY = chart.mouseY;
        } else {
            valueY = (1 - valueToCoefficient(data.point.xValue, data.series.xAxis)) * data.series.xAxis.rect.height
                + data.series.xAxis.rect.y;
            valueX = chart.mouseX;
        }

        return { valueX, valueY };
    }

    /**
     * Calculates the marker height for tooltip offset
     *
     * @param {PointData} pointData - The point data to calculate marker height for
     * @returns {number} The calculated marker height
     */
    function findMarkerHeight(pointData: PointData): number {
        let markerHeight: number = 0;
        const series: SeriesProperties = pointData.series;
        markerHeight = (((series.marker?.visible) || ((shouldUseSharedTooltip || props.showNearestTooltip) &&
            (!series.isRectSeries || series.marker?.visible)) || series.type === 'Scatter') && series.marker?.shape !== 'Image' && series?.marker?.highlightable) ?
            ((series.marker?.height as number) + 2) / 2 + (2 * (series.marker?.border?.width || 0)) : 0;
        return markerHeight;
    }

    if (phase === 'measuring') {
        return null;
    }
    const chart: Chart = layoutRef.current.chart as Chart;
    chart.tooltipRef = tooltipRef;
    const tooltipTemplate: ChartTooltipTemplateProps = {
        x: tooltipData.pointData?.x,
        y: tooltipData.pointData?.y,
        tooltip: tooltipData.pointData?.tooltip,
        pointIndex: tooltipData.pointData?.index,
        seriesIndex: (tooltipData.pointData?.series as SeriesProperties)?.index
    } as ChartTooltipTemplateProps;
    const areaBounds: Rect = chart?.rect;
    // When followPointer is enabled, disable animation and set offset to 0
    const isFollowingPointer: boolean = (props.followPointer ?? false) && !props.location;
    const shouldDisableAnimation: boolean = chartCrosshair.enable || isFollowingPointer;
    const tooltipOffset: number = isFollowingPointer ? 0 : (currentPoints[0] ? findMarkerHeight(currentPoints[0]) : 0);

    if (shouldRenderSplitTooltip) {
        return (
            <Tooltip
                ref={tooltipRef}
                split={true}
                location={{ x: chart.mouseX, y: chart.mouseY }}
                header=""
                content={splitCollection.content}
                template={props.template}
                data={splitCollection.data}
                splitLocations={splitCollection.locations}
                splitClipBounds={splitCollection.clipBounds}
                seriesTypes={splitCollection.seriesTypes}
                enableShadow={false}
                showHeaderLine={false}
                shapes={props.showMarker ? splitCollection.shapes : []}
                palette={splitCollection.palette}
                shared={false}
                arrowPadding={7}
                offset={0}
                areaBounds={chart.chartAxislayout.seriesClipRect}
                availableSize={chart.availableSize}
                controlName="Chart"
                enableAnimation={shouldDisableAnimation ? false : props.enableAnimation}
                textStyle={props.textStyle as ChartFontProps}
                duration={props.duration}
                opacity={props.opacity}
                fill={props.fill}
                border={props.border}
                inverted={chart.requireInvertedAxis}
                theme={chart?.theme}
                enableRTL={chart?.locale === 'ar' ? false : chart?.enableRtl}
                markerSize={7}
            />
        );
    }

    return (
        <Tooltip
            ref={tooltipRef}
            location={tooltipLocation}
            header={tooltipData.header}
            content={tooltipData.content}
            template={props.template}
            data={tooltipTemplate}
            enableShadow={false}
            showHeaderLine={props.showHeaderLine}
            shapes={props.showMarker ? shapes : []}
            palette={palette}
            shared={shouldUseSharedTooltip}
            arrowPadding={currentPoints.length > 1 ||
                (props.location && (props.location.x !== undefined || props.location.y !== undefined)) ||
                isFollowingPointer ? 0 : 7}
            offset={tooltipOffset}
            areaBounds={areaBounds}
            isFixed={props.location && (props.location.x !== undefined || props.location.y !== undefined)}
            controlName="Chart"
            enableAnimation={shouldDisableAnimation ? false : props.enableAnimation}
            textStyle={tooltipData.textStyle}
            // isTextWrap={true}
            duration={props.duration}
            opacity={props.opacity}
            fill={props.fill}
            border={props.border}
            inverted={(chart.requireInvertedAxis && currentPoints?.[0]?.series?.isRectSeries) || isFollowingPointer}
            theme={chart?.theme}
            enableRTL={chart?.locale === 'ar' ? false : chart?.enableRtl}
            markerSize={7}
        />
    );
};

/**
 * Applies a custom tooltip content callback to modify the tooltip's appearance or content.
 *
 * @param {string | string[] | boolean} text - The original tooltip content, which can be a string or an array of strings.
 * @param {ChartTooltipProps} tooltipProps - The tooltip configuration object that may contain a custom content callback.
 * @returns {string} The modified tooltip content as a string, array of strings, or boolean.
 *
 * @private
 */
export function applyTooltipContentCallback(
    text: string | string[],
    tooltipProps: ChartTooltipProps
): string | string[] | boolean {
    const contentCallback: TooltipContentFunction = tooltipProps.formatter as TooltipContentFunction;
    if (contentCallback && typeof contentCallback === 'function') {
        try {
            const customProps: string | string[] | boolean = contentCallback(text);
            return customProps;
        } catch (error) {
            return text;
        }
    }
    return text;
}

/**
 * Renders tooltip for waterfall series
 *
 * @param {PointData} data - The data object containing point and series information.
 * @param {ChartLocationProps} location - Determines the location of tooltip should indicates the data point.
 * @returns {{x: number, y: number} | null} The calculated symbol location or null if not available.
 * @private
 */
export function getWaterfallRegion(
    data: PointData,
    location: ChartLocationProps
): { x: number; y: number } {
    const point: Points = data.point;
    if (!point.regions || !point.regions[0]) {
        return location;
    }
    const isNegative: boolean = (point.yValue as number) < 0;
    if (!data.series.chart.requireInvertedAxis) {
        location.y = isNegative ? location.y - point.regions[0].height : location.y;
    } else {
        location.x = isNegative ? location.x + (data.series.chart.enableRtl ? -point.regions[0].width : point.regions[0].width)
            : location.x;
    }
    return location;
}
