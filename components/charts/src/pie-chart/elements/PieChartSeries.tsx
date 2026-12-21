import { useContext, useEffect, useMemo } from 'react';
import { ChartContext, ChartProviderChildProps } from '../layout/ChartProvider';
import { SeriesProperties } from '../base/internal-interfaces';
import * as React from 'react';
import { defaultChartConfigs } from '../base/default-properties';
import { PieChartDataLabelProps, PieChartGradientColorStopProps, PieChartLinearGradientProps, PieChartRadialGradientProps, PieChartSeriesProps } from '../base/interfaces';
import { ChartGradientColorStopProps } from '../../chart/base/interfaces';
import { parseStops } from '../../chart/utils/gradient/gradientParsing';
import { getSeriesGradientFill } from '../renderer/series-renderer/series-helper';
import { PieChartDataLabel } from './PieChartDataLabel';

/**
 * Represents the props for the SeriesCollection component.
 */
interface PieSeriesCollectionProps {
    children?: React.ReactNode;
}

/**
 * Acts as a container for Pie Chart series components.
 *
 * @param {PieSeriesCollectionProps} props - Props containing child series components.
 * @returns {null} This component does not render visible content.
 */
export const PieChartSeriesCollection: React.FC<PieSeriesCollectionProps> = (
    props: PieSeriesCollectionProps
): null => {
    const context: ChartProviderChildProps = useContext(ChartContext);

    const seriesCollection: PieChartSeriesProps[] = useMemo(() => {
        const seriesElements: React.ReactElement<PieChartSeriesProps>[] =
            React.Children.toArray(props.children).filter(
                (child: React.ReactNode): child is React.ReactElement<PieChartSeriesProps> =>
                    React.isValidElement<PieChartSeriesProps>(child) &&
                    child.type === PieChartSeries
            );

        return seriesElements.map(
            (seriesElement: React.ReactElement<PieChartSeriesProps>): PieChartSeriesProps => {
                const seriesProps: PieChartSeriesProps = seriesElement.props;
                const dataLabelElement: React.ReactElement<PieChartDataLabelProps> | undefined =
                    React.Children.toArray(seriesProps.children).find(
                        (child: React.ReactNode): child is React.ReactElement<PieChartDataLabelProps> =>
                            React.isValidElement<PieChartDataLabelProps>(child) &&
                            child.type === PieChartDataLabel
                    );

                const dataLabel: PieChartDataLabelProps = {
                    ...defaultChartConfigs.ChartDataLabel,
                    ...(dataLabelElement?.props || {}),
                    border: {
                        ...defaultChartConfigs.ChartDataLabel.border,
                        ...(dataLabelElement?.props.border || {})
                    },
                    font: {
                        ...defaultChartConfigs.ChartDataLabel.font,
                        ...(dataLabelElement?.props.font || {})
                    },
                    connectorStyle: {
                        ...defaultChartConfigs.ChartDataLabel.connectorStyle,
                        ...(dataLabelElement?.props.connectorStyle || {})
                    }
                };

                const series: SeriesProperties = {
                    ...defaultChartConfigs.ChartSeries,
                    ...seriesProps,
                    border: {
                        ...defaultChartConfigs.ChartSeries.border,
                        ...(seriesProps.border || {})
                    },
                    animation: {
                        ...defaultChartConfigs.ChartSeries.animation,
                        ...(seriesProps.animation || {})
                    },
                    accessibility: {
                        ...defaultChartConfigs.ChartSeries.accessibility,
                        ...(seriesProps.accessibility || {})
                    },
                    dataLabel
                } as SeriesProperties;

                const gradientPayload: PieGradientPayload | null =
                    extractPieGradient(seriesProps.children);
                if (gradientPayload) {
                    series.gradientProps = gradientPayload.gradientProps;
                    series.gradientStops = gradientPayload.gradientStops;
                    series.gradientKind = gradientPayload.gradientKind;
                    const seriesChartId: string | undefined =
                        (series.chart && series.chart.element && series.chart.element.id) || undefined;
                    series.gradientFill = getSeriesGradientFill(seriesChartId, series) || undefined;
                }

                delete series.children;
                return series;
            }
        );
    }, [props.children]);

    useEffect(() => {
        context.setChartSeries(seriesCollection);
    }, [context.setChartSeries, seriesCollection]);

    return null;
};

/**
 * Parsed Pie Chart gradient payload stored on the runtime series model.
 * The payload contains only plain coordinate and stop values.
 *
 * @private
 */
interface PieGradientPayload {
    gradientProps: PieChartLinearGradientProps | PieChartRadialGradientProps;
    gradientStops: PieChartGradientColorStopProps[];
    gradientKind: 'linear' | 'radial';
}

