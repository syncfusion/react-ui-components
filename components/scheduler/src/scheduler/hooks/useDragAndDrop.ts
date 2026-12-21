import { ForwardedRef, RefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import {
    useDraggable, useProviderContext, Touch, HelperEvent, isNullOrUndefined, initializeTelemetryFeature
} from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { CSS_CLASSES } from '../common/constants';
import { DateService, MINUTES_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND } from '../services/DateService';
import { EventModel, SchedulerDragEvent, SchedulerNavigateProps } from '../types/scheduler-types';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { CloneBase } from '../utils/clone-manager';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useCloneEventActions, CloneEventActions } from '../context/clone-event-context';
import { useVerticalViewVirtualEnabled } from '../context/vertical-virtual-context';
import { EventService } from '../services/EventService';
import { ActiveViewProps, AlertDialog, ProcessedEventsData } from '../types/internal-interface';
import { useSchedulerLocalization } from '../common/locale';
import { IScheduler } from '../scheduler';
import { View, AlertType } from '../types/enums';
import { getRecurrenceStringFromDate } from '../../recurrence-editor/util';
import { buildGroupEditResourceFields, editOccurrenceValidation, updateDatasource } from '../utils/event-base';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSetResourceValues } from './useResourceGrouping';
import { applyClassToElements, getGroupIndexFromElement, removeClassFromElements, getCloneTop } from '../utils/actions';
import { getResolvedTarget } from '../utils/dom-utils';
import { buildTimelineYearCloneSegments, resolveTimelineYearCell } from '../utils/timeline-year-drag';
import { TimelineYearService } from '../services/TimelineYearService';
import {
    applyMovementLock, getMovementPermission, isMoveUnchanged, MoveValues, MovementPermission
} from '../utils/movement-lock';
import { makeExternalRecord } from '../utils/record-mapper';

type UseDragAndDropResult = { mergedRef: (node: HTMLDivElement) => void; composedProps: React.HTMLAttributes<HTMLDivElement>; };
type UseDragAndDropParams = { ref: ForwardedRef<HTMLDivElement>; data: EventModel;
    containerProps?: React.HTMLAttributes<HTMLDivElement>; }

/**
 * Hook that enables drag and drop functionality for scheduler events
 *
 * @param {UseDragAndDropParams} params The parameters for drag and drop functionality
 * @returns {UseDragAndDropResult} The ref and props needed for drag and drop
 * @private
 */
