import { useEffect, useRef, RefObject } from 'react';
import { useProviderContext, isNullOrUndefined } from '@syncfusion/react-base';
import { CSS_CLASSES, DRAG_CREATE_START_THRESHOLD, DRAG_CREATE_TAP_HOLD_DELAY, DRAG_CREATE_PLACEHOLDER_KEY } from '../common/constants';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useCloneEventActions, CloneEventActions } from '../context/clone-event-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSetResourceValues } from './useResourceGrouping';
import { CloneBase } from '../utils/clone-manager';
import { clearAndSelect, getCloneTop, getGroupIndexFromElement } from '../utils/actions';
import { getResolvedTarget } from '../utils/dom-utils';
import { buildTimelineYearCloneSegments, resolveTimelineYearCell } from '../utils/timeline-year-drag';
import { DateService, MS_PER_MINUTE } from '../services/DateService';
import { EventService } from '../services/EventService';
import { DragCreateProps, EventModel, SchedulerCellClickEvent, SchedulerCellDetails, SchedulerDragCreateEvent } from '../types/scheduler-types';
import { ActiveViewProps, Point, ProcessedEventsData } from '../types/internal-interface';

/**
 * Range semantics of a drag-to-create surface.
 * `timed` is a time-scale grid, `allDay` a date grid (all-day row, Month, TimelineMonth, TimelineYear day grid, time scale off),
 * and `month` the TimelineYear month grid.
 *
 * @private
 */
type DragCreateRangeKind = 'timed' | 'allDay' | 'month';

/**
 * One end of a drag: the cell and, for timed surfaces, how far into the cell the pointer is.
 *
 * @private
 */
interface DragCreatePoint {
    /** The `data-date` of the cell. */
    date: Date;

    /** Minutes from the start of the cell to the pointer; ignored by all-day and month ranges. */
    offsetMinutes?: number;
}

/**
 * Options of {@link resolveDragCreateRange}.
 *
 * @private
 */
interface DragCreateRangeOptions {
    /** Range semantics of the surface. */
    kind: DragCreateRangeKind;

    /** Length of one cell in minutes (`timeScale.interval / timeScale.slotCount`); only used by `timed`. */
    slotMinutes?: number;

    /** Snap step in minutes (`DragCreateProps.interval`); defaults to `slotMinutes`. Only used by `timed`. */
    interval?: number;
}

/**
 * The resolved range of a drag-to-create gesture.
 *
 * @private
 */
interface DragCreateRange {
    /** Start of the range. */
    startTime: Date;

    /** End of the range. */
    endTime: Date;

    /** Whether the range uses all-day semantics. */
    isAllDay: boolean;
}

const snapToInterval: (point: DragCreatePoint, step: number, slotMinutes: number) => Date =
    (point: DragCreatePoint, step: number, slotMinutes: number): Date => {
        const offset: number = Math.max(Math.min(point.offsetMinutes ?? 0, slotMinutes - 1), 0);
        const snapped: number = Math.floor(offset / step) * step;
        return new Date(point.date.getTime() + snapped * MS_PER_MINUTE);
    };

// The earlier of the two points is the start, so a backwards drag gives the same range as a forwards one.
const resolveDragCreateRange: (anchor: DragCreatePoint, current: DragCreatePoint, options: DragCreateRangeOptions) => DragCreateRange =
    (anchor: DragCreatePoint, current: DragCreatePoint, options: DragCreateRangeOptions): DragCreateRange => {
        if (options.kind === 'timed') {
            const slotMinutes: number = options.slotMinutes as number;
            const step: number = options.interval && options.interval > 0 ? options.interval : slotMinutes;
            const first: Date = snapToInterval(anchor, step, slotMinutes);
            const second: Date = snapToInterval(current, step, slotMinutes);
            const [earliest, latest]: Date[] = first.getTime() <= second.getTime() ? [first, second] : [second, first];
            return { startTime: earliest, endTime: new Date(latest.getTime() + step * MS_PER_MINUTE), isAllDay: false };
        }
        const anchorFirst: boolean = anchor.date.getTime() <= current.date.getTime();
        const earliest: Date = anchorFirst ? anchor.date : current.date;
        const latest: Date = anchorFirst ? current.date : anchor.date;
        if (options.kind === 'month') {
            // An all-day endTime is inclusive, so the range ends on the last day of the latest month, as a month-cell click does.
            return { startTime: DateService.firstDateOfMonth(DateService.normalizeDate(earliest)),
                endTime: DateService.lastDateOfMonth(DateService.normalizeDate(latest)), isAllDay: true };
        }
        return { startTime: DateService.normalizeDate(earliest), endTime: DateService.normalizeDate(latest), isAllDay: true };
    };