/**
 * Determines whether a node is a Pie Chart gradient host.
 *
 * @param {React.ReactNode} node - Node to inspect.
 * @returns {boolean} Whether the node is a Pie Chart gradient host.
 * @private
 */
function isPieGradientHost(node: React.ReactNode): boolean {
    if (!React.isValidElement(node)) { return false; }
    const type: { displayName?: string } = node.type as { displayName?: string };
    return type?.displayName === 'PieChartLinearGradient' || type?.displayName === 'PieChartRadialGradient';
}

/**
 * Projects a Pie Chart gradient stop onto the shared plain stop shape.
 *
 * @param {unknown} props - Raw stop props.
 * @returns {ChartGradientColorStopProps | null} Plain stop props.
 * @private
 */
function projectStopProps(props: unknown): ChartGradientColorStopProps | null {
    if (!props || typeof props !== 'object') { return null; }
    const stop: Record<string, unknown> = props as Record<string, unknown>;
    return {
        offset: typeof stop.offset === 'number' || typeof stop.offset === 'string' ? stop.offset as number | string : undefined,
        color: typeof stop.color === 'string' ? stop.color : '',
        opacity: typeof stop.opacity === 'number' ? stop.opacity : undefined,
        lighten: typeof stop.lighten === 'number' ? stop.lighten : undefined,
        brighten: typeof stop.brighten === 'number' ? stop.brighten : undefined
    };
}

/**
 * Projects gradient host props onto a child-free coordinate object.
 *
 * @param {'linear' | 'radial'} kind - Gradient kind.
 * @param {unknown} props - Raw gradient host props.
 * @returns {PieChartLinearGradientProps | PieChartRadialGradientProps} Plain coordinates.
 * @private
 */
function projectGradientProps(
    kind: 'linear' | 'radial',
    props: unknown
): PieChartLinearGradientProps | PieChartRadialGradientProps {
    const gradient: Record<string, unknown> = props && typeof props === 'object' ? props as Record<string, unknown> : {};

    if (kind === 'radial') {
        return {
            cx: gradient.cx as number | string | undefined,
            cy: gradient.cy as number | string | undefined,
            r: gradient.r as number | string | undefined,
            fx: gradient.fx as number | string | undefined,
            fy: gradient.fy as number | string | undefined
        };
    }

    return {
        x1: gradient.x1 as number | string | undefined,
        y1: gradient.y1 as number | string | undefined,
        x2: gradient.x2 as number | string | undefined,
        y2: gradient.y2 as number | string | undefined
    };
}

/**
 * Extracts and normalizes the first qualifying Pie Chart gradient child.
 *
 * @param {React.ReactNode} children - Direct series children.
 * @returns {PieGradientPayload | null} Plain gradient payload.
 * @private
 */
function extractPieGradient(children: React.ReactNode): PieGradientPayload | null {
    const childArray: React.ReactNode[] = React.Children.toArray(children);

    for (const child of childArray) {
        if (!isPieGradientHost(child)) { continue; }

        const host: React.ReactElement = child as React.ReactElement;
        const hostType: { displayName?: string } = host.type as { displayName?: string };
        const gradientKind: 'linear' | 'radial' = hostType.displayName === 'PieChartRadialGradient' ? 'radial' : 'linear';
        const gradientProps: PieChartLinearGradientProps | PieChartRadialGradientProps = projectGradientProps(gradientKind, host.props);
        const stopChildren: React.ReactNode[] = React.Children.toArray(
            (host.props as { children?: React.ReactNode }).children);
        const rawStops: ChartGradientColorStopProps[] = [];
        stopChildren.forEach((stopChild: React.ReactNode): void => {
            if (!React.isValidElement(stopChild)) { return; }
            const stopType: { displayName?: string } = stopChild.type as { displayName?: string };
            if (stopType.displayName !== 'PieChartGradientColorStop') { return; }
            const projectedStop: ChartGradientColorStopProps | null = projectStopProps(stopChild.props);
            if (projectedStop) { rawStops.push(projectedStop); }
        });

        const normalizedStops: ChartGradientColorStopProps[] | null = parseStops(rawStops);
        if (!normalizedStops || normalizedStops.length < 2) { return null; }

        const gradientStops: PieChartGradientColorStopProps[] = normalizedStops.map(
            (stop: ChartGradientColorStopProps): PieChartGradientColorStopProps => ({
                offset: stop.offset, color: stop.color, opacity: stop.opacity,
                lighten: stop.lighten, brighten: stop.brighten
            })
        );

        return { gradientProps, gradientStops, gradientKind
        };
    }

    return null;
}

/**
 * Represents a single Pie Chart series configuration.
 *
 * @returns {null} This component does not render visible content.
 */
export const PieChartSeries: React.FC<PieChartSeriesProps> = (): null => {
    return null;
};
