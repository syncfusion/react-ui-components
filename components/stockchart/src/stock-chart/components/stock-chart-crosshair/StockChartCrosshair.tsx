/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartCrosshairProps, StockChartCrosshairTooltipProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Declares chart crosshair styling.
 *
 * @param {StockChartCrosshairProps} props - Crosshair properties.
 * @returns {JSX.Element} The crosshair declaration.
 * @private
 */
export function StockChartChildCrosshair(props: StockChartCrosshairProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('crosshair', props);
    return provideChildren('crosshair', child.key, child.children);
}

/**
 * Declares tooltip styling for a crosshair axis.
 *
 * @param {StockChartCrosshairTooltipProps} props - Crosshair-tooltip properties.
 * @returns {JSX.Element} The crosshair-tooltip declaration.
 * @private
 */
export function StockChartChildCrosshairTooltip(props: StockChartCrosshairTooltipProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('crosshairTooltip', props);
    return provideChildren('crosshairTooltip', child.key, child.children);
}

export {
    StockChartChildCrosshair as StockChartCrosshair,
    StockChartChildCrosshairTooltip as StockChartCrosshairTooltip
};
