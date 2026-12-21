/**
 * Interaction state shared by the chart, the legend and the Data Table: the Data Table dialog, the selected bar, the
 * pinned legend bar and the legend visibility toggles.
 */
import { useState, type RefObject } from 'react';
import type { StockChartIndicatorType, StockChartPointSelectSource } from '../base/enum';
import type {
    StockChartLegendPinEvent, StockChartPointSelectEvent, StockChartProps
} from '../base/interfaces';
import type { FinancialRow } from '../base/internal-interfaces';

/**
 * Interaction state and actions.
 *
 * @private
 */
export interface InteractionState {
    dataTableOpen: boolean;
    selectedIndex: number | null;
    pinnedTime: number | null;
    hiddenIndicators: StockChartIndicatorType[];
    hiddenSeries: string[];
    announcement: string;
    openDataTable: () => boolean;
    closeDataTable: () => boolean;
    selectPoint: (index: number | null, source: StockChartPointSelectSource) => boolean;
    pinLegend: (time: number | null) => boolean;
    toggleIndicator: (type: StockChartIndicatorType) => void;
    toggleSeries: (name: string) => void;
    announce: (message: string) => void;
}

/**
 * Toggles an item of a list.
 *
 * @template T
 * @param {T[]} list - List.
 * @param {T} item - Item.
 * @returns {T[]} The new list.
 */
function toggle<T>(list: T[], item: T): T[] {
    return list.indexOf(item) > -1 ? list.filter((x: T): boolean => x !== item) : [...list, item];
}

/**
 * Interaction state of the Stock Chart.
 *
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {FinancialRow[]} rows - Primary series bars.
 * @returns {InteractionState} The state.
 * @private
 */
export function useInteractionState(propsRef: RefObject<StockChartProps>, rows: FinancialRow[]): InteractionState {
    const [dataTableOpen, setDataTableOpen] = useState<boolean>(false);
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [pinnedTime, setPinnedTime] = useState<number | null>(null);
    const [hiddenIndicators, setHiddenIndicators] = useState<StockChartIndicatorType[]>([]);
    const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);
    const [announcement, setAnnouncement] = useState<string>('');
    const dialog: (open: boolean) => boolean = (open: boolean): boolean => {
        setDataTableOpen(open);
        return true;
    };
    const validIndex: number | null = selectedIndex !== null && selectedIndex < rows.length ? selectedIndex : null;
    return {
        dataTableOpen, selectedIndex: validIndex, pinnedTime, hiddenIndicators, hiddenSeries, announcement,
        openDataTable: (): boolean => dialog(true),
        closeDataTable: (): boolean => dialog(false),
        selectPoint: (index: number | null, source: StockChartPointSelectSource): boolean => {
            const next: number | null = index === null || index < 0 || index >= rows.length ? null : index;
            if (next === validIndex) { return true; }
            const row: FinancialRow | undefined = next === null ? undefined : rows.slice(next, next + 1)[0];
            const args: StockChartPointSelectEvent = { name: 'pointSelect', cancel: false, index: next, time: row ? row.x : null, source };
            propsRef.current.pointSelect?.(args);
            if (!args.cancel) { setSelectedIndex(next); }
            return !args.cancel;
        },
        pinLegend: (time: number | null): boolean => {
            const args: StockChartLegendPinEvent = { name: 'legendPinChange', cancel: false, time };
            propsRef.current.legendPinChange?.(args);
            if (!args.cancel) {
                setPinnedTime(time);
                setAnnouncement(time === null ? 'Legend released' : 'Legend pinned');
            }
            return !args.cancel;
        },
        toggleIndicator: (type: StockChartIndicatorType): void => setHiddenIndicators(toggle(hiddenIndicators, type)),
        toggleSeries: (name: string): void => setHiddenSeries(toggle(hiddenSeries, name)),
        announce: setAnnouncement
    };
}
