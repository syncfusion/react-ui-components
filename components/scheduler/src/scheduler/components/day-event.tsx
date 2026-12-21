import { FC, useRef, RefObject, useCallback, MouseEvent, ReactNode, KeyboardEvent, HTMLAttributes } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useSchedulerInlineEditSelector } from '../context/scheduler-inline-edit-context';
import type { InlineEditTarget } from '../context/scheduler-inline-edit-context';
import { isInlineEditActive } from '../utils/inline-edit-utils';
import { DayEventProps } from '../types/internal-interface';
import { useEventPositioning } from '../hooks/useEventPositioning';
import { useEventAriaLabel } from '../hooks/useEventAriaLabel';
import { isEventMovable } from '../utils/movement-lock';
import { useProviderContext } from '@syncfusion/react-base';
import { CSS_CLASSES } from '../common/constants';
import { DraggableEvent } from './drag-and-drop';
import { useSchedulerLocalization } from '../common/locale';
import ResizeHandlers from './resizeHandlers';
import { useEventRendering } from '../hooks/useEventRendering';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { InlineSubjectInput } from './inline-subject-input';

export const DayEvent: FC<DayEventProps> = (props: DayEventProps) => {
    const {
        weekRenderDates,
        isBlockedEvent,
        isTimelineYearCell,
        ...eventInfo
    } = props;

    const { renderDates } = useSchedulerRenderDatesContext();

    const {
        eventDrag,
        eventResize,
        readOnly,
        inlineEditing
    } = useSchedulerPropsContext();

    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const { groupConfig } = useResourceGroupingContext();
    const eventRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);

    const {
        processedEvent,
        overflowDirection,
        positionStyle
    } = useEventPositioning({
        eventInfo,
        renderDates: weekRenderDates ? weekRenderDates : renderDates,
        isTimelineYear: isTimelineYearCell
    });

    const { isOverflowLeft, isOverflowRight } = overflowDirection;
    const ariaLabel: string = useEventAriaLabel(processedEvent);

    const isInlineEditing: boolean = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): boolean => isInlineEditActive(active, eventInfo.event.guid, {
            inPopup: false,
            groupIndex: eventInfo.groupIndex,
            eventKey: eventInfo.eventKey
        }), inlineEditing
    );

    const {
        getEventContent: getSharedEventContent,
        handleClick: onClickHandler,
        handleDoubleClick: onDoubleClickHandler
    } = useEventRendering({
        variant: 'day',
        event: eventInfo.event,
        totalSegments: eventInfo.totalSegments,
        isOverflowLeft,
        isOverflowRight
    });

    const handleClick: (e: MouseEvent<HTMLDivElement>) => void =
        useCallback((e: MouseEvent<HTMLDivElement>): void => {
            onClickHandler(e, eventInfo.event, isBlockedEvent, eventInfo.groupIndex, eventInfo.eventKey);
        }, [onClickHandler, eventInfo.event, isBlockedEvent, eventInfo.groupIndex, eventInfo.eventKey]);

    const handleDoubleClick: (e: MouseEvent<HTMLDivElement>) => void =
        useCallback((e: MouseEvent<HTMLDivElement>): void => {
            onDoubleClickHandler(e, eventInfo.event, isBlockedEvent);
        }, [onDoubleClickHandler, eventInfo.event, isBlockedEvent]);

    const renderBlockEventContent: () => ReactNode = useCallback(() => {
        const { subject } = processedEvent;
        return (
            <div className={`${CSS_CLASSES.INNER_APPOINTMENT}`}>
                <div className={CSS_CLASSES.APPOINTMENT_DETAILS}>
                    <div className={`${CSS_CLASSES.SUBJECT}`}>
                        {subject || getString('addTitle')}
                    </div>
                </div>
            </div>
        );
    }, [processedEvent, getString]);

    const renderEventContent: () => ReactNode = useCallback(() => {
        if (isBlockedEvent) {
            return renderBlockEventContent();
        }
        return getSharedEventContent();
    }, [isBlockedEvent, renderBlockEventContent, getSharedEventContent]);

    // Combined style with event specific and position styles
    const finalStyle: React.CSSProperties = {
        ...(eventInfo.eventStyle || {}),
        ...positionStyle
    };

    const className: string = [
        ...eventInfo.eventClasses,
        isInlineEditing ? CSS_CLASSES.INLINE_EDIT : null
    ].filter(Boolean).join(' ');
    const commonProps: HTMLAttributes<HTMLDivElement> & {
        'data-id': string | number;
        'data-guid': string;
        'data-group-index': number;
        'aria-label': string;
    } = {
        'data-id': processedEvent.id,
        'aria-label': ariaLabel,
        'data-guid': eventInfo.event.guid,
        'data-group-index': eventInfo.groupIndex,
        tabIndex: 0,
        onClick: handleClick,
        onDoubleClick: handleDoubleClick,
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                handleClick(e as unknown as MouseEvent<HTMLDivElement>);
            }
        },
        style: finalStyle
    };
    const defaultChildren: ReactNode = renderEventContent();
    const children: ReactNode = isInlineEditing ? (
        <InlineSubjectInput
            initialValue={processedEvent.subject ?? ''}
            ariaLabel={processedEvent.subject || getString('addTitle')}
        />
    ) : defaultChildren;
    const allowEdit: boolean = !isBlockedEvent && !eventInfo.event.isReadonly && !readOnly;

    const hasPreviousHandle: boolean = isOverflowLeft || (groupConfig?.byDate && eventInfo?.isFirstDay === false);
    const hasNextHandle: boolean = isOverflowRight || (groupConfig?.byDate && eventInfo?.isLastDay === false);

    return (
        isEventMovable(eventDrag) && allowEdit ? (
            <DraggableEvent
                data={processedEvent}
                className={className}
                containerProps={commonProps}
                ref={eventRef}
            >
                {eventResize?.enable && allowEdit ? (
                    <ResizeHandlers
                        data={processedEvent}
                        hasPrevious={hasPreviousHandle}
                        hasNext={hasNextHandle}
                    >
                        {children}
                    </ResizeHandlers>
                ) : (
                    <>{children}</>
                )}
            </DraggableEvent>
        ) : (
            <div ref={eventRef} className={className} {...commonProps}>
                {eventResize?.enable && allowEdit ? (
                    <ResizeHandlers
                        data={processedEvent}
                        hasPrevious={hasPreviousHandle}
                        hasNext={hasNextHandle}
                    >
                        {children}
                    </ResizeHandlers>
                ) : (
                    <>{children}</>
                )}
            </div>
        )
    );
};

DayEvent.displayName = 'DayEvent';
export default DayEvent;