type PointerEventLike = MouseEvent | TouchEvent;

interface LatestState {
    props: ActiveViewProps;
    config: DragCreateProps;
    renderDates: Date[];
    cloneActions: CloneEventActions;
    isRtl: boolean;
    grouping: ReturnType<typeof useResourceGroupingContext>;
    getResourceValues: (groupIndex?: number) => Record<string, unknown>;
}

interface DragCreateSession {
    phase: 'pending' | 'active' | 'cancelled';
    isTouch: boolean;
    startX: number;
    startY: number;
    anchor: DragCreatePoint;
    anchorElement: HTMLElement;
    groupIndex: number | undefined;
    isAllDayRow: boolean;
    kind: DragCreateRangeKind;
    lastCell: HTMLElement;
    lastEvent: PointerEventLike;
    resolvedKey: string;
    shownKey: string;
    range: DragCreateRange | undefined;
    clone: CloneBase;
    scrollFrame: number | null;
}

const EXCLUDED_TARGETS: string = [
    `.${CSS_CLASSES.APPOINTMENT}`, `.${CSS_CLASSES.MORE_INDICATOR}`, `.${CSS_CLASSES.TIMELINE_MORE_INDICATOR}`,
    `.${CSS_CLASSES.DATE_HEADER}`, `.${CSS_CLASSES.LINK}`, `.${CSS_CLASSES.INLINE_APPOINTMENT}`, `.${CSS_CLASSES.INLINE_SUBJECT}`,
    `.${CSS_CLASSES.POPUP}`, `.${CSS_CLASSES.MOB_RESIZE_DOT}`, 'input', 'textarea', 'select', 'button', 'a', '[contenteditable="true"]'
].join(',');

const CELL_SELECTOR: string = `.${CSS_CLASSES.ALL_DAY_CELL}, .${CSS_CLASSES.WORK_CELLS}`;

const isDisabledCell: (cell: HTMLElement) => boolean = (cell: HTMLElement): boolean =>
    cell.classList.contains(CSS_CLASSES.DISABLED) || cell.getAttribute('aria-disabled') === 'true';

const getKey: (range: DragCreateRange, groupIndex: number | undefined) => string =
    (range: DragCreateRange, groupIndex: number | undefined): string =>
        `${range.startTime.getTime()}|${range.endTime.getTime()}|${range.isAllDay}|${groupIndex}`;

const isValidDate: (value: Date | undefined) => boolean = (value: Date | undefined): boolean =>
    value instanceof Date && !isNaN(value.getTime());

/**
 * Drag-to-create: press on a work cell, drag across a range of cells and release to open the Quick Popup or the Editor for the range.
 * The press listeners sit on the Scheduler root only while `dragToCreate` is enabled for the active view; the document is listened to
 * only during a pending touch hold or an active gesture, so a disabled or idle Scheduler pays nothing.
 * Must be used below the clone event provider of a Scheduler.
 *
 * @param {RefObject<HTMLDivElement>} rootRef The Scheduler root that receives the press listeners.
 * @returns {void}
 * @private
 */
