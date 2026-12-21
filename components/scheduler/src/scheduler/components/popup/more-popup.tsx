import {
    forwardRef, useImperativeHandle, ReactElement, useCallback, ReactNode,
    ForwardRefExoticComponent, RefAttributes, ForwardedRef, MouseEvent, KeyboardEvent, Fragment, useRef, RefObject
} from 'react';
import { Popup, CollisionType } from '@syncfusion/react-popups';
import { CSS_CLASSES } from '../../common/constants';
import { EventModel } from '../../types/scheduler-types';
import { RecurrenceIcon } from '../recurrence-icon';
import { renderPopupCloseButton } from './quick-info-popup';
import { useMorePopup } from '../../hooks/useMorePopup';
import { useOutsideClick } from '../../hooks/useScheduler';
import { Browser, formatDate } from '@syncfusion/react-base';
import { useSchedulerLocalization } from '../../common/locale';
import { createPortal } from 'react-dom';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { ViewService } from '../../services/ViewService';
import { EventService } from '../../services/EventService';
import { useSchedulerPopupContext } from '../../context/scheduler-popup-state-context';
import { MorePopupOpenArgs } from '../../types/internal-interface';
import { InlineSubjectInput } from '../inline-subject-input';
/**
 * Interface for the MorePopup component
 *
 * @private
 */
export interface IMorePopup {
    /**
     * Opens the popup to show the events of a date cell.
     *
     * @param {MorePopupOpenArgs} args - Date, initial events, anchor element, optional group order,
     * and a resolver that returns the latest events for the same cell.
     * @returns {void}
     */
    open: (args: MorePopupOpenArgs) => void;
    /**
     * Re-runs the scoped resolver and updates the listed events. No-op when the popup
     * is hidden, has no scope, has no resolver, or when the resolved list is identical
     * to the current one. Called by `useMoreIndicator` when its row data settles.
     *
     * @returns {void}
     */
    refresh: () => void;
}

/**
 * MorePopup component for displaying additional events in month view
 */
