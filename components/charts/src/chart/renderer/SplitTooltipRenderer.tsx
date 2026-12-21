import type {
    ChartLocationProps,
    ChartTooltipProps,
    ChartTooltipTemplateProps
} from '../base/interfaces';
import type {
    Chart,
    Rect
} from '../chart-area/chart-interfaces';
import type { ChartMarkerShape } from '../base/enum';
import {
    getClosestX,
    getCommonXValues
} from '../utils/helper';
import type { PointData } from './TooltipRenderer';

/**
 * Defines the content add visual information collected for split-tooltip rendering.
 *
 * @private
 */
export interface SplitTooltipCollection {
    content: string[];
    locations: ChartLocationProps[];
    clipBounds: Rect[];
    seriesTypes: string[];
    shapes: ChartMarkerShape[];
    palette: string[];
    data: ChartTooltipTemplateProps[];
    points: PointData[];
}

/**
 * Represents an empty s*lit-tooltip collection used when n* valid
 * tooltip points are avail*ble.
 *
 * @private
 */
export const EMPTY_SPLIT_COLLECTION: SplitTooltipCollection = {
    content: [],
    locations: [],
    clipBounds: [],
    seriesTypes: [],
    shapes: [],
    palette: [],
    data: [],
    points: []
};

/**
 * Defines the dependencies required to collect and render
 * split-tooltip content.
 *
 * @private
 */
export interface SplitTooltipRendererDependencies {
    getTooltipText: (
        data: PointData,
        isLast: boolean
    ) => string;

    getSymbolLocation: (
        data: PointData
    ) => ChartLocationProps | null;

    getShapeForSeries: (
        data: PointData
    ) => ChartMarkerShape;

    findColor: (
        data: PointData
    ) => string;

    formatPointValue: (
        value: object | number,
        axis: PointData['series']['yAxis'],
        isXPoint: boolean,
        isYPoint: boolean
    ) => string;

    applyTooltipContentCallback: (
        text: string | string[],
        tooltipProps: ChartTooltipProps
    ) => string | string[] | boolean;

    fadeOut: () => void;
    fadeIn: () => void;
    setSplitCollection: (collection: SplitTooltipCollection) => void;
    setCurrentPoints: (points: PointData[]) => void;
    setTooltipVisible: (visible: boolean) => void;
}



/**
 * Collects and renders split-tooltip entries for eligible visible series.
 *
 * Selects the closest valid point from each tooltip-enabled series. When
 * `showNearestPoint` is disabled, the collection is limited to points that
 * share the selected reference point's X-value.
 *
 * Formats the tooltip content, resolves the visual properties of each point,
 * and updates the split-tooltip rendering state. The current split tooltip is
 * cleared when no valid points can be rendered or when the tooltip content
 * callback cancels rendering.
 *
 * @param {Chart} chart - Chart instance containing the visible series and
 * current pointer coordinates.
 * @param {ChartTooltipProps} props - Tooltip configuration used for point
 * filtering, content formatting, and split-tooltip behavior.
 * @param {SplitTooltipRendererDependencies} dependencies - Helper functions
 * and state update callbacks used to render the split tooltip.
 * @returns {void} This function does not return a value.
 *
 * @private
 */
