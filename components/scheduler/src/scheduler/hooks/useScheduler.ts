import { useState, useEffect, ReactNode, useCallback, useMemo, useRef, RefObject } from 'react';
import { SchedulerProps, ViewSpecificProps, TimelineViewProps, TimelineYearViewProps, YearViewProps, SchedulerViewChangeEvent,
    SchedulerDateChangeEvent, DragCreateProps } from '../types/scheduler-types';
import { ViewsInfo, ActiveViewProps } from '../types/internal-interface';
import { defaultSchedulerProps, defaultAgendaViewProps } from '../utils/default-props';
import { mergeSchedulerProps } from '../utils/merge-utils';
import { useProviderContext, initializeTelemetryFeature } from '@syncfusion/react-base';
import { ViewService } from '../services/ViewService';
import { EventService } from '../services/EventService';
import { DateService } from '../services/DateService';
import { NavigationService, NavigationOptions  } from '../services/NavigationService';
import { TimelineYearService } from '../services/TimelineYearService';
import { YearService } from '../services/YearService';
import { CalendarView, CalendarChangeEvent } from '@syncfusion/react-calendars';
import { CSS_CLASSES } from '../common/constants';
import { getResolvedTarget } from '../utils/dom-utils';

/**
 * Props interface for useScheduler hook
 */
interface UseSchedulerProps extends SchedulerProps {
    /**
     * Array of view components
     */
    viewComponents: ViewsInfo[];
}

/**
 * Result interface for useScheduler hook
 */
interface UseSchedulerResult {
    /**
     * The class names for the scheduler
     */
    classNames: string;

    /**
     * The current selected date
     */
    selectedDate: Date;

    /**
     * The current active view
     */
    view: string;

    /**
     * The dates to render in the current view
     */
    renderDates: Date[];

    /**
     * The merged props for the current active view
     */
    activeViewProps: ActiveViewProps;

    /**
     * The formatted date range text
     */
    dateRangeText: string;

    /**
     * Whether the calendar popup is showing
     */
    showCalendar: boolean;

    /**
     * Specifies the view of the Calendar.
     *
     * @default 'Month'
     */
    calendarView?: CalendarView;

    /**
     * Publishes the rendered date array back into the existing
     * `SchedulerRenderDatesContext`. Normal navigation already drives
     * this same setter when selectedDate / view / props change; the
     * Agenda view's virtual-scroll hook uses the same channel so the
     * sliding window flows through one source of truth.
     */
    setRenderDates: (dates: Date[]) => void;

    /**
     * Handle selected date change
     */
    handleSelectedDateChange: (date: Date) => void;

    /**
     * Handle current view change
     */
    handleCurrentViewChange: (view: string) => void;

    /**
     * Get available views from view components
     */
    getAvailableViews: () => ViewsInfo[];

    /**
     * Handle view button click
     */
    handleViewButtonClick: (name: string) => void;

    /**
     * Handle navigation to previous time period
     */
    handlePreviousClick: () => void;

    /**
     * Handle navigation to next time period
     */
    handleNextClick: () => void;

    /**
     * Handle navigation to today
     */
    handleTodayClick: () => void;

    /**
     * Handle date dropdown click
     */
    handleDateDropdownClick: () => void;

    /**
     * Handle calendar date change
     */
    handleCalendarChange: (args: CalendarChangeEvent) => void;

    /**
     * Render the current view component
     */
    renderCurrentView: () => ReactNode;

    /**
     * Whether navigating to the previous period is blocked by `minDate`
     */
    isPreviousDisabled: boolean;

    /**
     * Whether navigating to the next period is blocked by `maxDate`
     */
    isNextDisabled: boolean;
}

/**
 * Hook for managing scheduler state and functionality
 *
 * @param {UseSchedulerProps} props - Scheduler component props
 * @returns {UseSchedulerResult} Scheduler state and handlers
 * @private
 */
