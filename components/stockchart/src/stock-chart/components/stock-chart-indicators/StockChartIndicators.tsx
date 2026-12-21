/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartIndicatorProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Groups technical indicators.
 *
 * Declaring this group makes the active indicators controlled: the declared `StockChartIndicator` children are the
 * indicators shown. Adding or removing an indicator from the toolbar raises `indicatorChange` with the requested list and
 * does not change the chart by itself; apply `args.indicators` to the declared children to accept it. Without this group the
 * toolbar manages the indicators internally. An empty group shows no indicators.
 *
 * @example
 * ```tsx
 * const [types, setTypes] = useState<StockChartIndicatorType[]>(['Ema']);
 * <StockChart indicatorChange={(args) => setTypes(args.indicators)}>
 *     <StockChartIndicators>{types.map((t) => <StockChartIndicator key={t} type={t} />)}</StockChartIndicators>
 * </StockChart>
 * ```
 *
 * @param {object} props - Indicator declarations.
 * @returns {JSX.Element} The indicators declaration.
 * @private
 */
export function StockChartIndicators(props: StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('indicators', props);
    return provideChildren('indicators', child.key, child.children);
}

/**
 * Declares a technical indicator.
 *
 * @param {StockChartIndicatorProps} props - Indicator properties.
 * @returns {JSX.Element} The indicator declaration.
 * @private
 */
export function StockChartIndicator(props: StockChartIndicatorProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('indicator', props);
    return provideChildren('indicator', child.key, child.children);
}

