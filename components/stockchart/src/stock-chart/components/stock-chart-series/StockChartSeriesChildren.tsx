/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartDataLabelProps, StockChartGradientColorStopProps, StockChartLastValueLabelProps, StockChartLinearGradientProps, StockChartMarkerProps, StockChartRadialGradientProps, StockChartSeriesLabelProps, StockChartTrendlineProps } from '../../base/interfaces';
import {
    ChartChildParentContext, provideChildren, useChartChild, withChartChildOrder, type StockChartChildProps
} from '../../layout/StockChartChild';

/**
 * Provides the series parent context for series children.
 *
 * @param {object} props - Series key and children.
 * @param {string} props.seriesKey - Series registration key.
 * @returns {JSX.Element} The series parent provider.
 * @private
 */
export function StockChartSeriesChildren(props: { seriesKey: string } & StockChartChildProps): JSX.Element {
    return <ChartChildParentContext.Provider value={{ key: props.seriesKey, kind: 'series' }}>
        {withChartChildOrder(props.children)}
    </ChartChildParentContext.Provider>;
}

/**
 * Declares data labels for a series marker.
 *
 * @param {StockChartDataLabelProps} props - Data-label properties.
 * @returns {JSX.Element} The data-label declaration.
 * @private
 */
export function StockChartDataLabel(props: StockChartDataLabelProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('dataLabel', props);
    return provideChildren('dataLabel', child.key, child.children);
}

/**
 * Declares labels for a series.
 *
 * @param {StockChartSeriesLabelProps} props - Series-label properties.
 * @returns {JSX.Element} The series-label declaration.
 * @private
 */
export function StockChartSeriesLabel(props: StockChartSeriesLabelProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('seriesLabel', props);
    return provideChildren('seriesLabel', child.key, child.children);
}

/**
 * Declares a label for the series' latest value.
 *
 * @param {StockChartLastValueLabelProps} props - Last-value-label properties.
 * @returns {JSX.Element} The last-value-label declaration.
 * @private
 */
export function StockChartLastValueLabel(props: StockChartLastValueLabelProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('lastValueLabel', props);
    return provideChildren('lastValueLabel', child.key, child.children);
}

/**
 * Declares marker styling for a series.
 *
 * @param {StockChartMarkerProps} props - Marker properties.
 * @returns {JSX.Element} The marker declaration.
 * @private
 */
export function StockChartChildMarker(props: StockChartMarkerProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('marker', props);
    return provideChildren('marker', child.key, child.children);
}

/**
 * Groups trendlines for a series.
 *
 * A trendline declared on the primary series sets the trendline shown; choosing another trendline in the toolbar raises
 * `trendlineChange` and the host applies `args.type` to the declared `StockChartTrendline` to accept it.
 *
 * @param {object} props - Trendline declarations.
 * @returns {JSX.Element} The trendlines declaration.
 * @private
 */
export function StockChartTrendlines(props: StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('trendlines', props);
    return provideChildren('trendlines', child.key, child.children);
}

/**
 * Declares a trendline for a series.
 *
 * @param {StockChartTrendlineProps} props - Trendline properties.
 * @returns {JSX.Element} The trendline declaration.
 * @private
 */
export function StockChartTrendline(props: StockChartTrendlineProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('trendline', props);
    return provideChildren('trendline', child.key, child.children);
}

/**
 * Declares a linear gradient for a chart element.
 *
 * @param {StockChartLinearGradientProps} props - Gradient properties and color stops.
 * @returns {JSX.Element} The gradient declaration.
 * @private
 */
export function StockChartLinearGradient(props: StockChartLinearGradientProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('linearGradient', props);
    return provideChildren('linearGradient', child.key, child.children);
}

/**
 * Declares a radial gradient for a chart element.
 *
 * @param {StockChartRadialGradientProps} props - Gradient properties and color stops.
 * @returns {JSX.Element} The gradient declaration.
 * @private
 */
export function StockChartRadialGradient(props: StockChartRadialGradientProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('radialGradient', props);
    return provideChildren('radialGradient', child.key, child.children);
}

/**
 * Declares a gradient color stop.
 *
 * @param {StockChartGradientColorStopProps} props - Color-stop properties.
 * @returns {JSX.Element} The color-stop declaration.
 * @private
 */
export function StockChartGradientColorStop(props: StockChartGradientColorStopProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('gradientColorStop', props);
    return provideChildren('gradientColorStop', child.key, child.children);
}

export { StockChartChildMarker as StockChartMarker };
