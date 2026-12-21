import {
    forwardRef, useRef, useImperativeHandle, useMemo, useEffect, useCallback, Ref, MutableRefObject,
    ForwardRefExoticComponent, RefAttributes, RefObject, useState, JSX, FC
} from 'react';
import { SchedulerContext } from './context/scheduler-context';
import { SchedulerRenderDatesContext } from './context/scheduler-render-dates-context';
import { SchedulerEventsContext } from './context/scheduler-events-context';
import {
    EventModel, SchedulerCellClickEvent, SchedulerCellDetails, SchedulerProps, SchedulerTooltipProps,
    SchedulerEditorProps, HeaderTooltipTemplate
} from './types/scheduler-types';
import { CrudAction, AlertAction, EditAction } from './types/enums';
import { defaultSchedulerProps } from './utils/default-props';
import { mergeSchedulerProps } from './utils/merge-utils';
import { ViewService } from './services/ViewService';
import { useScheduler } from './hooks/useScheduler';
import { SchedulerToolbar } from './components/scheduler-toolbar';
import { ActiveViewProps, VerticalVirtualRegistry, ViewsInfo } from './types/internal-interface';
import { usePopup } from './hooks/useQuickInfoPopup';
import { useData } from './hooks/useData';
import { QuickInfoPopup } from './components/popup/quick-info-popup';
import { MorePopup, IMorePopup } from './components/popup/more-popup';
import { CSS_CLASSES } from './common/constants';
import { useSchedulerLocalization } from './common/locale';
import { useProviderContext, preRender, initializeTelemetry } from '@syncfusion/react-base';
import { CloneEventProvider } from './context/clone-event-context';
import { DragToCreate } from './components/drag-to-create';
import { CloneEvent } from './components/clone-event';
import ConfirmationDialog from './components/popup/confirmation-dialog';
import SchedulerEditorPopup from './components/popup/editor-popup';
import { useEditorPopup, UseEditorPopupResult } from './hooks/useEditorPopup';
import { ConfirmationDialogState, useConfirmationDialog } from './hooks/useConfirmationDialog';
import { SchedulerTooltip } from './components/scheduler-tooltip';
import ResourceHeaderTooltip from './components/resource-header-tooltip';
import { getCellDetails, getTimelineYearCellDetails, scrollToHour, scrollToTimelineYearDate, scrollToWorkHour } from './utils/actions';
import { EventService } from './services/EventService';
import { DateService } from './services/DateService';
import { EditorProvider } from './context/scheduler-editor-popup-context';
import { showRecurrenceAlert } from './utils/event-base';
import { SchedulerPopupStateProvider } from './context/scheduler-popup-state-context';
import { SchedulerInlineEditProvider } from './context/scheduler-inline-edit-context';
import { ResourceGroupingProvider } from './context/resource-grouping-context';
import { CompactViewHeader } from './components/compact-view-header';
import { CompactViewSidebar } from './components/compact-view-sidebar';
import { SchedulerRoot } from './components/scheduler-root';
import { SchedulerHeaderRowsProvider } from './context/scheduler-header-rows-context';

interface ISchedulerApi {
    /**
     * Adds the newly created event into the Scheduler dataSource.
     *
     * @param {Object | Object[]} data Single or collection of event objects to be added into Scheduler.
     * @returns {void}
     */
    addEvent(data: Record<string, any> | Record<string, any>[]): void;

    /**
     * Deletes the events based on the provided ID or event collection in the argument list.
     *
     * @param {string | number | Object | Object[]} id Accepts the ID as string or number type or single or collection of the event object
     *  which needs to be removed from the Scheduler.
     * @param {CrudAction?} action Optional action type for handling recurrence event deletion (DeleteOccurrence, DeleteSeries).
     * @returns {void}
     */
    deleteEvent(id: string | number | Record<string, any> | Record<string, any>[], action?: CrudAction): void;

