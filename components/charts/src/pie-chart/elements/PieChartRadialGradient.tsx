import * as React from 'react';
import { PieChartRadialGradientProps } from '../base/interfaces';

/**
 * Defines a radial SVG gradient for slice fills with center, radius, and focal point.
 * Defaults to a centered gradient in Pie scope.
 *
 * Use as a direct child of `PieChartSeries`. The component renders no DOM element.
 *
 * ```tsx
 * <PieChartSeries dataSource={data} xField="category" yField="value" innerRadius="45%">
 *   <PieChartRadialGradient cx={0.5} cy={0.5} r={0.5}>
 *     <PieChartGradientColorStop offset={0} color="#FFFFFF" />
 *     <PieChartGradientColorStop offset={55} color="#7CB9FF" />
 *     <PieChartGradientColorStop offset={100} color="#0057B8" />
 *   </PieChartRadialGradient>
 * </PieChartSeries>
 * ```
 *
 * @returns {null} This component renders no DOM element.
 * @public
 */
export const PieChartRadialGradient: React.FC<PieChartRadialGradientProps> =
    (): null => null;

PieChartRadialGradient.displayName = 'PieChartRadialGradient';

export default PieChartRadialGradient;
