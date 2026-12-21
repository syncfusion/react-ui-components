/**
 * Range Navigator series: data processing (EJ2 `RangeSeries.processJsonData`) and
 * Line / Area / StepLine / Spline / SplineArea / Column geometry, clip paths, theme colours and clip-rect animation.
 */
import { memo, useLayoutEffect, useRef, type JSX, type NamedExoticComponent } from 'react';
import type {
    AxisModel, DataPoint, ProcessedData, ProcessedSeries, ResolvedConfig, ResolvedSeries, SeriesRenderModel
} from '../base/internal-interfaces';
import type { Rect } from '../base/interfaces';
import { animate, arrayItem, getPoint, getValue, linearEffect, n, type RangeDataValue } from '../utils/helper';
import { getSeriesColor } from '../utils/theme';
import type { RangeNavigatorThemeValue } from '../base/enum';

/* ------------------------------------------------------------------ */
/* Data processing                                                     */
/* ------------------------------------------------------------------ */

/**
 * EJ2 `processJsonData` for all series (or the root data source in light-weight mode).
 * Input records are never mutated; DataPoint objects are internal.
 *
 * @param {ResolvedConfig} config - Parameter description
 *
 * @param {(object[] | null)[]} rows - Data rows for each series.
 * @returns {ProcessedData} The processed series data.
 * @private
 */