export const useDragToCreate: (rootRef: RefObject<HTMLDivElement>) => void = (rootRef: RefObject<HTMLDivElement>): void => {
    const props: ActiveViewProps = useSchedulerPropsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const cloneActions: CloneEventActions = useCloneEventActions();
    const { dir } = useProviderContext();
    const grouping: ReturnType<typeof useResourceGroupingContext> = useResourceGroupingContext();
    const getResourceValues: (groupIndex?: number) => Record<string, unknown> = useSetResourceValues();

    const config: DragCreateProps = (props.dragToCreate as DragCreateProps | undefined) ?? { enable: true };
    const isSupportedView: boolean = props.viewType !== 'Agenda' && props.viewType !== 'Year' && !!props.viewType;
    const isEnabled: boolean = isSupportedView && config.enable !== false && !props.readOnly &&
        props.eventSettings?.allowAdding !== false;

    const latest: React.RefObject<LatestState> = useRef<LatestState>(null);
    latest.current = { props, config, renderDates, cloneActions, isRtl: dir === 'rtl', grouping, getResourceValues };

    useEffect(() => {
        if (!isEnabled) { return undefined; }
        let session: DragCreateSession | null = null;
        let tapHoldTimer: ReturnType<typeof setTimeout> | null = null;
        let tapHoldStart: { x: number; y: number; event: TouchEvent; anchor: ReturnType<typeof getAnchor> } | null = null;
        let isPreviewPending: boolean = false;
        let isOpening: boolean = false;
        let removeClickSuppressor: (() => void) | null = null;
        let savedUserSelect: string | null = null;
        const root: HTMLElement | null = rootRef.current;
        if (!root) { return undefined; }

        const getSlotMinutes: () => number = (): number => {
            const timeScale: ActiveViewProps['timeScale'] = latest.current.props.timeScale;
            return timeScale?.interval && timeScale?.slotCount ? timeScale.interval / timeScale.slotCount : 30;
        };

        const getKind: (cell: HTMLElement) => DragCreateRangeKind = (cell: HTMLElement): DragCreateRangeKind => {
            const current: ActiveViewProps = latest.current.props;
            if (cell.classList.contains(CSS_CLASSES.ALL_DAY_CELL)) { return 'allDay'; }
            if (current.isTimelineYearView) { return current.isTimelineView ? 'month' : 'allDay'; }
            if (current.isMonthView || current.timeScale?.enable === false || CloneBase.getColSpan(cell) > 1) { return 'allDay'; }
            return 'timed';
        };

        const getOffsetMinutes: (cell: HTMLElement, evt: PointerEventLike, clone: CloneBase) => number =
            (cell: HTMLElement, evt: PointerEventLike, clone: CloneBase): number => {
                const rect: DOMRect = cell.getBoundingClientRect();
                const { clientX, clientY }: Point = clone.getPointerCoordinates(evt);
                const isHorizontal: boolean = !!latest.current.props.isTimelineView;
                const size: number = isHorizontal ? rect.width : rect.height;
                const position: number | null = isHorizontal
                    ? (clientX == null ? null : (latest.current.isRtl ? rect.right - clientX : clientX - rect.left))
                    : (clientY == null ? null : clientY - rect.top);
                if (!(size > 0) || position == null) { return 0; }
                return Math.min(Math.max(position / size, 0), 1) * getSlotMinutes();
            };

        const getPoint: (cell: HTMLElement, evt: PointerEventLike, kind: DragCreateRangeKind, clone: CloneBase) => DragCreatePoint =
            (cell: HTMLElement, evt: PointerEventLike, kind: DragCreateRangeKind, clone: CloneBase): DragCreatePoint => {
                if (CloneBase.getColSpan(cell) > 1) {
                    return { date: clone.getDateFromPointer(evt, cell) ?? new Date(Number(cell.getAttribute('data-date'))) };
                }
                const date: Date = new Date(Number(cell.getAttribute('data-date')));
                return kind === 'timed' ? { date, offsetMinutes: getOffsetMinutes(cell, evt, clone) } : { date };
            };

        const isUsableCell: (cell: HTMLElement | null) => boolean = (cell: HTMLElement | null): boolean => {
            if (!cell || isDisabledCell(cell) || !cell.hasAttribute('data-date')) { return false; }
            const date: Date = new Date(Number(cell.getAttribute('data-date')));
            return !isNaN(date.getTime()) && DateService.isDateWithinRange(date, latest.current.props.dateRange);
        };

        const getAnchor: (e: PointerEventLike) => { cell: HTMLElement; groupIndex: number | undefined } | null =
            (e: PointerEventLike): { cell: HTMLElement; groupIndex: number | undefined } | null => {
                const target: HTMLElement | null = getResolvedTarget(e);
                if (!target || !root.contains(target)) { return null; }
                // An excluded ancestor outside this Scheduler (a host wrapper) must not block the gesture.
                const excluded: Element | null = target.closest(EXCLUDED_TARGETS);
                if (excluded && root.contains(excluded)) { return null; }
                const cell: HTMLElement | null = target.closest(CELL_SELECTOR);
                if (!isUsableCell(cell)) { return null; }
                return { cell, groupIndex: getGroupIndexFromElement(cell) };
            };

        const setBodyState: (isDragging: boolean) => void = (isDragging: boolean): void => {
            if (!document?.body) { return; }
            if (isDragging) {
                if (savedUserSelect === null) { savedUserSelect = document.body.style.userSelect; }
                document.body.style.userSelect = 'none';
            } else if (savedUserSelect !== null) {
                document.body.style.userSelect = savedUserSelect;
                savedUserSelect = null;
            }
        };

        const suppressNextClick: () => void = (): void => {
            removeClickSuppressor?.();
            const handler: (evt: Event) => void = (evt: Event): void => {
                evt.preventDefault();
                evt.stopPropagation();
                evt.stopImmediatePropagation();
                removeClickSuppressor?.();
            };
            const timer: ReturnType<typeof setTimeout> = setTimeout(() => removeClickSuppressor?.(), 0);
            document.addEventListener('click', handler, true);
            removeClickSuppressor = (): void => {
                document.removeEventListener('click', handler, true);
                clearTimeout(timer);
                removeClickSuppressor = null;
            };
        };

        const hidePreview: () => void = (): void => {
            if (isPreviewPending) {
                isPreviewPending = false;
                latest.current.cloneActions.hide();
            }
        };

        const buildEvent: (range: DragCreateRange, groupIndex: number | undefined) => EventModel =
            (range: DragCreateRange, groupIndex: number | undefined): EventModel => ({
                id: DRAG_CREATE_PLACEHOLDER_KEY, guid: DRAG_CREATE_PLACEHOLDER_KEY,
                startTime: range.startTime, endTime: range.endTime, isAllDay: range.isAllDay,
                ...latest.current.getResourceValues(groupIndex)
            } as EventModel);

        const showPreview: (current: DragCreateSession) => void = (current: DragCreateSession): void => {
            const { props: p, renderDates: dates, cloneActions: actions, isRtl, grouping: groupingContext } = latest.current;
            const range: DragCreateRange = current.range;
            const root: HTMLDivElement | undefined = p.schedulerRef?.current?.element;
            const event: EventModel = buildEvent(range, current.groupIndex);
            const cell: HTMLElement = current.lastCell;
            const metadata: ReturnType<typeof useResourceGroupingContext>['metadata'] = groupingContext?.metadata;
            current.clone.isTimelineView = !!p.isTimelineView;
            isPreviewPending = true;
            if (p.isTimelineYearView) {
                if (p.isTimelineView) {
                    const sourceTopPx: number = getCloneTop(root, current.groupIndex, current.clone, true);
                    actions.show({ guid: event.guid, draggedEvent: event, sourceTopPx, isDayEvent: false });
                } else {
                    const segments: ProcessedEventsData[] = buildTimelineYearCloneSegments(root, event, isRtl);
                    actions.show({ guid: event.guid, segments, isDayEvent: true });
                }
                return;
            }
            if (p.isTimelineView) {
                const sourceTopPx: number = getCloneTop(root, current.groupIndex, current.clone);
                actions.show({ guid: event.guid, draggedEvent: event, sourceTopPx, isDayEvent: range.isAllDay });
                return;
            }
            const cellWidth: number = cell.offsetWidth || 0;
            if (!range.isAllDay) {
                const segments: ProcessedEventsData[] = EventService.processTimeSlotCloneEvent(
                    root, dates, event, p.timeScale, p.startHour, p.endHour, cellWidth, isRtl, cell.offsetHeight || undefined,
                    p.resources, current.groupIndex, metadata, p.eventSettings?.resourceColorField);
                actions.show({ guid: event.guid, segments, isDayEvent: false });
                return;
            }
            const segments: ProcessedEventsData[] = EventService.processCloneEvent(
                root, dates, event, p.showWeekend, p.workDays, cellWidth, current.isAllDayRow, isRtl, !!p.isMonthView, cell,
                p.resources, current.groupIndex, metadata, p.eventSettings?.resourceColorField);
            actions.show({ guid: event.guid, segments, isDayEvent: true });
        };

        const buildArgs: (current: DragCreateSession, range: DragCreateRange, evt: PointerEventLike) => SchedulerDragCreateEvent =
            (current: DragCreateSession, range: DragCreateRange, evt: PointerEventLike): SchedulerDragCreateEvent => {
                const args: SchedulerDragCreateEvent = {
                    cancel: false, event: evt, startTime: new Date(range.startTime), endTime: new Date(range.endTime),
                    isAllDay: range.isAllDay, element: current.lastCell
                };
                if (!isNullOrUndefined(current.groupIndex)) { args.groupIndex = current.groupIndex; }
                return args;
            };

        const resolveCurrentCell: (current: DragCreateSession, evt: PointerEventLike) => HTMLElement | null =
            (current: DragCreateSession, evt: PointerEventLike): HTMLElement | null => {
                let cell: HTMLElement | null = current.clone.getCellUnderPointer(evt);
                if (!cell && latest.current.props.isTimelineYearView && !latest.current.props.isTimelineView) {
                    const { clientX, clientY }: Point = current.clone.getPointerCoordinates(evt);
                    const elements: Element[] = clientX == null || clientY == null
                        ? [] : (document?.elementsFromPoint(clientX, clientY) || []);
                    cell = resolveTimelineYearCell(elements.filter(Boolean), (evt.target as HTMLElement | null) || null);
                }
                if (!cell || !isUsableCell(cell)) { return null; }
                if (cell.classList.contains(CSS_CLASSES.ALL_DAY_CELL) !== current.isAllDayRow) { return null; }
                if (!isNullOrUndefined(current.groupIndex) && getGroupIndexFromElement(cell) !== current.groupIndex) { return null; }
                return cell;
            };

        const resolveRange: (current: DragCreateSession, evt: PointerEventLike) => DragCreateRange =
            (current: DragCreateSession, evt: PointerEventLike): DragCreateRange =>
                resolveDragCreateRange(current.anchor, getPoint(current.lastCell, evt, current.kind, current.clone), {
                    kind: current.kind, slotMinutes: getSlotMinutes(), interval: latest.current.config.interval
                });

        const clearScroll: (current: DragCreateSession) => void = (current: DragCreateSession): void => {
            if (current.scrollFrame != null) {
                cancelAnimationFrame(current.scrollFrame);
                current.scrollFrame = null;
            }
            if (current.clone.scrollInterval != null) {
                cancelAnimationFrame(current.clone.scrollInterval);
                current.clone.scrollInterval = null;
            }
        };

        const update: (current: DragCreateSession, evt: PointerEventLike, isFirst: boolean) => boolean =
            (current: DragCreateSession, evt: PointerEventLike, isFirst: boolean): boolean => {
                const cell: HTMLElement | null = resolveCurrentCell(current, evt);
                if (cell) { current.lastCell = cell; current.clone.currentCell = cell; }
                const resolved: DragCreateRange = resolveRange(current, evt);
                const resolvedKey: string = getKey(resolved, current.groupIndex);
                if (!isFirst && resolvedKey === current.resolvedKey) { return true; }
                current.resolvedKey = resolvedKey;
                const args: SchedulerDragCreateEvent = buildArgs(current, resolved, evt);
                const callback: ((a: SchedulerDragCreateEvent) => void) | undefined = isFirst
                    ? latest.current.props.onDragCreateStart : latest.current.props.onDragCreating;
                callback?.(args);
                if (isFirst && args.cancel) { return false; }
                const range: DragCreateRange = { startTime: resolved.startTime, endTime: resolved.endTime, isAllDay: resolved.isAllDay };
                if (isValidDate(args.startTime) && isValidDate(args.endTime) && args.startTime.getTime() <= args.endTime.getTime()) {
                    range.startTime = args.startTime;
                    range.endTime = args.endTime;
                }
                current.range = range;
                const shownKey: string = getKey(range, current.groupIndex);
                if (shownKey !== current.shownKey) {
                    current.shownKey = shownKey;
                    showPreview(current);
                }
                return true;
            };

        const scrollTick: () => void = (): void => {
            if (!session) { return; }
            session.scrollFrame = null;
            if (session.clone.scrollInterval == null) { return; }
            if (session.phase === 'active') { update(session, session.lastEvent, false); }
            session.scrollFrame = requestAnimationFrame(scrollTick);
        };

        const autoScroll: (current: DragCreateSession, evt: PointerEventLike) => void =
            (current: DragCreateSession, evt: PointerEventLike): void => {
                const clone: CloneBase = current.clone;
                if (!clone.enableScroll || (current.isAllDayRow && !latest.current.props.isTimelineView)) { return; }
                clone.performAutoScrolling(evt, current.lastCell);
                if (clone.scrollInterval != null && current.scrollFrame == null) {
                    current.scrollFrame = requestAnimationFrame(scrollTick);
                }
            };

        const detach: () => void = (): void => {
            document.removeEventListener('mousemove', onMove, true);
            document.removeEventListener('touchmove', onMove, true);
            document.removeEventListener('mouseup', onUp, true);
            document.removeEventListener('touchend', onUp, true);
            document.removeEventListener('touchcancel', onUp, true);
            document.removeEventListener('touchstart', onExtraTouch, true);
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('contextmenu', onContextMenu, true);
        };

        const end: () => void = (): void => {
            if (tapHoldTimer) { clearTimeout(tapHoldTimer); tapHoldTimer = null; }
            tapHoldStart = null;
            if (session) {
                clearScroll(session);
                session = null;
            }
            detach();
            setBodyState(false);
        };

        // A second finger turns the press into a pinch or a scroll: the gesture is abandoned, never completed.
        const onExtraTouch: (evt: TouchEvent) => void = (evt: TouchEvent): void => {
            if (evt.touches.length < 2) { return; }
            if (!session) { end(); return; }
            if (session.phase === 'cancelled') { return; }
            session.phase = 'cancelled';
            clearScroll(session);
            hidePreview();
            setBodyState(false);
        };

        const onContextMenu: (evt: Event) => void = (evt: Event): void => {
            if (session?.isTouch) { evt.preventDefault(); }
        };

        const onKeyDown: (evt: KeyboardEvent) => void = (evt: KeyboardEvent): void => {
            if (evt.key !== 'Escape' || !session || session.phase === 'cancelled') { return; }
            // This Escape belongs to the gesture; a modal or popup around the Scheduler must not also close.
            evt.preventDefault();
            evt.stopPropagation();
            evt.stopImmediatePropagation();
            // The gesture keeps its listeners until the release, so the trailing mouse up and click do nothing.
            session.phase = 'cancelled';
            clearScroll(session);
            hidePreview();
            setBodyState(false);
        };

        const activate: (current: DragCreateSession, evt: PointerEventLike) => boolean =
            (current: DragCreateSession, evt: PointerEventLike): boolean => {
                const clone: CloneBase = current.clone;
                const scroll: DragCreateProps['scroll'] = latest.current.config.scroll;
                clone.enableScroll = scroll?.enable ?? true;
                clone.minScrollSpeed = scroll?.scrollBy ?? clone.minScrollSpeed;
                clone.minScrollThreshold = scroll?.timeDelay ?? clone.minScrollThreshold;
                clone.direction = latest.current.isRtl ? 'rtl' : 'ltr';
                clone.isAllDaySource = current.isAllDayRow;
                clone.isTimelineView = !!latest.current.props.isTimelineView;
                clone.currentCell = current.lastCell;
                current.phase = 'active';
                if (!update(current, evt, true)) {
                    current.phase = 'cancelled';
                    return false;
                }
                setBodyState(true);
                clone.setCursorClass('default');
                evt.preventDefault?.();
                return true;
            };

        const onMove: (evt: PointerEventLike) => void = (evt: PointerEventLike): void => {
            const current: DragCreateSession | null = session;
            if (current?.isTouch && current.phase !== 'cancelled') {
                // After the long press the finger owns the gesture: the page must not scroll, even for a tiny move.
                if (evt.cancelable) { evt.preventDefault(); }
            }
            if (!current) {
                if (tapHoldStart && evt.type === 'touchmove') {
                    const point: Point = new CloneBase().getPointerCoordinates(evt);
                    if (Math.hypot((point.clientX ?? 0) - tapHoldStart.x, (point.clientY ?? 0) - tapHoldStart.y) >
                        DRAG_CREATE_START_THRESHOLD) { end(); }
                }
                return;
            }
            // A mouse up outside the window is never delivered: a move without a pressed button ends the gesture.
            if (evt.type === 'mousemove' && (evt as MouseEvent).buttons === 0) {
                onUp(evt);
                return;
            }
            current.lastEvent = evt;
            if (current.phase === 'cancelled') { return; }
            const point: Point = current.clone.getPointerCoordinates(evt);
            if (current.phase === 'pending') {
                const moved: number = Math.hypot((point.clientX ?? current.startX) - current.startX,
                                                 (point.clientY ?? current.startY) - current.startY);
                if (moved < DRAG_CREATE_START_THRESHOLD) { return; }
                if (!activate(current, evt)) { return; }
            } else {
                update(current, evt, false);
            }
            autoScroll(current, evt);
            evt.preventDefault?.();
        };

        const complete: (current: DragCreateSession, evt: PointerEventLike) => void =
            (current: DragCreateSession, evt: PointerEventLike): void => {
                const { props: p } = latest.current;
                const range: DragCreateRange = current.range ?? resolveRange(current, evt);
                const args: SchedulerDragCreateEvent = buildArgs(current, range, evt);
                p.onDragCreateStop?.(args);
                const anchorElement: HTMLElement = current.anchorElement;
                // The anchor may have been scrolled out of view; focusing it must not scroll the viewport back to it.
                if (anchorElement?.isConnected) { clearAndSelect(anchorElement, true); }
                if (args.cancel) {
                    hidePreview();
                    return;
                }
                const hasValidOverride: boolean = isValidDate(args.startTime) && isValidDate(args.endTime) &&
                    args.startTime.getTime() <= args.endTime.getTime();
                const startTime: Date = hasValidOverride ? args.startTime : range.startTime;
                const endTime: Date = hasValidOverride ? args.endTime : range.endTime;
                if (!DateService.isEventWithinDateRange(startTime, endTime, p.dateRange)) {
                    hidePreview();
                    return;
                }
                const details: SchedulerCellClickEvent = {
                    cancel: false, startTime, endTime, isAllDay: range.isAllDay, element: current.lastCell
                } as SchedulerCellClickEvent;
                if (!isNullOrUndefined(current.groupIndex)) { details.groupIndex = current.groupIndex; }
                isOpening = true;
                try {
                    if (p.quickInfoPopupEnabled) {
                        // Anchor to the preview of the created range, as an appointment popup does; the last cell is the fallback.
                        const previewElement: HTMLElement | null | undefined =
                            p.schedulerRef?.current?.element?.querySelector<HTMLElement>(`.${CSS_CLASSES.EVENT_CLONE}`);
                        p.quickPopupRef?.current?.handleCellClick(details, previewElement ?? current.lastCell, true);
                    } else {
                    // The Editor reads the group index of the details to assign the resource, though the public type does not declare it.
                        p.schedulerRef?.current?.openEditor('Add', details as unknown as SchedulerCellDetails);
                    }
                } finally {
                    isOpening = false;
                }
            };

        const onUp: (evt: PointerEventLike) => void = (evt: PointerEventLike): void => {
            const current: DragCreateSession | null = session;
            if (evt.type === 'mouseup' && (evt as MouseEvent).button !== 0) { return; }
            // After a second finger cancelled the gesture, the gesture ends only when every finger is lifted.
            if (evt.type === 'touchend' && current?.phase === 'cancelled' && (evt as TouchEvent).touches?.length > 0) { return; }
            if (tapHoldTimer) { clearTimeout(tapHoldTimer); tapHoldTimer = null; }
            if (!current) { end(); return; }
            const wasActive: boolean = current.phase === 'active';
            const wasCancelled: boolean = current.phase === 'cancelled';
            clearScroll(current);
            session = null;
            detach();
            setBodyState(false);
            // The click that follows the release must not reach the cell, whether the gesture completes or was cancelled.
            if (wasCancelled || wasActive) { suppressNextClick(); }
            if (wasCancelled) { return; }
            if (!wasActive || evt.type === 'touchcancel') { hidePreview(); return; }
            if (evt.type === 'touchend') { evt.preventDefault?.(); }
            complete(current, evt);
        };

        const begin: (e: PointerEventLike, anchor: NonNullable<ReturnType<typeof getAnchor>>, isTouch: boolean) => void =
            (e: PointerEventLike, anchor: NonNullable<ReturnType<typeof getAnchor>>, isTouch: boolean): void => {
                const clone: CloneBase = new CloneBase();
                const point: Point = clone.getPointerCoordinates(e);
                const kind: DragCreateRangeKind = getKind(anchor.cell);
                session = {
                    phase: 'pending', isTouch, startX: point.clientX ?? 0, startY: point.clientY ?? 0,
                    anchor: getPoint(anchor.cell, e, kind, clone), anchorElement: anchor.cell, groupIndex: anchor.groupIndex,
                    isAllDayRow: anchor.cell.classList.contains(CSS_CLASSES.ALL_DAY_CELL), kind, lastCell: anchor.cell, lastEvent: e,
                    resolvedKey: '', shownKey: '', range: undefined, clone, scrollFrame: null
                };
                document.addEventListener('mousemove', onMove, { capture: true, passive: false });
                document.addEventListener('touchmove', onMove, { capture: true, passive: false });
                document.addEventListener('mouseup', onUp, true);
                document.addEventListener('touchend', onUp, true);
                document.addEventListener('touchcancel', onUp, true);
                document.addEventListener('keydown', onKeyDown, true);
                if (isTouch) {
                    document.addEventListener('touchstart', onExtraTouch, { capture: true, passive: true });
                    document.addEventListener('contextmenu', onContextMenu, true);
                }
            };

        const onDown: (e: PointerEventLike) => void = (e: PointerEventLike): void => {
            if (session || isOpening) { return; }
            const isTouch: boolean = e.type === 'touchstart';
            if (isTouch && (e as TouchEvent).touches?.length > 1) { return; }
            if (!isTouch && ((e as MouseEvent).button !== 0 || (e as MouseEvent).ctrlKey)) { return; }
            const anchor: ReturnType<typeof getAnchor> = getAnchor(e);
            if (!anchor) { return; }
            if (!isTouch) {
                begin(e, anchor, false);
                return;
            }
            const point: Point = new CloneBase().getPointerCoordinates(e);
            tapHoldStart = { x: point.clientX ?? 0, y: point.clientY ?? 0, event: e as TouchEvent, anchor };
            document.addEventListener('touchmove', onMove, { capture: true, passive: false });
            document.addEventListener('touchend', onUp, true);
            document.addEventListener('touchcancel', onUp, true);
            document.addEventListener('touchstart', onExtraTouch, { capture: true, passive: true });
            tapHoldTimer = setTimeout(() => {
                tapHoldTimer = null;
                if (!tapHoldStart) { return; }
                const started: typeof tapHoldStart = tapHoldStart;
                tapHoldStart = null;
                detach();
                begin(started.event, started.anchor, true);
                document.addEventListener('contextmenu', onContextMenu, true);
            }, DRAG_CREATE_TAP_HOLD_DELAY);
        };

        const closedSignal: () => void = (): void => {
            if (isOpening) { return; }
            hidePreview();
        };
        const dragCreateClosedRef: ActiveViewProps['dragCreateClosedRef'] = latest.current.props.dragCreateClosedRef;
        if (dragCreateClosedRef) { dragCreateClosedRef.current = closedSignal; }

        root.addEventListener('mousedown', onDown, true);
        root.addEventListener('touchstart', onDown, { capture: true, passive: true });
        return () => {
            root.removeEventListener('mousedown', onDown, true);
            root.removeEventListener('touchstart', onDown, true);
            if (dragCreateClosedRef && dragCreateClosedRef.current === closedSignal) { dragCreateClosedRef.current = null; }
            removeClickSuppressor?.();
            hidePreview();
            end();
        };
    }, [isEnabled]);
};

export default useDragToCreate;
