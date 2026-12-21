import { AlertAction, CrudAction, View } from '../types/enums';
import { ReactElement, ReactNode, CSSProperties, RefObject, MutableRefObject } from 'react';
import { EventModel, SchedulerCellClickEvent, TimeSlotProps, SchedulerProps, ViewSpecificProps, EventDragProps, EventResizeProps, SchedulerResource, WorkHoursProps, SchedulerMonthHeaderProps } from './scheduler-types';
import { CalendarView, CalendarChangeEvent } from '@syncfusion/react-calendars';
import { IMorePopup } from '../components/popup/more-popup';
import { IQuickInfoPopup } from '../components/popup/quick-info-popup';
import { IScheduler } from '../index';
import { useConfirmationDialog } from '../hooks/useConfirmationDialog';
import { MonthCell } from '../hooks/useMonthCells';
import { VerticalVirtualState } from '../context/vertical-virtual-context';

/**
 * One header cell of a virtualized column level.
 *
 * @private
 */
export interface VisibleColumnCell {
    /**
     * Source cell. Never mutated.
     */
    cell: CellData;

    /**
     * Index of the cell in its source level. It is stable while scrolling, so it is safe to use in React keys.
     */
    cellIndex: number;

    /**
     * Column span to render. For a partial window this is the number of mounted last-level columns under the cell.
     * When the window covers every column it is the source span, so the output equals the flags-off output.
     */
    colSpan: number;

    /**
     * `true` when the cell belongs to a partial window and its span is expressed in last-level columns.
     */
    clipped: boolean;
}

/**
 * A cell position in the logical grid: the row, and the last-level column over the full resource range.
 *
 * @private
 */
export interface GridPosition {
    row: number;
    column: number;
}

/**
 * Identity of the selected work cell. A mounted node is not an identity: with resource-column virtualization
 * the node is removed when its column leaves the visible range, but the selection must survive.
 *
 * @private
 */
export interface RememberedCell {
    /** `data-date` of the cell. */
    date: string;
    /** `data-group-index` of the cell. */
    groupIndex: string;
    /** Row of the cell among the work-cell rows, or -1 when unknown. */
    row: number;
    /** Logical last-level column of the cell (`aria-colindex - 1`, set while virtualization is active), or -1 when unknown. */
    column: number;
    /** `true` while the remembered cell owns focus (or owned it when it was unmounted). */
    hadFocus: boolean;
    /** `true` while focus was parked on the scroll container because the cell is unmounted. */
    parked: boolean;
}

/**
 * The mounted vertical view, registered so the Scheduler keyboard handler can navigate the full logical column range.
 *
 * @private
 */
export interface VerticalVirtualRegistry {
    scrollElement: HTMLElement | null;
    state: VerticalVirtualState;
    /** Target of a key press whose column or row is not mounted yet. */
    pending: GridPosition | null;
    /** Scroll offset of a time of day (minutes since midnight) while the rows are windowed, `null` when they are not. */
    rowTop?: (minutes: number) => number | null;
}

/**
 * Describes measured dimensions returned by `getCellDimensions`.
 *
 * @private
 */
export interface ViewDimensions {
    cellHeight: number;
    cellWidth?: number;
}

/** @private */
export interface ProcessedEventData {
    processed: EventModel[];
    expanded: EventModel[];
}

/** @private */
export interface ActiveViewProps extends SchedulerProps, ViewSpecificProps {

    /**
     * Active scheduler view type.
     */
    viewType?: View;

    /**
     * Indicates whether the active view is rendered by the timeline engine: TimelineDay, TimelineWeek, TimelineWorkWeek,
     * TimelineMonth, and TimelineYear when resources are grouped. A TimelineYear view without grouping is a day grid and
     * is not a timeline-engine view; use `isTimelineYearView` for it.
     *
     * Derived once in `useScheduler` and exposed via the Scheduler context so consumers
     * do not need to repeat the `viewType?.startsWith('Timeline')` check.
     */
    isTimelineView?: boolean;

