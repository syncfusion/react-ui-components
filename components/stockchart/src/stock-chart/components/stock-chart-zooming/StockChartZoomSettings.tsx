/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartZoomSettingsProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Declares chart zoom behavior.
 *
 * @param {StockChartZoomSettingsProps} props - Zoom properties.
 * @returns {JSX.Element} The zoom-settings declaration.
 * @private
 */
export function StockChartChildZoomSettings(props: StockChartZoomSettingsProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('zoomSettings', props);
    return provideChildren('zoomSettings', child.key, child.children);
}

export { StockChartChildZoomSettings as StockChartZoomSettings };
