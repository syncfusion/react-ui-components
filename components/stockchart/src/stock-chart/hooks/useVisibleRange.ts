/**
 * The committed visible range: validation, the cancellable `rangeChange` / `periodChange` events and the three range
 * sources (period selector, Range Navigator and chart zooming).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { ZoomEndEvent } from '@syncfusion/react-charts';
import type { RangeNavigatorChangedEventArgs } from '@syncfusion/react-rangenavigator';
import type { PeriodChangeEvent, PeriodProps } from '../../period-selector';
import { findMatchingPeriodIndex, resolvePeriodRange } from '../../period-selector/utils/period-utils';
import type { StockChartRangeSource } from '../base/enum';
import type {
    StockChartPeriodChangeEvent, StockChartPeriodProps, StockChartProps, StockChartRangeChangeEvent
} from '../base/interfaces';
import type { CommittedRange, FinancialRow, NumericRange } from '../base/internal-interfaces';
import { clampRange, getFullRange, rangesEqual, toTime, type XMapping } from '../utils/helper';

/**
 * Visible range state and handlers.
 *
 * @private
 */
export interface VisibleRangeModel {
    fullRange: NumericRange | null;
    visibleRange: NumericRange | null;
    /** Index of the highlighted period of the period selector. */
    committedPeriodIndex: number;
    selectorPeriods: PeriodProps[];
    /** Toggles the Range Navigator value representation to re-assert the committed range. */
    navigatorResync: boolean;
    /** Temporarily suppresses series animation while the navigator is changing the range. */
    navigatorInteracting: boolean;
    commitRange: (proposed: NumericRange, source: StockChartRangeSource, periodIndex: number | undefined, isInteraction: boolean) =>
    boolean;
    onPeriodChange: (args: PeriodChangeEvent) => void;
    onNavigatorChanged: (args: RangeNavigatorChangedEventArgs) => void;
    onZoomEnd: (args: ZoomEndEvent) => void;
}

/** Latest values read by the stable range callbacks. */
interface RangeState {
    fullRange: NumericRange | null;
    visibleRange: NumericRange | null;
    periods: PeriodProps[];
    controlled: boolean;
    internal: CommittedRange | null;
}

/**
 * Zoom position of a mirrored (RTL) packaged axis, which measures the position from the axis maximum. The conversion is
 * its own inverse.
 *
 * @param {number} zoomFactor - Zoom factor.
 * @param {number} zoomPosition - Zoom position.
 * @returns {number} The mirrored position.
 * @private
 */
export function chartZoomPosition(zoomFactor: number, zoomPosition: number): number {
    return Math.min(Math.max(1 - zoomPosition - zoomFactor, 0), 1);
}

/**
 * Range computed from the controlled property, the internal state or the initially selected period.
 *
 * @param {NumericRange | null} full - Full range.
 * @param {NumericRange | null} controlled - Controlled range.
 * @param {CommittedRange | null} internal - Internal range.
 * @param {PeriodProps[]} periods - Periods.
 * @param {number} initialPeriodIndex - Initially selected period.
 * @returns {NumericRange | null} The range.
 */
function computeRange(full: NumericRange | null, controlled: NumericRange | null, internal: CommittedRange | null, periods: PeriodProps[],
                      initialPeriodIndex: number): NumericRange | null {
    if (!full) { return null; }
    if (controlled) {
        return clampRange(controlled, full) ?? { ...full };
    }
    if (internal) {
        const period: PeriodProps | undefined = internal.periodIndex >= 0 ? periods[internal.periodIndex] : undefined;
        if (period && !period.disabled) {
            // A selected period follows data updates (e.g. appended bars keep "1M" anchored to the last bar).
            return resolvePeriodRange(period, full.start, full.end);
        }
        return clampRange(internal, full) ?? { ...full };
    }
    const initial: PeriodProps | undefined = initialPeriodIndex >= 0 ?
        periods.slice(initialPeriodIndex, initialPeriodIndex + 1)[0] : undefined;
    return initial ? resolvePeriodRange(initial, full.start, full.end) : { ...full };
}

/**
 * Raises `rangeChange` for a range and returns the accepted (possibly replaced) range.
 *
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {RangeState} state - State.
 * @param {NumericRange} range - Range.
 * @param {StockChartRangeSource} source - Source.
 * @param {number} periodIndex - Period index.
 * @param {boolean} isInteraction - Raised by an interaction.
 * @param {boolean} cancellable - Honors `cancel`.
 * @returns {NumericRange | null} The accepted range, or `null` when cancelled.
 */