    /**
     * Indicates whether the active view is Year.
     */
    isYearView?: boolean;

    /**
     * Indicates whether the active view is Timeline year, with or without resource grouping.
     */
    isTimelineYearView?: boolean;

    /**
     * Event field names of the resources the Scheduler is grouped by, or `undefined` when not grouped.
     */
    groupedResourceFields?: string[];

    /**
     * Months per block of the Year or Timeline year range, normalized (a whole number, 1 or more). Set for those views only.
     */
    monthsCount?: number;

    /**
     * First month (0-11) of a year-based Timeline year window, normalized. Set for Timeline year only.
     */
    firstMonthOfYear?: number;

    /**
     * Template for the month headers of Year and Timeline year.
     */
    monthHeader?: (props: SchedulerMonthHeaderProps) => ReactNode;

    /**
     * Indicates whether the active view is a Month view (Month or TimelineMonth).
     *
     * Derived once in `useScheduler` and exposed via the Scheduler context so consumers
     * do not need to repeat the `viewType === 'Month' || viewType === 'TimelineMonth'` check.
     */
    isMonthView?: boolean;

    /**
     * Normalized inclusive `minDate`/`maxDate` range, computed once per change in `useScheduler`
     * so per-cell range checks do not allocate.
     */
    dateRange?: { min: Date; max: Date };

    /**
     * Specifies whether to use the displayDate or not.
     */
    useDisplayDate?: boolean;

    /**
     * Pre-parsed start hour [hour, minute] to avoid repeated string splits
     */
    startHourTuple?: [number, number];

    /**
     * Pre-parsed end hour [hour, minute] to avoid repeated string splits
     */
    endHourTuple?: [number, number];

    /**
     * Scheduler component reference
     */
    schedulerRef?: RefObject<IScheduler>;

    /**
     * Calendar change handler
     */
    handleCalendarChange?: (args: CalendarChangeEvent | Date, calendar?: CalendarView) => void;

    /**
     * View button click handler
     */
    handleViewButtonClick?: (view: string) => void;

    /**
     * Navigate to previous time period (keyboard support)
     */
    handlePreviousClick?: () => void;

    /**
     * Navigate to next time period (keyboard support)
     */
    handleNextClick?: () => void;

    /**
     * Navigate to current date (keyboard support)
     */
    handleTodayClick?: () => void;

    /**
     * Navigate to current View (keyboard support)
     */
    handleCurrentViewChange?: (view: string) => void;

    /**
     * Exposes the MorePopup ref (optional)
     */
    morePopupRef?: RefObject<IMorePopup>;

    /**
     * Exposes the MorePopup ref (optional)
     */
    quickPopupRef?: RefObject<IQuickInfoPopup>;

    /**
     * The `showQuickInfoPopup` value the user configured. Unlike `showQuickInfoPopup`, it is not turned off by `inlineEditing`;
     * drag-to-create routes on it.
     */
    quickInfoPopupEnabled?: boolean;

    /**
     * Set by drag-to-create while it is listening. The Scheduler calls it whenever the Quick Popup or the Editor closes,
     * so the range preview of a completed gesture is removed on every close path.
     */
    dragCreateClosedRef?: MutableRefObject<(() => void) | null>;

    /**
     * The `onCellClick` callback the user supplied, without the internal cell quick info popup that `onCellClick` in this
     * context opens after it. Year view raises it directly because a Year cell opens the More Events popup instead.
     */
    cellClickCallback?: (event: SchedulerCellClickEvent) => void;

    /**
     * Registry of the mounted vertical view, used for keyboard navigation while resource columns are virtualized.
     */
    verticalVirtualRef?: MutableRefObject<VerticalVirtualRegistry | null>;

    /**
     * Handler to show delete confirmation dialog
     *
     * @param callback - Function to execute on delete confirmation
     * @param message - Optional custom message for the dialog
     */
    showDeleteAlert?: (callback: () => void, message?: string) => void;

