import * as React from 'react';
import { PieChartGradientColorStopProps } from '../base/interfaces';

/**
 * Defines a validated stop with offset, optional color (derived from the slice when omitted), opacity, and color adjustment.
 *
 * Use as a direct child of `PieChartLinearGradient` or `PieChartRadialGradient`.
 * The component renders no DOM element.
 *
 * ```tsx
 * <PieChartGradientColorStop offset={50} color="#FF6B6B" opacity={1} />
 * ```
 *
 * @returns {null} This component renders no DOM element.
 * @public
 */
export const PieChartGradientColorStop: React.FC<PieChartGradientColorStopProps> =
    (): null => null;

PieChartGradientColorStop.displayName = 'PieChartGradientColorStop';

export default PieChartGradientColorStop;