export const MorePopup: ForwardRefExoticComponent<RefAttributes<IMorePopup>
> = forwardRef<IMorePopup>((_props: {}, ref: ForwardedRef<IMorePopup>) => {

    const {
        date,
        events,
        target,
        groupOrder,
        popupElement,
        schedulerElement,
        locale,
        handleClose,
        handleEventClick,
        handleNavigation,
        open,
        refresh,
        isEventActive
    } = useMorePopup();

    const { eventTemplate, getAvailableViews, resources, eventSettings, isTimelineView } = useSchedulerPropsContext();
    const isDayViewAvailable: boolean = ViewService.isDayViewAvailable(getAvailableViews);
    const isAgendaViewAvailable: boolean = ViewService.isAgendaViewAvailable(getAvailableViews);
    const isTargetViewAvailable: boolean = isTimelineView ? isAgendaViewAvailable : isDayViewAvailable;
    const { morePopupVisible } = useSchedulerPopupContext();
    const morePopupDateHeader: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const morePopupOpen: () => void = useCallback((): void => { morePopupDateHeader?.current?.focus(); }, []);

    const { getString } = useSchedulerLocalization(locale || 'en-US');
    useImperativeHandle(ref, () => ({
        element: popupElement.current,
        open,
        refresh
    }));

    useOutsideClick(popupElement, morePopupVisible, handleClose);

    const renderEventContent: (event: EventModel) => ReactNode = useCallback((event: EventModel) => {
        if (eventTemplate) {
            return eventTemplate(event);
        }
        return (
            <Fragment>
                <div className={`${CSS_CLASSES.SUBJECT} ${CSS_CLASSES.ELLIPSIS}`}>
                    {event.subject || getString('addTitle')}
                </div>
                <RecurrenceIcon event={event} />
            </Fragment>
        );
    }, [eventTemplate, getString]);

    /**
     * Handle keyboard event for date header
     *
     * @param {KeyboardEvent<HTMLDivElement>} e - Keyboard event
     * @returns {void}
     */
    const handleDateHeaderKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void = useCallback(
        (e: KeyboardEvent<HTMLDivElement>): void => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleNavigation(e, isTargetViewAvailable);
            }
        },
        [handleNavigation, isTargetViewAvailable]
    );

    /**
     * Handle keyboard event for event item
     *
     * @param {EventModel} event - Event model
     * @param {KeyboardEvent<HTMLDivElement>} e - Keyboard event
     * @returns {void}
     */
    const handleEventKeyDown: (event: EventModel, e: KeyboardEvent<HTMLDivElement>) => void = useCallback(
        (event: EventModel, e: KeyboardEvent<HTMLDivElement>): void => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEventClick(event, e.currentTarget as HTMLElement, e);
            }
        },
        [handleEventClick]
    );

    /**
     * Render the more popup content
     *
     * @returns {ReactElement} The more popup content
     */
    const renderMorePopupContent: () => ReactElement = (): ReactElement => (
        <div ref={popupElement} className={CSS_CLASSES.MORE_EVENT_POPUP}>
            <div className={CSS_CLASSES.MORE_EVENT_HEADER}>
                <div ref={morePopupDateHeader} className={`${CSS_CLASSES.MORE_EVENT_DATE_HEADER} ${isTargetViewAvailable ? CSS_CLASSES.LINK : ''}`} onClick={(e: MouseEvent<HTMLElement>) => handleNavigation(e, isTargetViewAvailable)} onKeyDown={handleDateHeaderKeyDown} tabIndex={0} role="link">
                    {formatDate(date, { format: 'E', calendar: 'gregorian', locale: locale })} {formatDate(date, { format: 'd', calendar: 'gregorian', locale: locale })}
                </div>
                <div className='sf-more-event-close'>
                    {renderPopupCloseButton(handleClose, getString('close'))}
                </div>
            </div>
            <div className={CSS_CLASSES.MORE_EVENT_CONTENT}>
                {events.length === 0 && <div className={CSS_CLASSES.MORE_EVENT_EMPTY}>{getString('noEventsOnDay')}</div>}
                {events.map((event: EventModel): ReactElement => {
                    const resourceColor: string | undefined =
                        EventService.getResourceColor(event, resources, eventSettings?.resourceColorField, groupOrder);
                    const isInlineEditing: boolean = isEventActive(event);
                    const appointmentClassName: string =
                        [CSS_CLASSES.APPOINTMENT, isInlineEditing ? CSS_CLASSES.INLINE_EDIT : null].filter(Boolean).join(' ');
                    return (
                        <div
                            className={appointmentClassName}
                            style={resourceColor ? { backgroundColor: resourceColor } : undefined}
                            onClick={(e: MouseEvent<HTMLDivElement>) => handleEventClick(event, e.currentTarget as HTMLElement, e)}
                            onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => handleEventKeyDown(event, e)}
                            data-id={`Appointment_${event.id}`}
                            data-guid={event.guid}
                            role="button"
                            tabIndex={0}
                            key={`eventId-${event.guid ?? event.id}`}
                        >
                            {isInlineEditing ? (
                                <InlineSubjectInput
                                    initialValue={event.subject ?? ''}
                                    ariaLabel={event.subject || getString('addTitle')}
                                />
                            ) : renderEventContent(event)}
                        </div>
                    );
                })}
            </div>
        </div>
    );

    if (!morePopupVisible || !target) {
        return null;
    }

    if (Browser.isDevice) {
        return createPortal(
            <div className={`${CSS_CLASSES.CONTROL} ${CSS_CLASSES.MORE_POPUP_WRAPPER} ${CSS_CLASSES.MOBILE_POPUP}`}>
                {renderMorePopupContent()}
            </div>,
            document?.body
        );
    }

    return (
        <Popup
            open={morePopupVisible}
            onOpen={morePopupOpen}
            relateTo={target}
            popupAlign={{ horizontal: 'left', vertical: 'top' }}
            anchorAlign={{ horizontal: 'left', vertical: 'bottom' }}
            collision={{
                X: CollisionType.Fit,
                Y: CollisionType.Flip
            }}
            autoReposition={true}
            onClose={handleClose}
            className={CSS_CLASSES.MORE_POPUP_WRAPPER}
            viewPortElementRef={schedulerElement || null}
            zIndex={1000}
        >
            {renderMorePopupContent()}
        </Popup>
    );
});

MorePopup.displayName = 'MorePopup';