    /**
     * Handler to show recurrence confirmation dialog for recurring events
     *
     * @param action - The alert action type (RecurrenceEdit or RecurrenceDelete)
     * @param onSelect - Callback function that receives the selected option (EditOccurrence, EditSeries, DeleteOccurrence, DeleteSeries)
     */
    showRecurrenceAlert?: (action: AlertAction, onSelect: (selectOption: CrudAction) => void) => void;

    /**
     * return the available views (optional)
     */
    getAvailableViews?: () => ViewsInfo[];

    /**
     * Handler to show alert dialog
     */
    confirmationDialog?: ReturnType<typeof useConfirmationDialog>;

    /**
     * Configuration for event drag-and-drop behavior.
     */
    eventDrag?: EventDragProps;

    /**
     * Configuration for event resize behavior.
     */
    eventResize?: EventResizeProps;
}

/** @private */
export interface IAllDayRow {
    hasMoreEvents: boolean;
}

/** @private */
export interface AppointmentProps {
    /** The event data to render. */
    eventInfo: ProcessedEventsData;
    /** Whether the event is in a vertical time-slot view. */
    isVertical?: boolean;
    /** Spanned indicators. */
    hasPrevious?: boolean;
    /** Spanned indicators. */
    hasNext?: boolean;
    /** Defines resource grouping index */
    groupIndex?: number;
}

/** @private */
export interface EventAriaLabelOptions {
    /** BCP-47 locale string. Defaults to 'en-US'. */
    locale?: string;
    /** Time-format string forwarded to `formatDate`. */
    timeFormat?: string;
    /** Localized fallback for a missing subject. Defaults to 'Add title'. */
    addTitleLabel?: string;
    /** Localized label used for all-day events. Defaults to 'All day'. */
    allDayLabel?: string;
    /** Localized word joining the start and end parts. Defaults to 'to'. */
    to?: string;
    /** Localized label appended for recurring events. Defaults to ''. */
    recurringEventLabel?: string;
}

/** @private */
export interface TimeCellsProps {
    currentTime?: Date;
    currentTimePosition?: number;
    isTimeWithinBounds?: boolean;
}

/** @private */
export interface TimeIndicatorProps {
    onPositionUpdate?: (position: number, isWithinBounds: boolean) => void;
    viewMode?: 'vertical' | 'timeline';
}

/** @private */
export interface VerticalViewProps {
    viewType?: View;
}

/** @private */
export interface ViewsInfo {
    /** The view type */
    viewType: View;
    /** The unique name identifier for the view */
    name: string;
    /** The display name of the view */
    displayName: string;
    /** The component element */
    component: ReactElement;
    interval: number;
}

/** @private */
export interface AllDayRowProps {
    isCollapsed: boolean;
    onCollapseChange?: () => void;
    onMoreEventsChange?: (hasMoreEvents: boolean) => void;
    renderDates?: CellData[];
}

/** @private */
export interface DayEventProps extends ProcessedEventsData {
    /**
     * Array of dates in the current week
     */
    weekRenderDates?: Date[];

    /**
     * Specifies the all day blocked event for month view.
     */
    isBlockedEvent?: boolean;

    /**
     * Specifies the event is rendered inside a Timeline Year day cell, so its width covers whole cells.
     */
    isTimelineYearCell?: boolean;

    /**
     * Unique index identifying the resource group.
     */
    groupIndex?: number;
}

/** @private */
export interface MonthCellsProps {
    /**
     * Handler for date click to navigate to day view
     */
    onDateClick?: (date: Date) => void;

    /**
     * Array of dates for this specific week/row
     */
    weekRenderDates: Date[];

    /**
     * Row index for unique key generation
     */
    rowIndex: number;

    /**
     * Specifies to hide the other month dates.
     */
    hideOtherMonths?: boolean;

    /**
     * Callback to share the calculated height for this row
     */
    onHeightCalculated?: (rowIndex: number, height: string) => void;

    /**
     * Pre-generated cells list for grouped/resource layouts
     * If provided, these cells will be used instead of generating from weekRenderDates
     *
     * @private
     */
    resourceWorkCells?: MonthCell[];
}