export function processData(config: ResolvedConfig, rows: (object[] | null)[]): ProcessedData {
    const result: ProcessedData = {
        series: [], sliderPoints: [], xMin: Infinity, xMax: -Infinity, yMin: Infinity, yMax: -Infinity,
        labels: [], indexLabels: {}
    };
    const dateCategoryIndices: Map<string, number> = new Map();
    const valueType: string = config.valueType;
    const isDateTime: boolean = valueType.indexOf('DateTime') > -1;
    const isDateTimeCategory: boolean = valueType === 'DateTimeCategory';
    type ProcessRows = (viewData: object[], series?: ResolvedSeries) => DataPoint[];
    const process: ProcessRows = (viewData: object[], series?: ResolvedSeries): DataPoint[] => {
        const points: DataPoint[] = [];
        const xName: string | null = (series && series.xName) || config.xName;
        const yName: string | null = (series && series.yName) || config.yName;
        for (let index: number = 0; index < viewData.length; index++) {
            const record: object = arrayItem(viewData, index);
            const rawX: RangeDataValue = getValue(xName, record);
            const rawY: RangeDataValue = getValue(yName, record);
            const point: DataPoint = {
                x: rawX as Date | number | string,
                y: +(rawY as number),
                xValue: NaN,
                yValue: +(rawY as number),
                visible: true,
                index,
                record
            };
            if (isDateTime) {
                if (typeof rawX === 'number' && isFinite(rawX)) {
                    point.xValue = rawX;
                } else if (rawX instanceof Date) {
                    point.xValue = rawX.getTime();
                } else {
                    const parsedDate: Date = new Date(rawX as string);
                    point.x = parsedDate;
                    if (isNaN(parsedDate.getTime())) { continue; }
                    point.xValue = parsedDate.getTime();
                }
                if (isDateTimeCategory) {
                    const key: string = point.xValue.toString();
                    let categoryIndex: number | undefined = dateCategoryIndices.get(key);
                    if (categoryIndex === undefined) {
                        categoryIndex = result.labels.length;
                        dateCategoryIndices.set(key, categoryIndex);
                        Object.defineProperty(result.indexLabels, key, {
                            configurable: true, enumerable: true, value: categoryIndex, writable: true
                        });
                        result.labels.push(key);
                    }
                    point.xValue = categoryIndex;
                }
            } else {
                point.xValue = +(rawX as number);
            }
            if (valueType === 'Double' || valueType === 'Logarithmic') {
                if (rawX === null || rawX === undefined || rawY === null || rawY === undefined ||
                    isNaN(point.xValue) || isNaN(point.yValue)) {
                    continue;
                }
                if (valueType === 'Logarithmic' && point.xValue <= 0) { continue; }
            }
            if (isNaN(point.yValue)) {
                // Point without a y value: kept for the x range / selected data, excluded from geometry.
                point.visible = false;
            }
            points.push(point);
            const xValue: number = point.xValue;
            if (xValue < result.xMin) { result.xMin = xValue; }
            if (xValue > result.xMax) { result.xMax = xValue; }
            if (point.visible) {
                if (point.yValue < result.yMin) { result.yMin = point.yValue; }
                if (point.yValue > result.yMax) { result.yMax = point.yValue; }
            }
            result.sliderPoints.push(point);
        }
        return points;
    };
    if (config.series.length) {
        config.series.forEach((series: ResolvedSeries, index: number) => {
            result.series.push({ config: series, points: process(arrayItem(rows, index) || [], series) });
        });
    } else {
        process(arrayItem(rows, 0) || []);
    }
    return result;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

/**
 * Builds the SVG path for a line series.
 *
 * @param {DataPoint[]} points - Processed data points
 *
 * @param {AxisModel} xAxis - Resolved X-axis model
 * @param {AxisModel} yAxis - Resolved Y-axis model
 * @returns {void} SVG path data
 * @private
 */
function linePath(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): string {
    let direction: string = '';
    let start: boolean = true;
    for (const point of points) {
        if (point.visible) {
            const pointPosition: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
            direction += (start ? 'M' : 'L') + ' ' + pointPosition.x + ' ' + pointPosition.y + ' ';
            start = false;
        } else {
            start = true;
        }
    }
    return direction;
}

/**
 * Builds the SVG path for a step line series.
 *
 * @param {DataPoint[]} points - Processed data points
 *
 * @param {AxisModel} xAxis - Resolved X-axis model
 * @param {AxisModel} yAxis - Resolved Y-axis model
 * @returns {void} SVG path data
 * @private
 */
function stepLinePath(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): string {
    let direction: string = '';
    let startPoint: string = 'M';
    let prevPoint: DataPoint | null = null;
    for (let index: number = 0; index < points.length; index++) {
        const point: DataPoint = arrayItem(points, index);
        if (point.visible) {
            const nextPoint: DataPoint = arrayItem(points, index + 1);
            if (startPoint === 'M' && (!nextPoint || !nextPoint.visible)) {
                direction = '';
            }
            if (prevPoint != null) {
                const point2: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
                const point1: { x: number; y: number; } = getPoint(prevPoint.xValue, prevPoint.yValue, xAxis, yAxis);
                // EJ2 GetStepLineDirection (default 'Left' step)
                direction = direction.concat(startPoint + ' ' + point1.x + ' ' + point1.y +
                    'L ' + point2.x + ' ' + point1.y + ' L ' + point2.x + ' ' + point2.y + ' ');
                startPoint = 'L';
            } else {
                const point1: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
                direction = direction.concat(startPoint + ' ' + point1.x + ' ' + point1.y + ' ');
                startPoint = 'L';
            }
            if (direction === '') {
                const segmentStart: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
                direction = 'M ' + segmentStart.x + ' ' + segmentStart.y;
            }
            prevPoint = point;
        } else {
            prevPoint = null;
            startPoint = 'M';
        }
    }
    if (points.length > 0) {
        const last: DataPoint = points[points.length - 1];
        if (last.visible) {
            const point1: { x: number; y: number; } = getPoint(last.xValue, last.yValue, xAxis, yAxis);
            direction = direction.concat(startPoint + ' ' + point1.x + ' ' + point1.y + ' ');
        }
    }
    return direction;
}

/**
 * Converts a visible point segment into a Catmull-Rom spline path.
 * Missing points split the path so gaps are never bridged.
 *
 * @param {DataPoint[]} points - Processed data points.
 * @param {AxisModel} xAxis - Resolved X-axis model.
 * @param {AxisModel} yAxis - Resolved Y-axis model.
 * @returns {string} SVG path data using cubic Bézier segments.
 * @private
 */
function splinePath(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): string {
    let path: string = '';
    let segment: Array<{ x: number; y: number }> = [];
    const flushSegment: () => void = (): void => {
        if (!segment.length) { return; }
        path += 'M ' + segment[0].x + ' ' + segment[0].y + ' ';
        if (segment.length === 2) {
            path += 'L ' + segment[1].x + ' ' + segment[1].y + ' ';
        } else {
            for (let index: number = 0; index < segment.length - 1; index++) {
                const previous: { x: number; y: number } = arrayItem(segment, Math.max(0, index - 1));
                const current: { x: number; y: number } = arrayItem(segment, index);
                const next: { x: number; y: number } = arrayItem(segment, index + 1);
                const following: { x: number; y: number } = arrayItem(segment, Math.min(segment.length - 1, index + 2));
                const control1: { x: number; y: number } = {
                    x: current.x + (next.x - previous.x) / 6,
                    y: current.y + (next.y - previous.y) / 6
                };
                const control2: { x: number; y: number } = {
                    x: next.x - (following.x - current.x) / 6,
                    y: next.y - (following.y - current.y) / 6
                };
                path += 'C ' + control1.x + ' ' + control1.y + ' ' + control2.x + ' ' + control2.y + ' ' + next.x + ' ' + next.y + ' ';
            }
        }
        segment = [];
    };
    for (const point of points) {
        if (!point.visible) {
            flushSegment();
            continue;
        }
        segment.push(getPoint(point.xValue, point.yValue, xAxis, yAxis));
    }
    flushSegment();
    return path;
}

/**
 * Builds the smooth area fill and data-line border paths for a SplineArea series.
 *
 * @param {DataPoint[]} points - Processed data points.
 * @param {AxisModel} xAxis - Resolved X-axis model.
 * @param {AxisModel} yAxis - Resolved Y-axis model.
 * @returns {object} Fill and border SVG paths.
 * @private
 */
function splineAreaPaths(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): { area: string; border: string } {
    const origin: number = Math.max(yAxis.visibleRange.min, 0);
    let area: string = '';
    let border: string = '';
    let segment: DataPoint[] = [];
    const flushSegment: () => void = (): void => {
        if (!segment.length) { return; }
        const curve: string = splinePath(segment, xAxis, yAxis);
        const first: DataPoint = segment[0];
        const last: DataPoint = segment[segment.length - 1];
        const firstOrigin: { x: number; y: number } = getPoint(first.xValue, origin, xAxis, yAxis);
        const lastOrigin: { x: number; y: number } = getPoint(last.xValue, origin, xAxis, yAxis);
        area += 'M ' + firstOrigin.x + ' ' + firstOrigin.y + ' ' + curve.slice(curve.indexOf('M ') + 2) +
            'L ' + lastOrigin.x + ' ' + lastOrigin.y + ' Z ';
        border += curve;
        segment = [];
    };
    for (const point of points) {
        if (!point.visible) {
            flushSegment();
        } else {
            segment.push(point);
        }
    }
    flushSegment();
    return { area, border };
}

/**
 * Builds rectangular column paths. Column widths are based on the nearest X spacing.
 *
 * @param {DataPoint[]} points - Processed data points.
 * @param {AxisModel} xAxis - Resolved X-axis model.
 * @param {AxisModel} yAxis - Resolved Y-axis model.
 * @returns {string} SVG path data for all visible columns.
 * @private
 */
function columnPath(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): string {
    const visible: DataPoint[] = points.filter((point: DataPoint) => point.visible);
    if (!visible.length) { return ''; }
    const positions: Array<{ x: number; y: number }> = visible.map((point: DataPoint) =>
        getPoint(point.xValue, point.yValue, xAxis, yAxis));
    const origin: number = Math.max(yAxis.visibleRange.min, 0);
    const originY: number = getPoint(visible[0].xValue, origin, xAxis, yAxis).y;
    let path: string = '';
    positions.forEach((position: { x: number; y: number }, index: number) => {
        const previous: number | undefined = positions[index - 1]?.x;
        const next: number | undefined = positions[index + 1]?.x;
        const distances: number[] = [];
        if (previous !== undefined) { distances.push(Math.abs(position.x - previous)); }
        if (next !== undefined) { distances.push(Math.abs(next - position.x)); }
        const columnWidth: number = Math.max(1, (distances.length ? Math.min(...distances) : 10) * 0.8);
        const left: number = position.x - columnWidth / 2;
        const right: number = position.x + columnWidth / 2;
        path += 'M ' + left + ' ' + originY + ' L ' + left + ' ' + position.y +
            ' L ' + right + ' ' + position.y + ' L ' + right + ' ' + originY + ' Z ';
    });
    return path;
}

/**
 * Builds the area fill and data-line border paths for an Area series.
 *
 * @param {DataPoint[]} points - Processed data points.
 * @param {AxisModel} xAxis - Resolved X-axis model.
 * @param {AxisModel} yAxis - Resolved Y-axis model.
 * @returns {object} Fill and border SVG paths.
 * @private
 */
function areaPaths(points: DataPoint[], xAxis: AxisModel, yAxis: AxisModel): { area: string; border: string } {
    let direction: string = '';
    let startPoint: { x: number; y: number } | null = null;
    const origin: number = Math.max(yAxis.visibleRange.min, 0);
    for (let index: number = 0; index < points.length; index++) {
        const point: DataPoint = arrayItem(points, index);
        if (point.visible) {
            if (startPoint === null) {
                // EJ2 getAreaPathDirection(..., startPoint, 'M') only emits the origin for a new segment.
                const originPoint: { x: number; y: number; } = getPoint(point.xValue, origin, xAxis, yAxis);
                direction += 'M ' + originPoint.x + ' ' + originPoint.y + ' ';
                startPoint = { x: point.xValue, y: origin };
            }
            const dataPoint: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
            direction += 'L ' + dataPoint.x + ' ' + dataPoint.y + ' ';
            const nextPoint: DataPoint = arrayItem(points, index + 1);
            if (nextPoint && !nextPoint.visible) {
                // EJ2 getAreaEmptyDirection: close the segment back to the origin.
                const closingOriginPoint: { x: number; y: number; } = getPoint(point.xValue, origin, xAxis, yAxis);
                const segmentStartPoint: { x: number; y: number; } = getPoint(startPoint.x, startPoint.y, xAxis, yAxis);
                direction += 'L ' + closingOriginPoint.x + ' ' + closingOriginPoint.y + ' L ' + segmentStartPoint.x + ' ' + segmentStartPoint.y + ' ';
                startPoint = null;
            }
        }
    }
    let area: string = '';
    if (direction !== '' && points.length) {
        const last: DataPoint = points[points.length - 1];
        const lastOriginPoint: { x: number; y: number; } = getPoint(last.xValue, origin, xAxis, yAxis);
        area = direction + 'L ' + lastOriginPoint.x + ' ' + lastOriginPoint.y + ' ';
    }
    // EJ2 removeEmptyPointsBorder: the border follows the data line only (no origin segments).
    let border: string = '';
    let segment: boolean = false;
    for (const point of points) {
        if (point.visible) {
            const borderPoint: { x: number; y: number; } = getPoint(point.xValue, point.yValue, xAxis, yAxis);
            border += (segment ? 'L ' : 'M ') + borderPoint.x + ' ' + borderPoint.y + ' ';
            segment = true;
        } else {
            segment = false;
        }
    }
    return { area, border };
}

/**
 * EJ2 `RangeSeries.renderSeries` → render models.
 *
 * @param {ResolvedConfig} config The resolved configuration
 * @param {ProcessedData} data The processed data
 * @param {AxisModel} xAxis The X axis model
 * @param {AxisModel} yAxis The Y axis model
 * @param {Rect} bounds The bounds rectangle
 * @param {RangeNavigatorThemeValue} theme The theme value
 * @param {boolean} animateSeries Whether to animate series
 * @returns {SeriesRenderModel[]} The computed result.
 * @private
 */
export function buildSeriesModels(config: ResolvedConfig, data: ProcessedData, xAxis: AxisModel, yAxis: AxisModel,
                                  bounds: Rect, theme: RangeNavigatorThemeValue, animateSeries: boolean): SeriesRenderModel[] {
    const colors: string[] = getSeriesColor(theme);
    return data.series.map((series: ProcessedSeries, index: number) => {
        const seriesConfig: ResolvedSeries = series.config;
        if (config.valueType === 'DateTimeCategory') {
            for (const point of series.points) {
                const categoryValue: string = String(
                    point.x instanceof Date ? point.x.getTime() : new Date(point.x as string).getTime()
                );
                point.xValue = xAxis.labels.indexOf(categoryValue);
            }
        }
        const interior: string = seriesConfig.fill || colors[index % colors.length];
        const clipRect: Rect = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
        const axisX: AxisModel = { ...xAxis, rect: clipRect };
        const axisY: AxisModel = { ...yAxis, rect: clipRect };
        let path: string = '';
        let borderPath: string | null = null;
        if (seriesConfig.type === 'Area' || seriesConfig.type === 'SplineArea') {
            const paths: { area: string; border: string } = seriesConfig.type === 'SplineArea'
                ? splineAreaPaths(series.points, axisX, axisY)
                : areaPaths(series.points, axisX, axisY);
            path = paths.area;
            if (seriesConfig.border.width !== 0) {
                borderPath = paths.border;
            }
        } else if (seriesConfig.type === 'StepLine') {
            path = stepLinePath(series.points, axisX, axisY);
        } else if (seriesConfig.type === 'Spline') {
            path = splinePath(series.points, axisX, axisY);
        } else if (seriesConfig.type === 'Column') {
            path = columnPath(series.points, axisX, axisY);
        } else {
            path = linePath(series.points, axisX, axisY);
        }
        return {
            index,
            key: seriesConfig.key,
            clipRect,
            type: seriesConfig.type,
            path,
            fill: seriesConfig.type === 'Area' || seriesConfig.type === 'SplineArea' || seriesConfig.type === 'Column' ? interior : 'transparent',
            strokeWidth: seriesConfig.type === 'Area' || seriesConfig.type === 'SplineArea' || seriesConfig.type === 'Column' ? 0 : seriesConfig.width,
            stroke: seriesConfig.type === 'Area' || seriesConfig.type === 'SplineArea' || seriesConfig.type === 'Column' ? 'transparent' : interior,
            opacity: seriesConfig.opacity,
            dashArray: seriesConfig.dashArray,
            borderPath,
            borderWidth: seriesConfig.border.width ? seriesConfig.border.width : 0,
            borderColor: seriesConfig.border.color ? seriesConfig.border.color : interior,
            borderDashArray: seriesConfig.border.dashArray || '',
            animate: seriesConfig.animation.enable && animateSeries,
            animationDuration: seriesConfig.animation.duration,
            animationDelay: seriesConfig.animation.delay
        };
    });
}

/**
 * EJ2 `drawSeriesBorder` path.
 *
 * @param {Rect} bounds - Parameter description
 * @returns {string} The computed result.
 * @private
 */
export function seriesBorderPath(bounds: Rect): string {
    return 'M ' + (bounds.x) + ' ' + (bounds.y) + ' L ' + (bounds.x + bounds.width) + ' ' + bounds.y +
        'L' + (bounds.x + bounds.width) + ' ' + (bounds.y + bounds.height) + ' L ' + (bounds.x) + ' ' + (bounds.y + bounds.height) + 'Z';
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface SeriesGroupProps {
    id: string;
    model: SeriesRenderModel;
    rtl: boolean;
    version: number;
}

const SeriesGroup: NamedExoticComponent<SeriesGroupProps> = memo(function SeriesGroup(props: SeriesGroupProps): JSX.Element {
    const { id, model, rtl } = props;
    const clipRectRef: React.RefObject<SVGRectElement | null> = useRef<SVGRectElement>(null);
    const clipId: string = id + '_RangeSeriesClipRect_' + model.index;
    useLayoutEffect(() => {
        const clipRect: SVGRectElement | null = clipRectRef.current;
        if (!model.animate || !clipRect) { return undefined; }
        // EJ2 doLinearAnimation: scale the clip rect horizontally from the start edge.
        const width: number = model.clipRect.width;
        const xCenter: number = rtl ? width : 0;
        clipRect.style.visibility = 'hidden';
        const cancel: () => void = animate({
            duration: model.animationDuration,
            delay: model.animationDelay,
            progress: (timeStamp: number, duration: number) => {
                clipRect.style.visibility = 'visible';
                const value: number = linearEffect(timeStamp, 0, width, duration);
                clipRect.setAttribute('transform', 'translate(' + xCenter + ' 0) scale(' + (width ? value / width : 1) + ', 1) translate(' + (-xCenter) + ' 0)');
            },
            end: () => {
                clipRect.style.visibility = 'visible';
                clipRect.setAttribute('transform', 'translate(0,0)');
            }
        });
        return () => {
            cancel();
            clipRect.style.visibility = 'visible';
            clipRect.removeAttribute('transform');
        };
    }, [props.version, model.animate, model.animationDuration, model.animationDelay, model.clipRect.width, rtl]);
    return (
        <g id={id + 'SeriesGroup' + model.index} transform={'translate(' + n(model.clipRect.x) + ',' + n(model.clipRect.y) + ')'}
            clipPath={'url(#' + clipId + ')'}>
            <defs>
                <clipPath id={clipId}>
                    <rect ref={clipRectRef} id={clipId + '_Rect'} x={0} y={0} width={Math.max(n(model.clipRect.width), 0)}
                        height={Math.max(n(model.clipRect.height), 0)} fill="transparent" stroke="Gray" strokeWidth={1} opacity={1} />
                </clipPath>
            </defs>
            <path id={id + '_Series_' + model.index} fill={model.fill} strokeWidth={model.strokeWidth} stroke={model.stroke}
                opacity={model.opacity} strokeDasharray={model.dashArray || undefined} d={model.path || undefined} />
            {model.borderPath !== null && (
                <path id={id + '_Series_border_' + model.index} fill="transparent" strokeWidth={model.borderWidth}
                    stroke={model.borderColor} opacity={1} strokeDasharray={model.borderDashArray || undefined}
                    d={model.borderPath || undefined} />
            )}
        </g>
    );
});
/** @private */

export interface RangeSeriesRendererProps {
    id: string;
    series: SeriesRenderModel[];
    rtl: boolean;
    version: number;
    borderPath: string | null;
    borderColor: string;
    borderWidth: number;
    borderDashArray: string;
}

/**
 * Renders `{id}_chart` and `{id}_SeriesBorder`.
 *
 * @param {RangeSeriesRendererProps} props - Parameter description
 * @returns {JSX.Element} The computed result.
 * @private
 */
export function RangeSeriesRenderer(props: RangeSeriesRendererProps): JSX.Element {
    const { id } = props;
    return (
        <>
            <g id={id + '_chart'}>
                {props.series.map((model: SeriesRenderModel) => (
                    <SeriesGroup key={model.key} id={id} model={model} rtl={props.rtl} version={props.version} />
                ))}
            </g>
            {props.borderPath !== null && (
                <path id={id + '_SeriesBorder'} fill="transparent" strokeWidth={props.borderWidth} stroke={props.borderColor}
                    opacity={1} strokeDasharray={props.borderDashArray || undefined} d={props.borderPath} />
            )}
        </>
    );
}
