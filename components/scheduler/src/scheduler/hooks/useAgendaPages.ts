import { useCallback } from 'react';
import { DateService } from '../services/DateService';
import { NavigationService } from '../services/NavigationService';
import { EventService } from '../services/EventService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { ActiveViewProps, ProcessedEventsData } from '../types/internal-interface';
import { View } from '../types/enums';
import { EventModel } from '../types/scheduler-types';
import { RunwaySides } from '../virtualization/agenda-runway';

interface UseAgendaPagesResult {
    getAdjacentPage: (direction: 1 | -1, dates: Date[]) => Date[];
    canGrow: (direction: 1 | -1, dates: Date[]) => boolean;
    getSides: (dates: Date[]) => RunwaySides;
}

/**
 * Whether any event falls on a date of the chunk.
 *
 * @param {EventModel[]} eventsData Events available locally.
 * @param {Date[]} nextChunk Dates of the chunk.
 * @returns {boolean} True when at least one date has an event.
 */
function chunkHasEvents(eventsData: EventModel[], nextChunk: Date[]): boolean {
    const chunkEventsByDate: Map<string, ProcessedEventsData[]> =
        EventService.processAgendaEvents(eventsData, nextChunk);
    return Array.from(chunkEventsByDate.values())
        .some((events: ProcessedEventsData[]): boolean => events.length > 0);
}

/**
 * Generates the date pages next to the Agenda window with the shared navigation and date services, and tells which directions can still grow.
 *
 * @private
 * @param {boolean} loadsRemotely Whether pages are loaded from a server, which decides whether an empty-looking page may be skipped.
 * @returns {UseAgendaPagesResult} The page generator and the growth checks.
 */
export function useAgendaPages(loadsRemotely: boolean): UseAgendaPagesResult {
    const props: ActiveViewProps = useSchedulerPropsContext();
    const { eventsData = [] } = useSchedulerEventsContext();

    /** The dates of the page next to a window: after its last date, or before its first date. Empty beyond the date bounds. */
    const getAdjacentPage: (direction: 1 | -1, dates: Date[]) => Date[] = useCallback((direction: 1 | -1, dates: Date[]): Date[] => {
        if (dates.length === 0) {
            return [];
        }
        const anchorDate: Date = direction === 1 ? dates[dates.length - 1] : dates[0];
        const neighbour: Date = DateService.addDays(anchorDate, direction);
        if (!DateService.isDateWithinRange(neighbour, props.dateRange)) {
            return [];
        }
        const pageStart: Date = direction === 1
            ? neighbour
            : NavigationService.navigateToPrevious({
                currentDate: anchorDate,
                viewType: 'Agenda' as View,
                interval: props.interval,
                agendaDaysCount: props.agendaDaysCount,
                showWeekend: props.showWeekend,
                workDays: props.workDays
            });
        if (pageStart.getTime() === anchorDate.getTime()) {
            return [];
        }
        return DateService.getRenderDates('Agenda' as View, pageStart, props)
            .filter((date: Date): boolean => DateService.isDateWithinRange(date, props.dateRange));
    }, [props]);

    /** Whether the window can still grow in a direction: a page exists, and local data has events to show in it when empty days are hidden. */
    const canGrow: (direction: 1 | -1, dates: Date[]) => boolean = useCallback((direction: 1 | -1, dates: Date[]): boolean => {
        const page: Date[] = getAdjacentPage(direction, dates);
        return page.length > 0 && (loadsRemotely || !props.hideEmptyAgendaDays || chunkHasEvents(eventsData, page));
    }, [getAdjacentPage, loadsRemotely, props.hideEmptyAgendaDays, eventsData]);

    const getSides: (dates: Date[]) => RunwaySides = useCallback((dates: Date[]): RunwaySides => ({
        canGrowBackward: canGrow(-1, dates),
        canGrowForward: canGrow(1, dates)
    }), [canGrow]);

    return { getAdjacentPage, canGrow, getSides };
}
