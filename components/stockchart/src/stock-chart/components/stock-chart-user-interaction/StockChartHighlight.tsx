/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartHighlightProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Declares point or series highlighting.
 *
 * @param {StockChartHighlightProps} props - Highlight properties.
 * @returns {JSX.Element} The highlight declaration.
 * @private
 */
export function StockChartHighlight(props: StockChartHighlightProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('highlight', props);
    return provideChildren('highlight', child.key, child.children);
}

