/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartTooltipProps } from '../../base/interfaces';
import { provideChildren, useChartChild } from '../../layout/StockChartChild';

/**
 * Declares Stock Chart tooltip behavior and appearance.
 *
 * @param {StockChartTooltipProps} props - Tooltip properties.
 * @returns {JSX.Element} The tooltip declaration.
 * @private
 */
export function StockChartChildTooltip(props: StockChartTooltipProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('tooltip', props);
    return provideChildren('tooltip', child.key, child.children);
}

export { StockChartChildTooltip as StockChartTooltip };
