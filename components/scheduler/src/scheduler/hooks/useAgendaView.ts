import { useMemo } from 'react';
import { ProcessedEventsData } from '../types/internal-interface';
import { DateService } from '../services/DateService';
import { EventService } from '../services/EventService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { ResourceLevel } from '../services/ResourceGroupingService';

/**
 * Represents a grouped collection of events for a specific date
 */
export interface AgendaDateGroupData {
    date: Date;
    events: ProcessedEventsData[];
    dateKey: string;
}

/**
 * Result of the useAgendaView hook
 */
interface UseAgendaViewResult {
    dateGroups: AgendaDateGroupData[];
    leafAgendaMap: Map<string, AgendaDateGroupData[]>;
    dateResourceMap: Map<string, Map<string, ProcessedEventsData[]>>;
}

/**
 * Custom hook to process and group events for Agenda View
 * Groups events by date, sorts by start time, and optionally filters empty dates.
 *
 * The rendered dates are read directly from `useSchedulerRenderDatesContext`.
 * The Agenda view's virtual-scrolling hook updates that same context, so
 * no override parameter is needed.
 *
 * @returns {UseAgendaViewResult} Grouped and sorted events for display
 * @private
 */
export function useAgendaView(): UseAgendaViewResult {
    const { agendaDaysCount, hideEmptyAgendaDays, showWeekend, workDays, interval, resources, dateRange } = useSchedulerPropsContext();
    const { isGroupingEnabled, leafResources, groupConfig, isCompact, selectedLeaf } = useResourceGroupingContext();
    const { eventsData = [] } = useSchedulerEventsContext();
    const { renderDates = [] } = useSchedulerRenderDatesContext();
    const byDate: boolean = groupConfig?.byDate;
    const activeLeaf: ResourceLevel | undefined = isCompact ? selectedLeaf : undefined;

    const dateGroups: AgendaDateGroupData[] = useMemo<AgendaDateGroupData[]>((): AgendaDateGroupData[] => {
        if (!eventsData || !renderDates || renderDates.length === 0) {
            return [];
        }

        try {
            const eventsByDateMap: Map<string, ProcessedEventsData[]> =
                EventService.processAgendaEvents(eventsData, renderDates, resources, activeLeaf);
            const groups: AgendaDateGroupData[] = [];
            if (agendaDaysCount * interval <= 0) {
                return groups;
            }
            for (const renderedDate of renderDates) {
                if (!renderedDate || (!showWeekend && !DateService.isWorkDay(renderedDate, workDays)) ||
                    !DateService.isDateWithinRange(renderedDate, dateRange)) {
                    continue;
                }
                const dateKey: string = DateService.generateDateKey(renderedDate);
                const events: ProcessedEventsData[] = eventsByDateMap.get(dateKey) || [];
                if (hideEmptyAgendaDays && events.length === 0) {
                    continue;
                }
                groups.push({
                    date: renderedDate,
                    dateKey,
                    events
                });
            }
            return groups;
        } catch (error: unknown) {
            console.error('Error processing agenda view events:', error);
            return [];
        }
    }, [eventsData, renderDates, agendaDaysCount, hideEmptyAgendaDays, showWeekend, workDays, interval, activeLeaf, dateRange, resources]);

    const leafAgendaMap: Map<string, AgendaDateGroupData[]> =
    useMemo<Map<string, AgendaDateGroupData[]>>((): Map<string, AgendaDateGroupData[]> => {
        const map: Map<string, AgendaDateGroupData[]> = new Map<string, AgendaDateGroupData[]>();
        if (!isGroupingEnabled || byDate || leafResources.length === 0) {
            return map;
        }
        for (const resourceLeaf of leafResources) {
            const groupedDates: AgendaDateGroupData[] = [];
            for (const group of dateGroups) {
                const matched: ProcessedEventsData[] = [];
                for (const eventData of group.events) {
                    if (EventService.matchesResource(eventData.event, resourceLeaf, resources)) {
                        matched.push(eventData);
                    }
                }
                if (hideEmptyAgendaDays && matched.length === 0) {
                    continue;
                }
                groupedDates.push({ date: group.date, dateKey: DateService.generateDateKey(group.date), events: matched });
            }
            map.set(resourceLeaf.groupOrder.join('-'), groupedDates);
        }
        return map;
    }, [dateGroups, leafResources, isGroupingEnabled, byDate, hideEmptyAgendaDays]);

    const dateResourceMap: Map<string, Map<string, ProcessedEventsData[]>> = useMemo<Map<string, Map<string, ProcessedEventsData[]>>>(():
    Map<string, Map<string, ProcessedEventsData[]>> => {
        const result: Map<string, Map<string, ProcessedEventsData[]>> = new Map<string, Map<string, ProcessedEventsData[]>>();
        if (!isGroupingEnabled || !byDate || leafResources.length === 0) {
            return result;
        }
        for (const group of dateGroups) {
            const resourceEventsMap: Map<string, ProcessedEventsData[]> = new Map<string, ProcessedEventsData[]>();
            for (const resourceLeaf of leafResources) {
                const matched: ProcessedEventsData[] = [];
                for (const eventData of group.events) {
                    if (EventService.matchesResource(eventData.event, resourceLeaf, resources)) {
                        matched.push(eventData);
                    }
                }
                if (matched.length > 0) {
                    resourceEventsMap.set(resourceLeaf.groupOrder.join('-'), matched);
                }
            }
            result.set(DateService.generateDateKey(group.date), resourceEventsMap);
        }
        return result;
    }, [dateGroups, leafResources, isGroupingEnabled, byDate]);

    return {
        dateGroups,
        leafAgendaMap,
        dateResourceMap
    };
}