function emitRange(propsRef: RefObject<StockChartProps>, state: RangeState, range: NumericRange, source: StockChartRangeSource,
                   periodIndex: number, isInteraction: boolean, cancellable: boolean): NumericRange | null {
    const full: NumericRange | null = state.fullRange;
    if (!full) { return null; }
    const span: number = full.end - full.start;
    const zoomFactor: number = span > 0 ? Math.min(Math.max((range.end - range.start) / span, 0), 1) : 1;
    const zoomPosition: number = span > 0 ? Math.min(Math.max((range.start - full.start) / span, 0), 1) : 0;
    const period: PeriodProps | undefined = periodIndex >= 0 ? state.periods.slice(periodIndex, periodIndex + 1)[0] : undefined;
    const args: StockChartRangeChangeEvent = {
        name: 'rangeChange', cancel: false, start: new Date(range.start), end: new Date(range.end), zoomFactor, zoomPosition, source,
        selectedPeriod: period ? period.text : null, selectedPeriodIndex: periodIndex, isInteraction
    };
    propsRef.current.rangeChange?.(args);
    if (cancellable && args.cancel) { return null; }
    return clampRange({ start: toTime(args.start), end: toTime(args.end) }, full) ?? range;
}

/**
 * Visible range of the Stock Chart.
 *
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {FinancialRow[]} rows - Primary series bars.
 * @param {PeriodProps[]} periods - Periods.
 * @param {boolean} ready - The declarative children have registered.
 * @param {RefObject<XMapping | null>} xMappingRef - Latest X mapping (used by chart zooming).
 * @param {Date | number | null | undefined} minimum - Explicit full-range start.
 * @param {Date | number | null | undefined} maximum - Explicit full-range end.
 * @param {[Date, Date] | null | undefined} selectedRange - Controlled visible range.
 * @param {boolean} enableRtl - Whether the inherited provider direction is RTL.
 * @returns {VisibleRangeModel} The model.
 * @private
 */
