import { FC, ReactNode } from 'react';
import { buildInlineCellKey, InlineCellSurface, useSchedulerInlineEditSelector } from '../context/scheduler-inline-edit-context';
import type { InlineEditTarget } from '../context/scheduler-inline-edit-context';
import { InlineAppointment } from './inline-appointment';

interface InlineCellAppointmentProps {
    /** Grid surface hosting the cell. */
    surface: InlineCellSurface;
    /** The date the cell is rendered with. */
    date: Date;
    /** Resource group index of the cell, if grouped. */
    groupIndex?: number;
    /** Class names for the inline appointment box. */
    className: string;
    /** False when `inlineEditing` is off, so the cell does not subscribe to the edit state. */
    enabled: boolean;
}

/**
 * Renders the inline appointment box when this exact cell hosts the active inline edit, and
 * nothing otherwise.
 *
 * @param {InlineCellAppointmentProps} props - Component props.
 * @returns {HTMLElement} The inline appointment, or null.
 * @private
 */
export const InlineCellAppointment: FC<InlineCellAppointmentProps> = (
    { surface, date, groupIndex, className, enabled }: InlineCellAppointmentProps
): ReactNode => {
    const cellKey: string = buildInlineCellKey(surface, date, groupIndex);
    const isActive: boolean = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): boolean => active?.kind === 'cell' && active.key === cellKey,
        enabled
    );
    return isActive ? <InlineAppointment groupIndex={groupIndex} className={className} /> : null;
};

InlineCellAppointment.displayName = 'InlineCellAppointment';