/** @private */
export interface ProcessedEventsData {
    event: EventModel;
    startDate?: Date;
    endDate?: Date;
    positionIndex?: number;
    timeDisplay?: string;
    eventKey?: string;
    guid?: string;
    eventClasses?: string[];
    eventStyle?: CSSProperties;
    totalOverlapping?: number;
    isFirstDay?: boolean;
    isLastDay?: boolean;
    isFirstSegmentInRenderRange?: boolean;
    segmentIndex?: number;
    totalSegments?: number;
    isMonthEvent?: boolean;
    rowIndex?: number;
    columnIndex?: number;
    isOverflowLeft?: boolean;
    isOverflowRight?: boolean;
    week?: Date[];
    groupIndex?: number;
    resourceIndex?: number;
}

/** @private */
export interface ResourceDateEventsSource {
    get: (groupIndex: number) => Map<string, ProcessedEventsData[]> | undefined;
}

/** @private */
export interface TimeSlot {
    key: string;
    date: Date;
    isMajorSlot: boolean;
    isLastSlotOfInterval: boolean;
    isLastSlotBeforeEnd: boolean;
    label: string;
    templateProps: TimeSlotProps;
    index: number;
    hour?: number;
    minute?: number;
    slotIndex?: number;
    minutesFromStart?: number;
}

/** @private */
export type Point = { clientX: number; clientY: number; }

/** @private */
export type AlertDialog = { isValid: boolean; shouldAlert: boolean; messageKey?: string; }

/** @private */
export interface CellData {
    /**
     * Specifies the cell type.
     */
    type: 'resourceHeader' | 'dateHeader' | 'monthWeekday' | 'hourHeader' | 'customRowsHeader';

    /**
     * Specifies the resource configuration.
     */
    resource?: SchedulerResource;

    /**
     * Specifies the resource data instance.
     */
    resourceData?: Record<string, any>;

    /**
     * Specifies the date value.
     */
    date?: Date;

    /**
     * Specifies the display name of the weekday.
     */
    dayName?: string;

    /**
     * Specifies the weekday index.
     */
    weekdayIndex?: number;

    /**
     * Specifies the CSS class for styling.
     */
    cssClass?: string;

    /**
     * Specifies resource-specific CSS classes.
     */
    className?: string[];

    /**
     * Specifies the column span for merged headers.
     */
    colSpan?: number;

    /**
     * Specifies the display text.
     */
    displayName?: string;

    /**
     * Specifies the level in the hierarchy.
     */
    level?: number;

    /**
     * Specifies the resource level index.
     */
    resourceLevelIndex?: number;

    /**
     * Specifies the hierarchical group order path.
     */
    groupOrder?: string[];

    /**
     * Specifies the group ID.
     */
    groupId?: string;

    /**
     * Specifies the sequential index for the resource slot.
     */
    groupIndex?: number;

    /**
     * Specifies the render dates for the resource.
     */
    renderDates?: Date[];

    /**
     * Specifies whether the cell represents a major (primary) time slot.
     */
    isMajorSlot?: boolean;

    /**
     * Specifies the end date for the cell, used when a cell spans a date range.
     */
    endDate?: Date;
}

/**
 * Builds the cells of one timeline row. `resourceWorkHours` defaults to the scheduler-level work hours.
 *
 * @private
 */
export type BuildTimelineCells = (groupIndex?: number, resourceWorkHours?: WorkHoursProps) => WorkCell[];

/**
 * Interface for a work cell
 *
 * @private
 */
export interface WorkCell {
    /**
     * The date for this cell
     */
    date: Date;

    /**
     * CSS class names for the cell
     */
    className: string;

    /**
     * Unique key for React rendering
     */
    key: string;

    /**
     * Data attributes for the cell
     */
    dataAttributes: {
        date: number;
        dateKey?: string;
        groupIndex?: number;
    };

    /**
     * Whether this cell is part of work hours
     */
    isWorkHour?: boolean;

    /**
     * Whether this date is today
     */
    isToday: boolean;

    /**
     * Whether this date is a weekend
     */
    isWeekend: boolean;