export function useVisibleRange(propsRef: RefObject<StockChartProps>, rows: FinancialRow[], periods: PeriodProps[],
                                ready: boolean, xMappingRef: RefObject<XMapping | null>,
                                minimum?: Date | number | null,
                                maximum?: Date | number | null,
                                selectedRange?: [Date, Date] | null, enableRtl: boolean = false): VisibleRangeModel {
    const explicitMin: number = toTime(minimum);
    const explicitMax: number = toTime(maximum);
    const fullRange: NumericRange | null = useMemo((): NumericRange | null => getFullRange(rows, explicitMin, explicitMax),
                                                   [rows, explicitMin, explicitMax]);
    const controlled: boolean = selectedRange !== undefined;
    const propStart: number = selectedRange ? toTime(selectedRange[0]) : NaN;
    const propEnd: number = selectedRange ? toTime(selectedRange[1]) : NaN;
    const [internal, setInternal] = useState<CommittedRange | null>(null);
    const initialPeriodIndex: number = periods.findIndex((p: PeriodProps): boolean => !!p.selected && !p.disabled);
    const computed: NumericRange | null = useMemo((): NumericRange | null => computeRange(fullRange, controlled ? { start: propStart,
        end: propEnd } : null, internal, periods, initialPeriodIndex), [fullRange, controlled, propStart, propEnd, internal, periods,
        initialPeriodIndex]);
    // Stable identity while the endpoints are unchanged.
    const stable: RefObject<NumericRange | null> = useRef<NumericRange | null>(null);
    if (!rangesEqual(stable.current, computed, 0)) { stable.current = computed; }
    const visibleRange: NumericRange | null = stable.current;
    const state: RefObject<RangeState> = useRef<RangeState>({ fullRange, visibleRange, periods, controlled, internal });
    state.current = { fullRange, visibleRange, periods, controlled, internal };
    const reported: RefObject<NumericRange | null> = useRef<NumericRange | null>(null);
    // Period of the last reported range (shown as the selected period while the range is unchanged).
    const reportedPeriod: RefObject<{ range: NumericRange; index: number } | null> = useRef<{ range: NumericRange; index: number } |
    null>(null);
    const [navigatorResync, setNavigatorResync] = useState<boolean>(false);
    const periodIndexOf: (range: NumericRange) => number = useCallback((range: NumericRange): number => {
        const full: NumericRange | null = state.current.fullRange;
        return full ? findMatchingPeriodIndex(state.current.periods, range, full.start, full.end, full.end - full.start) : -1;
    }, []);
    const emit: (range: NumericRange, source: StockChartRangeSource, index: number, interaction: boolean, cancellable: boolean) =>
    NumericRange | null = useCallback((range: NumericRange, source: StockChartRangeSource, index: number, interaction: boolean,
                                       cancellable: boolean): NumericRange | null => {
        const accepted: NumericRange | null = emitRange(propsRef, state.current, range, source, index, interaction, cancellable);
        if (accepted) {
            reportedPeriod.current = { range: accepted, index: !rangesEqual(accepted, range) ? -1 : index };
        }
        return accepted;
    }, [propsRef]);
    const commitRange: VisibleRangeModel['commitRange'] = useCallback((proposed: NumericRange, source: StockChartRangeSource,
                                                                       periodIndex: number | undefined,
                                                                       isInteraction: boolean): boolean => {
        const s: RangeState = state.current;
        const normalized: NumericRange | null = s.fullRange ? clampRange(proposed, s.fullRange) : null;
        if (!normalized) { return false; }
        if (rangesEqual(normalized, s.visibleRange)) {
            if (!s.controlled && periodIndex !== undefined && s.internal && s.internal.periodIndex !== periodIndex) {
                setInternal({ ...s.internal, periodIndex });
            }
            return true;
        }
        const index: number = periodIndex ?? periodIndexOf(normalized);
        const accepted: NumericRange | null = emit(normalized, source, index, isInteraction, true);
        if (!accepted) { return false; }
        reported.current = accepted;
        if (!s.controlled) {
            setInternal({ ...accepted, source, periodIndex: rangesEqual(accepted, normalized) ? index : periodIndexOf(accepted) });
        }
        return true;
    }, [emit, periodIndexOf]);
    useProgrammaticRange(visibleRange, ready, controlled, propStart, propEnd, initialPeriodIndex, reported, state, periodIndexOf, emit);
    const handlers: Pick<VisibleRangeModel, 'onPeriodChange' | 'onNavigatorChanged' | 'onZoomEnd'> =
        useRangeSources(propsRef, commitRange, state, reported, setNavigatorResync, xMappingRef, enableRtl);
    const [navigatorInteracting, setNavigatorInteracting] = useState<boolean>(false);
    const navigatorInteractionTimer: RefObject<number | null> = useRef<number | null>(null);
    useEffect((): (() => void) => (): void => {
        if (navigatorInteractionTimer.current !== null) { window.clearTimeout(navigatorInteractionTimer.current); }
    }, []);
    const onNavigatorChanged: VisibleRangeModel['onNavigatorChanged'] = useCallback(
        (args: RangeNavigatorChangedEventArgs): void => {
            const proposed: NumericRange = { start: toTime(args.start), end: toTime(args.end) };
            const current: NumericRange | null = state.current.visibleRange;
            if (current && rangesEqual(proposed, current) && navigatorInteractionTimer.current === null) {
                handlers.onNavigatorChanged(args);
                return;
            }
            setNavigatorInteracting(true);
            if (navigatorInteractionTimer.current !== null) { window.clearTimeout(navigatorInteractionTimer.current); }
            navigatorInteractionTimer.current = window.setTimeout((): void => {
                navigatorInteractionTimer.current = null;
                setNavigatorInteracting(false);
            }, 150);
            handlers.onNavigatorChanged(args);
        }, [handlers.onNavigatorChanged, state]);
    const committedPeriodIndex: number = !controlled && internal ? internal.periodIndex : reportedPeriod.current &&
        rangesEqual(reportedPeriod.current.range, visibleRange) ? reportedPeriod.current.index : !internal && !controlled ?
            initialPeriodIndex : -1;
    const selectorPeriods: PeriodProps[] = useMemo((): PeriodProps[] => periods.map((p: PeriodProps, i: number): PeriodProps =>
        ({ ...p, selected: i === committedPeriodIndex })), [periods, committedPeriodIndex]);
    return { fullRange, visibleRange, committedPeriodIndex, selectorPeriods, navigatorResync, navigatorInteracting, commitRange,
        ...handlers, onNavigatorChanged };
}

/**
 * Reports programmatic range changes: the initial range, data updates that move / clamp the range and out-of-bounds
 * controlled values.
 *
 * @param {*} visibleRange - Visible range.
 * @param {*} ready - The children have registered.
 * @param {*} controlled - The range is controlled.
 * @param {*} propStart - Controlled start.
 * @param {*} propEnd - Controlled end.
 * @param {*} initialPeriodIndex - Initially selected period.
 * @param {*} reported - Last reported range.
 * @param {*} state - State.
 * @param {*} periodIndexOf - Period matching a range.
 * @param {*} emit - Raises `rangeChange`.
 * @returns {void} No value is returned.
 */