    /**
     * Updates the changes made in the event object by passing it as an parameter into the dataSource.
     *
     * @param {Object | Object[]} data Single or collection of event objects to be saved into Scheduler.
     * @param {CrudAction?} action Optional action type for handling recurrence event edits (Edit, EditSeries, EditOccurrence).
     * @returns {void}
     */
    saveEvent(data: Record<string, any> | Record<string, any>[], action?: CrudAction): void;

    /**
     * The Scheduler component element.
     *
     * @private
     * @default null
     */
    element?: HTMLDivElement | null;

    /**
     * Gets the details of the currently selected event based on the appointment element or ref.
     * Returns null if no event is selected or the event cannot be resolved from the element.
     *
     * @param {Element | RefObject<HTMLElement> | null} element Optional appointment element or ref whose `data-guid`
     *  attribute is used to look up the event. When omitted, the element is resolved from the current selection.
     * @returns {EventModel | null} The matching `EventModel` from the Scheduler data source, or `null` when not found.
     */
    getEventDetails(element?: Element | RefObject<HTMLElement> | null): EventModel | null;

    /**
     * Gets the details of the currently selected cell (time range, all-day state, etc.).
     * Returns null if no cell is selected.
     *
     * @param {Element | Element[] | null} cells Optional cell element or collection of cell elements from which the
     *  start time, end time, and all-day state are computed. When omitted, the cells are resolved from the current selection.
     * @returns {SchedulerCellDetails | null} The computed cell details containing `startTime`, `endTime`,
     *  `isAllDay`, and the originating `element`, or `null` when no cell can be resolved.
     */
    getCellDetails(cells?: Element | Element[] | null): SchedulerCellDetails | null;

    /**
     * Opens the event editor.
     *
     * @param {CrudAction} action Specifies the editor mode — `Add` to create a new event from a cell, or
     *  `Edit`/`EditSeries`/`EditOccurrence` to edit an existing event (including recurrence variants).
     * @param {SchedulerCellDetails | EventModel} data Optional context for the editor: a `SchedulerCellDetails`
     *  to seed a new event from a cell, or an `EventModel` to edit. Required when `action` is `Add`;
     *  for edit actions the event is also resolved from the current selection when omitted.
     * @returns {void}
     */
    openEditor(action: CrudAction, data?: SchedulerCellDetails | EventModel): void;

    /** Closes the Editor popup */
    closeEditor(): void;

    /**
     * Opens the Quick Info popup for a cell or event.
     *
     * @param {SchedulerCellDetails | EventModel} data The target context for the popup. When the value carries an
     *  `event`/`guid` field it is treated as an event and the appointment popup is shown; otherwise it is treated as
     *  cell details and the cell (new-event) popup is shown.
     * @param {HTMLElement | null} element Optional DOM element anchoring the popup. For events this is the appointment
     *  element used to position the popup; for cells it is the cell element from the cell details.
     * @returns {void}
     */
    openQuickInfoPopup(data: SchedulerCellDetails | EventModel, element: HTMLElement | null): void;

    /** Closes the Quick Info popup if open */
    closeQuickInfoPopup(): void;

    /**
     * Programmatically scrolls the current view to the specified date and hour.
     * - If the date is not in the currently rendered range, the scheduler navigates to it, then scrolls.
     * - Works in time-based views (Day/Week/WorkWeek). In Month view, it navigates to the date and waits for a time-based view to be active.
     *
     * @param date - The target date to ensure is visible.
     * @param hour - The hour within the day to scrollTo (0-23).
     */
    scrollTo(hour: string, date?: Date): void;
}

export interface IScheduler extends ISchedulerApi, SchedulerProps { }

