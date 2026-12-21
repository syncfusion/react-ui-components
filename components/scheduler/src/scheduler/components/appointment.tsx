import { FC, memo, ReactNode, MouseEvent, KeyboardEvent, HTMLAttributes, useCallback } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerInlineEditSelector } from '../context/scheduler-inline-edit-context';
import type { InlineEditTarget } from '../context/scheduler-inline-edit-context';
import { isInlineEditActive } from '../utils/inline-edit-utils';
import { AppointmentProps, ProcessedEventsData } from '../types/internal-interface';
import { DraggableEvent } from './drag-and-drop';
import ResizeHandlers from './resizeHandlers';
import { useEventRendering } from '../hooks/useEventRendering';
import { useEventAriaLabel } from '../hooks/useEventAriaLabel';
import { InlineSubjectInput } from './inline-subject-input';
import { CSS_CLASSES } from '../common/constants';
import { useSchedulerLocalization } from '../common/locale';
import { useProviderContext } from '@syncfusion/react-base';
import { isEventMovable } from '../utils/movement-lock';

export const Appointment: FC<AppointmentProps> = memo(({
    eventInfo,
    isVertical = true,
    hasPrevious,
    hasNext,
    groupIndex
}: AppointmentProps) => {
    const {
        eventDrag,
        eventResize,
        readOnly,
        timeScale,
        inlineEditing
    } = useSchedulerPropsContext();

    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const isInlineEditing: boolean = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): boolean => isInlineEditActive(active, eventInfo.event.guid, {
            inPopup: false,
            groupIndex,
            eventKey: eventInfo.eventKey
        }), inlineEditing
    );

    const ariaLabel: string = useEventAriaLabel(eventInfo.event);

    const {
        handleClick,
        handleDoubleClick,
        getEventContent,
        getTimelineTimeSlotEventContent
    } = useEventRendering({ variant: 'timeSlot' });

    const renderEventContent: (info: ProcessedEventsData) => ReactNode = useCallback(
        (info: ProcessedEventsData): ReactNode =>
            isVertical ? getEventContent(info) : getTimelineTimeSlotEventContent(info),
        [isVertical, getEventContent, getTimelineTimeSlotEventContent]
    );

    const handleKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick(
                e as unknown as MouseEvent<HTMLDivElement>, eventInfo.event,
                !!eventInfo.event.isBlock, groupIndex, eventInfo.eventKey
            );
        }
    };

    const className: string = [
        ...(eventInfo.eventClasses || []),
        isInlineEditing ? CSS_CLASSES.INLINE_EDIT : null
    ].filter(Boolean).join(' ');

    const commonProps: HTMLAttributes<HTMLDivElement> = {
        style: eventInfo.eventStyle,
        'data-id': String(eventInfo.event.id),
        'data-guid': eventInfo.event.guid,
        'aria-label': ariaLabel,
        'data-group-index': groupIndex,
        tabIndex: 0,
        onClick: (e: MouseEvent<HTMLDivElement>) => handleClick(
            e, eventInfo.event, !!eventInfo.event.isBlock, groupIndex, eventInfo.eventKey
        ),
        onDoubleClick: (e: MouseEvent<HTMLDivElement>) =>
            handleDoubleClick(e, eventInfo.event, !!eventInfo.event.isBlock),
        onKeyDown: handleKeyDown
    } as HTMLAttributes<HTMLDivElement>;

    const defaultChildren: ReactNode = renderEventContent(eventInfo);
    const children: ReactNode = isInlineEditing ? (
        <InlineSubjectInput
            initialValue={eventInfo.event.subject ?? ''}
            ariaLabel={eventInfo.event.subject || getString('addTitle')}
        />
    ) : defaultChildren;
    const allowEdit: boolean = !eventInfo.event.isBlock && !eventInfo.event.isReadonly && !readOnly;

    const resizeWrapped: ReactNode = (eventResize?.enable && allowEdit) ? (
        <ResizeHandlers
            isVertical={isVertical && (timeScale?.enable ?? true)}
            data={eventInfo.event}
            hasPrevious={hasPrevious}
            hasNext={hasNext}
        >
            {children}
        </ResizeHandlers>
    ) : (
        <>{children}</>
    );

    return (isEventMovable(eventDrag) && allowEdit) ? (
        <DraggableEvent
            key={eventInfo.eventKey}
            data={eventInfo.event}
            className={className}
            containerProps={commonProps}
        >
            {resizeWrapped}
        </DraggableEvent>
    ) : (
        <div key={eventInfo.eventKey} className={className} {...commonProps}>
            {resizeWrapped}
        </div>
    );
});

Appointment.displayName = 'Appointment';
export default Appointment;
