import { CSSProperties, FC, MouseEvent } from 'react';
import { CSS_CLASSES } from '../common/constants';
import { useSetResourceValues } from '../hooks/useResourceGrouping';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { EventService } from '../services/EventService';
import { EventModel } from '../types/scheduler-types';
import { InlineSubjectInput } from './inline-subject-input';

/** @private */
export interface InlineAppointmentProps {
    /** Resource group index of the clicked cell, used for the appointment color. */
    groupIndex?: number;
    /** Extra classes, e.g. the all-day appointment class. */
    className?: string;
    /** Position overrides, e.g. the lane-0 top offset or the timeline geometry. */
    style?: CSSProperties;
    /** Double-click handler for hosts that are not nested in the clicked cell. */
    onDoubleClick?: (e: MouseEvent<HTMLDivElement>) => void;
}

/**
 * Appointment box shown when a cell is clicked with inline editing enabled, hosting the
 * subject input for the new or edited appointment.
 *
 * @param {InlineAppointmentProps} props - Component props.
 * @returns {HTMLElement} The appointment box hosting the subject input.
 * @private
 */
export const InlineAppointment: FC<InlineAppointmentProps> = (
    { groupIndex, className, style, onDoubleClick }: InlineAppointmentProps
) => {
    const { resources, eventSettings } = useSchedulerPropsContext();
    const setResourceValues: (groupIndex?: number) => Record<string, any> = useSetResourceValues();
    const backgroundColor: string | undefined = resources?.length
        ? EventService.getResourceColor(
            setResourceValues(groupIndex) as EventModel, resources, eventSettings?.resourceColorField
        )
        : undefined;

    return (
        <div
            className={[CSS_CLASSES.APPOINTMENT, CSS_CLASSES.INLINE_EDIT, className].filter(Boolean).join(' ')}
            style={backgroundColor ? { ...style, backgroundColor } : style}
            onDoubleClick={onDoubleClick ? (e: MouseEvent<HTMLDivElement>): void => {
                e.stopPropagation();
                onDoubleClick(e);
            } : undefined}
        >
            <InlineSubjectInput initialValue='' />
        </div>
    );
};

InlineAppointment.displayName = 'InlineAppointment';
export default InlineAppointment;
