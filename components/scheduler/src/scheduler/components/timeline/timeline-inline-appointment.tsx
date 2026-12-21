import { FC, MouseEvent, useCallback, useMemo } from 'react';
import { CSS_CLASSES } from '../../common/constants';
import { useTimelineEvents, UseTimelineEventsResult } from '../../hooks/useTimelineEvents';
import { useCellInteraction } from '../../hooks/useCellInteraction';
import { TimelineProcessedEvent } from '../../types/internal-interface';
import { EventModel } from '../../types/scheduler-types';
import { InlineAppointment } from '../inline-appointment';

/** @private */
interface TimelineInlineAppointmentProps {
    /** Measured event height for stacking calculations. */
    eventHeight: number;
    /** Resource group index the row was rendered for. */
    groupIndex: number | undefined;
    /** Inline cell start time. */
    startTime: Date;
    /** Inline cell end time. */
    endTime: Date;
    /** Whether the inline cell is an all-day slot. */
    isAllDay: boolean;
}

/**
 * Renders the temporary inline-edit appointment inside a single timeline resource row.
 * It goes through the same `useTimelineEvents` pipeline as real events to get the geometry.
 *
 * @param {TimelineInlineAppointmentProps} props - Component props.
 * @returns {HTMLElement} The inline appointment, or `null` when geometry is unavailable.
 * @private
 */
export const TimelineInlineAppointment: FC<TimelineInlineAppointmentProps> =
    (props: TimelineInlineAppointmentProps) => {
        const { eventHeight, groupIndex, startTime, endTime, isAllDay } = props;
        const inlineEvents: EventModel[] = useMemo(() => [{
            id: CSS_CLASSES.INLINE_PLACEHOLDER_EVENT_KEY, guid: CSS_CLASSES.INLINE_PLACEHOLDER_EVENT_KEY, startTime, endTime, isAllDay
        } as EventModel], [startTime, endTime, isAllDay]);
        const inlineResult: UseTimelineEventsResult = useTimelineEvents(eventHeight, inlineEvents);
        const inlineAppointment: TimelineProcessedEvent | undefined = inlineResult.rows.flatMap(
            (row: { events: TimelineProcessedEvent[] }) => row.events
        )[0];
        const { handleCellDoubleClick } = useCellInteraction();
        const handleDoubleClick: (e: MouseEvent<HTMLDivElement>) => void = useCallback(
            (e: MouseEvent<HTMLDivElement>): void => {
                handleCellDoubleClick(e, startTime, isAllDay, isAllDay ? endTime : undefined, groupIndex);
            },
            [handleCellDoubleClick, startTime, endTime, isAllDay, groupIndex]
        );
        if (!inlineAppointment) { return null; }
        return (
            <InlineAppointment
                groupIndex={groupIndex}
                className={inlineAppointment.eventClasses.filter((name: string) => name !== CSS_CLASSES.APPOINTMENT).join(' ')}
                style={inlineAppointment.eventStyle}
                onDoubleClick={handleDoubleClick}
            />
        );
    };

TimelineInlineAppointment.displayName = 'TimelineInlineAppointment';
