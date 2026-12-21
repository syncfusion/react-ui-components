import * as React from 'react';
import { PieChartLinearGradientProps } from '../base/interfaces';

/**
 * Defines a linear SVG gradient for slice fills. Defaults to a horizontal gradient in Pie scope.
 *
 * Use as a direct child of `PieChartSeries`. The component renders no DOM element.
 *
 * ```tsx
 * <PieChartSeries dataSource={data} xField="category" yField="value">
 *   <PieChartLinearGradient x1={0} y1={0} x2={1} y2={0}>
 *     <PieChartGradientColorStop offset={0} color="#FF6B6B" />
 *     <PieChartGradientColorStop offset={100} color="#4ECDC4" />
 *   </PieChartLinearGradient>
 * </PieChartSeries>
 * ```
 *
 * @returns {null} This component renders no DOM element.
 * @public
 */
export const PieChartLinearGradient: React.FC<PieChartLinearGradientProps> =
    (): null => null;

PieChartLinearGradient.displayName = 'PieChartLinearGradient';

export default PieChartLinearGradient;
