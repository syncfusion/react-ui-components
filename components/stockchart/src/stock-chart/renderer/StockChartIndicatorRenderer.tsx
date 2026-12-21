import type { JSX } from 'react';
import { ChartIndicator } from '@syncfusion/react-charts';
import type { StockChartIndicatorType } from '../base/enum';
import type { ResolvedWithGradient } from '../base/internal-interfaces';
import type { StockChartIndicatorProps } from '../base/interfaces';
import { clean } from '../hooks/state';
import { indicatorParameters } from '../components/stock-chart-indicators/StockChartIndicatorMath';
import type { ChartAreaSeries, StockChartChartAreaProps } from './StockChartChartArea';
import { indicatorAxisName, NO_ANIMATION, renderGradient } from './StockChartSeriesRenderer';

/**
 * Technical indicators. Indicators hidden from the legend keep their series and are drawn transparent, so the packaged
 * series collection does not change.
 *
 * @param {StockChartChartAreaProps} props - Properties.
 * @returns {JSX.Element[]} The indicators.
 * @private
 */
export function renderIndicators(props: StockChartChartAreaProps): JSX.Element[] {
    const primary: ChartAreaSeries | undefined = props.series[0];
    if (!primary) {
        return [];
    }
    const panes: string[] = props.paneLayout.paneIndicators;
    const ordered: StockChartIndicatorType[] = [...props.indicators.filter((t: StockChartIndicatorType): boolean => panes.indexOf(t) < 0),
        ...props.indicators.filter((t: StockChartIndicatorType): boolean => panes.indexOf(t) > -1)];
    return ordered.map((type: StockChartIndicatorType): JSX.Element => {
        const hidden: boolean = props.hiddenIndicators.indexOf(type) > -1;
        const customization: ResolvedWithGradient<StockChartIndicatorProps> | undefined =
            props.customization.indicators.get(type);
        const settings: StockChartIndicatorProps | undefined = customization?.props;
        const pane: boolean = panes.indexOf(type) > -1;
        const line: { color: string; width: number } | undefined = hidden ? { color: 'transparent', width: 0 } : undefined;
        return (
            // Members without a value are omitted rather than passed as `undefined`: the packaged indicator spreads its props over
            // its defaults, so an explicit `undefined` erases the default (overBought / overSold of RSI and Stochastic, kPeriod /
            // dPeriod of Stochastic, standardDeviation of Bollinger Bands, the MACD histogram colors) and yields NaN paths.
            <ChartIndicator key={type} type={type} seriesName={pane && props.indicatorSource ? props.indicatorSource.name : primary.name}
                animation={NO_ANIMATION} {...clean({
                    fill: hidden ? 'transparent' : settings?.fill,
                    field: settings?.field, period: settings?.period ?? indicatorParameters(type).period,
                    width: hidden ? 0 : settings?.width,
                    yAxisName: pane ? indicatorAxisName(type) : undefined, kPeriod: settings?.kPeriod, dPeriod: settings?.dPeriod,
                    fastPeriod: settings?.fastPeriod, slowPeriod: settings?.slowPeriod,
                    overBought: settings?.overBought, overSold: settings?.overSold, standardDeviation: settings?.standardDeviation,
                    macdType: settings?.macdType,
                    bandColor: settings?.bandColor ?? (hidden ? 'rgba(0,0,0,0)' : undefined),
                    showZones: settings?.showZones,
                    upperLine: settings?.upperLine ?? line, lowerLine: settings?.lowerLine ?? line,
                    periodLine: settings?.periodLine ?? line,
                    macdLine: settings?.macdLine ?? line, macdPositiveColor: hidden ? 'transparent' : settings?.macdPositiveColor,
                    macdNegativeColor: hidden ? 'transparent' : settings?.macdNegativeColor,
                    accessibility: settings?.accessibility
                })}>{customization && renderGradient(customization.gradient)}</ChartIndicator>
        );
    });
}
