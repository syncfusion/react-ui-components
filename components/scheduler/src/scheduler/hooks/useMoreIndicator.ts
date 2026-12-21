import { useCallback, MouseEvent, useRef, useEffect, RefObject } from 'react';
import { DateService } from '../services/DateService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { ProcessedEventsData, MorePopupOpenArgs } from '../types/internal-interface';
import { EventModel, SchedulerMoreEventsClickEvent } from '../types/scheduler-types';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { isNullOrUndefined } from '@syncfusion/react-base';

/**
 * Options of a "more events" click.
 *
 * @private
 */
export interface MoreClickOptions {
    /**
     * Element the popup is anchored to. Defaults to `e.target`; keyboard activation passes the cell instead.
     */
    anchor?: HTMLElement;

    /**
     * Open the popup, and raise `onMoreEventsClick` with an empty list, when the date has no events. Month and Timeline do not set it.
     */
    allowEmpty?: boolean;
}

/** @private */
type MoreClickHandler = (
    e: MouseEvent<HTMLElement>, startDate: Date, resource?: ResourceLevel, endDate?: Date, options?: MoreClickOptions
) => void;

/**
 * Hook that provides handler for "more events" click to open popup with events for a date.
 * Events are filtered on demand via {@link getAllEventsForDate}
 * (optional range uses {@link startDate} when {@link endDate} is provided).
 *
 * @param {Function} getAllEventsForDate - Function to retrieve processed events for the given date key
 * (and optional resource / start-end range).
 * @returns {{ handleMoreClick: Function }} More-indicator click handler.
 * @private
 */
export function useMoreIndicator(
    getAllEventsForDate: (dateKey: string, resourceLeaf?: ResourceLevel, startDate?: Date, endDate?: Date) => ProcessedEventsData[]
): { handleMoreClick: MoreClickHandler; } {
    const { onMoreEventsClick, morePopupRef } = useSchedulerPropsContext();
    const getAllEventsForDateRef: RefObject<typeof getAllEventsForDate> = useRef(getAllEventsForDate);
    getAllEventsForDateRef.current = getAllEventsForDate;

    // Re-resolve the open More popup when this row's processed events settle.
    // `getAllEventsForDate` only changes identity when `useTimelineEvents` rebuilds `rows`,
    // which is the natural signal that the per-row data (including any `useDeferredValue`
    // snapshot in grouped Timeline) has caught up to the current `eventsData`.
    useEffect((): void => {
        morePopupRef?.current?.refresh?.();
    }, [getAllEventsForDate, morePopupRef]);

    const handleMoreClick: MoreClickHandler = useCallback((
        e: MouseEvent<HTMLElement>, startDate: Date, resource?: ResourceLevel, endDate?: Date, options?: MoreClickOptions
    ): void => {
        if (e && typeof e.stopPropagation === 'function') {
            e.stopPropagation();
        }

        if (startDate && (options?.anchor || e.target)) {
            const dateKey: string = DateService.generateDateKey(startDate);
            const rangeStart: Date | undefined = !isNullOrUndefined(endDate) ? startDate : undefined;
            const allEvents: ProcessedEventsData[] = getAllEventsForDateRef.current(dateKey, resource, rangeStart, endDate);

            if ((!allEvents || allEvents.length === 0) && !options?.allowEmpty) { return; }
            const eventModels: EventModel[] = (allEvents ?? []).map((eventData: ProcessedEventsData) => {
                return eventData.event;
            });
            const moreEventsArgs: SchedulerMoreEventsClickEvent = {
                cancel: false,
                data: eventModels
            };

            if (onMoreEventsClick) {
                onMoreEventsClick(moreEventsArgs);
            }
            if (!moreEventsArgs.cancel && morePopupRef?.current) {
                const groupOrder: (string | number)[] | undefined = resource?.groupOrder;
                const resolveCurrentEvents: () => EventModel[] = (): EventModel[] => {
                    const resolved: ProcessedEventsData[] = getAllEventsForDateRef.current(dateKey, resource, rangeStart, endDate);
                    return (resolved ?? []).map((eventData: ProcessedEventsData) => eventData.event);
                };
                const openArgs: MorePopupOpenArgs = {
                    date: startDate,
                    events: eventModels,
                    target: (options?.anchor ?? e.target) as HTMLElement,
                    groupOrder,
                    groupIndex: resource?.groupIndex,
                    resolveCurrentEvents
                };
                morePopupRef.current.open(openArgs);
            }
        }
    }, [onMoreEventsClick]);

    return { handleMoreClick };
}

export default useMoreIndicator;
