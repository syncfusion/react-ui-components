import { useMemo, useCallback, useRef, CSSProperties } from 'react';
import { isNullOrUndefined, useProviderContext } from '@syncfusion/react-base';
import { ProcessedEventsData, CellData, ResourceDateEventsSource } from '../types/internal-interface';
import { ColumnEventCache } from '../classes/column-event-cache';
import { LazyResourceDateEvents } from '../classes/lazy-resource-date-events';
import { EventService } from '../services/EventService';
import { DateService } from '../services/DateService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { SpannedEventPlacement } from '../types/enums';
import { EventModel } from '../types/scheduler-types';
import { PositioningService } from '../services/PositioningService';
import { getCellDimensions } from '../utils/dimension-util';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { MAX_EVENTS_STACK_TIMESLOT } from '../utils/default-props';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import {
    getColumnSourceEvents, getLeafRangeEvents, getSharedResourceEventIndex, mapLeavesByGroupIndex
} from '../virtualization/vertical-resource-utils';

type ResourceEventsByDate = Map<number, Map<string, ProcessedEventsData[]>>;
const DISABLED_TIME_SCALE_EVENT_HEIGHT: number = 118; // px
const DISABLED_TIME_SCALE_GAP: number = 2; // px gap between stacked items in disabled mode

/**
 * Interface for a day's events wrapper
 *
 * @private
 */
export interface DayEventsWrapper {
    /**
     * Unique key for the wrapper
     */
    key: string;

    /**
     * Date timestamp for the wrapper
     */
    dateTimestamp: number;

    /**
     * Events for this day
     */
    events: ProcessedEventsData[];

    /**
     * Inline top position (in px) for the More indicator when timeScale is disabled
     */
    moreIndicatorTopPx?: number;

    /**
     * Group index for resource grouping
     */
    groupIndex?: number;
}

/**
 * Interface for the result of useTimeSlotEvent hook
 */
interface UseTimeSlotEventResult {
    /**
     * Array of day wrapper elements with events
     */
    dayWrappers: DayEventsWrapper[] | null;
}

/**
 * Custom hook to process and render events for the scheduler
 *
 * @returns {UseTimeSlotEventResult} - Processed events data with rendered content
 * @private
 */