function useProgrammaticRange(visibleRange: NumericRange | null, ready: boolean, controlled: boolean, propStart: number, propEnd: number,
                              initialPeriodIndex: number, reported: RefObject<NumericRange | null>, state: RefObject<RangeState>,
                              periodIndexOf: (range: NumericRange) => number,
                              emit: (range: NumericRange, source: StockChartRangeSource, index: number,
                                  interaction: boolean, cancellable: boolean) => NumericRange | null): void {
    useEffect((): void => {
        if (!visibleRange || !ready) { return; }
        if (controlled && rangesEqual({ start: propStart, end: propEnd }, visibleRange)) {
            reported.current = visibleRange;
            return;
        }
        if (!rangesEqual(reported.current, visibleRange)) {
            const internal: CommittedRange | null = state.current.internal;
            const index: number = internal && !controlled ? internal.periodIndex : reported.current === null &&
                initialPeriodIndex >= 0 && !controlled ? initialPeriodIndex : periodIndexOf(visibleRange);
            reported.current = visibleRange;
            emit(visibleRange, 'Programmatic', index, false, false);
        }
    }, [visibleRange, controlled, propStart, propEnd, ready, initialPeriodIndex, reported, state, periodIndexOf, emit]);
}

/**
 * Handlers of the three range sources.
 *
 * @param {*} propsRef - Latest properties.
 * @param {*} commitRange - Commits a range.
 * @param {*} state - State.
 * @param {*} reported - Last reported range.
 * @param {*} setResync - Toggles the navigator re-synchronization.
 * @param {*} xMappingRef - Latest X mapping.
 * @param {boolean} enableRtl - Whether the inherited provider direction is RTL.
 * @returns {*} The handlers.
 */
function useRangeSources(propsRef: RefObject<StockChartProps>, commitRange: VisibleRangeModel['commitRange'],
                         state: RefObject<RangeState>, reported: RefObject<NumericRange | null>,
                         setResync: (update: (value: boolean) => boolean) => void,
                         xMappingRef: RefObject<XMapping | null>, enableRtl: boolean):
    Pick<VisibleRangeModel, 'onPeriodChange' | 'onNavigatorChanged' | 'onZoomEnd'> {
    const onPeriodChange: (args: PeriodChangeEvent) => void = useCallback((args: PeriodChangeEvent): void => {
        const periodArgs: StockChartPeriodChangeEvent = { name: 'periodChange', cancel: false,
            period: args.period as StockChartPeriodProps | null, index: args.index, start: args.start, end: args.end,
            isInteraction: args.isInteraction };
        propsRef.current.periodChange?.(periodArgs);
        if (periodArgs.cancel || !commitRange({ start: toTime(periodArgs.start), end: toTime(periodArgs.end) }, 'PeriodSelector',
                                              periodArgs.index, periodArgs.isInteraction)) {
            args.cancel = true;
        }
    }, [propsRef, commitRange]);
    const onNavigatorChanged: (args: RangeNavigatorChangedEventArgs) => void = useCallback((args: RangeNavigatorChangedEventArgs): void => {
        if (!commitRange({ start: toTime(args.start), end: toTime(args.end) }, 'RangeNavigator', undefined, true)) {
            // Cancelled: the slider returns to the committed range.
            setResync((v: boolean): boolean => !v);
        } else if (state.current.controlled) {
            // Controlled: when the parent does not apply the reported range, the slider returns to the committed range.
            const last: NumericRange | null = reported.current;
            window.requestAnimationFrame((): void => {
                if (last && !rangesEqual(state.current.visibleRange, last)) { setResync((v: boolean): boolean => !v); }
            });
        }
    }, [commitRange, state, reported, setResync]);
    const onZoomEnd: (args: ZoomEndEvent) => void = useCallback((args: ZoomEndEvent): void => {
        const mapping: XMapping | null = xMappingRef.current;
        let proposed: NumericRange | null = null;
        if (mapping && (!args.axisName || args.axisName === 'primaryXAxis')) {
            if (args.currentZoomFactor !== undefined && args.currentZoomPosition !== undefined) {
                // Cartesian zoom factors are cumulative against the full axis domain.
                const position: number = enableRtl ? chartZoomPosition(args.currentZoomFactor, args.currentZoomPosition) :
                    args.currentZoomPosition;
                const span: number = mapping.axisMax - mapping.axisMin;
                const start: number = mapping.axisMin + position * span;
                const end: number = start + args.currentZoomFactor * span;
                proposed = { start: mapping.toTime(start), end: mapping.toTime(end) };
            } else if (args.currentVisibleRange) {
                proposed = {
                    start: args.currentVisibleRange.minimum + mapping.padding,
                    end: args.currentVisibleRange.maximum - mapping.padding
                };
            }
        }
        if (proposed) { commitRange(proposed, 'Chart', undefined, true); }
        propsRef.current.zoomComplete?.(args);
    }, [commitRange, enableRtl, propsRef, xMappingRef]);
    return { onPeriodChange, onNavigatorChanged, onZoomEnd };
}
