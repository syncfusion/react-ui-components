/**
 * Committed chart state (controlled when the property is defined) and the cancellable change actions of the top toolbar.
 */
import { type RefObject } from 'react';
import { DEFAULT_DISPLAY, DEFAULT_SCALE } from '../base/default-properties';
import type { StockChartIndicatorType, StockChartScaleMode, StockChartSeriesType, StockChartTrendlineType } from '../base/enum';
import type {
    StockChartIndicatorChangeEvent, StockChartProps, StockChartSeriesTypeChangeEvent, StockChartTrendlineChangeEvent,
    StockChartAxisType
} from '../base/interfaces';
import { sameList, useControllable, useSyncOnChange } from './state';

interface ChartScaleState {
    scaleMode: StockChartScaleMode;
    autoScale: boolean;
    invertScale: boolean;
}

interface ChartDisplayState {
    timeZone: string;
    showSessions: boolean;
    showInactivityGaps: boolean;
}

/**
 * Committed chart state and actions.
 *
 * @private
 */
export interface ChartState {
    seriesType: StockChartSeriesType;
    trendlineType: StockChartTrendlineType;
    indicators: StockChartIndicatorType[];
    scale: ChartScaleState;
    display: ChartDisplayState;
    changeSeriesType: (type: StockChartSeriesType) => void;
    changeTrendline: (type: StockChartTrendlineType) => void;
    toggleIndicator: (type: StockChartIndicatorType) => void;
    clearIndicators: () => void;
}

/**
 * Indicator actions: toggling one indicator and removing all of them one at a time (every removal is reported and can be
 * cancelled individually).
 *
 * @param {*} propsRef - Latest properties.
 * @param {*} indicators - Active indicators.
 * @param {*} setIndicators - Setter.
 * @returns {*} The actions.
 */
function indicatorActions(propsRef: RefObject<StockChartProps>, indicators: StockChartIndicatorType[],
                          setIndicators: (value: StockChartIndicatorType[]) => void): Pick<ChartState, 'toggleIndicator' | 'clearIndicators'> {
    return {
        toggleIndicator: (type: StockChartIndicatorType): void => {
            const active: boolean = indicators.indexOf(type) > -1;
            const next: StockChartIndicatorType[] = active ? indicators.filter((t: StockChartIndicatorType): boolean => t !== type) :
                [...indicators, type];
            const args: StockChartIndicatorChangeEvent = { name: 'indicatorChange', cancel: false, action: active ? 'Remove' : 'Add',
                indicator: type, indicators: next };
            propsRef.current.indicatorChange?.(args);
            if (!args.cancel && !sameList(args.indicators, indicators)) { setIndicators(args.indicators); }
        },
        clearIndicators: (): void => {
            let list: StockChartIndicatorType[] = indicators;
            for (const type of indicators) {
                const args: StockChartIndicatorChangeEvent = { name: 'indicatorChange', cancel: false, action: 'Remove', indicator: type,
                    indicators: list.filter((t: StockChartIndicatorType): boolean => t !== type) };
                propsRef.current.indicatorChange?.(args);
                if (!args.cancel) { list = args.indicators; }
            }
            if (!sameList(list, indicators)) { setIndicators(list); }
        }
    };
}

/**
 * Committed chart state.
 *
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {StockChartSeriesType | undefined} declaredType - Type of the primary series child.
 * @param {StockChartTrendlineType | undefined} declaredTrendline - Type from the trendline child.
 * @param {StockChartIndicatorType[] | undefined} declaredIndicators - Types from indicator children.
 * @param {StockChartAxisType | null} yAxis - Primary price-axis settings.
 * @param {StockChartAxisType<Date | number> | null} xAxis - Primary time-axis settings.
 * @returns {ChartState} The state.
 * @private
 */
export function useChartState(propsRef: RefObject<StockChartProps>, declaredType: StockChartSeriesType | undefined,
                              declaredTrendline: StockChartTrendlineType | undefined = undefined,
                              declaredIndicators: StockChartIndicatorType[] | undefined = undefined,
                              yAxis: StockChartAxisType | null = null,
                              xAxis: StockChartAxisType<Date | number> | null = null): ChartState {
    const [seriesType, setSeriesType] = useControllable<StockChartSeriesType>(undefined, declaredType || 'Candle');
    useSyncOnChange(declaredType || 'Candle', setSeriesType);
    const [trendlineType, setTrendlineType] = useControllable<StockChartTrendlineType>(declaredTrendline, 'None');
    const [indicators, setIndicators] = useControllable<StockChartIndicatorType[]>(declaredIndicators, []);
    const [scaleMode] = useControllable<StockChartScaleMode>(yAxis?.scaleMode, DEFAULT_SCALE.scaleMode);
    const [autoScale] = useControllable<boolean>(yAxis?.autoScale, DEFAULT_SCALE.autoScale);
    const [invertScale] = useControllable<boolean>(yAxis?.invertScale, DEFAULT_SCALE.invertScale);
    const [timeZone] = useControllable<string>(xAxis?.timeZone, DEFAULT_DISPLAY.timeZone);
    const [showSessions] = useControllable<boolean>(xAxis?.showSessions, DEFAULT_DISPLAY.showSessions);
    const [showGaps] = useControllable<boolean>(xAxis?.showInactivityGaps, DEFAULT_DISPLAY.showInactivityGaps);
    const scale: ChartScaleState = { scaleMode, autoScale, invertScale };
    const display: ChartDisplayState = { timeZone, showSessions, showInactivityGaps: showGaps };
    return {
        seriesType, trendlineType, indicators, scale, display,
        ...indicatorActions(propsRef, indicators, setIndicators),
        changeSeriesType: (type: StockChartSeriesType): void => {
            if (type === seriesType) { return; }
            const args: StockChartSeriesTypeChangeEvent = { name: 'seriesTypeChange', cancel: false, previousType: seriesType, type };
            propsRef.current.seriesTypeChange?.(args);
            if (!args.cancel) { setSeriesType(type); }
        },
        changeTrendline: (type: StockChartTrendlineType): void => {
            if (type === trendlineType) { return; }
            const args: StockChartTrendlineChangeEvent = { name: 'trendlineChange', cancel: false, previousType: trendlineType, type };
            propsRef.current.trendlineChange?.(args);
            if (!args.cancel) { setTrendlineType(type); }
        }
    };
}