export const useTimeSlotEvent: () => UseTimeSlotEventResult = (): UseTimeSlotEventResult => {

    const {
        eventSettings,
        timeFormat,
        timeScale,
        startHour,
        endHour,
        maxEventsStack = MAX_EVENTS_STACK_TIMESLOT,
        startHourTuple, endHourTuple,
        schedulerRef, resources
    } = useSchedulerPropsContext();

    const { renderDates } = useSchedulerRenderDatesContext();
    const { eventsData } = useSchedulerEventsContext();
    const { locale, dir } = useProviderContext();
    const { isGroupingEnabled, columnLevels, groupConfig, leafResources } = useResourceGroupingContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const columnLastLevelData: CellData[] = useMemo((): CellData[] => isGroupingEnabled && columnLevels.length > 0
        ? columnLevels[columnLevels.length - 1]
        : [], [isGroupingEnabled, columnLevels]);

    const effectiveRenderDates: Date[] = useMemo((): Date[] => columnLastLevelData.length > 0
        ? columnLastLevelData.map((cell: CellData) => cell.date as Date)
        : renderDates, [columnLastLevelData, renderDates]);
    const isGroupedTimeScaleDisabled: boolean = isGroupingEnabled && leafResources.length > 0 && !timeScale?.enable;

    const { cellHeight } = getCellDimensions(schedulerRef?.current?.element ?? null);

    // Time scale disabled and virtualized: a mounted leaf's events are prepared on demand from the shared resource index.
    const isDisabledScaleVirtualized: boolean = virtualizer.enabled && isGroupedTimeScaleDisabled;

    const eventsByResource: ResourceEventsByDate = useMemo((): ResourceEventsByDate => {
        const result: ResourceEventsByDate = new Map();
        if (isDisabledScaleVirtualized || !isGroupedTimeScaleDisabled || !renderDates?.length || !eventsData?.length ||
            !resources?.length) {
            return result;
        }
        const rangeFilteredEvents: EventModel[] = EventService.filterEventsByDateRange(eventsData, renderDates);
        if (!rangeFilteredEvents.length) {
            return result;
        }

        leafResources.forEach((resourceLeaf: ResourceLevel): void => {
            if (typeof resourceLeaf.groupIndex !== 'number') {
                return;
            }
            const resourceEvents: EventModel[] = rangeFilteredEvents.filter(
                (event: EventModel): boolean => EventService.matchesResource(event, resourceLeaf, resources)
            );
            const processed: ProcessedEventsData[] = EventService.processDayEvents(
                renderDates,
                resourceEvents,
                resources,
                groupConfig,
                resourceLeaf.groupIndex
            );
            result.set(
                resourceLeaf.groupIndex,
                EventService.getEventsMap(renderDates, processed)
            );
        });
        return result;
    }, [isDisabledScaleVirtualized, isGroupedTimeScaleDisabled, leafResources, renderDates, eventsData, resources, groupConfig]);

    const lazyEventsByResource: ResourceDateEventsSource | undefined = useMemo(() => {
        if (!isDisabledScaleVirtualized) { return undefined; }
        const index: Map<string, EventModel[]> = getSharedResourceEventIndex(eventsData, resources);
        const leafByGroupIndex: Map<number, ResourceLevel> = mapLeavesByGroupIndex(leafResources);
        return new LazyResourceDateEvents<Map<string, ProcessedEventsData[]> | undefined>((groupIndex: number) => {
            const leaf: ResourceLevel | undefined = leafByGroupIndex.get(groupIndex);
            if (!leaf || !renderDates?.length || !eventsData?.length || !resources?.length) { return undefined; }
            const resourceEvents: EventModel[] = getLeafRangeEvents(index, eventsData, leaf.groupOrder, resources, renderDates);
            return EventService.getEventsMap(
                renderDates,
                EventService.processDayEvents(renderDates, resourceEvents, resources, groupConfig, groupIndex)
            );
        });
    }, [isDisabledScaleVirtualized, leafResources, renderDates, eventsData, resources, groupConfig]);

    const occursWithinSchedulerHours: (start: Date, end: Date) => boolean = useCallback(
        (start: Date, end: Date): boolean => {
            if (startHourTuple && endHourTuple) {
                const startTime: Date = DateService.normalizeDate(start);
                const endTime: Date = DateService.normalizeDate(DateService.isMidnight(end) ? DateService.addDays(end, -1) : end);
                startTime?.setHours(startHourTuple[0], startHourTuple[1], 0, 0);
                endTime?.setHours(endHourTuple[0], endHourTuple[1], 0, 0);
                return end > startTime && start < endTime;
            }
            return true;
        }, [startHourTuple, endHourTuple]);

    const prepareSegmentForDisabledTimeScale: (
        seg: ProcessedEventsData,
        groupOrder?: (string | number)[]
    ) => ProcessedEventsData = useCallback((
        seg: ProcessedEventsData,
        groupOrder?: (string | number)[]
    ): ProcessedEventsData => {
        const positionIndex: number = seg.positionIndex ?? 0;
        const width: string = PositioningService.calculatePositionStyles(seg, renderDates, groupConfig?.byDate).width as string;
        const eventStyle: CSSProperties = {
            height: `${DISABLED_TIME_SCALE_EVENT_HEIGHT}px`,
            top: `${positionIndex * (DISABLED_TIME_SCALE_EVENT_HEIGHT + DISABLED_TIME_SCALE_GAP)}px`,
            width: width || '96%'
        };
        if (resources && !seg.event.isBlock) {
            const resourceColor: string =
                EventService.getResourceColor(seg.event, resources, eventSettings?.resourceColorField, groupOrder);
            if (resourceColor) {
                eventStyle.backgroundColor = resourceColor;
            }
        }
        if (dir === 'rtl') {
            eventStyle.right = '0%';
        } else {
            eventStyle.left = '0%';
        }
        return {
            ...seg,
            timeDisplay: DateService.formatTimeDisplay(seg.event, locale, timeFormat),
            eventKey: !isNullOrUndefined(seg.groupIndex)
                ? `${seg.eventKey}-${seg.groupIndex}`
                : seg.eventKey,
            eventStyle
        };
    }, [eventSettings?.resourceColorField, dir, locale, timeFormat, resources, renderDates, groupConfig?.byDate]);

    /**
     * Process events for time slot rendering
     */
    const processTimeSlotEvents: (date: Date, eventsData: EventModel[], groupOrder?: (string | number)[]) => ProcessedEventsData[] =
    useCallback((date: Date, eventsData: EventModel[], groupOrder?: (string | number)[]): ProcessedEventsData[] => {
        if (timeScale?.enable) {
            const spannedEventPlacement: SpannedEventPlacement = eventSettings.spannedEventPlacement || 'AllDayRow';
            const eventsToRender: ProcessedEventsData[] = [];
            let multiDayEvents: EventModel[] = eventsData.filter((event: EventModel) =>
                !event.isAllDay && !event.isBlock && EventService.isMultiDayEvent(event));

            if (spannedEventPlacement === 'AllDayRow') {
                multiDayEvents = multiDayEvents.filter((event: EventModel) =>
                    DateService.isLessthan24Hours(event.startTime, event.endTime)
                );
            }

            multiDayEvents.forEach((event: EventModel) => {
                const eventSegments: ProcessedEventsData[] = EventService.splitEventByDay(event, [date]);
                eventsToRender.push(
                    ...eventSegments.filter((seg: ProcessedEventsData) => occursWithinSchedulerHours(seg.startDate, seg.endDate))
                );
            });

            const singleDayEvents: EventModel[] = eventsData.filter((event: EventModel) =>
                !event.isAllDay && !event.isBlock && !EventService.isMultiDayEvent(event) &&
                DateService.isSameDay(new Date(event.startTime), date) &&
                occursWithinSchedulerHours(event.startTime, event.endTime)
            );

            // Convert EventModel[] to ProcessedEventsData[]
            const processedEvents: ProcessedEventsData[] = singleDayEvents.map((event: EventModel) => ({
                event: event,
                startDate: event.startTime,
                endDate: event.endTime
            }));
            eventsToRender.push(...processedEvents);

            const eventGroups: ProcessedEventsData[][] = EventService.calculateOverlappingEvents(eventsToRender);

            const blockEvents: EventModel[] = eventsData.filter((event: EventModel) => event.isBlock);

            const processedData: ProcessedEventsData[] = [];

            const prepareEventForRender: (segment: ProcessedEventsData, props?: Partial<ProcessedEventsData>) => void
                = (segment: ProcessedEventsData, props: Partial<ProcessedEventsData> = {}): void => {
                    const { event } = segment;
                    if (!event.startTime || !event.endTime) {
                        return;
                    }
                    const eventPosition: CSSProperties = PositioningService.calculateEventPosition(
                        segment,
                        timeScale,
                        startHour,
                        endHour,
                        cellHeight
                    );
                    const eventKey: string = `${date.toISOString()}-${event.id}`;
                    const timeDisplay: string = DateService.formatTimeDisplay(event, locale, timeFormat);
                    const eventClasses: string[] = EventService.getEventClassNames(event);
                    const eventStyle: CSSProperties = {
                        width: eventPosition.width || '96%',
                        height: `${eventPosition.height}`,
                        top: (eventPosition.top || '0px')
                    };
                    if (!event.isBlock) {
                        const resourceColor: string = EventService.getResourceColor(event, resources, eventSettings?.resourceColorField,
                                                                                    groupOrder);
                        if (resourceColor) {
                            eventStyle.backgroundColor = resourceColor;
                        }
                    }
                    if (dir === 'rtl') {
                        eventStyle.right = eventPosition.left || '0%';
                    }
                    else {
                        eventStyle.left = eventPosition.left || '0%';
                    }
                    processedData.push({
                        event,
                        timeDisplay,
                        eventKey,
                        eventClasses,
                        eventStyle,
                        ...props
                    });
                };

            // Process normal events
            eventGroups.forEach((group: ProcessedEventsData[]) => {
                group.forEach((overlapEvent: ProcessedEventsData) => {
                    prepareEventForRender(overlapEvent, {
                        totalOverlapping: overlapEvent.totalOverlapping,
                        totalSegments: overlapEvent.totalSegments,
                        isFirstDay: overlapEvent.isFirstDay,
                        isLastDay: overlapEvent.isLastDay,
                        positionIndex: overlapEvent.positionIndex,
                        segmentIndex: overlapEvent.segmentIndex
                    });
                });
            });

            blockEvents.forEach((event: EventModel): void => {
                const blockSegment: ProcessedEventsData | undefined = EventService.splitEventByDay(event, [date])[0];
                if (blockSegment && (event.isAllDay || occursWithinSchedulerHours(blockSegment.startDate, blockSegment.endDate))) {
                    prepareEventForRender(blockSegment);
                }
            });

            return processedData;
        }

        const processingRenderDates: Date[] = groupConfig?.byDate ? renderDates : effectiveRenderDates;
        const processedEvents: ProcessedEventsData[] =
             EventService.processDayEvents(processingRenderDates, eventsData, resources, groupConfig);

        const events: ProcessedEventsData[] = [];
        processedEvents.forEach((seg: ProcessedEventsData) => {
            if (!DateService.isSameDay(seg.startDate, date)) { return; }
            events.push(prepareSegmentForDisabledTimeScale(seg, groupOrder));
        });

        return events;
    }, [eventSettings, timeScale, startHour, endHour, cellHeight, renderDates, effectiveRenderDates, groupConfig,
        dir, locale, timeFormat, resources, occursWithinSchedulerHours, prepareSegmentForDisabledTimeScale]);

    // Virtualized windows only: a window step re-runs the memo below for every mounted column. The index answers the
    // per-column resource filter without scanning all events, and the cache keeps the wrappers of columns that stay mounted.
    const useColumnCache: boolean = virtualizer.enabled && isGroupingEnabled;
    const resourceEventIndex: Map<string, EventModel[]> = useMemo(
        () => (useColumnCache ? getSharedResourceEventIndex(eventsData, resources) : new Map<string, EventModel[]>()),
        [useColumnCache, eventsData, resources]
    );
    const wrapperCacheRef: React.MutableRefObject<ColumnEventCache<DayEventsWrapper>> = useRef(new ColumnEventCache<DayEventsWrapper>());

    const dayWrappers: DayEventsWrapper[] | null = useMemo(() => {
        if (!effectiveRenderDates || effectiveRenderDates.length === 0 || !eventsData || eventsData.length === 0) {
            return null;
        }
        const wrapperCache: ColumnEventCache<DayEventsWrapper> = wrapperCacheRef.current;
        if (useColumnCache) {
            // Everything a wrapper is computed from except the window position; any change drops all entries.
            wrapperCache.sync([effectiveRenderDates, eventsData, columnLastLevelData, isGroupingEnabled, resources, timeScale,
                maxEventsStack, processTimeSlotEvents, isGroupedTimeScaleDisabled, eventsByResource, lazyEventsByResource,
                prepareSegmentForDisabledTimeScale]);
        }

        const columns: CellData[] = columnLastLevelData.length > 0
            ? columnLastLevelData
            : effectiveRenderDates.map((date: Date) => ({ date } as CellData));

        const mountedColumns: CellData[] = virtualizer.enabled
            ? columns.slice(virtualizer.startIndex, virtualizer.endIndex + 1)
            : columns;

        return mountedColumns.map((column: CellData) => {
            const date: Date = column.date as Date;
            const dateKey: string = DateService.generateDateKey(date);
            const cacheKey: string | undefined = useColumnCache && !isNullOrUndefined(column.groupIndex)
                ? `${column.groupIndex}-${dateKey}` : undefined;
            const cachedWrapper: DayEventsWrapper | undefined = cacheKey === undefined ? undefined : wrapperCache.get(cacheKey);
            if (cachedWrapper) { return cachedWrapper; }

            let timeSlotEvents: ProcessedEventsData[];
            if (isGroupedTimeScaleDisabled && !isNullOrUndefined(column.groupIndex)) {
                const cached: ProcessedEventsData[] | undefined =
                    (lazyEventsByResource ?? eventsByResource).get(column.groupIndex)?.get(dateKey);
                timeSlotEvents = (cached ?? [])
                    .map((seg: ProcessedEventsData): ProcessedEventsData => prepareSegmentForDisabledTimeScale(seg, column.groupOrder));
            } else {
                let columnEvents: EventModel[] = eventsData;
                if (isGroupingEnabled) {
                    columnEvents = useColumnCache
                        ? getColumnSourceEvents(resourceEventIndex, eventsData, column.groupOrder, resources)
                        : eventsData.filter((event: EventModel) => EventService.matchesResource(event, column, resources));
                }
                timeSlotEvents = processTimeSlotEvents(date, columnEvents, column.groupOrder);
            }

            // Calculate inline top position for More indicator when timeScale is disabled
            let moreIndicatorTopPx: number | undefined = undefined;
            if (!timeScale.enable) {
                moreIndicatorTopPx = maxEventsStack * (DISABLED_TIME_SCALE_EVENT_HEIGHT + DISABLED_TIME_SCALE_GAP); // 118px per spec
            }

            const compositeKey: string = isGroupingEnabled && !isNullOrUndefined(column.groupIndex)
                ? `${column.groupIndex}-${dateKey}`
                : dateKey;

            const wrapper: DayEventsWrapper = {
                key: compositeKey,
                dateTimestamp: date.getTime(),
                events: timeSlotEvents,
                moreIndicatorTopPx,
                groupIndex: column.groupIndex
            } as DayEventsWrapper;
            if (cacheKey !== undefined) { wrapperCache.set(cacheKey, wrapper); }
            return wrapper;
        });
    }, [
        effectiveRenderDates,
        eventsData,
        columnLastLevelData,
        isGroupingEnabled,
        resources,
        timeScale,
        maxEventsStack,
        processTimeSlotEvents,
        isGroupedTimeScaleDisabled,
        eventsByResource,
        prepareSegmentForDisabledTimeScale,
        useColumnCache,
        resourceEventIndex,
        virtualizer.enabled,
        virtualizer.startIndex,
        virtualizer.endIndex
    ]);

    return {
        dayWrappers
    };
};

export default useTimeSlotEvent;