export function useDragAndDrop({ ref, data, containerProps }: UseDragAndDropParams): UseDragAndDropResult {
    const activeViewProps: ActiveViewProps = useSchedulerPropsContext();
    const { timeScale, startHour, endHour, schedulerRef, eventSettings, showWeekend, workDays,
        onDragStart, onDrag, onDragStop, eventOverlap, confirmationDialog, eventDrag, enableRecurrenceValidation,
        handleNextClick, handlePreviousClick, timezone, resources, groupedResourceFields, isTimelineView, isMonthView, isTimelineYearView,
        allowVirtualScrolling, enableLazyLoading, dateRange } = activeViewProps;
    const eventData: EventModel = useMemo(() => {
        return {
            ...data,
            startTime: new Date(data?.startTime),
            endTime: new Date(data?.endTime)
        };
    }, [data]);

    const { getString } = useSchedulerLocalization();
    const { dir } = useProviderContext();
    const { eventsData, eventsProcessed } = useSchedulerEventsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { metadata } = useResourceGroupingContext();
    const isColumnVirtualized: boolean = useVerticalViewVirtualEnabled();
    const isColumnVirtualizedRef: RefObject<boolean> = useRef<boolean>(isColumnVirtualized);
    isColumnVirtualizedRef.current = isColumnVirtualized;
    const cloneEventState: CloneEventActions = useCloneEventActions();
    const setResourceValues: (groupIndex: number) => Record<string, any> = useSetResourceValues();
    const elementRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const dragTargetRef: RefObject<HTMLDivElement> = elementRef;
    const dragInfo: RefObject<CloneBase | null> = useRef<CloneBase | null>(null);
    const dragStateRef: RefObject<{ lastDragEvent?: MouseEvent | TouchEvent }> = useRef({});
    const dragStateValuesRef: RefObject<{ minutesPerPixel: number; dragAnchorOffsetPx: number | null; dragAnchorOffsetX: number | null;
        finalDragStartTime: Date | null; finalDragEndTime: Date | null; originalInterval: number }> = useRef({ minutesPerPixel: 0,
        dragAnchorOffsetPx: null, dragAnchorOffsetX: null, finalDragStartTime: null, finalDragEndTime: null, originalInterval: 0 });
    const scrollAnimationRef: RefObject<number | null> = useRef<number | null>(null);
    const cellHeightRef: RefObject<number> = useRef<number>(0);
    const durationRef: RefObject<number> = useRef<number>(0);
    const isScrollingRef: RefObject<boolean> = useRef<boolean>(true);
    const excludedArea: RefObject<string | null> = useRef<string | null>(null);
    const isStepDragging: RefObject<boolean> = useRef<boolean>(false);
    const currentTarget: RefObject<HTMLElement | RefObject<IScheduler>> = useRef<HTMLElement | RefObject<IScheduler>>(null);
    const currenView: RefObject<View> = useRef<View>(null);
    const isAllDayEvent: RefObject<boolean> = useRef<boolean>(false);
    const navigationIntervalRef: RefObject<number | null> = useRef<number | null>(null);
    const clientXRef: RefObject<number | null> = useRef<number | null>(null);
    const targetGroupIndex: RefObject<number | undefined> = useRef<number | undefined>(undefined);
    const sourceGroupIndex: RefObject<number | undefined> = useRef<number | undefined>(undefined);
    const lastYearPreviewRef: RefObject<string | null> = useRef<string | null>(null);
    const movementLockRef: RefObject<MovementPermission | null> = useRef<MovementPermission | null>(null);
    const originalMoveRef: RefObject<MoveValues | null> = useRef<MoveValues | null>(null);

    // The permission is read once per gesture (SCHED-DND-020: a change applies from the next gesture).
    // External drag-and-drop works across Scheduler instances, so the lock is not applied on that path.
    const getLock: () => MovementPermission = (): MovementPermission => {
        return eventDrag?.externalDragAndDrop
            ? { timeMovable: true, resourceMovable: true }
            : (movementLockRef.current ?? getMovementPermission(eventDrag));
    };

    const getOriginalMove: () => MoveValues = (): MoveValues => {
        return {
            startTime: eventData.startTime, endTime: eventData.endTime, isAllDay: eventData.isAllDay,
            ...(originalMoveRef.current ?? {}),
            groupIndex: sourceGroupIndex.current
        };
    };

    Touch(elementRef, {
        tapHold: () => { isScrollingRef.current = false; }
    });

    useEffect(() => {
        initializeTelemetryFeature('DragAndDrop', 'Scheduler');
    }, []);

    useEffect(() => {
        if (timeScale && dragInfo.current) {
            dragInfo.current.slotInterval = timeScale.interval / timeScale.slotCount;
        }
    }, [timeScale]);

    const mergedRef: (node: HTMLDivElement) => void = useCallback(
        (node: HTMLDivElement) => {
            elementRef.current = node;
            if (typeof ref === 'function') {
                ref(node);
            } else if (ref) {
                (ref as { current: HTMLDivElement | null }).current = node;
            }
        },
        [ref, cloneEventState]
    );

    const getSnapPosition: (target: HTMLElement | null) => { left?: string | number; top?: string | number } = useCallback(
        (target: HTMLElement | null): { left?: string | number; top?: string | number } => {
            if (!target || !dragInfo.current) { return {}; }
            const container: HTMLElement | null = dragInfo.current.getContentWrap(target);
            const containerRect: DOMRect | null = container ? container.getBoundingClientRect() : null;
            const cellRect: DOMRect = target.getBoundingClientRect();
            const left: number = containerRect
                ? Math.round(cellRect.left - containerRect.left + (container?.scrollLeft || 0))
                : target.offsetLeft;
            const top: number = containerRect
                ? Math.round(cellRect.top - containerRect.top + (container?.scrollTop || 0))
                : target.offsetTop;
            return { left, top };
        }, [cloneEventState]);

    const endDragCleanup: () => void = useCallback(() => {
        cellHeightRef.current = 0;
        durationRef.current = 0;
        dragStateRef.current = {};
        excludedArea.current = null;
        isStepDragging.current = false;
        movementLockRef.current = null;
        originalMoveRef.current = null;
        if (dragInfo.current) {
            dragInfo.current.setCursorClass('default');
            dragInfo.current.isActionPerformed = false;
            dragInfo.current.enableScroll = true;
            dragInfo.current.sourceTopPx = 0;
            if (dragInfo.current.scrollInterval != null) {
                cancelAnimationFrame(dragInfo.current.scrollInterval);
                dragInfo.current.scrollInterval = null;
            }
            dragInfo.current?.removeDocListenersRef?.();
        }
        if (navigationIntervalRef.current != null) {
            window.clearInterval(navigationIntervalRef.current as number);
            navigationIntervalRef.current = null;
        }
        if (scrollAnimationRef.current != null) {
            cancelAnimationFrame(scrollAnimationRef.current);
            (scrollAnimationRef).current = null;
        }
        dragStateValuesRef.current = {
            minutesPerPixel: 0,
            dragAnchorOffsetPx: null,
            dragAnchorOffsetX: null,
            finalDragStartTime: null,
            finalDragEndTime: null,
            originalInterval: 0
        };
    }, []);

    useEffect(() => {
        return () => {
            // A drag keeps running when virtualization unmounts its source: rows (Timeline) or resource columns (vertical views).
            // Timeline year runs the timeline engine only when grouped, where its dragInfo.isTimelineView is false (no time scale).
            const isRowVirtualized: boolean = (dragInfo.current?.isTimelineView || (isTimelineYearView && isTimelineView)) &&
                (allowVirtualScrolling || enableLazyLoading);
            if (schedulerRef?.current?.element && dragInfo.current?.isActionPerformed &&
                (isRowVirtualized || isColumnVirtualizedRef.current)) {
                if (isColumnVirtualizedRef.current && !dragInfo.current.isTimelineView) {
                    // No source element is left to finish this drag if the whole Scheduler goes away mid-gesture.
                    cloneEventState.registerDisposer?.(() => {
                        if (!dragInfo.current?.isActionPerformed) { return; }
                        endDragCleanup();
                        clearCurrentDragInfo();
                    });
                }
                return;
            }
            endDragCleanup();
        };
    }, [allowVirtualScrolling, enableLazyLoading, endDragCleanup]);

    const getYearCell: (event: MouseEvent | TouchEvent, target: HTMLElement | null) => HTMLElement | null =
        (event: MouseEvent | TouchEvent, target: HTMLElement | null): HTMLElement | null => {
            const direct: HTMLElement | null = dragInfo.current.getCellUnderPointer(event);
            if (direct?.hasAttribute('data-date')) { return direct; }
            const { clientX, clientY } = dragInfo.current.getPointerCoordinates(event);
            const elements: Element[] = clientX == null || clientY == null ? [] : (document?.elementsFromPoint(clientX, clientY) || []);
            return resolveTimelineYearCell(elements.filter(Boolean), target);
        };

    // Timeline year (T-032, spec 9.8): the new span comes from the cell under the pointer, in whole days (day cells) or whole months
    // (grouped month cells, where a whole-month event keeps its month span).
    const getYearMove: (cell: HTMLElement) => { startTime: Date; endTime: Date } | null =
        (cell: HTMLElement): { startTime: Date; endTime: Date } | null => {
            const origin: MoveValues = getOriginalMove();
            const cellDate: Date = new Date(Number(cell.getAttribute('data-date')));
            if (isNaN(cellDate.getTime())) { return null; }
            const moved: { start: Date; end: Date } = !isTimelineView
                ? TimelineYearService.moveByDays(origin.startTime, origin.endTime, cellDate)
                : TimelineYearService.isWholeMonthEvent(origin.startTime, origin.endTime)
                    ? TimelineYearService.moveWholeMonthSpan(origin.startTime, origin.endTime, cellDate)
                    : TimelineYearService.moveByMonths(origin.startTime, origin.endTime, cellDate);
            const locked: Partial<MoveValues> = applyMovementLock(getLock(), origin, { startTime: moved.start, endTime: moved.end });
            return { startTime: locked.startTime, endTime: locked.endTime };
        };

    const previewYearDrag: (cell: HTMLElement) => void = (cell: HTMLElement): void => {
        // Moves inside one cell change nothing, so they must not set the clone state again (SCH-RCT-042).
        const cellKey: string = `${cell.getAttribute('data-date')}|${getGroupIndexFromElement(cell)}`;
        if (lastYearPreviewRef.current === cellKey) { return; }
        lastYearPreviewRef.current = cellKey;
        const move: { startTime: Date; endTime: Date } | null = getYearMove(cell);
        const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
        if (!move || !eventInfo) { return; }
        dragStateValuesRef.current.finalDragStartTime = move.startTime;
        dragStateValuesRef.current.finalDragEndTime = move.endTime;
        targetGroupIndex.current = getLock().resourceMovable ? getGroupIndexFromElement(cell) : sourceGroupIndex.current;
        const preview: EventModel = { ...eventInfo, startTime: move.startTime, endTime: move.endTime };
        if (isTimelineView) {
            const cloneTop: number = getCloneTop(schedulerRef.current?.element, targetGroupIndex.current, dragInfo.current, true);
            cloneEventState?.show({ guid: data.guid, draggedEvent: preview, sourceTopPx: cloneTop, isDayEvent: false });
        } else {
            const segments: ProcessedEventsData[] = buildTimelineYearCloneSegments(
                schedulerRef.current?.element, preview, dir === 'rtl', resources, eventSettings?.resourceColorField);
            cloneEventState?.show({ guid: data.guid, segments, isDayEvent: true });
        }
    };

    const getSyncClone: () => void = (): void => {
        (scrollAnimationRef).current = null;
        if (!dragInfo.current || dragInfo.current.scrollInterval == null) { return; }
        const lastEvt: MouseEvent | TouchEvent | undefined = dragStateRef.current.lastDragEvent;
        if (lastEvt && isTimelineYearView) {
            const yearCell: HTMLElement | null = getYearCell(lastEvt, (lastEvt.target as HTMLElement | null) || null);
            if (yearCell) { previewYearDrag(yearCell); }
        } else if (lastEvt) {
            let cell: HTMLElement | null = dragInfo.current.getCellUnderPointer(lastEvt);
            if (!cell) {
                const target: HTMLElement | null = (lastEvt.target as HTMLElement | null) || null;
                cell = dragInfo.current.getCurrentTargetCell(target);
            }
            if (cell && dragInfo.current.currentCell) {
                let newStartDate: Date = dragInfo.current.getDateFromPointer(lastEvt, cell);
                if (dragInfo.current.isAllDaySource) {
                    newStartDate = DateService.normalizeDate(newStartDate);
                }
                if (dragInfo.current.isTimelineView || (!dragInfo.current.isMonthView && !dragInfo.current.isAllDaySource)) {
                    updateTimeLabel(cell);
                    if (dragStateValuesRef.current.finalDragStartTime) {
                        newStartDate = dragStateValuesRef.current.finalDragStartTime;
                    }
                }
                updateStartandEndTime(newStartDate);
            }
        }
        if (dragInfo.current && dragInfo.current.scrollInterval != null) {
            (scrollAnimationRef).current = requestAnimationFrame(getSyncClone);
        }
    };

    const handleAutoScroll: (e: MouseEvent | TouchEvent) => void = useCallback((e: MouseEvent | TouchEvent): void => {
        if (!dragInfo.current) { return; }
        if ((!dragInfo.current.isAllDaySource || (dragInfo.current.isTimelineView &&
            (dragInfo.current.isAllDaySource || dragInfo.current.isMonthView))) && dragInfo.current.enableScroll) {
            let element: HTMLElement = null;
            if (dragInfo.current.isTimelineView || isTimelineYearView) {
                const schedulerEl: HTMLElement = elementRef.current?.closest(`.${CSS_CLASSES.SCHEDULER}`) as HTMLElement;
                element =
                    (elementRef.current?.closest(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`) as HTMLElement)
                    || (schedulerEl?.querySelector(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`) as HTMLElement);
            } else {
                element = eventDrag.externalDragAndDrop ?
                    dragInfo.current.getCellUnderPointer(e) || elementRef.current : elementRef.current || dragInfo.current.currentCell;
            }
            dragInfo.current.performAutoScrolling(e, element);
            if (dragInfo.current.scrollInterval !== null && scrollAnimationRef.current === null &&
                (dragInfo.current.isTimelineView || isTimelineYearView || !dragInfo.current.isMonthView)) {
                (scrollAnimationRef).current = requestAnimationFrame(getSyncClone);
            }
        }
    }, [getSnapPosition]);

    const initDragSource: (source: HTMLElement) => HTMLElement | null = (source: HTMLElement): HTMLElement | null => {
        const contentWrap: HTMLElement | null = dragInfo.current.getContentWrap(source);
        const isAllDaySourceRaw: boolean = source.classList.contains(`${CSS_CLASSES.ALL_DAY_APPOINTMENT}`);
        dragInfo.current.isAllDaySource = isAllDayEvent.current = isAllDaySourceRaw;
        dragInfo.current.isTimelineView = isTimelineView && timeScale?.enable;
        if (dragInfo.current.isAllDaySource) {
            const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
            eventInfo.endTime =
                new Date(DateService.normalizeDate(eventInfo.endTime).getTime() + dragInfo.current.slotInterval * MS_PER_MINUTE);
        }
        if (contentWrap) {
            const cell: HTMLElement = contentWrap.querySelector(`.${CSS_CLASSES.WORK_CELLS}[data-date], .${CSS_CLASSES.ALL_DAY_CELL}`);
            if (cell) {
                cellHeightRef.current = cell.offsetHeight ?? 0;
                dragInfo.current.cellWidth = cell.offsetWidth ?? 0;
            }
            const span: number = CloneBase.getColSpan(cell);
            dragInfo.current.isSpannedCell = span > 1;
            if (span > 1) {
                dragInfo.current.dayWidth = dragInfo.current.cellWidth > 0 ? dragInfo.current.cellWidth / span : 0;
            }
        }
        dragStateValuesRef.current.originalInterval = dragInfo.current.slotInterval;
        dragStateValuesRef.current.minutesPerPixel = dragInfo.current.isTimelineView
            ? (dragInfo.current.cellWidth > 0 ? dragInfo.current.slotInterval / dragInfo.current.cellWidth : 0)
            : (cellHeightRef.current > 0 ? dragInfo.current.slotInterval / cellHeightRef.current : 0);

        dragInfo.current.isMonthView = isMonthView;
        (source as HTMLElement & { draggable?: boolean }).draggable = false;
        return contentWrap;
    };

    const finalizeClone: (clone: HTMLElement, contentWrap: HTMLElement | null) => void =
        (clone: HTMLElement, contentWrap: HTMLElement | null): void => {
            dragInfo.current.cloneRef = clone;
            if (eventDrag?.externalDragAndDrop) {
                if (dragInfo.current.isMonthView) {
                    clone.classList.add(`${CSS_CLASSES.MONTH_EVENT}`);
                }
                const isDayEvent: boolean = dragInfo.current.isMonthView || dragInfo.current.isAllDaySource;
                if (!isDayEvent) {
                    clone.style.height = elementRef.current.style.height;
                }
                clone.style.width = `${isDayEvent ? elementRef.current.clientWidth : dragInfo.current.cellWidth}px`;
            } else {
                clone.style.width = '1px';
                clone.style.height = '1px';
            }
            ((eventDrag.externalDragAndDrop && document?.querySelector(eventDrag.eventDragArea))
                || contentWrap || document?.body)?.appendChild(clone);
        };

    const getTargetSchedulerHost: () => HTMLElement | null = (): HTMLElement | null => {
        const wrap: HTMLElement | null = dragInfo.current?.getContentWrap(dragInfo.current?.currentCell);
        const node: HTMLElement | RefObject<IScheduler> | null = (wrap?.closest?.(`.${CSS_CLASSES.TABLE_WRAP}`) as HTMLElement)
            || currentTarget.current || schedulerRef.current?.element || null;
        return node as HTMLElement;
    };

    const dispatchCloneShow: (segments: ProcessedEventsData[], isDayEvent: boolean) => void =
        (segments: ProcessedEventsData[], isDayEvent: boolean): void => {
            const node: HTMLElement | null = getTargetSchedulerHost();
            if (!node) { return; }
            const detail: { container?: HTMLElement; payload?: { guid?: string; segments?: ProcessedEventsData[]; isDayEvent?: boolean; }; }
                = { container: node, payload: { guid: data.guid, segments, isDayEvent } };
            window?.dispatchEvent(new CustomEvent('showCloneEvent', { detail }));
        };

    const dispatchCloneHide: () => void = (): void => {
        dragInfo.current.currentCell = currentTarget.current = null;
        const schedulers: NodeListOf<Element> = document?.querySelectorAll(`.${CSS_CLASSES.SCHEDULER}`);
        if (!schedulers.length) { return; }
        schedulers.forEach((scheduler: Element) =>
            window?.dispatchEvent(new CustomEvent('hideCloneEvent', { detail: { container: scheduler } })));
    };

    const getDuration: (eventInfo: EventModel) => number = (eventInfo: EventModel): number => {
        if (!eventInfo) { return 0; }
        let durationMs: number = 0;
        if (isAllDayEvent.current && !dragInfo.current.isAllDaySource && eventInfo?.isAllDay && !dragInfo.current.isMonthView) {
            durationMs = dragInfo.current.slotInterval * MS_PER_MINUTE;
        } else if (isAllDayEvent.current && dragInfo.current.isAllDaySource) {
            durationMs = Math.max(0, eventData.endTime.getTime() - eventData.startTime.getTime());
        } else {
            durationMs = Math.max(0, eventInfo.endTime.getTime() - eventInfo.startTime.getTime());
        }
        if (durationMs === 0 && (eventInfo.startTime.getTime() === eventInfo.endTime.getTime())) {
            durationMs = dragInfo.current.slotInterval * MS_PER_MINUTE;
        }
        return durationMs;
    };

    const updateStartandEndTime: (newStartDate?: Date, currentCellDate?: Date, lastCellDate?: Date) => void =
    (newStartDate?: Date, currentCellDate?: Date, lastCellDate?: Date): void => {
        const isExternal: boolean = eventDrag.externalDragAndDrop;
        const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
        if (!eventInfo || !dragInfo.current) { return; }
        const previewEvent: EventModel = { ...eventInfo };
        let currentRenderDates: Date[] = renderDates;
        if (newStartDate) {
            const durationMs: number = getDuration(eventInfo);
            const previewStart: Date = applyMovementLock(getLock(), getOriginalMove(), { startTime: newStartDate }).startTime;
            const effectiveStart: Date = !dragInfo.current.isMonthView && dragInfo.current.isTimelineView && dragInfo.current.isAllDaySource
                ? DateService.normalizeDate(previewStart)
                : new Date(previewStart);
            previewEvent.startTime = effectiveStart;
            previewEvent.endTime = new Date(effectiveStart.getTime() + durationMs);
        }
        if ((isExternal || eventDrag?.navigation?.enable) && newStartDate) {
            const normalizedCurrentDate: number = DateService.normalizeDate(currentCellDate ?? newStartDate).getTime();
            const existsInRender: boolean = currentRenderDates.some((d: Date) =>
                DateService.normalizeDate(d).getTime() === normalizedCurrentDate
            );
            if (!existsInRender || activeViewProps.view !== currenView.current) {
                activeViewProps.selectedDate = currentCellDate ?? newStartDate;
                currentRenderDates = DateService.getRenderDates(
                    currenView.current,
                    activeViewProps.selectedDate,
                    activeViewProps, currentCellDate, lastCellDate
                );
            }
        }

        if ((dragInfo.current.isTimelineView || dragInfo.current.isSpannedCell) && newStartDate) {
            const isDayEvent: boolean = dragInfo.current.isAllDaySource || dragInfo.current.isMonthView;
            const cloneTop: number = getCloneTop(schedulerRef.current?.element, targetGroupIndex.current, dragInfo.current);
            cloneEventState?.show({
                guid: data.guid, draggedEvent: { ...previewEvent },
                sourceTopPx: cloneTop, isDayEvent
            });
            return;
        }

        const isDayEvent: boolean = dragInfo.current.isMonthView || dragInfo.current.isAllDaySource;
        if (isDayEvent || !timeScale.enable) {
            const segments: ProcessedEventsData[] = EventService.processCloneEvent(isExternal ?
                currentTarget.current as HTMLDivElement : schedulerRef.current?.element, currentRenderDates,
                                                                                   previewEvent, showWeekend, workDays,
                                                                                   dragInfo.current.cellWidth,
                                                                                   dragInfo.current.isAllDaySource, dir === 'rtl',
                                                                                   dragInfo.current.isMonthView, elementRef.current,
                                                                                   resources, targetGroupIndex.current, metadata,
                                                                                   eventSettings?.resourceColorField
            );
            if (isExternal) {
                dispatchCloneShow(segments, isDayEvent);
            } else {
                cloneEventState?.show({ guid: data.guid, segments, isDayEvent: isDayEvent });
            }
            return;
        }

        const segments: ProcessedEventsData[] = EventService.processTimeSlotCloneEvent(isExternal ?
            currentTarget.current as HTMLDivElement : schedulerRef.current?.element, currentRenderDates,
                                                                                       previewEvent, timeScale, startHour, endHour,
                                                                                       dragInfo.current.cellWidth, dir === 'rtl', cellHeightRef.current || undefined,
                                                                                       resources, targetGroupIndex.current, metadata,
                                                                                       eventSettings?.resourceColorField);
        if (isExternal) {
            dispatchCloneShow(segments, false);
        } else {
            cloneEventState?.show({ guid: data.guid, segments, isDayEvent: false });
        }
        return;
    };

    const clearCurrentDragInfo: () => void = (): void => {
        if (!dragInfo.current) { return; }
        dragInfo.current.removeDocListenersRef?.();
        if (dragInfo.current.cloneRef?.parentElement) {
            dragInfo.current.cloneRef.parentElement.removeChild(dragInfo.current.cloneRef);
        }
        dragInfo.current.cloneRef = null;
    };

    const createHelperClone: (args: HelperEvent) => HTMLElement | null = (args: HelperEvent): HTMLElement | null => {
        if (!elementRef.current || (args.sender?.type === 'touchmove' && isScrollingRef.current)) {
            return null;
        }
        clearCurrentDragInfo();
        dragInfo.current = new CloneBase();
        dragInfo.current.direction = dir;
        dragInfo.current.slotInterval = timeScale?.interval / timeScale?.slotCount;
        dragInfo.current.startHour = startHour ?? '0:00';
        dragInfo.current.endHour = endHour ?? '24:00';
        currenView.current = activeViewProps.view as View;
        const source: HTMLElement = elementRef.current;
        // Captured before initDragSource, which rewrites the stored end time of an all-day event.
        originalMoveRef.current = {
            startTime: new Date(eventData.startTime), endTime: new Date(eventData.endTime), isAllDay: eventData.isAllDay
        };
        const contentWrap: HTMLElement | null = initDragSource(source);
        const clone: HTMLElement = dragInfo.current.cloneFromSource(source, eventDrag);
        finalizeClone(clone, contentWrap);
        return clone;
    };

    const handleDragStart: (args: SchedulerDragEvent) => void = (args: SchedulerDragEvent) => {
        if (!dragInfo.current) { return; }
        dragStateRef.current = {};
        lastYearPreviewRef.current = null;
        const info: CloneBase = dragInfo.current;
        info.isActionPerformed = true;
        getDiffDuration(args);
        sourceGroupIndex.current = getGroupIndexFromElement(elementRef.current);
        movementLockRef.current = getMovementPermission(eventDrag);
        dragInfo.current.sourceTopPx = (elementRef.current?.offsetTop ?? 0);
        info.addDocSuppressors();
        if (metadata?.groupEdit) {
            applyClassToElements(schedulerRef.current.element, `[data-guid="${data.guid}"]`, CSS_CLASSES.DRAGGING);
        } else {
            elementRef.current?.classList.add(CSS_CLASSES.DRAGGING);
        }
        dragInfo.current.setCursorClass('move');
        dragStateRef.current.lastDragEvent = args.event;
        getUpdateDragOffsets(args);
        const startArgs: SchedulerDragEvent = { ...args, data: makeExternalRecord(data, eventSettings.fields), cancel: false };
        onDragStart?.(startArgs);
        if (startArgs.cancel) {
            args.cancel = true;
            resetElementDragState();
            endDragCleanup();
            dragInfo.current = null;
            return;
        }
        if (eventDrag) {
            if (eventDrag.interval) {
                isStepDragging.current = info.slotInterval !== eventDrag.interval;
                info.slotInterval = eventDrag.interval;
            }
            info.enableScroll = eventDrag.scroll?.enable ?? true;
            info.minScrollSpeed = eventDrag.scroll?.scrollBy ?? info.minScrollSpeed;
            info.minScrollThreshold = eventDrag.scroll?.timeDelay ?? info.minScrollThreshold;
            excludedArea.current = eventDrag.excludeSelectors ?? null;
        }
    };

    const getUpdateDragOffsets: (args: SchedulerDragEvent) => void = (args: SchedulerDragEvent): void => {
        try {
            const src: HTMLElement | null = elementRef.current;
            if (!src) { return; }
            const container: HTMLElement | null = dragInfo.current.getContentWrap(src);
            const containerRect: DOMRect | undefined = container?.getBoundingClientRect();
            const { clientY, clientX }: { clientY: number | null; clientX: number | null } =
                dragInfo.current.getPointerCoordinates(args.event);
            if (!container || !containerRect || (clientY == null && clientX == null)) { return; }
            const srcRect: DOMRect = src.getBoundingClientRect();
            const scroll: { top: number; left: number } = { top: container.scrollTop || 0, left: container.scrollLeft || 0 };
            dragStateValuesRef.current.dragAnchorOffsetPx = clientY != null
                ? (clientY - containerRect.top + scroll.top) - (srcRect.top - containerRect.top + scroll.top)
                : null;
            dragStateValuesRef.current.dragAnchorOffsetX = clientX != null
                ? (clientX - containerRect.left + scroll.left) - (srcRect.left - containerRect.left + scroll.left)
                : null;
        } catch {
            dragStateValuesRef.current.dragAnchorOffsetPx = dragStateValuesRef.current.dragAnchorOffsetX = null;
        }
    };

    const updateTimeLabel: (cell: HTMLElement | null) => void = (cell: HTMLElement | null): void => {
        if (!(dragInfo.current?.cloneRef && cell && dragInfo.current)) { return; }
        const info: CloneBase = dragInfo.current;
        const containerEl: HTMLElement | null = info.getContentWrap(cell);
        const containerRect: DOMRect | undefined = containerEl?.getBoundingClientRect();
        if (containerRect) {
            targetGroupIndex.current = getLock().resourceMovable ? getGroupIndexFromElement(cell) : sourceGroupIndex.current;
            if (data) {
                let cellDateAttr: number | null = Number(info.getDateFromPointer(dragStateRef.current.lastDragEvent, cell));
                if (!cellDateAttr || isNaN(cellDateAttr)) { return; }
                if (info.isAllDaySource) {
                    cellDateAttr = Number(DateService.normalizeDate(new Date(cellDateAttr)));
                }
                let cellDate: Date = new Date();
                if (activeViewProps.view === currenView.current && !info.isSpannedCell) {
                    if ((isAllDayEvent.current && !info.isAllDaySource) ||
                        (info.isTimelineView && !info.isMonthView && info.isAllDaySource)) {
                        cellDate = new Date(cellDateAttr);
                    } else if (info.isTimelineView) {
                        if (isStepDragging.current && !dragInfo.current.isMonthView) {
                            const cellSlotDate: Date = new Date(cellDateAttr);
                            const cellStartMinutes: number = cellSlotDate.getHours() * MINUTES_PER_HOUR + cellSlotDate.getMinutes();
                            cellDate = dragInfo.current.getSteppedCellDate(
                                cellStartMinutes, dragStateRef.current.lastDragEvent, durationRef.current,
                                dragStateValuesRef.current.minutesPerPixel, cellDateAttr, containerEl, { cell, direction: dir }
                            );
                        } else {
                            cellDateAttr = cellDateAttr - durationRef.current;
                            cellDate = new Date(cellDateAttr);
                        }
                    } else if (isStepDragging.current && !info.isAllDaySource && !info.isMonthView) {
                        const { schedulerStartMinutes } = DateService.getSchedulerStartAndEndMinutes(startHour, endHour);
                        cellDate = dragInfo.current.getSteppedCellDate(schedulerStartMinutes, dragStateRef.current.lastDragEvent,
                                                                       durationRef.current, dragStateValuesRef.current.minutesPerPixel,
                                                                       cellDateAttr, containerEl);
                    } else {
                        if (info.isAllDaySource === isAllDayEvent.current) {
                            cellDateAttr = (cellDateAttr - durationRef.current);
                        }
                        cellDate = new Date(cellDateAttr);
                    }
                } else {
                    cellDate = new Date(cellDateAttr);
                    if ((eventDrag.externalDragAndDrop && currenView.current === 'Month') || info.isSpannedCell) {
                        DateService.setHours(cellDate, eventData.startTime);
                    }
                }
                if (isNaN(cellDate.getTime())) { return; }
                dragStateValuesRef.current.finalDragStartTime = new Date(cellDate);
                const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
                const duration: number = getDuration(eventInfo);
                dragStateValuesRef.current.finalDragEndTime = new Date(dragStateValuesRef.current.finalDragStartTime.getTime() + duration);
                const lockedTimes: Partial<MoveValues> = applyMovementLock(getLock(), getOriginalMove(), {
                    startTime: dragStateValuesRef.current.finalDragStartTime, endTime: dragStateValuesRef.current.finalDragEndTime
                });
                dragStateValuesRef.current.finalDragStartTime = lockedTimes.startTime;
                dragStateValuesRef.current.finalDragEndTime = lockedTimes.endTime;
            }
        }
    };

    const getDiffDuration: (args: SchedulerDragEvent) => void = (args: SchedulerDragEvent): void => {
        const cell: HTMLElement | null = dragInfo.current.getCellUnderPointer(args.event);
        if (!(cell && dragInfo.current)) { return; }
        if (cell && data) {
            const cellDateAttr: string | null = cell.getAttribute('data-date');
            if (!cellDateAttr || isNaN(Number(cellDateAttr))) { return; }
            const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
            if (!eventInfo) { return; }
            const originalStartTs: number = new Date(eventInfo.startTime).getTime();
            durationRef.current = Number(cellDateAttr) - originalStartTs;
        }
    };

    const handleDrag: (args: SchedulerDragEvent) => void = (args: SchedulerDragEvent) => {
        if (!dragInfo.current) { return; }
        if (isTimelineYearView) {
            const yearCell: HTMLElement | null = getYearCell(args.event, args.target);
            dragInfo.current.currentCell = yearCell;
            if (yearCell) {
                dragInfo.current.setCursorClass('move');
                dragStateRef.current.lastDragEvent = args.event;
                handleAutoScroll(args.event);
                previewYearDrag(yearCell);
            }
            onDrag?.({ ...args, data: makeExternalRecord(data, eventSettings.fields) });
            return;
        }
        let cell: HTMLElement | null = dragInfo.current.getCellUnderPointer(args.event);
        if (!cell) {
            const resolvedTarget: HTMLElement | null = getResolvedTarget(args.event);
            cell = dragInfo.current.getCurrentTargetCell(resolvedTarget);
        }
        if (eventDrag.externalDragAndDrop) {
            dispatchCloneHide();
            if (activeViewProps.view !== currenView.current) {
                dragInfo.current.cellWidth = args.target.closest(`.${CSS_CLASSES.SCHEDULER}`)?.
                    querySelector(`.${CSS_CLASSES.WORK_CELLS}[data-date], .${CSS_CLASSES.ALL_DAY_CELL}`)?.clientWidth ??
                    elementRef.current.clientWidth;
            }
            dragInfo.current.isMonthView = !!(cell || args.target)?.closest(`.${CSS_CLASSES.MONTH_VIEW}`);
            if ((cell || args.target)?.closest(`.${CSS_CLASSES.DAY_VIEW}`)) {
                currenView.current = 'Day';
            } else if ((cell || args.target)?.closest(`.${CSS_CLASSES.WEEK_VIEW}`)) {
                currenView.current = 'Week';
            } else if ((cell || args.target)?.closest(`.${CSS_CLASSES.WORK_WEEK_VIEW}`)) {
                currenView.current = 'WorkWeek';
            } else if (dragInfo.current.isMonthView) {
                currenView.current = dragInfo.current.isTimelineView ? 'TimelineMonth' : 'Month';
            } else if ((cell || args.target)?.closest(`.${CSS_CLASSES.TIMELINE_DAY_VIEW}`)) {
                currenView.current = 'TimelineDay';
            } else if ((cell || args.target)?.closest(`.${CSS_CLASSES.TIMELINE_WEEK_VIEW}`)) {
                currenView.current = 'TimelineWeek';
            } else if ((cell || args.target)?.closest(`.${CSS_CLASSES.TIMELINE_WORKWEEK_VIEW}`)) {
                currenView.current = 'TimelineWorkWeek';
            }
        }
        dragInfo.current.currentCell = cell;
        if (getLock().timeMovable && !dragInfo.current.isMonthView && !dragInfo.current.isTimelineView) {
            const isAllDayTarget: boolean = (cell || args.target)?.classList.contains(CSS_CLASSES.ALL_DAY_CELL) ||
                !!args.target?.closest(`.${CSS_CLASSES.DATE_HEADER_CONTAINER}`);
            dragInfo.current.isAllDaySource = isAllDayTarget;
            data.isAllDay = isAllDayTarget === isAllDayEvent.current ? eventData.isAllDay : isAllDayTarget;
        }
        if (cell) {
            dragInfo.current.setCursorClass('move');
            clientXRef.current = (args.event as MouseEvent).clientX;
            updateNavigatingPosition();
            handleAutoScroll(args.event);
            if (eventDrag.externalDragAndDrop) {
                currentTarget.current = cell.closest(`.${CSS_CLASSES.SCHEDULER}`) as HTMLElement;
                dragInfo.current.cloneRef.classList.add(CSS_CLASSES.DRAG_CLONE);
            }
            if (cell.offsetHeight > 0) { cellHeightRef.current = cell.offsetHeight; }
            let currentCellDate: Date = dragInfo.current.getDateFromPointer(args.event, cell);
            let newStartDate: Date = currentCellDate;
            let lastCellDate: Date = currentCellDate;
            if (dragInfo.current.isMonthView) {
                const workCells: NodeListOf<Element> = cell.closest(`.${CSS_CLASSES.CONTENT_TABLE}`)?.
                    querySelectorAll(`.${CSS_CLASSES.WORK_CELLS}`);
                currentCellDate = new Date(Number(workCells[0]?.getAttribute('data-date')));
                lastCellDate = new Date(Number(workCells[workCells?.length - 1]?.getAttribute('data-date')));
            }
            dragStateRef.current.lastDragEvent = args.event;
            updateTimeLabel(cell);
            if (dragStateValuesRef.current.finalDragStartTime) {
                newStartDate = dragStateValuesRef.current.finalDragStartTime;
            }
            updateStartandEndTime(newStartDate, currentCellDate, lastCellDate);
        }
        else if (eventDrag.externalDragAndDrop) {
            if ((args.target?.closest?.(
                `.${CSS_CLASSES.SCHEDULER_TOOLBAR_CONTAINER}, .${CSS_CLASSES.STICKY_HEADER}, .${CSS_CLASSES.HEADER_SECTION},
                .${CSS_CLASSES.HEADER_ROW}, .${CSS_CLASSES.LEFT_INDENT}`
            )) && document?.body) {
                dragInfo.current.setCursorClass('notAllowed');
            }
            else if (document?.body) {
                dragInfo.current.setCursorClass('default');
            }
            dragInfo.current.cloneRef.classList.remove(CSS_CLASSES.DRAG_CLONE);
        }
        onDrag?.({ ...args, data: makeExternalRecord(data, eventSettings.fields) });
    };

    const resetElementDragState: () => void = (): void => {
        elementRef.current?.removeAttribute('aria-grabbed');
        if (metadata?.groupEdit) {
            removeClassFromElements(schedulerRef.current.element, `[data-guid="${data.guid}"]`, CSS_CLASSES.DRAGGING);
        } else {
            elementRef.current?.classList.remove(CSS_CLASSES.DRAGGING);
        }
        dragInfo.current.setCursorClass('default');
        if (dragInfo.current?.cloneRef?.parentElement) {
            dragInfo.current.cloneRef.parentElement.removeChild(dragInfo.current.cloneRef);
        }
    };

    const removeDragCloneNode: () => void = (): void => {
        if (dragInfo.current) { dragInfo.current.cloneRef = null; }
    };

    const updateDropCellAndTimestamp: (args: SchedulerDragEvent) => { cell: HTMLElement | null; finalDropTimestamp: number | null; } =
        (args: SchedulerDragEvent): { cell: HTMLElement | null; finalDropTimestamp: number | null } => {
            let cell: HTMLElement | null = null;
            let finalDropTimestamp: number | null = null;
            if (isTimelineYearView) {
                cell = getYearCell(args.event, args.target);
                return { cell, finalDropTimestamp: cell ? Number(cell.getAttribute('data-date')) : null };
            }
            if (dragInfo.current?.isAllDaySource) {
                cell = dragInfo.current?.getCellUnderClone(dragInfo.current?.cloneRef) ||
                    dragInfo.current?.getCellUnderPointer(args.event);
            } else {
                cell = dragInfo.current?.getCellUnderPointer(args.event);
            }
            if (!cell) {
                const resolvedTarget: HTMLElement | null = getResolvedTarget(args.event);
                cell = dragInfo.current?.getCurrentTargetCell(resolvedTarget);
            }

            if (cell) {
                const dropDate: string | null = cell.getAttribute('data-date');
                finalDropTimestamp = dropDate ? Number(dropDate) : dragInfo.current?.getCurrentTargetDate(args.target, cell);
            }

            return { cell, finalDropTimestamp };
        };

    const computeNewTimes: (original: EventModel , finalDropTimestamp: number) => {
        originalStart: Date; originalEnd: Date; durationMs: number; newStartTime: Date; newEndTime: Date;
    } = (original: EventModel, finalDropTimestamp: number): {
        originalStart: Date; originalEnd: Date; durationMs: number; newStartTime: Date; newEndTime: Date } => {
        const originalStart: Date = new Date(original.startTime);
        const originalEnd: Date = new Date(original.endTime);
        const durationMs: number = Math.max(0, originalEnd.getTime() - originalStart.getTime());
        let newStartTime: Date = new Date(finalDropTimestamp);
        if (dragInfo.current?.isSpannedCell) {
            newStartTime = DateService.normalizeDate(newStartTime);
            DateService.setHours(newStartTime, originalStart);
        } else if (dragInfo.current?.isTimelineView && dragInfo.current?.isAllDaySource) {
            newStartTime = DateService.normalizeDate(newStartTime);
        } else if (dragInfo.current?.isAllDaySource) {
            DateService.setHours(newStartTime, originalStart);
        } else if (dragInfo.current?.isMonthView) {
            newStartTime = DateService.normalizeDate(newStartTime);
            DateService.setHours(newStartTime, originalStart);
        } else {
            finalDropTimestamp = (finalDropTimestamp - durationRef.current);
            newStartTime = new Date(finalDropTimestamp);
        }
        const newEndTime: Date = new Date(newStartTime.getTime() + durationMs);
        if (dragInfo.current?.isAllDaySource) {
            DateService.setHours(newEndTime, originalEnd);
        }
        return { originalStart, originalEnd, durationMs, newStartTime, newEndTime };
    };

    const getTargetResourceFields: (original: EventModel) => ReturnType<typeof setResourceValues> =
        (original: EventModel): ReturnType<typeof setResourceValues> => {
            if (getLock().resourceMovable && !isNullOrUndefined(targetGroupIndex.current)) {
                return metadata?.groupEdit
                    ? buildGroupEditResourceFields(original, sourceGroupIndex.current, targetGroupIndex.current, setResourceValues)
                    : setResourceValues(targetGroupIndex.current);
            }
            return {};
        };

    const getUpdateEvent: (original: EventModel, newStartTime: Date, newEndTime: Date, args: SchedulerDragEvent,
        resourceFields: ReturnType<typeof setResourceValues>) => void =
        (original: EventModel, newStartTime: Date, newEndTime: Date, args: SchedulerDragEvent,
         resourceFields: ReturnType<typeof setResourceValues>) => {
            if (!dragInfo.current) { return; }
            const updatedEvent: EventModel =
                updateDatasource(original, newStartTime, newEndTime, eventSettings.fields, eventsData, timezone, resourceFields);
            const stopArgs: SchedulerDragEvent = { ...args, cancel: false, data: updatedEvent };
            onDragStop?.(stopArgs);
            if (!stopArgs.cancel && schedulerRef?.current?.saveEvent) {
                schedulerRef.current.saveEvent(updatedEvent, original.recurrenceID ? 'EditOccurrence' : 'Edit');
            }
            endDragCleanup();
        };

    const isAllowDrop: (cell: HTMLElement | null) => boolean = useCallback((cell: HTMLElement | null): boolean => {
        if (!excludedArea.current) { return true; }
        const excludeSelectors: string[] = excludedArea.current.split(',');
        for (const selector of excludeSelectors) {
            if (cell?.classList.contains(selector.trim())) { return false; }
        }
        return true;
    }, []);

    const handleDragStop: (args: SchedulerDragEvent) => void = (args: SchedulerDragEvent) => {
        if (!dragInfo.current) { return; }
        resetElementDragState();
        if (args.element) {
            const tableWrap: HTMLElement | null = args.element.closest(`.${CSS_CLASSES.TABLE_WRAP}`);
            if (tableWrap) {
                dragInfo.current.cloneRef = tableWrap.querySelector(`.${CSS_CLASSES.APPOINTMENT}.${CSS_CLASSES.EVENT_CLONE}`);
            }
        }
        const { cell, finalDropTimestamp } = updateDropCellAndTimestamp(args);
        removeDragCloneNode();
        if (eventDrag.externalDragAndDrop) {
            dispatchCloneHide();
        } else {
            cloneEventState?.hide();
        }
        const original: EventModel = Array.isArray(data) ? data[0] : data;

        const revertAndAlert: (titleKey?: string, messageKey?: string) => void = (titleKey?: string, messageKey?: string): void => {
            const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
            if (eventInfo) {
                eventInfo.startTime = eventData.startTime;
                eventInfo.endTime = eventData.endTime;
                eventInfo.isAllDay = eventData.isAllDay;
            }
            endDragCleanup();
            args.cancel = true;
            if (titleKey !== null && messageKey !== null) {
                confirmationDialog?.show({
                    title: getString(titleKey),
                    message: getString(messageKey),
                    confirmText: getString('ok'),
                    showCancel: false,
                    onConfirm: () => confirmationDialog.hide()
                });
            }
            const stopArgs: SchedulerDragEvent = { ...args, data: makeExternalRecord(original, eventSettings.fields) };
            onDragStop?.(stopArgs);
            dragInfo.current = null;
        };

        if (!cell) {
            revertAndAlert(null, null);
            return;
        }

        if (isAllowDrop(cell)) {
            let newStartTime: Date;
            let newEndTime: Date;
            const yearMove: { startTime: Date; endTime: Date } | null = isTimelineYearView ? getYearMove(cell) : null;
            if (yearMove) {
                newStartTime = yearMove.startTime;
                newEndTime = yearMove.endTime;
            } else if (dragStateValuesRef.current.finalDragStartTime && dragStateValuesRef.current.finalDragEndTime) {
                newStartTime = dragStateValuesRef.current.finalDragStartTime;
                newEndTime = dragStateValuesRef.current.finalDragEndTime;
            } else if (cell && finalDropTimestamp) {
                const { newStartTime: start, newEndTime: end } = computeNewTimes(original, finalDropTimestamp);
                newStartTime = start;
                newEndTime = end;
            }
            if (newStartTime && newEndTime) {
                const originalMove: MoveValues = getOriginalMove();
                const lockedMove: Partial<MoveValues> = applyMovementLock(getLock(), originalMove, {
                    startTime: newStartTime, endTime: newEndTime, groupIndex: targetGroupIndex.current
                });
                newStartTime = lockedMove.startTime;
                newEndTime = lockedMove.endTime;
                const droppedOnMonthAsAllDay: boolean = (isAllDayEvent.current ||
                    (dragInfo.current.isTimelineView && dragInfo.current?.isAllDaySource)) && dragInfo.current.isMonthView;
                // A drop that changes nothing is not saved (SCHED-EVT-005).
                // A cross-instance external drop is always a real move.
                if (!eventDrag.externalDragAndDrop && isMoveUnchanged(originalMove, {
                    startTime: newStartTime, endTime: newEndTime, isAllDay: droppedOnMonthAsAllDay || !!data.isAllDay,
                    groupIndex: lockedMove.groupIndex
                })) {
                    revertAndAlert(null, null);
                    return;
                }
                const targetResourceFields: ReturnType<typeof setResourceValues> = getTargetResourceFields(original);
                const updatedEvent: EventModel = {
                    ...original, ...targetResourceFields, startTime: newStartTime, endTime: newEndTime
                };

                if (!DateService.isEventWithinDateRange(newStartTime, newEndTime, dateRange)) {
                    revertAndAlert(null, null);
                    return;
                }

                if (!eventOverlap && EventService.checkEventOverlap(
                    updatedEvent, eventsData, groupedResourceFields
                )) {
                    revertAndAlert('eventOverlap', 'overlapAlert');
                    return;
                }

                if (EventService.isBlockRange(updatedEvent, eventsData, groupedResourceFields)) {
                    revertAndAlert('alert', 'blockAlert');
                    return;
                }
                if ((isAllDayEvent.current || (dragInfo.current.isTimelineView && dragInfo.current?.isAllDaySource)) &&
                    dragInfo.current.isMonthView) {
                    data.isAllDay = true;
                }
                if (original.recurrenceID && original.recurrenceRule) {
                    original.startTime = eventData.startTime;
                    original.endTime = eventData.endTime;
                    const recurrenceValidation: AlertDialog = enableRecurrenceValidation ?
                        editOccurrenceValidation(original, newStartTime, newEndTime, eventsProcessed, eventsData) :
                        { isValid: true, shouldAlert: false };
                    if (!recurrenceValidation.isValid) {
                        const messageKey: string = recurrenceValidation.messageKey || AlertType.SameDayAlert;
                        revertAndAlert('alert', messageKey);
                        return;
                    } else {
                        original.recurrenceException = original.recurrenceException ?? getRecurrenceStringFromDate(eventData.startTime);
                    }
                }
                getUpdateEvent(original, newStartTime, newEndTime, args, targetResourceFields);
                return;
            }
        } else {
            const eventInfo: EventModel = EventService.getEventByGuid(eventsData, data.guid);
            eventInfo.startTime = original.startTime;
            eventInfo.endTime = original.endTime;
        }
        endDragCleanup();
        const stopArgs: SchedulerDragEvent = { ...args, cancel: true, data: makeExternalRecord(data, eventSettings.fields) };
        onDragStop?.(stopArgs);
        dragInfo.current = null;
    };

    useDraggable(dragTargetRef, {
        clone: true,
        cursorAt: eventDrag?.externalDragAndDrop ? { left: -20, top: -20 } : { left: -5, top: -5 },
        dragArea: eventDrag?.eventDragArea
            ?? `.${CSS_CLASSES.CONTENT_WRAP}, .${CSS_CLASSES.CONTENT_TABLE}, .${CSS_CLASSES.MAIN_SCROLL_CONTAINER}, .${CSS_CLASSES.TIMELINE_CONTAINER}`,
        abort: [
            `.${CSS_CLASSES.EVENT_RESIZE_CLASS}`,
            `.${CSS_CLASSES.LEFT_RESIZE_HANDLER}`,
            `.${CSS_CLASSES.RIGHT_RESIZE_HANDLER}`,
            `.${CSS_CLASSES.TOP_RESIZE_HANDLER}`,
            `.${CSS_CLASSES.BOTTOM_RESIZE_HANDLER}`,
            `.${CSS_CLASSES.BLOCK_APPOINTMENT}`,
            `.${CSS_CLASSES.INLINE_SUBJECT}`,
            `.${CSS_CLASSES.INLINE_EDIT}`
        ].join(', '),
        distance: 5,
        helper: (args: HelperEvent) => createHelperClone(args),
        onDragStart: (args: SchedulerDragEvent) => handleDragStart(args),
        onDrag: (args: SchedulerDragEvent) => handleDrag(args),
        onDragStop: (args: SchedulerDragEvent) => handleDragStop(args),
        enableTailMode: eventDrag?.externalDragAndDrop
    });

    const composedProps: React.HTMLAttributes<HTMLDivElement> = {
        ...(containerProps || {}),
        onClick: (e: React.MouseEvent<HTMLDivElement> | Event) => {
            dragInfo.current?.suppressEvent(e as Event);
            if (dragInfo.current?.isActionPerformed) {
                return;
            }
            (containerProps)?.onClick?.(e as React.MouseEvent<HTMLDivElement>);
        }
    } as React.HTMLAttributes<HTMLDivElement>;

    const viewNavigation: () => void = useCallback((): void => {
        if (!dragInfo.current) { return; }
        const container: HTMLElement | null = dragInfo.current.getContentWrap(elementRef.current || dragInfo.current.currentCell);
        if (!container) { return; }
        const rect: DOMRect = container.getBoundingClientRect();
        if (clientXRef.current == null) { return; }
        if (container.scrollLeft === 0 &&
            Math.round(clientXRef.current) <= Math.round(rect.left + dragInfo.current.cellWidth + window.pageXOffset)) {
            if (handlePreviousClick && dir !== 'rtl') {
                handlePreviousClick();
            } else {
                handleNextClick?.();
            }
        } else if (Math.round(container.scrollLeft + container.clientWidth) === container.scrollWidth &&
            Math.round(clientXRef.current) >= Math.round(rect.right - dragInfo.current.cellWidth + window.pageXOffset)) {
            if (handleNextClick && dir !== 'rtl') {
                handleNextClick();
            } else {
                handlePreviousClick?.();
            }
        }
    }, [dragInfo, dir, handlePreviousClick, handleNextClick]);

    const updateNavigatingPosition: () => void = useCallback((): void => {
        const navigation: SchedulerNavigateProps = eventDrag?.navigation;
        if (!navigation?.enable) { return; }
        navigation.timeDelay = navigation.timeDelay ?? 2000;
        if (navigationIntervalRef.current == null) {
            let currentDate: Date = new Date();
            navigationIntervalRef.current = window.setInterval(() => {
                if (currentDate) {
                    const now: Date = new Date();
                    const end: number = now.getSeconds();
                    let start: number = currentDate.getSeconds() + (navigation.timeDelay / MS_PER_SECOND);
                    start = (start >= MINUTES_PER_HOUR) ? start - MINUTES_PER_HOUR : start;
                    if (start === end) {
                        currentDate = new Date();
                        viewNavigation();
                    }
                }
            }, navigation.timeDelay);
        }
    }, [eventDrag, viewNavigation]);

    return { mergedRef, composedProps };
}