    /**
     * Whether this cell falls outside the configured minDate/maxDate range
     */
    isDisabled?: boolean;

    /**
     * Whether this is an alternate cell
     */
    isAlternate?: boolean;

    /**
     * Resource group index (sequential position among leaf resources)
     */
    groupIndex?: number;

    /**
     * Horizontal column span in adaptive date/slot units (last-level grain).
     * Week/Month/Year last-track cells use this so one work cell fills the
     * full spanned width via `--sf-scheduler-col-span`.
     */
    colSpan?: number;

    /**
     * End date for cells that span a range (e.g. Week/Month/Year last-track header groups).
     */
    endDate?: Date;

}

/** @private */
export interface TimelineSlot {
    hour?: number;
    minute?: number;
    slotIndex?: number;
    isMajorBoundary?: boolean;
    minutesFromStart: number;
    state?: boolean;
    top?: number;
    width?: number;
    label?: string;
}

/** @private */
export interface TimelineProcessedEvent extends ProcessedEventsData {
    leftPx: number;
    widthPx: number;
    topPx: number;
    isBlockIndicator?: boolean;
}

/** @private */
export interface TimelineEventRow {
    key: string;
    date: Date;
    dateTimestamp: number;
    dateIndex: number;
    rowHeight: number;
    stackCount: number;
    events: TimelineProcessedEvent[];
    hiddenEventsInfo?: { count: number; };
    hiddenEventsInfoBySlot?: Map<number, { count: number; }>;
    eventsBySlot?: Map<number, TimelineProcessedEvent[]>;
}

/** @private */
export interface HeaderRowGroup {
    startDate: Date;
    endDate?: Date;
    startIndex?: number;
    endIndex?: number;
    label: string;
    weekNumber: number;
}

/**
 * Minimal structural shape accepted by id-resolution helpers. Both
 * `ResourceLevel` (tree nodes) and `TimelineResourceRowMeta` (header rows)
 * expose `resource` and `resourceData`, so the helpers can resolve the same
 * composite id from either without an intermediate lookup.
 *
 * @private
 */
export interface ResourceNodeRef {
    resource?: SchedulerResource;
    resourceData?: Record<string, any>;
}

/**
 * Item shape for the TreeView's bound data.
 *
 * Mirrors a `ResourceLevel` node from `useResourceGroupingContext().resourceTree`.
 * `selectable` is `false` on parent rows so only leaves drive selection.
 *
 * @private
 */
export interface ResourceTreeItem {
    /** Stable TreeView node id, composed as `${resource.name}_${getNodeId(node)}`. */
    id: string;
    /** Display label for the row. */
    label: string;
    /** `true` for leaf rows only; parents are non-selectable. */
    selectable: boolean;
    /** Nested child items; empty for leaves. */
    child?: ResourceTreeItem[];
    /** Zero-based leaf index; set on leaf rows and used by `onSelectedChange`. */
    leafIndex?: number;
    /** Original row data from the grouping service. */
    resourceData?: Record<string, any>;
    /** Original resource configuration. */
    resource?: SchedulerResource;
}

/** @private */
export interface MorePopupOpenArgs {
    /** Date of the cell whose events are listed. */
    date: Date;
    /** Events shown when the popup first opens. */
    events: EventModel[];
    /** Element the popup is anchored to (the More indicator). */
    target: HTMLElement;
    /** Resource group order of the cell, when grouping is enabled. */
    groupOrder?: (string | number)[];
    /** Resource group index of the cell, when grouping is enabled. */
    groupIndex?: number;
    /** Returns the latest events for the same cell; called whenever the events data changes while the popup is open. */
    resolveCurrentEvents: () => EventModel[];
}

/** @private */
export interface TimelineYearWeekday {
    /** Stable key of the weekday header cell. */
    key: string;
    /** Weekday of the column, 0 (Sunday) to 6. */
    dayIndex: number;
    /** Abbreviated weekday name. */
    name: string;
    /** Class names of the header cell; includes the current-day class when today is in the window and falls on this weekday. */
    className: string;
}