/**
 * The React Scheduler component that displays a list of events scheduled at specific dates and times, helping users plan and manage their schedule effectively.
 *
 * ```typescript
 * import { Scheduler, DayView, WeekView, WorkWeekView, MonthView, AgendaView } from '@syncfusion/react-scheduler';
 *
 * export default function App() {
 *     return (
 *         <Scheduler>
 *             <DayView />
 *             <WeekView />
 *             <WorkWeekView />
 *             <MonthView />
 *             <AgendaView />
 *         </Scheduler>
 *     );
 * }
 * ```
 */
export const Scheduler: ForwardRefExoticComponent<SchedulerProps & RefAttributes<IScheduler>> =
    forwardRef<IScheduler, SchedulerProps>((props: SchedulerProps, ref: Ref<IScheduler>) => {
        const {
            height,
            width,
            selectedDate,
            defaultSelectedDate,
            minDate,
            maxDate,
            view,
            defaultView,
            eventSettings,
            resources,
            group,
            timeScale,
            workHours,
            startHour,
            endHour,
            showWeekend,
            firstDayOfWeek,
            workDays,
            showTimeIndicator,
            showWeekNumber,
            dateFormat,
            timeFormat,
            dateHeader,
            cell,
            headerIndent,
            eventOverlap,
            rowAutoHeight,
            readOnly,
            showQuickInfoPopup,
            inlineEditing,
            header,
            resourceHeader,
            quickInfo,
            keyboardNavigation,
            onDataBind,
            onDataRequest,
            onSelectedDateChange,
            onViewChange,
            onCellClick,
            onCellDoubleClick,
            onEventClick,
            onEventDoubleClick,
            onDataChangeStart,
            onDataChangeComplete,
            eventDrag,
            eventResize,
            dragToCreate,
            onDragCreateStart,
            onDragCreating,
            onDragCreateStop,
            onResizeStart,
            onResizing,
            onResizeStop,
            onDragStart,
            onDrag,
            onDragStop,
            onError,
            onMoreEventsClick,
            eventTooltip,
            onTooltipOpen,
            onEditorSubmit,
            editor,
            children,
            className,
            weekRule,
            enableRecurrenceValidation,
            scrollToSettings,
            timezone,
            timezoneDataSource,
            headerRows,
            onResourceChange,
            onVirtualScrollStart,
            onVirtualScrollStop,
            clipboard,
            onClipboardCopy,
            onClipboardCut,
            onClipboardPaste,
            ...rest
        } = mergeSchedulerProps(defaultSchedulerProps, props) as SchedulerProps;

        const schedulerElementRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
        const schedulerRef: RefObject<ISchedulerApi> = useRef<ISchedulerApi>(null);
        const morePopupRef: RefObject<IMorePopup> = useRef<IMorePopup>(null);
        const verticalVirtualRef: MutableRefObject<VerticalVirtualRegistry | null> = useRef<VerticalVirtualRegistry | null>(null);

        const confirmationDialog: {
            show: (config: Omit<ConfirmationDialogState, 'visible'>) => void;
            hide: () => void;
            setStateUpdater: (callback: (state: ConfirmationDialogState) => void) => void;
        } = useConfirmationDialog();

        const [dialogState, setDialogState] = useState<ConfirmationDialogState>({ visible: false });

        useEffect(() => {
            confirmationDialog.setStateUpdater(setDialogState);
        }, []);

        const { locale } = useProviderContext();
        const { getString } = useSchedulerLocalization(locale || 'en-US');

        const {
            cellEditRef,
            handleClose,
            onCellClickHandler,
            onEventClickHandler
        } = usePopup(
            onCellClick,
            onEventClick
        );

        const dragCreateClosedRef: RefObject<(() => void) | null> = useRef<(() => void) | null>(null);
        const processedEventsRef: RefObject<EventModel[]> = useRef<EventModel[]>(null);
        const editorState: UseEditorPopupResult =
            useEditorPopup(
                onCellDoubleClick,
                onEventDoubleClick,
                handleClose,
                (action: AlertAction, onSelect: (selectOption: CrudAction) => void) =>
                    showRecurrenceAlert(action, confirmationDialog, getString, onSelect),
                processedEventsRef.current,
                timezone,
                resources,
                group,
                eventSettings?.fields
            );
        const { open, data, originalData, action, onClose, onCellDoubleClickHandler, onEventDoubleClickHandler,
            onMoreDetails, onEditEvent } = editorState;
        // Drag-to-create removes the range preview whenever the Quick Popup or the Editor closes.
        const handlePopupClose: () => void = useCallback((): void => {
            handleClose();
            dragCreateClosedRef.current?.();
        }, [handleClose]);
        const handleEditorClose: () => void = useCallback((): void => {
            onClose();
            dragCreateClosedRef.current?.();
        }, [onClose]);

        const viewComponents: ViewsInfo[] = useMemo((): ViewsInfo[] => {
            return ViewService.getViewsInfo(children, getString);
        }, [children]);

        const {
            classNames,
            selectedDate: internalSelectedDate,
            view: internalCurrentView,
            renderDates,
            activeViewProps,
            dateRangeText,
            showCalendar,
            calendarView,
            handleViewButtonClick,
            handlePreviousClick,
            handleNextClick,
            handleTodayClick,
            handleDateDropdownClick,
            handleCalendarChange,
            setRenderDates,
            renderCurrentView,
            isPreviousDisabled,
            isNextDisabled
        } = useScheduler({
            className,
            height,
            width,
            selectedDate,
            defaultSelectedDate,
            minDate,
            maxDate,
            view,
            defaultView,
            eventSettings,
            resources,
            group,
            timeScale,
            workHours,
            startHour,
            endHour,
            showWeekend,
            firstDayOfWeek,
            workDays,
            showTimeIndicator,
            showWeekNumber,
            dateFormat,
            timeFormat,
            dateHeader,
            resourceHeader,
            cell,
            headerIndent,
            editor,
            quickInfo,
            eventOverlap,
            showQuickInfoPopup,
            inlineEditing,
            header,
            keyboardNavigation,
            rowAutoHeight,
            readOnly,
            onEditorSubmit,
            onDataBind,
            onDataRequest,
            onSelectedDateChange,
            onViewChange,
            onCellClick: onCellClickHandler,
            onCellDoubleClick: onCellDoubleClickHandler,
            onEventClick: onEventClickHandler,
            onEventDoubleClick: onEventDoubleClickHandler,
            onMoreEventsClick,
            onDataChangeStart,
            onDataChangeComplete,
            eventDrag,
            eventResize,
            dragToCreate,
            onDragCreateStart,
            onDragCreating,
            onDragCreateStop,
            onResizeStart,
            onResizing,
            onResizeStop,
            onDragStart,
            onDrag,
            onDragStop,
            onError,
            enableRecurrenceValidation,
            viewComponents,
            weekRule,
            timezone,
            timezoneDataSource,
            headerRows,
            onResourceChange,
            onVirtualScrollStart,
            onVirtualScrollStop,
            clipboard,
            onClipboardCopy,
            onClipboardCut,
            onClipboardPaste
        });

        const {
            eventsData,
            eventsProcessed,
            isDataLoading,
            requestEventsForViewport,
            requestEventsForDates,
            addEvent,
            deleteEvent,
            saveEvent
        } = useData({
            activeViewProps,
            renderDates,
            confirmationDialog
        });

        processedEventsRef.current = eventsProcessed;
        const openQuickInfoPopup: (data: EventModel | SchedulerCellDetails, element?: HTMLElement | null) => void =
            (data: SchedulerCellDetails | EventModel, element?: HTMLElement | null) => {
                const isEvent: (d: EventModel | SchedulerCellDetails) => d is EventModel = (d: SchedulerCellDetails | EventModel): d is EventModel => !!d && ('guid' in d);
                if (isEvent(data)) {
                    if (element) {
                        cellEditRef.current?.handleEventClick(data, element);
                    }
                    return;
                }

                if (data && data?.element && DateService.isDateWithinRange(data.startTime, activeViewProps.dateRange)) {
                    cellEditRef.current?.handleCellClick(data as SchedulerCellClickEvent, data?.element);
                }
            };

        const openEditor: (action: EditAction, data: EventModel | SchedulerCellDetails) => void =
            (action: EditAction, data: SchedulerCellDetails | EventModel) => {
                if (action === 'Add') {
                    const cellData: SchedulerCellClickEvent = data as SchedulerCellClickEvent;
                    if (!DateService.isEventWithinDateRange(cellData.startTime, cellData.endTime ?? cellData.startTime,
                                                            activeViewProps.dateRange)) { return; }
                    onMoreDetails(cellData);
                } else if (action === 'Edit' || action === 'EditSeries' || action === 'EditOccurrence') {
                    onEditEvent(data as EventModel, action);
                }
            };

        const getEventDetails: (appointmentEl?: Element | RefObject<HTMLElement>) => EventModel =
            (appointmentEl?: Element | RefObject<HTMLElement> | null) => {
                const element: HTMLElement | null = (appointmentEl && 'current' in (appointmentEl))
                    ? ((appointmentEl as RefObject<HTMLElement>)?.current)
                    : (appointmentEl as HTMLElement | null);
                const guid: string | null = element?.getAttribute?.('data-guid');
                const record: EventModel | undefined = EventService.getEventByGuid(eventsData, guid);
                return record ?? null;
            };

        const getSelectedCellDetails: (cells?: Element | Element[]) => SchedulerCellDetails =
            (cells?: Element | Element[] | null): SchedulerCellDetails | null => {
                if (activeViewProps.isTimelineYearView) {
                    return getTimelineYearCellDetails(cells, !!schedulerElementRef.current?.querySelector(`.${CSS_CLASSES.TIMELINE_YEAR_GROUPED_VIEW}`));
                }
                const details: {
                    startTime?: Date;
                    endTime?: Date;
                    isAllDay: boolean;
                    element: HTMLElement;
                } = getCellDetails(cells as Element | Element[] | null, timeScale);
                const evt: SchedulerCellDetails = {
                    startTime: details.startTime as Date,
                    endTime: details.endTime as Date,
                    isAllDay: details.isAllDay,
                    element: details.element
                };
                return evt;
            };

        const scrollToHours: (hour: string, date?: Date) => void = (hour: string, date?: Date) => {
            const root: HTMLDivElement = schedulerElementRef.current;
            if (activeViewProps.isTimelineYearView) {
                // The hour is ignored: the view scrolls to the day (or month) cell, after moving to the window that holds it.
                const target: Date = date instanceof Date && !isNaN(date.getTime()) ? date : internalSelectedDate;
                const inWindow: boolean = renderDates.some((renderDate: Date) => DateService.isSameDay(renderDate, target));
                if (!inWindow) {
                    handleCalendarChange({ value: target });
                }
                const reveal: () => void = (): void => scrollToTimelineYearDate(target, schedulerElementRef,
                                                                                !!schedulerElementRef.current?.querySelector(`.${CSS_CLASSES.TIMELINE_YEAR_GROUPED_VIEW}`));
                // A new window renders one commit after the date changes, so wait one more frame for its cells.
                requestAnimationFrame(() => (inWindow ? reveal() : requestAnimationFrame(reveal)));
                return;
            }
            if (date) {
                const dateOnly: number = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
                // With resource-column virtualization the cells of a rendered date can be unmounted, so the date is
                // looked up in the rendered range instead of in the mounted cells.
                const columnsMayBeVirtualized: boolean = !activeViewProps.isTimelineView && !!activeViewProps.group?.resources?.length &&
                    !!(activeViewProps.allowVirtualScrolling || activeViewProps.enableLazyLoading);
                const existingCell: boolean = columnsMayBeVirtualized
                    ? renderDates.some((renderDate: Date) => new Date(renderDate.getFullYear(), renderDate.getMonth(),
                                                                      renderDate.getDate()).getTime() === dateOnly)
                    : !!root?.querySelector(`.${CSS_CLASSES.WORK_CELLS}[data-date="${dateOnly}"]`);
                if (!existingCell) {
                    handleCalendarChange({ value: date });
                }
                requestAnimationFrame(() => scrollToHour(
                    hour, date, schedulerElementRef, columnsMayBeVirtualized, verticalVirtualRef.current?.rowTop));
            } else {
                requestAnimationFrame(() => scrollToHour(hour, undefined, schedulerElementRef, false, verticalVirtualRef.current?.rowTop));
            }
        };

        const EditorPopup: ((props: SchedulerEditorProps) => React.ReactNode) | FC<SchedulerEditorProps> =
            activeViewProps.editor ?? editor ?? SchedulerEditorPopup;

        const latestApiRef: RefObject<ISchedulerApi> = useRef<ISchedulerApi>(null);
        latestApiRef.current = {
            addEvent,
            deleteEvent,
            saveEvent,
            openEditor,
            closeEditor: onClose,
            getEventDetails,
            getCellDetails: getSelectedCellDetails,
            openQuickInfoPopup,
            closeQuickInfoPopup: (): void => {
                cellEditRef.current?.hide();
            },
            scrollTo: scrollToHours
        };

        const APIs: IScheduler = useMemo(() => ({
            get element(): HTMLDivElement | null {
                return schedulerElementRef.current;
            },
            addEvent: (data: Record<string, any> | Record<string, any>[]): void => latestApiRef.current.addEvent(data),
            deleteEvent: (id: string | number | Record<string, any> | Record<string, any>[], deleteAction?: CrudAction): void =>
                latestApiRef.current.deleteEvent(id, deleteAction),
            saveEvent: (data: Record<string, any> | Record<string, any>[], saveAction?: CrudAction): void =>
                latestApiRef.current.saveEvent(data, saveAction),
            openEditor: (editAction: CrudAction, data?: SchedulerCellDetails | EventModel): void =>
                latestApiRef.current.openEditor(editAction, data),
            closeEditor: (): void => latestApiRef.current.closeEditor(),
            getEventDetails: (appointmentEl?: Element | RefObject<HTMLElement> | null): EventModel | null =>
                latestApiRef.current.getEventDetails(appointmentEl),
            getCellDetails: (cells?: Element | Element[] | null): SchedulerCellDetails | null =>
                latestApiRef.current.getCellDetails(cells),
            closeQuickInfoPopup: (): void => latestApiRef.current.closeQuickInfoPopup(),
            openQuickInfoPopup: (data: SchedulerCellDetails | EventModel, element: HTMLElement | null): void =>
                latestApiRef.current.openQuickInfoPopup(data, element),
            scrollTo: (hour: string, date?: Date): void => latestApiRef.current.scrollTo(hour, date)
        } as IScheduler), []);

        useEffect(() => {
            schedulerRef.current = APIs;
        }, [APIs]);

        useEffect(() => {
            initializeTelemetry('Scheduler');
            preRender('schedule');
        }, []);

        useEffect(() => {
            // A virtualized Agenda places its own scroll runway after navigation; resetting the scroll here would show blank space.
            if (activeViewProps.viewType === 'Agenda' && (activeViewProps.allowVirtualScrolling || activeViewProps.enableLazyLoading)) { return; }
            requestAnimationFrame(() => scrollToWorkHour(scrollToSettings, schedulerElementRef, internalSelectedDate,
                                                         verticalVirtualRef.current?.rowTop, workHours?.start,
                                                         internalCurrentView === 'TimelineYear'));
        }, [internalCurrentView, internalSelectedDate, scrollToSettings?.enable, scrollToSettings?.mode, scrollToSettings?.offset]);

        useImperativeHandle(ref, () => APIs, [APIs]);

        const contextValue: ActiveViewProps = {
            ...activeViewProps,
            handleCalendarChange,
            handleViewButtonClick,
            handlePreviousClick,
            handleNextClick,
            handleTodayClick,
            schedulerRef,
            morePopupRef,
            quickPopupRef: cellEditRef,
            dragCreateClosedRef,
            cellClickCallback: onCellClick,
            verticalVirtualRef,
            keyboardNavigation,
            confirmationDialog,
            showDeleteAlert: (callback: () => void) => {
                confirmationDialog?.show({
                    title: getString('deleteEvent'),
                    message: getString('confirmDeleteMessage'),
                    confirmText: getString('delete'),
                    showCancel: true,
                    onConfirm: () => {
                        callback();
                        confirmationDialog.hide();
                    }
                });
            },
            showRecurrenceAlert: (action: AlertAction, onSelect: (selectOption: CrudAction) => void) =>
                showRecurrenceAlert(action, confirmationDialog, getString, onSelect)
        };

        const renderDatesValue: { renderDates: Date[]; setRenderDates: (dates: Date[]) => void } = useMemo(
            () => ({ renderDates, setRenderDates }),
            [renderDates, setRenderDates]
        );

        const eventsValue: {
            eventsData: EventModel[];
            eventsProcessed: EventModel[];
            isDataLoading?: boolean;
            requestEventsForViewport?: (
                resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
            ) => Promise<void>;
            requestEventsForDates?: (dates: Date[]) => Promise<boolean>;
        } = useMemo(() => ({
            eventsData, eventsProcessed, isDataLoading, requestEventsForViewport, requestEventsForDates
        }), [eventsData, eventsProcessed, isDataLoading, requestEventsForViewport, requestEventsForDates]);

        const isTooltipEnabled: boolean = eventTooltip === true || typeof eventTooltip === 'object';
        const tooltipProps: SchedulerTooltipProps | undefined =
            typeof eventTooltip === 'object' ? (eventTooltip as SchedulerTooltipProps) : undefined;

        const headerTooltipTemplate: HeaderTooltipTemplate | undefined = group?.headerTooltipTemplate;

        // A remote request of a lazy-loading view (all but Agenda, which has its own overlay) blocks the scheduler until it settles.
        const isInteractionBlocked: boolean = !!isDataLoading && activeViewProps.viewType !== 'Agenda';
        const blockKeyboardInteraction: (event: React.KeyboardEvent) => void = (event: React.KeyboardEvent): void => {
            if (event.key !== 'Tab') { event.preventDefault(); event.stopPropagation(); }
        };

        const tableContent: JSX.Element = (
            <SchedulerInlineEditProvider>
                <div
                    className={CSS_CLASSES.TABLE_CONTAINER}
                    aria-busy={isInteractionBlocked || undefined}
                    onKeyDownCapture={isInteractionBlocked ? blockKeyboardInteraction : undefined}
                >
                    {isInteractionBlocked && (
                        // Transparent: the loading stripe stays visible, pointer, touch and wheel input stop here.
                        <div
                            className={CSS_CLASSES.LOADING_BLOCKER}
                        />
                    )}
                    <div className={CSS_CLASSES.TABLE_WRAP}>
                        <CloneEventProvider>
                            <CloneEvent />
                            <DragToCreate rootRef={schedulerElementRef} />
                            {renderCurrentView()}
                        </CloneEventProvider>
                    </div>
                </div>

                <MorePopup
                    ref={morePopupRef}
                />
            </SchedulerInlineEditProvider>
        );

        const schedulerTable: JSX.Element = (
            <CompactViewSidebar>
                {tableContent}
            </CompactViewSidebar>
        );

        const schedulerTableWithHeaderTooltip: JSX.Element = headerTooltipTemplate ? (
            <ResourceHeaderTooltip template={headerTooltipTemplate}>
                {schedulerTable}
            </ResourceHeaderTooltip>
        ) : schedulerTable;

        const announcement: string = activeViewProps.displayName && dateRangeText
            ? getString('viewAnnouncement').replace(/\{([01])\}/g, (_: string, index: string): string =>
                index === '0' ? activeViewProps.displayName : dateRangeText)
            : '';

        return (
            <SchedulerContext.Provider value={contextValue}>
                <SchedulerRenderDatesContext.Provider value={renderDatesValue}>
                    <SchedulerEventsContext.Provider value={eventsValue}>
                        <ResourceGroupingProvider>
                            <SchedulerHeaderRowsProvider>
                                <SchedulerPopupStateProvider>
                                    <SchedulerRoot
                                        schedulerElementRef={schedulerElementRef}
                                        classNames={classNames}
                                        height={height}
                                        width={width}
                                        rest={rest}
                                    >
                                        {header !== false &&
                                            <SchedulerToolbar
                                                view={internalCurrentView}
                                                availableViews={viewComponents}
                                                onViewButtonClick={handleViewButtonClick}
                                                onPreviousClick={handlePreviousClick}
                                                onNextClick={handleNextClick}
                                                onTodayClick={handleTodayClick}
                                                onDateDropdownClick={handleDateDropdownClick}
                                                dateRangeText={dateRangeText}
                                                isCalendarOpen={showCalendar}
                                                calendarView={calendarView}
                                                selectedDate={internalSelectedDate}
                                                firstDayOfWeek={activeViewProps.firstDayOfWeek}
                                                onCalendarChange={handleCalendarChange}
                                                minDate={activeViewProps.minDate}
                                                maxDate={activeViewProps.maxDate}
                                                isPreviousDisabled={isPreviousDisabled}
                                                isNextDisabled={isNextDisabled}
                                                renderDates={renderDates}
                                                customizeHeader={typeof header === 'function' ? header : undefined}
                                                schedulerElementRef={schedulerElementRef}
                                            />
                                        }

                                        <CompactViewHeader />

                                        {isTooltipEnabled ? (
                                            <SchedulerTooltip
                                                {...(tooltipProps || {})}
                                                onTooltipOpen={onTooltipOpen}
                                                containerRef={schedulerElementRef}
                                            >
                                                {schedulerTableWithHeaderTooltip}
                                            </SchedulerTooltip>
                                        ) : (
                                            schedulerTableWithHeaderTooltip
                                        )}

                                        <QuickInfoPopup
                                            ref={cellEditRef}
                                            onClose={handlePopupClose}
                                            onEditEvent={onEditEvent}
                                            onMoreDetails={onMoreDetails}
                                        />

                                        <EditorProvider editorState={editorState}>
                                            <EditorPopup
                                                open={open}
                                                onClose={handleEditorClose}
                                                data={data}
                                                action={action}
                                                originalData={originalData}
                                            />
                                        </EditorProvider>

                                        <ConfirmationDialog
                                            visible={dialogState.visible}
                                            title={dialogState.title}
                                            message={dialogState.message}
                                            confirmText={dialogState.confirmText}
                                            showCancel={dialogState.showCancel}
                                            action={dialogState.action}
                                            onConfirm={dialogState.onConfirm || (() => confirmationDialog.hide())}
                                            onCancel={confirmationDialog.hide}
                                        />
                                        <div role="status" aria-live="polite" aria-atomic="true" className={CSS_CLASSES.LIVE_REGION}>
                                            {announcement}
                                        </div>
                                    </SchedulerRoot>
                                </SchedulerPopupStateProvider>
                            </SchedulerHeaderRowsProvider>
                        </ResourceGroupingProvider>
                    </SchedulerEventsContext.Provider>
                </SchedulerRenderDatesContext.Provider>
            </SchedulerContext.Provider>
        );
    });

Scheduler.displayName = 'Scheduler';
export default Scheduler;