export function renderSplitTooltip(
    chart: Chart,
    props: ChartTooltipProps,
    dependencies: SplitTooltipRendererDependencies
): void {
    const clearSplitTooltip: () => void = (): void => {
        dependencies.fadeOut();
        dependencies.setSplitCollection(EMPTY_SPLIT_COLLECTION);
        dependencies.setCurrentPoints([]);
        dependencies.setTooltipVisible(false);
    };

    const dataCollection: PointData[] = [];
    let lastData: PointData | null = null;
    let tempData: PointData | null = null;
    let closestXValue: number = Number.MAX_VALUE;
    let closestYValue: number = Number.MAX_VALUE;

    const commonXValues: number[] =
        getCommonXValues(chart.visibleSeries);

    for (const series of chart.visibleSeries) {
        if (!series.visible || !series.enableTooltip) {
            continue;
        }

        const data: PointData | null =
            getClosestX(
                chart,
                series,
                commonXValues
            );

        if (
            !data?.point?.symbolLocations?.length ||
            !data.series.clipRect
        ) {
            continue;
        }

        if (!data.point.symbolLocations[0]) {
            continue;
        }

        const pointXValue: number =
            chart.requireInvertedAxis
                ? chart.mouseY - data.series.clipRect.y
                : chart.mouseX - data.series.clipRect.x;

        const pointYValue: number =
            chart.requireInvertedAxis
                ? chart.mouseX -
                data.series.clipRect.x
                : chart.mouseY -
                data.series.clipRect.y;

        const xDistance: number =
            Math.abs(
                pointXValue -
                data.point.symbolLocations[0].x
            );

        const yDistance: number =
            Math.abs(
                data.point.symbolLocations[0].y -
                pointYValue
            );

        if (
            xDistance <= closestXValue &&
            yDistance <
                Math.abs(
                    closestYValue - pointYValue
                )
        ) {
            closestXValue = xDistance;
            closestYValue =
                data.point.symbolLocations[0].y;
            tempData = data;
        }

        lastData = tempData || data;
        dataCollection.push(data);
    }

    if (!lastData || dataCollection.length === 0) {
        clearSplitTooltip();
        return;
    }

    const collection: PointData[] =
    props.showNearestPoint
        ? dataCollection
        : dataCollection.filter(
            (data: PointData): boolean =>
                data.point.xValue ===
                lastData.point.xValue
        );

    let content: string[] = collection.map(
        (
            data: PointData,
            index: number
        ): string => {
            if (
                props.format ||
                data.series.tooltipFormat
            ) {
                return dependencies.getTooltipText(
                    data,
                    index === collection.length - 1
                );
            }


            const seriesType: string =
                String(data.series.type);

            const isRangeSeries: boolean = seriesType === 'RangeColumn' ||
                seriesType === 'RangeArea' || seriesType === 'RangeStepArea' ||
                seriesType === 'SplineRangeArea';

            if (isRangeSeries) {
                const lowValue: Object = data.point.low;
                const highValue: Object = data.point.high;

                if ( typeof lowValue === 'number' && typeof highValue === 'number' )
                {
                    const formattedLow: string =
                        dependencies.formatPointValue(
                            lowValue,
                            data.series.yAxis,
                            false,
                            true
                        );

                    const formattedHigh: string =
                        dependencies.formatPointValue(
                            highValue,
                            data.series.yAxis,
                            false,
                            true
                        );

                    return `${data.series.name
                    } : <b>${formattedLow
                    } - ${formattedHigh
                    }</b>`;
                }
            }

            const yValue: number | null =
                data.point.yValue;

            if (typeof yValue !== 'number') {
                return `${data.series.name} : <b></b>`;
            }

            const formattedValue: string =
                dependencies.formatPointValue(
                    yValue,
                    data.series.yAxis,
                    false,
                    true
                );

            return `${
                data.series.name
            } : <b>${formattedValue}</b>`;
        }
    );

    const customText: string | string[] | boolean =
        dependencies.applyTooltipContentCallback(
            content,
            props
        );

    if (
        typeof customText === 'boolean' &&
        !customText
    ) {
        clearSplitTooltip();
        return;
    }

    if (typeof customText !== 'boolean') {
        content = Array.isArray(customText)
            ? customText
            : [customText];
    }

    const locations: ChartLocationProps[] = [];
    const clipBounds: Rect[] = [];
    const seriesTypes: string[] = [];
    const shapes: ChartMarkerShape[] = [];
    const palette: string[] = [];
    const templateData: ChartTooltipTemplateProps[] = [];
    const renderedPoints: PointData[] = [];

    for (const data of collection) {
        const symbolLocation: ChartLocationProps | null =
            dependencies.getSymbolLocation(data);

        if (
            !symbolLocation ||
            !data.series.clipRect
        ) {
            continue;
        }

        locations.push({
            x:
                symbolLocation.x -
                data.series.clipRect.x,
            y:
                symbolLocation.y -
                data.series.clipRect.y
        });

        clipBounds.push(data.series.clipRect);
        seriesTypes.push(
            String(data.series.type)
        );
        shapes.push(
            dependencies.getShapeForSeries(data)
        );
        palette.push(
            dependencies.findColor(data)
        );
        renderedPoints.push(data);

        const xValue: number | null | undefined =
            data.point.xValue;

        const yValue: number | null | undefined =
            data.point.yValue;

        if (
            typeof xValue === 'number' &&
            typeof yValue === 'number'
        ) {
            const currentTemplateData:
            ChartTooltipTemplateProps = {
                x: xValue,
                y: yValue,
                tooltip: data.point.tooltip,
                pointIndex: data.point.index,
                seriesIndex: data.series.index
            };

            templateData.push(
                currentTemplateData
            );
        }
    }

    if (renderedPoints.length === 0) {
        clearSplitTooltip();
        return;
    }

    dependencies.setSplitCollection({
        content,
        locations,
        clipBounds,
        seriesTypes,
        shapes,
        palette,
        data: templateData,
        points: renderedPoints
    });
    dependencies.setCurrentPoints(renderedPoints);
    dependencies.setTooltipVisible(true);
    dependencies.fadeIn();
}

export default renderSplitTooltip;
