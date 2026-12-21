import { useState, useRef, RefObject, useEffect, useCallback, MouseEvent, KeyboardEvent } from 'react';
import { EventModel, SchedulerEventClickEvent } from '../types/scheduler-types';
import { MorePopupOpenArgs } from '../types/internal-interface';
import { useProviderContext } from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useNavigate } from './useDateHeader';
import { useEscapeKey, useFocusTrap } from './useQuickInfoPopup';
import { useSchedulerPopupContext } from '../context/scheduler-popup-state-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import {
    InlineEditTarget, useSchedulerInlineEditActions, useSchedulerInlineEditController, useSchedulerInlineEditSelector
} from '../context/scheduler-inline-edit-context';
import { CSS_CLASSES } from '../common/constants';

interface PopupState {
    date: Date | null;
    events: EventModel[];
    target: HTMLElement | null;
    groupOrder?: (string | number)[];
    groupIndex?: number;
}

interface MorePopupHookResult {
    date: Date | null;
    events: EventModel[];
    target: HTMLElement | null;
    groupOrder?: (string | number)[];
    popupElement: RefObject<HTMLDivElement>;
    schedulerElement: RefObject<HTMLDivElement | null>;
    locale: string | undefined;
    handleClose: () => void;
    handleEventClick: (event: EventModel, element: HTMLElement, nativeEvent?: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void;
    handleNavigation: (
        event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
        isTargetViewAvailable: boolean
    ) => void;
    open: (args: MorePopupOpenArgs) => void;
    refresh: () => void;
    isEventActive: (event: EventModel) => boolean;
}

/**
 * Returns a short, order-independent signature of the popup's listed events so we can
 * tell whether a re-resolve actually produced new content. Compares `guid` and `subject`,
 * which is enough to detect inline-edit commits and group split additions without
 * triggering an extra render for unrelated `eventsData` churn.
 *
 * @param {EventModel[]} events - Events currently listed by the popup.
 * @returns {string} Signature of the listed events.
 * @private
 */
const signatureForEvents: (events: EventModel[]) => string =
    (events: EventModel[]): string => {
        const parts: string[] = [];
        for (let i: number = 0; i < events.length; i++) {
            const ev: EventModel = events[parseInt(i.toString(), 10)];
            parts.push(`${ev.guid ?? ev.id ?? i}:${ev.subject ?? ''}`);
        }
        parts.sort();
        return parts.join('|');
    };

/**
 * Custom hook for managing the state and logic of the MorePopup component
 *
 * @returns {MorePopupHookResult} Object containing popup state and handler functions
 * @private
 */
export const useMorePopup: () => MorePopupHookResult = (): MorePopupHookResult => {
    const [popupState, setPopupState] = useState<PopupState>({
        date: null,
        events: [],
        target: null,
        groupOrder: undefined
    });
    const { morePopupVisible, morePopupShow, morePopupHide } = useSchedulerPopupContext();
    const popupElement: RefObject<HTMLDivElement> = useFocusTrap(morePopupVisible);
    const schedulerElement: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const scopedResolverRef: RefObject<(() => EventModel[]) | null> = useRef<(() => EventModel[]) | null>(null);

    const { locale } = useProviderContext();
    const { handleDateClick } = useNavigate();

    const { quickPopupRef, isTimelineView, inlineEditing, onEventClick } = useSchedulerPropsContext();
    const { eventsData } = useSchedulerEventsContext();
    const { start, cancel, commitSession } = useSchedulerInlineEditController();
    const { getActive } = useSchedulerInlineEditActions();
    const popupEditGuid: string | null = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): string | null => active?.kind === 'event' && active.inPopup ? active.guid : null,
        inlineEditing
    );

    useEffect(() => {
        if (popupState.target) {
            schedulerElement.current = popupState.target.closest('.sf-scheduler') as HTMLDivElement;
        }
    }, [popupState.target]);

    /**
     * Close the popup
     *
     * @returns {void}
     */
    const handleClose: () => void = useCallback((): void => {
        const activeInline: InlineEditTarget = getActive();
        if (activeInline && activeInline.kind === 'event' && activeInline.inPopup) {
            commitSession();
        }
        setPopupState({
            date: null,
            events: [],
            target: null,
            groupOrder: undefined
        });
        scopedResolverRef.current = null;
        morePopupHide();
    }, [morePopupHide, getActive, commitSession]);

    useEffect(() => {
        if (morePopupVisible || !scopedResolverRef.current) {
            return;
        }
        scopedResolverRef.current = null;
        setPopupState({
            date: null,
            events: [],
            target: null,
            groupOrder: undefined
        });
    }, [morePopupVisible]);

    useEffect(() => {
        if (!morePopupVisible || !scopedResolverRef.current) {
            return;
        }

        // The popup is portal-rendered, so it survives parent unmount; close it when its anchor cell is gone (e.g. after navigation).
        if (popupState.target && !popupState.target.isConnected) {
            handleClose();
            return;
        }

        const refreshedEvents: EventModel[] = scopedResolverRef.current();
        setPopupState((previousState: PopupState): PopupState => previousState.date
            ? { ...previousState, events: refreshedEvents }
            : previousState);
    }, [eventsData, handleClose, morePopupVisible, popupState.target]);

    const handleEscape: (event: globalThis.KeyboardEvent) => void = useCallback((event: globalThis.KeyboardEvent): void => {
        if (!morePopupVisible) {
            return;
        }
        // The inline input has already cancelled its edit before this document listener runs, so the
        // active-edit state is gone; the event path tells us the Escape belonged to the inline editor.
        const path: EventTarget[] = event.composedPath();
        const hasClass: (className: string) => boolean = (className: string): boolean =>
            path.some((node: EventTarget): boolean => node instanceof Element && node.classList.contains(className));
        if (hasClass(CSS_CLASSES.INLINE_SUBJECT) &&
            (hasClass(CSS_CLASSES.MORE_POPUP_WRAPPER) || hasClass(CSS_CLASSES.MORE_EVENT_POPUP))) {
            return;
        }
        const activeInline: InlineEditTarget = getActive();
        if (activeInline && activeInline.kind === 'event' && activeInline.inPopup) {
            cancel();
            return;
        }
        handleClose();
    }, [getActive, cancel, handleClose, morePopupVisible]);

    useEscapeKey(handleEscape);

    /**
     * Handles event click
     *
     * @param {EventModel} event - Event model
     * @param {HTMLElement} element - Target element
     * @param {MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>} nativeEvent - Event that activated the row
     * @returns {void}
     */
    const handleEventClick: (
        event: EventModel, element: HTMLElement, nativeEvent?: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>
    ) => void =
        (event: EventModel, element: HTMLElement, nativeEvent?: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>): void => {
            if (inlineEditing && event?.guid && !event.isBlock && !event.isReadonly) {
                if (onEventClick) {
                    const args: SchedulerEventClickEvent = {
                        event: nativeEvent as unknown as SchedulerEventClickEvent['event'], data: event, element
                    };
                    onEventClick(args);
                    if (args.cancel) { return; }
                }
                start({ kind: 'event', guid: event.guid, inPopup: true, groupIndex: popupState.groupIndex });
                return;
            }
            quickPopupRef.current?.handleEventClick(event, element);
        };

    /**
     * Navigates the scheduler to the current date.
     *
     * @param {MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>} event - The mouse or keyboard event that initiated the navigation.
     * @param {boolean} isTargetViewAvailable - Indicates the target view is available or not
     * @returns {void}
     */
    const handleNavigation: (
        event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
        isTargetViewAvailable: boolean
    ) => void = (
        event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
        isTargetViewAvailable: boolean
    ): void => {
        if (isTargetViewAvailable) {
            handleDateClick(event as MouseEvent<HTMLElement>, popupState.date, isTimelineView);
            handleClose();
        }
    };

    /**
     * Handles more popup open
     *
     * @param {MorePopupOpenArgs} args - More popup state and scoped event resolver
     * @returns {void}
     */
    const open: (args: MorePopupOpenArgs) => void = (args: MorePopupOpenArgs): void => {
        scopedResolverRef.current = args.resolveCurrentEvents;
        setPopupState({
            date: args.date,
            events: args.events,
            target: args.target,
            groupOrder: args.groupOrder,
            groupIndex: args.groupIndex
        });
        morePopupShow();
    };

    const isEventActive: (event: EventModel) => boolean = useCallback((event: EventModel): boolean =>
        popupEditGuid !== null && event?.guid === popupEditGuid, [popupEditGuid]);

    /**
     * Re-runs the scoped resolver and updates the popup's listed events. Called by
     * `useMoreIndicator` when its underlying row data settles (for example, when a
     * grouped Timeline's deferred events snapshot catches up after an inline-edit
     * commit). No-ops when the popup is hidden, has no scope, has no resolver, or
     * when the resolved list is identical to the current one.
     *
     * @returns {void}
     */
    const refresh: () => void = useCallback((): void => {
        if (!morePopupVisible || !scopedResolverRef.current) {
            return;
        }
        // The popup is portal-rendered, so it survives parent unmount; close it when its anchor cell is gone (e.g. after navigation).
        if (popupState.target && !popupState.target.isConnected) {
            handleClose();
            return;
        }
        const resolved: EventModel[] = scopedResolverRef.current();
        if (!popupState.date) {
            // Refresh while the popup has no scope yet; keep the listed events so the next open() can still paint them.
            return;
        }
        if (signatureForEvents(resolved) === signatureForEvents(popupState.events)) {
            return;
        }
        setPopupState((previousState: PopupState): PopupState =>
            previousState.date
                ? { ...previousState, events: resolved }
                : previousState);
    }, [handleClose, morePopupVisible, popupState.date, popupState.events, popupState.target]);

    return {
        date: popupState.date,
        events: popupState.events,
        target: popupState.target,
        groupOrder: popupState.groupOrder,
        popupElement,
        schedulerElement,
        locale,
        handleClose,
        handleEventClick,
        handleNavigation,
        open,
        refresh,
        isEventActive
    };
};