export const useScheduler: (props: UseSchedulerProps) => UseSchedulerResult = (props: UseSchedulerProps): UseSchedulerResult => {
    const {
        className,
        selectedDate: propSelectedDate,
        view: propCurrentView,
        onSelectedDateChange,
        onViewChange,
        viewComponents,
        defaultSelectedDate,
        defaultView
    } = props;

    // Normalise once: key on the timestamps so an inline `new Date(...)` prop does not change identity on every render.
    const minTime: number | undefined = props.minDate?.getTime();
    const maxTime: number | undefined = props.maxDate?.getTime();
    const minDate: Date | undefined = useMemo(() => minTime === undefined ? undefined : new Date(minTime), [minTime]);
    const maxDate: Date | undefined = useMemo(() => maxTime === undefined ? undefined : new Date(maxTime), [maxTime]);
    const dateRange: { min: Date; max: Date } = useMemo(() => DateService.getDateRange(minDate, maxDate), [minDate, maxDate]);

    const isSelectedDateControlled: boolean = props.selectedDate !== undefined;
    const isViewControlled: boolean = props.view !== undefined;

    const validatedSelectedDate: Date = useMemo(() => {
        const base: Date = isSelectedDateControlled ? propSelectedDate : defaultSelectedDate;
        const date: Date = base ? new Date(base) : new Date();
        return DateService.clampDate(isNaN(date.getTime()) ? new Date() : date, dateRange);
    }, [propSelectedDate, defaultSelectedDate, isSelectedDateControlled, dateRange]);

    const validatedView: string = useMemo(() => {
        return isViewControlled ? propCurrentView : defaultView;
    }, [isViewControlled, propCurrentView, defaultView]);

    const [internalSelectedDate, setInternalSelectedDate] = useState<Date>(validatedSelectedDate);
    const [internalCurrentView, setInternalCurrentView] = useState<string>(validatedView);
    const prevPropCurrentViewRef: RefObject<string> = useRef<string>(validatedView);
    const [renderDates, setRenderDates] = useState<Date[]>([]);
    /** Identity of the dates the virtualized Agenda window started from, so a parent re-render does not reset the window. */
    const agendaWindowKeyRef: RefObject<string> = useRef<string>('');
    const [showCalendar, setShowCalendar] = useState<boolean>(false);
    const [calendarView, setCalendarView] = useState<CalendarView>(CalendarView.Month);
    let currentSelectedDate: Date;

    useEffect(() => {
        if (props.timezone) {
            initializeTelemetryFeature('Timezone', 'Scheduler');
        }
        const isResources: boolean = props.resources && props.resources.length > 0;
        const isResourcesGrouping: boolean = props.group && props.group.resources && props.group.resources.length > 0;
        if (isResources || isResourcesGrouping) {
            initializeTelemetryFeature('ResourcesGrouping', 'Scheduler');
        }
    }, []);

    useEffect(() => {
        if (isSelectedDateControlled) {
            setInternalSelectedDate(validatedSelectedDate);
        }
    }, [validatedSelectedDate, isSelectedDateControlled]);

    useEffect(() => {
        if (isViewControlled) {
            setInternalCurrentView(validatedView);
        }
    }, [validatedView, isViewControlled]);

    // Re-clamp the uncontrolled date when minDate/maxDate change. This is a display-only correction:
    // `onSelectedDateChange` is raised only for user actions or Scheduler API operations, never from here.
    // Controlled dates are already clamped for display via `validatedSelectedDate`.
    useEffect(() => {
        if (isSelectedDateControlled) { return; }
        const clamped: Date = DateService.clampDate(internalSelectedDate, dateRange);
        if (clamped !== internalSelectedDate) {
            setInternalSelectedDate(clamped);
        }
    }, [dateRange, internalSelectedDate, isSelectedDateControlled]);

    const handleCurrentViewChange: (view: string) => void = useCallback((view: string): void => {
        if (!isViewControlled) {
            setInternalCurrentView(view);
        }
        const viewChangeEvent: SchedulerViewChangeEvent = {
            value: view
        };
        if (onViewChange) {
            onViewChange(viewChangeEvent);
        }
    }, [onViewChange, isViewControlled]);

    useEffect(() => {
        const prevPropCurrentView: string = prevPropCurrentViewRef.current;
        if (prevPropCurrentView !== propCurrentView && propCurrentView !== internalCurrentView && propCurrentView) {
            const viewExists: boolean = viewComponents.some((v: ViewsInfo) => v.name === propCurrentView);
            if (viewExists) {
                setInternalCurrentView(propCurrentView);
            }
        }
        prevPropCurrentViewRef.current = propCurrentView || validatedView;
    }, [propCurrentView, internalCurrentView, viewComponents, validatedView]);

    useEffect(() => {
        if (viewComponents.length > 0) {
            const currentViewExists: boolean = viewComponents.some(
                (comp: ViewsInfo) => comp.name === internalCurrentView || comp.viewType === (internalCurrentView)
            );
            if (!currentViewExists) {
                handleCurrentViewChange(viewComponents[0].name);
            }
        }
    }, [internalCurrentView, viewComponents, handleCurrentViewChange]);

    useEffect(() => {
        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );
        if (viewComponent) {
            const view: CalendarView = ['Month', 'Year', 'TimelineYear'].includes(viewComponent.viewType)
                ? CalendarView.Year : CalendarView.Month;
            setCalendarView(view);
        }
    }, [viewComponents, internalCurrentView]);

    const { locale, dir }: { locale: string, dir: string } = useProviderContext();

    const dateRangeText: string = useMemo(() => {
        if (!renderDates || renderDates.length === 0) { return ''; }

        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );
        if (!viewComponent) { return ''; }

        const viewProps: ViewSpecificProps = viewComponent.component.props;
        if (viewComponent.viewType === 'Month') {
            return DateService.getMonthRangeText(
                internalSelectedDate,
                viewComponent.interval,
                viewProps.displayDate,
                viewProps.numberOfWeeks,
                viewProps.dateFormat || props.dateFormat,
                renderDates,
                locale
            );
        }
        if (viewComponent.viewType === 'TimelineYear' || viewComponent.viewType === 'Year') {
            return DateService.getYearRangeText(renderDates[0], renderDates[renderDates.length - 1], locale);
        }
        return DateService.formatDateRange(locale, renderDates[0], renderDates[renderDates.length - 1]);
    }, [renderDates, viewComponents, internalCurrentView, internalSelectedDate, locale, props.dateFormat]);

    const handleSelectedDateChange: (date: Date) => void = (date: Date): void => {
        date = DateService.clampDate(date, dateRange);
        if (!isSelectedDateControlled) {
            setInternalSelectedDate(date);
            currentSelectedDate = date;
        }
        if (onSelectedDateChange) {
            const dateChangeEvent: SchedulerDateChangeEvent = {
                value: date
            };
            onSelectedDateChange(dateChangeEvent);
        }
    };

    const getAvailableViews: () => ViewsInfo[] = useCallback((): ViewsInfo[] => {
        const views: ViewsInfo[] = [];

        viewComponents.forEach((component: ViewsInfo) => {
            views.push({
                viewType: component.viewType,
                name: component.name,
                displayName: component.displayName,
                component: component.component,
                interval: component.interval
            });
        });

        return views;
    }, [viewComponents]);

    const handleViewButtonClick: (name: string) => void = (name: string): void => {
        handleCurrentViewChange(name);
    };

    const getSchedulerProps: () => SchedulerProps = (): SchedulerProps => {
        return {
            height: props.height,
            width: props.width,
            selectedDate: internalSelectedDate,
            minDate,
            maxDate,
            view: internalCurrentView,
            eventSettings: props.eventSettings,
            resources: props.resources,
            group: props.group,
            timeScale: props.timeScale,
            workHours: props.workHours,
            startHour: props.startHour,
            endHour: props.endHour,
            showWeekend: props.showWeekend,
            firstDayOfWeek: props.firstDayOfWeek,
            workDays: props.workDays,
            showTimeIndicator: props.showTimeIndicator,
            dateFormat: props.dateFormat,
            timeFormat: props.timeFormat,
            showWeekNumber: props.showWeekNumber,
            eventOverlap: props.eventOverlap,
            rowAutoHeight: props.rowAutoHeight,
            readOnly: props.readOnly,
            cell: props.cell,
            dateHeader: props.dateHeader,
            resourceHeader: props.resourceHeader,
            headerIndent: props.headerIndent,
            quickInfo: props.quickInfo,
            editor: props.editor,
            onEditorSubmit: props.onEditorSubmit,
            showQuickInfoPopup: props.showQuickInfoPopup,
            inlineEditing: props.inlineEditing,
            header: props.header,
            keyboardNavigation: props.keyboardNavigation,
            clipboard: props.clipboard,
            onClipboardCopy: props.onClipboardCopy,
            onClipboardCut: props.onClipboardCut,
            onClipboardPaste: props.onClipboardPaste,
            onDataBind: props.onDataBind,
            onSelectedDateChange: (event: SchedulerDateChangeEvent) => handleSelectedDateChange(event.value),
            onViewChange: (event: SchedulerViewChangeEvent) => handleCurrentViewChange(event.value),
            onCellClick: props.onCellClick,
            onCellDoubleClick: props.onCellDoubleClick,
            onEventClick: props.onEventClick,
            onEventDoubleClick: props.onEventDoubleClick,
            onDataChangeStart: props.onDataChangeStart,
            onDataChangeComplete: props.onDataChangeComplete,
            eventDrag: props.eventDrag,
            eventResize: props.eventResize,
            dragToCreate: props.dragToCreate,
            onDragCreateStart: props.onDragCreateStart,
            onDragCreating: props.onDragCreating,
            onDragCreateStop: props.onDragCreateStop,
            onResizeStart: props.onResizeStart,
            onResizing: props.onResizing,
            onResizeStop: props.onResizeStop,
            onDragStart: props.onDragStart,
            onDrag: props.onDrag,
            onDragStop: props.onDragStop,
            onMoreEventsClick: props.onMoreEventsClick,
            onDataRequest: props.onDataRequest,
            enableRecurrenceValidation: props.enableRecurrenceValidation,
            weekRule: props.weekRule,
            timezone: props.timezone,
            timezoneDataSource: props.timezoneDataSource,
            headerRows: props.headerRows,
            onResourceChange: props.onResourceChange,
            onVirtualScrollStart: props.onVirtualScrollStart,
            onVirtualScrollStop: props.onVirtualScrollStop
        };
    };

    const getCurrentViewProps: () => ActiveViewProps = (): ActiveViewProps => {
        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );

        if (!viewComponent) {
            return {} as ActiveViewProps;
        }

        const viewProps: ViewSpecificProps & TimelineViewProps = viewComponent.component.props || {};
        const rootProps: SchedulerProps = mergeSchedulerProps(defaultSchedulerProps, getSchedulerProps()) as SchedulerProps;
        if (typeof rootProps.eventDrag === 'boolean') {
            rootProps.eventDrag = { enable: rootProps.eventDrag, externalDragAndDrop: false, timeMovable: true, resourceMovable: true };
        } else {
            rootProps.eventDrag = { ...rootProps.eventDrag, enable: rootProps.eventDrag.enable ?? true,
                externalDragAndDrop: rootProps.eventDrag.externalDragAndDrop ?? false,
                timeMovable: rootProps.eventDrag.timeMovable ?? true,
                resourceMovable: rootProps.eventDrag.resourceMovable ?? true };
        }
        if (typeof rootProps.eventResize === 'boolean') {
            rootProps.eventResize = { enable: rootProps.eventResize, startResizable: true, endResizable: true };
        } else {
            rootProps.eventResize = { ...rootProps.eventResize, enable: rootProps.eventResize.enable,
                startResizable: rootProps.eventResize.startResizable ?? true, endResizable: rootProps.eventResize.endResizable ?? true };
        }

        const dragToCreateSetting: boolean | DragCreateProps = viewProps.dragToCreate ?? rootProps.dragToCreate ?? true;
        const dragToCreate: DragCreateProps = typeof dragToCreateSetting === 'boolean'
            ? { enable: dragToCreateSetting } : { ...dragToCreateSetting, enable: dragToCreateSetting.enable ?? true };

        const isTimelineYear: boolean = viewComponent.viewType === 'TimelineYear';
        // Compact grouping keeps the not-grouped day grid (E-8), so only the engine layout gets the timeline lane default.
        const isTimelineYearGrouped: boolean = !!(viewProps.group ?? rootProps.group)?.resources?.length &&
            !(viewProps.group ?? rootProps.group)?.enableCompactView;
        const timelineYearProps: TimelineYearViewProps = viewProps as TimelineYearViewProps;
        const isYear: boolean = viewComponent.viewType === 'Year';
        const yearProps: YearViewProps = viewProps as YearViewProps;
        const mergedProps: ActiveViewProps = {
            height: rootProps.height,
            width: rootProps.width,
            selectedDate: DateService.setValidDate(rootProps.selectedDate),
            minDate: rootProps.minDate,
            maxDate: rootProps.maxDate,
            dateRange,
            view: rootProps.view,
            viewType: viewComponent.viewType,
            isTimelineView: viewComponent.viewType?.startsWith('Timeline') &&
                (viewComponent.viewType !== 'TimelineYear' || isTimelineYearGrouped),
            isTimelineYearView: isTimelineYear,
            isYearView: isYear,
            monthsCount: isYear ? YearService.normalizeMonthsCount(yearProps.monthsCount) : isTimelineYear
                ? TimelineYearService.normalizeMonthsCount(timelineYearProps.monthsCount) : undefined,
            firstMonthOfYear: isYear ? YearService.normalizeFirstMonth(yearProps.firstMonthOfYear) : isTimelineYear
                ? TimelineYearService.normalizeFirstMonth(timelineYearProps.firstMonthOfYear) : undefined,
            monthHeader: isYear ? yearProps.monthHeader : isTimelineYear ? timelineYearProps.monthHeader : undefined,
            isMonthView: viewComponent.viewType === 'Month' || viewComponent.viewType === 'TimelineMonth',
            eventSettings: rootProps.eventSettings,
            resources: rootProps.resources,
            group: viewProps.group ?? rootProps.group,
            groupedResourceFields: EventService.getGroupedResourceFields(
                rootProps.resources, viewProps.group ?? rootProps.group),
            workHours: rootProps.workHours,
            showTimeIndicator: rootProps.showTimeIndicator,
            rowAutoHeight: rootProps.rowAutoHeight,
            eventTemplate: viewProps.eventTemplate,
            readOnly: viewProps.readOnly ?? rootProps.readOnly,
            header: rootProps.header,
            showQuickInfoPopup: !!(rootProps.showQuickInfoPopup && !rootProps.inlineEditing),
            quickInfoPopupEnabled: !!rootProps.showQuickInfoPopup,
            inlineEditing: rootProps.inlineEditing,
            displayDate: viewProps.displayDate ? DateService.setValidDate(viewProps.displayDate) : undefined,
            useDisplayDate: viewProps.displayDate && internalSelectedDate.getTime() === validatedSelectedDate.getTime(),
            numberOfWeeks: viewProps.numberOfWeeks,
            weekDay: viewProps.weekDay,
            showTrailingAndLeadingDates: viewProps.showTrailingAndLeadingDates,
            cellHeader: viewProps.cellHeader,
            interval: viewProps.interval ?? viewComponent.interval,
            displayName: viewProps.displayName ?? viewComponent.displayName,
            maxEventsStack: viewProps.maxEventsStack,
            dateHeader: viewProps.dateHeader ?? rootProps.dateHeader,
            resourceHeader: viewProps.resourceHeader ?? rootProps.resourceHeader,
            headerIndent: viewProps.headerIndent ?? rootProps.headerIndent,
            cell: viewProps.cell ?? rootProps.cell,
            timeScale: isTimelineYear
                ? { ...rootProps.timeScale, enable: false } : (viewProps.timeScale ?? rootProps.timeScale),
            startHour: viewProps.startHour ?? (viewComponent.viewType === 'TimelineMonth' || isTimelineYear ? '00:00' : rootProps.startHour),
            endHour: viewProps.endHour ?? (viewComponent.viewType === 'TimelineMonth' || isTimelineYear ? '24:00' : rootProps.endHour),
            showWeekend: viewProps.showWeekend ?? rootProps.showWeekend,
            firstDayOfWeek: DateService.setValidFirstDayOfWeek(viewProps.firstDayOfWeek, rootProps.firstDayOfWeek),
            workDays: viewProps.workDays ?? rootProps.workDays,
            dateFormat: viewProps.dateFormat ?? rootProps.dateFormat,
            timeFormat: viewProps.timeFormat ?? rootProps.timeFormat,
            showWeekNumber: viewProps.showWeekNumber ?? rootProps.showWeekNumber,
            eventOverlap: viewProps.eventOverlap ?? rootProps.eventOverlap,
            hideEmptyAgendaDays: viewProps.hideEmptyAgendaDays ?? defaultAgendaViewProps.hideEmptyAgendaDays,
            agendaDaysCount: viewProps.agendaDaysCount ?? defaultAgendaViewProps.agendaDaysCount,
            allowVirtualScrolling: viewProps.allowVirtualScrolling ?? defaultAgendaViewProps.allowVirtualScrolling,
            noEventsTemplate: viewProps.noEventsTemplate,
            quickInfo: viewProps.quickInfo ?? rootProps.quickInfo,
            editor: viewProps.editor ?? rootProps.editor,
            onEditorSubmit: rootProps.onEditorSubmit,
            onDataBind: rootProps.onDataBind,
            onSelectedDateChange: rootProps.onSelectedDateChange,
            onViewChange: rootProps.onViewChange,
            onCellClick: rootProps.onCellClick,
            onCellDoubleClick: rootProps.onCellDoubleClick,
            onEventClick: rootProps.onEventClick,
            onEventDoubleClick: rootProps.onEventDoubleClick,
            onDataChangeStart: rootProps.onDataChangeStart,
            onDataChangeComplete: rootProps.onDataChangeComplete,
            keyboardNavigation: rootProps.keyboardNavigation,
            clipboard: rootProps.clipboard,
            onClipboardCopy: rootProps.onClipboardCopy,
            onClipboardCut: rootProps.onClipboardCut,
            onClipboardPaste: rootProps.onClipboardPaste,
            // External drag-and-drop into or out of Timeline year is out of scope (T-032); in-view drag and resize follow the props.
            eventDrag: isTimelineYear ? { ...rootProps.eventDrag, externalDragAndDrop: false } : rootProps.eventDrag,
            eventResize: rootProps.eventResize,
            dragToCreate: dragToCreate,
            onDragCreateStart: rootProps.onDragCreateStart,
            onDragCreating: rootProps.onDragCreating,
            onDragCreateStop: rootProps.onDragCreateStop,
            overscanCount: viewProps.overscanCount,
            enableLazyLoading: viewProps.enableLazyLoading,
            lazyLoadingPageSize: viewProps.lazyLoadingPageSize,
            onVirtualScrollStart: rootProps.onVirtualScrollStart,
            onVirtualScrollStop: rootProps.onVirtualScrollStop,
            onResizeStart: rootProps.onResizeStart,
            onResizing: rootProps.onResizing,
            onResizeStop: rootProps.onResizeStop,
            onDragStart: rootProps.onDragStart,
            onDrag: rootProps.onDrag,
            onDragStop: rootProps.onDragStop,
            onMoreEventsClick: rootProps.onMoreEventsClick,
            onDataRequest: rootProps.onDataRequest,
            enableRecurrenceValidation: rootProps.enableRecurrenceValidation,
            handleCurrentViewChange,
            getAvailableViews,
            weekRule: rootProps.weekRule,
            timezone: rootProps.timezone,
            timezoneDataSource: props.timezoneDataSource,
            headerRows: rootProps.headerRows,
            onResourceChange: rootProps.onResourceChange
        };
        if (mergedProps.startHour !== '00:00' || mergedProps.endHour !== '24:00') {
            mergedProps.startHourTuple = [Number(mergedProps.startHour?.split(':')[0]), Number(mergedProps.startHour?.split(':')[1])];
            mergedProps.endHourTuple = [Number(mergedProps.endHour?.split(':')[0]), Number(mergedProps.endHour?.split(':')[1])];
        }
        return mergedProps;
    };

    const activeViewProps: ActiveViewProps = getCurrentViewProps();

    useEffect(() => {
        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );

        if (viewComponent) {
            // A virtualized Agenda moves its own window through `setRenderDates`. A parent re-render only rebuilds `viewComponents`,
            // so the window is kept unless the date, the view or a prop that shapes the Agenda dates changed.
            const windowKey: string = viewComponent.viewType === 'Agenda' && (activeViewProps.allowVirtualScrolling || activeViewProps.enableLazyLoading)
                ? [internalSelectedDate.getTime(), internalCurrentView, activeViewProps.agendaDaysCount, activeViewProps.interval,
                    activeViewProps.showWeekend, activeViewProps.workDays?.join(',')].join('|') : '';
            if (windowKey !== '' && windowKey === agendaWindowKeyRef.current) { return; }
            agendaWindowKeyRef.current = windowKey;
            const dates: Date[] = DateService.getRenderDates(
                viewComponent.viewType,
                internalSelectedDate,
                activeViewProps
            );
            setRenderDates(dates);
        }
    }, [internalSelectedDate, internalCurrentView, viewComponents]);

    useEffect(() => {
        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );

        if (!viewComponent) {
            const availableViews: ViewsInfo[] = getAvailableViews();
            if (availableViews.length > 0) {
                const defaultView: ViewsInfo =
                    availableViews.find((v: ViewsInfo) => v.viewType === 'Week') || availableViews[0];
                handleCurrentViewChange(defaultView.name);
            }
        }
    }, [internalCurrentView, viewComponents, handleCurrentViewChange]);

    const renderCurrentView: () => ReactNode = (): ReactNode => {
        const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
            viewComponents,
            internalCurrentView
        );

        if (!viewComponent) {
            return null;
        }

        return viewComponent.component;
    };

    const getNavigationTarget: (flow: 'next' | 'previous', isInteractive?: boolean) => Date | null =
        (flow: 'next' | 'previous', isInteractive: boolean = true): Date | null => {
            const viewComponent: ViewsInfo | undefined = ViewService.findViewByNameOrType(
                viewComponents,
                internalCurrentView
            );

            if (!viewComponent || !renderDates?.length) { return null; }

            const navOptions: NavigationOptions  = {
                currentDate: currentSelectedDate || internalSelectedDate,
                viewType: viewComponent.viewType,
                interval: viewComponent.interval,
                showWeekend: activeViewProps.showWeekend,
                workDays: activeViewProps.workDays,
                agendaDaysCount: activeViewProps.agendaDaysCount,
                numberOfWeeks: activeViewProps.numberOfWeeks,
                firstDayOfWeek: activeViewProps.firstDayOfWeek,
                displayDate: activeViewProps.displayDate,
                renderDates: renderDates,
                monthsCount: activeViewProps.monthsCount
            };
            const direction: 1 | -1 = flow === 'next' ? 1 : -1;
            const newDate: Date = !isInteractive
                ? NavigationService.navigate(direction, navOptions)
                : flow === 'next'
                    ? NavigationService.navigateToNext(navOptions)
                    : NavigationService.navigateToPrevious(navOptions);
            const bounds: { first: Date; last: Date } | null = DateService.getRenderBounds(
                viewComponent.viewType,
                newDate,
                { ...activeViewProps, useDisplayDate: false }
            );
            if (!bounds || !DateService.isPeriodWithinRange(bounds.first, bounds.last, dateRange)) {
                return null;
            }
            return newDate;
        };

    const isPreviousDisabled: boolean = renderDates.length > 0 && getNavigationTarget('previous', false) === null;
    const isNextDisabled: boolean = renderDates.length > 0 && getNavigationTarget('next', false) === null;

    const handleNavigation: (flow: 'next' | 'previous') => void = (flow: 'next' | 'previous'): void => {
        const newDate: Date | null = getNavigationTarget(flow);
        if (newDate) {
            handleSelectedDateChange(newDate);
        }
    };

    const handleNextClick: () => void = useCallback((): void => {
        handleNavigation('next');
    }, [handleNavigation]);

    const handlePreviousClick: () => void = useCallback((): void => {
        handleNavigation('previous');
    }, [handleNavigation]);

    const handleTodayClick: () => void = (): void => {
        const today: Date = NavigationService.navigateToToday(activeViewProps.timezone);
        if (!DateService.isDateWithinRange(today, dateRange)) { return; }
        handleSelectedDateChange(today);
    };

    const handleCalendarChange: (args: CalendarChangeEvent) => void = useCallback((args: CalendarChangeEvent): void => {
        if (args.value) {
            const calendarSelectedDate: Date = Array.isArray(args.value) ? args.value[0] : args.value;
            if (!DateService.isDateWithinRange(calendarSelectedDate, dateRange)) { return; }
            if (handleSelectedDateChange) {
                handleSelectedDateChange(calendarSelectedDate);
            }
            setShowCalendar(false);
        }
    }, [handleSelectedDateChange, dateRange]);

    // Handle date dropdown click
    const handleDateDropdownClick: () => void = (): void => {
        setShowCalendar(!showCalendar);
    };

    /**
     * Compute CSS class names for the scheduler
     */
    const classNames: string = useMemo<string>(() => {
        const classArray: string[] = [
            CSS_CLASSES.CONTROL,
            CSS_CLASSES.SCHEDULER
        ];

        if (dir === 'rtl') {
            classArray.push(CSS_CLASSES.RTL);
        }

        if (className) {
            classArray.push(className);
        }
        return classArray.join(' ');

    }, [dir, className]);

    return {
        classNames,
        selectedDate: internalSelectedDate,
        view: internalCurrentView,
        renderDates,
        activeViewProps,
        dateRangeText,
        showCalendar,
        calendarView,
        setRenderDates,
        handleSelectedDateChange,
        handleCurrentViewChange,
        getAvailableViews,
        handleViewButtonClick,
        handlePreviousClick,
        handleNextClick,
        handleTodayClick,
        handleDateDropdownClick,
        handleCalendarChange,
        renderCurrentView,
        isPreviousDisabled,
        isNextDisabled
    };
};

