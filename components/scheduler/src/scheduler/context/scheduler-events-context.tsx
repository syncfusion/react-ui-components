import { Context, createContext, useContext } from 'react';
import { EventModel } from '../types/scheduler-types';

export interface SchedulerEventsContextValue {
    eventsData?: EventModel[];
    eventsProcessed?: EventModel[];
    isDataLoading?: boolean;
    requestEventsForViewport?: (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
    ) => Promise<void>;
    requestEventsForDates?: (dates: Date[]) => Promise<boolean>;
}

export const SchedulerEventsContext: Context<SchedulerEventsContextValue | undefined> =
createContext<SchedulerEventsContextValue | undefined>(undefined);

/**
 * Hook for using the Scheduler events data context.
 *
 * @returns {EventModel[]} The Scheduler events data context.
 */
export const useSchedulerEventsContext: () => SchedulerEventsContextValue =
    (): SchedulerEventsContextValue => {
        const context: SchedulerEventsContextValue | undefined = useContext(SchedulerEventsContext);
        if (context === undefined) {
            throw new Error('useSchedulerEventsContext must be used within a Scheduler');
        }
        return context;
    };

SchedulerEventsContext.displayName = 'SchedulerEventsContext';