/** @private */
export interface TimelineYearCell {
    /** Stable key: month and column. */
    key: string;
    /** Zero-based column of the full grid, before hidden weekdays are removed. */
    column: number;
    /** Local midnight of the cell, or `null` for a filler (before day 1 or after the last day of the month). */
    date: Date | null;
    /** `true` for a day outside `minDate` / `maxDate`; never for a filler. */
    disabled: boolean;
    /** Class names of the cell. A filler carries only the other-month class. */
    className: string;
    /** Formatted day number; empty for a filler. */
    displayText: string;
}

/** @private */
export interface TimelineYearRow {
    /** Stable key: the month, `year-month` with month 0-11. */
    key: string;
    /** First day of the month. */
    month: Date;
    /** First day of the next month (exclusive end). */
    endDate: Date;
    /** Default month header text. */
    title: string;
    /** Class names of the month header cell; includes the current-day class for the month that holds today. */
    headerClassName: string;
    /** One cell per visible column. */
    cells: TimelineYearCell[];
}

/**
 * Grid model of the not-grouped Timeline year layout.
 *
 * @private
 */
export interface TimelineYearGrid {
    /** Weekday header cells, one per rendered column. */
    weekdays: TimelineYearWeekday[];
    /** Month rows in window order. */
    rows: TimelineYearRow[];
}

/**
 * Everything one day cell of a Timeline year month row draws besides its day number.
 *
 * @private
 */
export interface TimelineYearCellEvents {
    /** Segments that start in this cell and are within `maxEventsStack` (all of them with `rowAutoHeight`). */
    segments: ProcessedEventsData[];
    /** The all-day block event that fills the cell, when there is one. */
    blockSegment?: ProcessedEventsData;
    /** Events touching the cell that are hidden by `maxEventsStack`. */
    hiddenCount: number;
    /** `true` when a timed block event touches the cell. */
    hasBlockIndicator: boolean;
}

/** @private */
export interface YearCellModel {
    /** Stable key: the date's time value. */
    key: string;
    /** Local midnight of the cell. */
    date: Date;
    /** `date.getTime()`, written to `data-date`. */
    time: number;
    /** `false` for a leading or trailing date that belongs to a neighboring month. */
    inMonth: boolean;
    /** Formatted day number. */
    text: string;
    /** `true` when the weekday of the date is in `workDays`; the cell then carries `sf-work-days`. */
    isWorkDay: boolean;
}

/** @private */
export interface YearCellEvents {
    /** Number of non-block events on the date; 0 when the date has none or is outside `minDate` / `maxDate`. */
    count: number;
    /** `true` for a date outside `minDate` / `maxDate`, in both its in-month and other-month copies. */
    disabled: boolean;
    /** Accessible name of the cell: the date, plus the localised count when the date has events. */
    label: string;
}

/** @private */
export interface YearWeekModel {
    /** Stable key: the time value of the first date of the week. */
    key: string;
    /** Week number of the row; drawn only when `showWeekNumber` is on. */
    weekNumber: number;
    /** One cell per visible weekday: seven, or fewer when weekdays are hidden. */
    cells: YearCellModel[];
}

/** @private */
export interface YearMonthModel {
    /** Stable key: `year-month`, month 0-11. */
    key: string;
    /** First day of the month. */
    month: Date;
    /** Month and year, such as "October 2026". */
    title: string;
    /** Six weeks. */
    weeks: YearWeekModel[];
}

/** @private */
export interface YearWeekdayModel {
    /** Single-letter name drawn in the header. */
    name: string;
    /** Full weekday name, the accessible name of the single-letter header. */
    label: string;
}

/** @private */
export interface YearGridModel {
    /** One model per month of the range. */
    months: YearMonthModel[];
    /** Weekday headers in column order. */
    weekdays: YearWeekdayModel[];
    /** Accessible name of the week-number column header. */
    weekLabel: string;
    /** Number of weekday columns drawn, 1 to 7; written to `--sf-year-columns`. */
    columns: number;
}