/**
 * Hook to handle clicks outside a specific element.
 * Sets up a document-level click listener that checks if clicks occur outside the specified element.
 *
 * @param {RefObject<HTMLElement>} elementRef - Reference to the element to check clicks against
 * @param {boolean} isOpen - Whether the element is currently open/visible
 * @param {Function} onOutsideClick Callback to execute when we click outside the popup
 * @returns {void}
 * @private
 */
export const useOutsideClick: (
    elementRef: RefObject<HTMLElement>,
    isOpen: boolean,
    onOutsideClick: () => void
) => void = (
    elementRef: RefObject<HTMLElement>,
    isOpen: boolean,
    onOutsideClick: () => void
): void => {
    useEffect(() => {
        const handleOutsideClick: (e: MouseEvent) => void = (e: MouseEvent): void => {
            const refEl: HTMLElement | null = elementRef.current;
            if (!isOpen || !refEl) { return; }

            const resolvedTarget: HTMLElement | null = getResolvedTarget(e);

            const clickedInside: boolean = !!resolvedTarget && refEl.contains(resolvedTarget);
            const inPopup: boolean = !!resolvedTarget?.closest(`.${CSS_CLASSES.POPUP}`);
            if (!clickedInside && !inPopup) {
                onOutsideClick();
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
        };
    }, [isOpen, elementRef, onOutsideClick]);
};
