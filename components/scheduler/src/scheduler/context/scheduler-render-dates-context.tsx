import { Context, createContext, useContext } from 'react';

/**
 * Shape of the SchedulerRenderDatesContext value. Carries the current
 * renderDates array plus a setter so Agenda view's virtual-scrolling
 * hook can publish its sliding window through the same channel used by
 * normal navigation.
 *
 * @private
 */
export interface SchedulerRenderDatesContextValue {
    renderDates?: Date[];
    /**
     * Replace the renderDates array. Called by both the navigation
     * flow (selectedDate / viewType / prop change) and the Agenda
     * view's virtual-scroll hook so subscribers see a single source
     * of truth.
     */
    setRenderDates?: (dates: Date[]) => void;
}

export const SchedulerRenderDatesContext: Context<SchedulerRenderDatesContextValue | undefined> =
createContext<SchedulerRenderDatesContextValue | undefined>(undefined);

/**
 * Hook for using the Scheduler render dates context.
 *
 * @returns {SchedulerRenderDatesContextValue} The Scheduler render dates context value.
 */
export const useSchedulerRenderDatesContext: () => SchedulerRenderDatesContextValue =
    (): SchedulerRenderDatesContextValue => {
        const context: SchedulerRenderDatesContextValue | undefined = useContext(SchedulerRenderDatesContext);
        if (context === undefined) {
            throw new Error('useSchedulerRenderDatesContext must be used within a Scheduler');
        }
        return context;
    };

SchedulerRenderDatesContext.displayName = 'SchedulerRenderDatesContext';
