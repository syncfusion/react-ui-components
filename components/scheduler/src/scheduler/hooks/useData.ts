import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Query, DataManager, ReturnType } from '@syncfusion/react-data';
import { extend, isNullOrUndefined, useProviderContext } from '@syncfusion/react-base';
import { EventModel, SchedulerDataBindEvent, SchedulerDataChangeEvent, SchedulerDataRequestEvent, SchedulerResource } from '../types/scheduler-types';
import { DateService } from '../services/DateService';
import { EventService } from '../services/EventService';
import { Timezone } from '../services/Timezone';
import { ActiveViewProps } from '../types/internal-interface';
import { processEventData, updateParentRecurrenceEvent, getRecurrenceParent } from '../utils/event-base';
import { makeInternalRecord, makeExternalRecord } from '../utils/record-mapper';
import { CrudAction } from '../types/enums';
import { getRecurrenceStringFromDate } from '../../recurrence-editor';
import { ConfirmationDialogState } from './useConfirmationDialog';
import { useSchedulerLocalization } from '../common/locale';
import { deleteFollowingEvents, editFollowingEvents, filterEventsByRecurrenceIdWithParent, getFollowingParent, getFollowingParentEventsAndOccurrences } from '../utils/recurrence-util';
import { TimelineViewportCache } from '../virtualization/timeline-viewport-cache';

interface CrudArgs extends SchedulerDataChangeEvent {
    promise?: Promise<any>;
    editParams?: SaveChanges;
}

interface SaveChanges {
    addedRecords: Record<string, any>[];
    changedRecords: Record<string, any>[];
    deletedRecords: Record<string, any>[];
}

interface UseDataProps {
    activeViewProps: ActiveViewProps;
    renderDates: Date[];
    confirmationDialog?: {
        show: (config: Omit<ConfirmationDialogState, 'visible'>) => void;
        hide: () => void;
        setStateUpdater: (callback: (state: ConfirmationDialogState) => void) => void;
    };
}

/**
 * Reads an event field whose name is configured by the application (field mapping or resource field).
 *
 * @param {object} source Event or raw record to read from.
 * @param {string} field Configured field name.
 * @returns {unknown} The field value.
 */
const readField: (source: object, field: string) => unknown = (source: object, field: string): unknown =>
    Reflect.get(source, field);

/**
 * Resource values of an event (a single id or an array of ids) as strings.
 *
 * @param {EventModel} event Event whose resource values are read.
 * @param {string} resourceField Event field that holds the resource id.
 * @returns {string[]} The resource ids of the event.
 */
const getEventResourceIds: (event: EventModel, resourceField?: string) => string[] =
    (event: EventModel, resourceField?: string): string[] => {
        const value: unknown = resourceField ? readField(event, resourceField) : undefined;
        return (Array.isArray(value) ? value : [value])
            .filter((id: unknown): boolean => !isNullOrUndefined(id)).map((id: unknown): string => String(id));
    };

// Keyed by resource + id + occurrence start, so equal ids in different resources, and the occurrences of one series, do not overwrite each other.
const getMergeKey: (event: EventModel, resourceField?: string) => string = (event: EventModel, resourceField?: string): string =>
    [getEventResourceIds(event, resourceField).join(','), EventService.getEventIdentityKeys(event).eventID,
        event.recurrenceID ?? '', event.startTime?.getTime?.() ?? ''].join('|');

const mergeEvents: (current: EventModel[], incoming: EventModel[], resourceField?: string) => EventModel[] = (
    current: EventModel[], incoming: EventModel[], resourceField?: string
): EventModel[] => {
    if (incoming.length === 0) { return current; }
    const byKey: Map<string, EventModel> = new Map(current.map((event: EventModel) => [getMergeKey(event, resourceField), event]));
    incoming.forEach((event: EventModel) => {
        byKey.set(getMergeKey(event, resourceField), event);
    });
    return byKey.size === current.length && Array.from(byKey.values()).every((event: EventModel, index: number) =>
        event === current[index as number]
    ) ? current : Array.from(byKey.values());
};

/**
 * Splits one Agenda request into per-date entries, so any later page that covers the same dates reuses them whatever its bounds are.
 * A multi-day event and each occurrence of a series is in every date it overlaps. Series parents and exceptions are in every entry,
 * because the recurrence edit and delete logic needs the whole series.
 *
 * @param {ViewportEvents} loaded Events returned by one request.
 * @param {Date[]} dates Dates that request covered.
 * @returns {Map<string, ViewportEvents>} Entry per date key.
 */
const groupEventsByDate: (loaded: ViewportEvents, dates: Date[]) => Map<string, ViewportEvents> = (
    loaded: ViewportEvents, dates: Date[]
): Map<string, ViewportEvents> => new Map(dates.map((date: Date): [string, ViewportEvents] => {
    const day: { min: Date; max: Date } = DateService.getDateRange(date, date);
    const overlapsDay: (event: EventModel) => boolean = (event: EventModel): boolean =>
        DateService.isEventOverlappingDateRange(event.startTime, event.endTime ?? event.startTime, day);
    return [DateService.generateDateKey(date), {
        processed: loaded.processed.filter((event: EventModel) =>
            overlapsDay(event) || !!event.recurrenceRule || !isNullOrUndefined(event.recurrenceID)),
        expanded: loaded.expanded.filter(overlapsDay)
    }];
}));

/** @private */
interface UseDataResult {

    /**
     * Scheduler component events data.
     */
    eventsData: EventModel[];

    /**
     * Processed events data before expansion.
     */
    eventsProcessed: EventModel[];

    /**
     * Whether the current event data request is still pending.
     */
    isDataLoading: boolean;

    /**
     * Loads and caches events for a virtualized timeline resource viewport.
     */
    requestEventsForViewport: (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
    ) => Promise<void>;

    /**
     * Loads and caches events for the dates of a lazy-loading Agenda page; resolves to whether all of them are loaded.
     */
    requestEventsForDates: (dates: Date[]) => Promise<boolean>;

    /**
     * Adds the newly created event into the Scheduler dataSource.
     */
    addEvent: (data: Record<string, any> | Record<string, any>[]) => void;

    /**
     * Deletes the events based on the provided ID or event collection in the argument list.
     */
    deleteEvent?: (id: string | number | Record<string, any> | Record<string, any>[], action?: CrudAction) => void;

    /**
     * Updates the changes made in the event object by passing it as an parameter into the dataSource.
     */
    saveEvent?: (data: Record<string, any> | Record<string, any>[], action?: CrudAction) => void;
}

/** @private */
interface ViewportEvents {
    processed: EventModel[];
    expanded: EventModel[];
}

/** @private */
interface ViewportRequest {
    range: { startDate: Date; endDate: Date };
    startIndex?: number;
    endIndex?: number;
    /** Dates the loaded events are processed against; defaults to the committed render dates. */
    dates?: Date[];
    resourceField?: string;
    requestedIds?: Array<string | number>;
    /** `tracked` is set by the request: whether it counts towards `isDataLoading` (set again by its caller when it settles). */
    state: { cancelled: boolean; tracked?: boolean };
}

/**
 * Keeps the raw events that belong to at least one of the requested resources.
 *
 * @param {Record<string, any>[]} events Raw events returned by the data source.
 * @param {string} resourceField Event field that holds the resource id.
 * @param {Array<string | number>} resourceIds Resource ids that were requested.
 * @returns {Record<string, any>[]} The events of the requested resources.
 */
const filterByResourceIds: (
    events: Record<string, any>[], resourceField: string, resourceIds: Array<string | number>
) => Record<string, any>[] = (
    events: Record<string, any>[], resourceField: string, resourceIds: Array<string | number>
): Record<string, any>[] => {
    const requested: Set<string> = new Set(resourceIds.map(String));
    return events.filter((event: Record<string, any>) => {
        const eventResourceValue: unknown = event[resourceField as string];
        const eventResourceIds: unknown[] = Array.isArray(eventResourceValue) ? eventResourceValue : [eventResourceValue];
        return eventResourceIds.some((id: unknown): boolean => !isNullOrUndefined(id) && requested.has(String(id)));
    });
};

/**
 * Resources touched by a CRUD change: where each event is now, where it was before, and every resource of its series.
 *
 * @param {Array<Record<string, any> | string | number>} records Added, changed and deleted records of the change.
 * @param {EventModel[]} known Events currently loaded.
 * @param {string} resourceField Event field that holds the resource id.
 * @param {string} idField Event field that holds the event id.
 * @param {string} recurrenceIdField Event field that holds the recurrence parent id.
 * @returns {string[] | undefined} The affected resource ids, or undefined when any record cannot be resolved.
 */
const collectAffectedResourceIds: (
    records: Array<Record<string, any> | string | number>, known: EventModel[], resourceField: string,
    idField: string, recurrenceIdField: string
) => string[] | undefined = (
    records: Array<Record<string, any> | string | number>, known: EventModel[], resourceField: string,
    idField: string, recurrenceIdField: string
): string[] | undefined => {
    const affected: Set<string> = new Set();
    let determinable: boolean = true;
    records.forEach((record: Record<string, any> | string | number) => {
        const isObject: boolean = typeof record === 'object' && record !== null;
        const fieldsOf: Record<string, any> = isObject ? record as Record<string, any> : {};
        const id: unknown = isObject ? readField(fieldsOf, idField) : record;
        const seriesId: unknown = readField(fieldsOf, recurrenceIdField);
        const members: EventModel[] = known.filter((event: EventModel) => String(event.id) === String(id) ||
            (!isNullOrUndefined(seriesId) &&
                (String(event.id) === String(seriesId) || String(event.recurrenceID) === String(seriesId))) ||
            (!isNullOrUndefined(id) && String(event.recurrenceID) === String(id)));
        const ids: string[] = [
            ...(isObject ? getEventResourceIds(record as EventModel, resourceField) : []),
            ...members.flatMap((event: EventModel) => getEventResourceIds(event, resourceField))
        ];
        if (ids.length === 0) { determinable = false; }
        ids.forEach((resourceId: string) => affected.add(resourceId));
    });
    return determinable && affected.size > 0 ? Array.from(affected) : undefined;
};

/**
 * Custom hook to manage data operations for the scheduler
 *
 * @param {UseDataProps} props Scheduler useData hook props.
 * @returns {UseDataResult} Object containing APIs for data operations
 * @private
 */
export const useData: (props: UseDataProps) => UseDataResult = (props: UseDataProps): UseDataResult => {
    const { activeViewProps, renderDates, confirmationDialog } = props;
    const { eventSettings, readOnly, onDataChangeStart, onDataChangeComplete, onError,
        onDataBind, onDataRequest, eventOverlap, timezone, dateRange } = activeViewProps;
    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const [eventsData, setEventsData] = useState<EventModel[]>();
    // Only events that overlap minDate/maxDate are stored in `eventsData` with original times preserved.
    const filterEventsByDateRange: (events: EventModel[]) => EventModel[] = (events: EventModel[]): EventModel[] =>
        events.filter((event: EventModel): boolean =>
            DateService.isEventOverlappingDateRange(event.startTime, event.endTime, dateRange));
    const [eventsProcessed, setEventsProcessed] = useState<EventModel[]>();
    const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
    const viewportCacheRef: React.MutableRefObject<TimelineViewportCache<ViewportEvents>> =
        useRef<TimelineViewportCache<ViewportEvents>>(new TimelineViewportCache<ViewportEvents>());
    const renderDatesRef: React.MutableRefObject<Date[]> = useRef(renderDates);
    renderDatesRef.current = renderDates;
    const firstDayOfWeekRef: React.MutableRefObject<number | undefined> = useRef(activeViewProps.firstDayOfWeek);
    firstDayOfWeekRef.current = activeViewProps.firstDayOfWeek;
    const viewTypeRef: React.MutableRefObject<string | undefined> = useRef(activeViewProps.viewType);
    viewTypeRef.current = activeViewProps.viewType;
    const eventOverlapRef: React.MutableRefObject<boolean | undefined> = useRef(eventOverlap);
    eventOverlapRef.current = eventOverlap;
    const { groupedResourceFields } = activeViewProps;
    const groupedResourceFieldsRef: React.MutableRefObject<string[] | undefined> = useRef(groupedResourceFields);
    groupedResourceFieldsRef.current = groupedResourceFields;
    const onDataBindRef: React.MutableRefObject<((event: SchedulerDataBindEvent) => void) | undefined> = useRef(onDataBind);
    onDataBindRef.current = onDataBind;
    const onDataRequestRef: React.MutableRefObject<((event: SchedulerDataRequestEvent) => void | Promise<void>) | undefined> =
        useRef(onDataRequest);
    onDataRequestRef.current = onDataRequest;
    // Eager mode: only the newest request may write its result, so a slow earlier range cannot overwrite a later one.
    const eagerRequestIdRef: React.MutableRefObject<number> = useRef(0);
    const inflightCountRef: React.MutableRefObject<number> = useRef(0);
    const lazyDataGenerationRef: React.MutableRefObject<number> = useRef(0);
    const [lazyDataGeneration, setLazyDataGeneration] = useState<number>(0);
    const lazyPreviousDataKeyRef: React.MutableRefObject<DataManager | null> = useRef<DataManager | null>(null);
    const lazyPreviousQueryRef: React.MutableRefObject<Query | null> = useRef<Query | null>(null);
    const lazyPreviousCacheKeyRef: React.MutableRefObject<string> = useRef<string>('');
    /** Eager request dedupe (SCHED-NAV-012): the last requested range key, the data manager and the query it used. */
    const lastRequestKeyRef: React.MutableRefObject<string | null> = useRef<string | null>(null);
    const lastRequestDataManagerRef: React.MutableRefObject<DataManager | null> = useRef<DataManager | null>(null);
    const lastRequestQueryRef: React.MutableRefObject<Query | null> = useRef<Query | null>(null);
    // Timeline views, and grouped Day, Week, WorkWeek and Month (not compact), request their events per visible resource block.
    const hasResourceLazyViewport: boolean = !!activeViewProps.enableLazyLoading &&
        (!!activeViewProps.isTimelineView || (!activeViewProps.group?.enableCompactView &&
            ['Day', 'Week', 'WorkWeek', 'Month'].includes(activeViewProps.viewType as string))) &&
        !!activeViewProps.resources?.length && !!activeViewProps.group?.resources?.length;
    // The Agenda view requests its events per date (the date page the user scrolls to), not per resource block.
    const hasAgendaLazyDates: boolean = !!activeViewProps.enableLazyLoading && activeViewProps.viewType === 'Agenda';
    const hasLazyViewport: boolean = hasAgendaLazyDates || hasResourceLazyViewport;

    const bumpLazyDataGeneration: () => void = useCallback((): void => {
        lazyDataGenerationRef.current += 1;
        setLazyDataGeneration(lazyDataGenerationRef.current);
    }, []);

    const dataManager: DataManager = useMemo(() => {
        if (eventSettings?.dataSource instanceof DataManager) {
            return eventSettings.dataSource;
        }
        else if (Array.isArray(eventSettings?.dataSource)) {
            return new DataManager(eventSettings.dataSource);
        }
        return new DataManager([]);
    }, [eventSettings?.dataSource]);

    const query: Query = useMemo(() => {
        if (eventSettings?.query instanceof Query) {
            return eventSettings?.query;
        } else {
            return new Query();
        }
    }, [eventSettings?.query]);

    /**
     * The function is used to generate updated Query.
     *
     * @param {Date} startDate Accepts the start date
     * @param {Date} endDate Accepts the end date
     * @returns {Query} returns the Query
     */
    const generateQuery: (startDate?: Date, endDate?: Date) => Query = useCallback((startDate?: Date, endDate?: Date): Query => {
        const newQuery: Query = query.clone();
        if (startDate && endDate) {
            newQuery.addParams('StartDate', startDate.toISOString());
            newQuery.addParams('EndDate', endDate.toISOString());
        }
        return newQuery;
    }, [query]);

    // A request leaves the page when the app answers it (`onDataRequest`) or the DataManager has a url and is not offline;
    // an array or a local DataManager answers in memory.
    const isRemoteRequest: () => boolean = (): boolean => {
        if (!(eventSettings?.dataSource instanceof DataManager) && onDataRequestRef.current) { return true; }
        return !!dataManager.dataSource?.url && !dataManager.dataSource?.offline;
    };

    const getData: (query: Query) => Object[] | Promise<Response> = useCallback((query: Query): Object[] | Promise<Response> => {
        return dataManager.executeQuery(query);
    }, [dataManager]);

    const getTable: () => string = useCallback((): string =>  {
        if (eventSettings?.query) {
            const query: Query = eventSettings.query.clone();
            return query.fromTable;
        }
        return null;
    }, [eventSettings?.query]);

    /**
     * Helper method to convert all EventModel objects in editParams to external records.
     * This converts events in addedRecords, changedRecords, and deletedRecords arrays
     * using the makeExternalRecord utility function.
     * String or number IDs in deletedRecords are preserved as-is.
     *
     * @param {SaveChanges} editParams The edit parameters containing events to convert
     * @returns {void} This function modifies the editParams object in place
     */
    const convertEditParamsRecords: (editParams: SaveChanges) => void =
    (editParams: SaveChanges): void => {
        const toExternal: (records: any[]) => any[] = (records: any[]): any[] => records.map((record: any) =>
            typeof record === 'object' && record !== null
                ? makeExternalRecord(record as EventModel, eventSettings.fields)
                : record
        );
        if (editParams.addedRecords && editParams.addedRecords.length > 0) {
            editParams.addedRecords = toExternal(editParams.addedRecords);
        }
        if (editParams.changedRecords && editParams.changedRecords.length > 0) {
            editParams.changedRecords = toExternal(editParams.changedRecords);
        }
        if (editParams.deletedRecords && editParams.deletedRecords.length > 0) {
            editParams.deletedRecords = toExternal(editParams.deletedRecords);
        }
    };

    const dataManagerSuccess: (e: ReturnType) => void = (e: ReturnType): void => {
        const event: SchedulerDataBindEvent = {
            result: e.result,
            count: e.count
        };
        if (onDataBind) {
            onDataBind(event);
        }
        const { processed, expanded } = processEventData(
            event.result, eventSettings.fields, renderDates, timezone, activeViewProps.firstDayOfWeek, eventOverlap,
            groupedResourceFields
        );
        setEventsProcessed(processed);
        setEventsData(filterEventsByDateRange(expanded));
        setIsDataLoading(false);
    };

    const dataManagerFailure: (error: Error) => void = (error: Error): void => {
        setIsDataLoading(false);
        if (onError) {
            onError(error);
        }
    };

    // Timeline year requests the whole window, so its end is the day after the last rendered date (exclusive), as the
    // Timeline year spec defines; every other view keeps requesting up to its last rendered date.
    const getRequestEndDate: (dates?: Date[]) => Date = (dates: Date[] = renderDates): Date => {
        const lastDate: Date = dates[dates.length - 1];
        return viewTypeRef.current === 'TimelineYear' ? DateService.addDays(lastDate, 1) : lastDate;
    };

    const getRequestRange: (dates?: Date[]) => { startDate: Date; endDate: Date } | undefined =
    (dates: Date[] = renderDates): { startDate: Date; endDate: Date } | undefined => {
        if (!dates || dates.length === 0) { return undefined; }
        let startDate: Date = dates[0];
        let endDate: Date = getRequestEndDate(dates);
        if (activeViewProps.timezone) {
            startDate = Timezone.remove(startDate, activeViewProps.timezone);
            endDate = Timezone.remove(endDate, activeViewProps.timezone);
        }
        return { startDate, endDate };
    };

    const getResourceField: () => string | undefined = (): string | undefined => {
        const groupResources: string[] | undefined = activeViewProps.group?.resources;
        const resourceName: string | undefined = groupResources?.[groupResources.length - 1];
        return (activeViewProps.resources?.find((resource: SchedulerResource) => resource.name === resourceName)
            ?? activeViewProps.resources?.[0])?.field;
    };

    // Resource-wise cache: one entry per (date range, view type, timezone, resource, resource version). Invalidating a resource
    // bumps its version, so its entries are unreachable while every other resource keeps its cache.
    const resourceVersionRef: React.MutableRefObject<Map<string, number>> = useRef(new Map<string, number>());
    const resourceIndexRef: React.MutableRefObject<Map<string, number>> = useRef(new Map<string, number>());
    const eventsProcessedRef: React.MutableRefObject<EventModel[] | undefined> = useRef(eventsProcessed);
    eventsProcessedRef.current = eventsProcessed;

    // Queries the data source (or `onDataRequest`) for one viewport request. `processed` keeps the series parents and exceptions
    // (what the recurrence edit and delete logic reads), `expanded` has the occurrences that are rendered.
    const requestViewportEvents: (request: ViewportRequest) => Promise<ViewportEvents> = async (
        request: ViewportRequest
    ): Promise<ViewportEvents> => {
        const { range, startIndex, endIndex, dates, resourceField, requestedIds, state } = request;
        state.tracked = viewTypeRef.current !== 'Agenda' || isRemoteRequest();
        if (state.tracked) {
            inflightCountRef.current += 1;
            setIsDataLoading(true);
        }
        const dmQuery: Query = generateQuery(range.startDate, range.endDate);
        if (startIndex !== undefined && endIndex !== undefined) {
            dmQuery.addParams('ResourceStartIndex', String(startIndex));
            dmQuery.addParams('ResourceEndIndex', String(endIndex));
        }
        if (requestedIds) {
            dmQuery.addParams('ResourceId', requestedIds.join(','));
        }
        const dataRequestEvent: SchedulerDataRequestEvent = {
            startDate: range.startDate,
            endDate: range.endDate,
            resourceStartIndex: startIndex,
            resourceEndIndex: endIndex,
            cancel: false
        };
        let dmResult: any;
        if (!(eventSettings?.dataSource instanceof DataManager) && onDataRequestRef.current) {
            await onDataRequestRef.current(dataRequestEvent);
            state.cancelled = !!dataRequestEvent.cancel;
            if (state.cancelled) { return { processed: [], expanded: [] }; }
            dmResult = Promise.resolve(dataRequestEvent as Record<string, any>);
        } else {
            dmResult = getData(dmQuery);
        }
        const response: ReturnType = await dmResult;
        const responseEvents: Record<string, any>[] = response.result ?? [];
        const rawEvents: Record<string, any>[] = requestedIds
            ? filterByResourceIds(responseEvents, resourceField as string, requestedIds) : responseEvents;
        if (onDataBindRef.current) {
            onDataBindRef.current({ result: rawEvents, count: rawEvents.length });
        }
        const lazyRenderDates: Date[] = dates ?? renderDatesRef.current ?? [range.startDate, range.endDate];
        return processEventData(
            rawEvents, eventSettings.fields, lazyRenderDates, timezone, firstDayOfWeekRef.current, eventOverlapRef.current,
            groupedResourceFieldsRef.current
        );
    };

    // Merges loaded events into state; with `replaced`, the old events of those resources are dropped first.
    const applyViewportEvents: (
        loaded: ViewportEvents, resourceField?: string, replaced?: Set<string>, replacedEventIds?: Set<string>
    ) => void = (
        loaded: ViewportEvents, resourceField?: string, replaced: Set<string> = new Set(), replacedEventIds: Set<string> = new Set()
    ): void => {
        const dropReplaced: (current: EventModel[]) => EventModel[] = (current: EventModel[]): EventModel[] =>
            replaced.size === 0 && replacedEventIds.size === 0
                ? current : current.filter((event: EventModel) =>
                    !getEventResourceIds(event, resourceField).some((id: string) => replaced.has(id)) &&
                !replacedEventIds.has(String(event.id)) && !replacedEventIds.has(String(event.recurrenceID)));
        if (loaded.processed.length === 0 && loaded.expanded.length === 0 && replaced.size === 0 && replacedEventIds.size === 0) { return; }
        setEventsProcessed((current: EventModel[] = []) => mergeEvents(dropReplaced(current), loaded.processed, resourceField));
        setEventsData((current: EventModel[] = []) =>
            mergeEvents(dropReplaced(current), filterEventsByDateRange(loaded.expanded), resourceField));
    };

    const loadViewportEvents: (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>, replace?: boolean
    ) => Promise<void> = async (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>, replace?: boolean
    ): Promise<void> => {
        const range: { startDate: Date; endDate: Date } | undefined = getRequestRange();
        if (!range || resourceStartIndex < 0 || resourceEndIndex < resourceStartIndex) { return; }
        const resourceField: string | undefined = getResourceField();
        const normalizedResourceIds: Array<string | number> = resourceIds ?? [];
        const perResource: boolean = !!resourceField && normalizedResourceIds.length > 0;
        const units: string[] = perResource ? normalizedResourceIds.map(String) : [`rows:${resourceStartIndex}-${resourceEndIndex}`];
        // The date range is the last part of the scope, so moving to another week of the same view keeps every cached range.
        const scopeKey: string = `${activeViewProps.viewType}|${activeViewProps.timezone ?? ''}`;
        const rangeKey: string = `${scopeKey}|${range.startDate.toISOString()}|${range.endDate.toISOString()}`;
        const versions: Map<string, number> = resourceVersionRef.current;
        const unitKey: (unit: string, version?: number) => string = (unit: string, version: number = versions.get(unit) ?? 0): string =>
            `${rangeKey}|${unit}|${version}`;
        const cache: TimelineViewportCache<ViewportEvents> = viewportCacheRef.current;
        // Drop entries of another view or timezone, and of a resource version that has since been invalidated.
        cache.prune((key: string): boolean => {
            if (!key.startsWith(`${scopeKey}|`)) { return false; }
            const parts: string[] = key.slice(scopeKey.length + 1).split('|');
            return Number(parts[parts.length - 1]) === (versions.get(parts.slice(2, -1).join('|')) ?? 0);
        });
        const cachedEvents: ViewportEvents = { processed: [], expanded: [] };
        const inFlight: Array<Promise<ViewportEvents>> = [];
        const missing: string[] = [];
        units.forEach((unit: string) => {
            const hit: ViewportEvents | undefined = replace ? undefined : cache.get(unitKey(unit));
            const pending: Promise<ViewportEvents> | undefined = replace || hit ? undefined : cache.getPending(unitKey(unit));
            if (hit) {
                cachedEvents.processed.push(...hit.processed);
                cachedEvents.expanded.push(...hit.expanded);
            } else if (pending) { inFlight.push(pending); } else { missing.push(unit); }
        });
        if (cachedEvents.expanded.length > 0 || cachedEvents.processed.length > 0) { applyViewportEvents(cachedEvents, resourceField); }
        const settleInFlight: () => Promise<unknown> = (): Promise<unknown> =>
            Promise.all(inFlight.map((pending: Promise<ViewportEvents>) => pending.catch(() => undefined)));
        if (missing.length === 0) {
            await settleInFlight();
            return;
        }
        // Only the missing resources are requested; their positions give the index range of the request.
        const positionsMatchRows: boolean = perResource && units.length === resourceEndIndex - resourceStartIndex + 1;
        const unitPosition: Map<string, number> = new Map(units.map((unit: string, index: number) => [unit, index]));
        const positions: number[] = missing.map((unit: string) => unitPosition.get(unit) as number);
        const requestStartIndex: number = positionsMatchRows ? resourceStartIndex + Math.min(...positions) : resourceStartIndex;
        const requestEndIndex: number = positionsMatchRows ? resourceStartIndex + Math.max(...positions) : resourceEndIndex;
        if (perResource) {
            // Parent rows of a grouped hierarchy are in the index range but not in the ids, so the id position is then not the row index;
            // the id is still known as loaded and a CRUD refresh must request it again.
            missing.forEach((unit: string) => {
                if (positionsMatchRows || !resourceIndexRef.current.has(unit)) {
                    resourceIndexRef.current.set(unit, resourceStartIndex + (positionsMatchRows ? unitPosition.get(unit) as number : 0));
                }
            });
        }
        const startVersions: Map<string, number> = new Map(missing.map((unit: string) => [unit, versions.get(unit) ?? 0]));
        const missingUnits: Set<string> = new Set(missing);
        const requestedIds: Array<string | number> = normalizedResourceIds.filter((id: string | number) => missingUnits.has(String(id)));
        const requestGeneration: number = lazyDataGenerationRef.current;
        const state: { cancelled: boolean; tracked?: boolean } = { cancelled: false };
        const request: Promise<ViewportEvents> = requestViewportEvents({
            range, startIndex: requestStartIndex, endIndex: requestEndIndex, resourceField,
            requestedIds: perResource ? requestedIds : undefined, state
        });
        // The loaded events grouped by requested resource in one pass (an event of several resources is in each group).
        const groupByUnit: (events: EventModel[]) => Map<string, EventModel[]> = (events: EventModel[]): Map<string, EventModel[]> => {
            const groups: Map<string, EventModel[]> = new Map();
            events.forEach((event: EventModel) => getEventResourceIds(event, resourceField).forEach((id: string) => {
                if (!missingUnits.has(id)) { return; }
                const group: EventModel[] | undefined = groups.get(id);
                if (group) { group.push(event); } else { groups.set(id, [event]); }
            }));
            return groups;
        };
        type UnitGroups = { processed: Map<string, EventModel[]>; expanded: Map<string, EventModel[]> };
        let unitGroups: UnitGroups | undefined;
        const unitEvents: (loaded: ViewportEvents, unit: string) => ViewportEvents = (
            loaded: ViewportEvents, unit: string
        ): ViewportEvents => {
            if (!perResource) { return loaded; }
            unitGroups = unitGroups ?? { processed: groupByUnit(loaded.processed), expanded: groupByUnit(loaded.expanded) };
            return { processed: unitGroups.processed.get(unit) ?? [], expanded: unitGroups.expanded.get(unit) ?? [] };
        };
        const requestedUnits: Map<string, Promise<ViewportEvents>> = new Map(missing.map((unit: string) => {
            const unitRequest: Promise<ViewportEvents> = request.then((loaded: ViewportEvents) => unitEvents(loaded, unit));
            unitRequest.catch(() => undefined);
            cache.setPending(unitKey(unit, startVersions.get(unit)), unitRequest);
            return [unit, unitRequest];
        }));
        const clearPending: () => void = (): void => requestedUnits.forEach((unitRequest: Promise<ViewportEvents>, unit: string) =>
            cache.clearPending(unitKey(unit, startVersions.get(unit)), unitRequest));
        try {
            const loadedEvents: ViewportEvents = await request;
            if (requestGeneration !== lazyDataGenerationRef.current) { return; }
            if (state.cancelled) { return; }
            // A resource invalidated while this request was running keeps its newer data.
            const freshUnits: string[] = missing.filter((unit: string) => (versions.get(unit) ?? 0) === startVersions.get(unit));
            // Server response order, each event once even when it belongs to several of the loaded resources.
            const freshSet: Set<string> = new Set(freshUnits);
            const isFresh: (event: EventModel) => boolean = (event: EventModel): boolean =>
                getEventResourceIds(event, resourceField).some((id: string) => freshSet.has(id));
            const freshEvents: ViewportEvents = perResource ? {
                processed: loadedEvents.processed.filter(isFresh), expanded: loadedEvents.expanded.filter(isFresh)
            } : loadedEvents;
            freshUnits.forEach((unit: string) => cache.set(unitKey(unit, startVersions.get(unit)), unitEvents(loadedEvents, unit)));
            applyViewportEvents(freshEvents, resourceField, new Set(replace && perResource ? freshUnits : []));
        } catch (error) {
            if (requestGeneration !== lazyDataGenerationRef.current) { return; }
            dataManagerFailure(error as Error);
            throw error;
        } finally {
            clearPending();
            if (state.tracked) {
                inflightCountRef.current = Math.max(0, inflightCountRef.current - 1);
                setIsDataLoading(inflightCountRef.current > 0);
            }
        }
        await settleInFlight();
    };
    const loadViewportEventsRef: React.MutableRefObject<typeof loadViewportEvents> = useRef(loadViewportEvents);
    loadViewportEventsRef.current = loadViewportEvents;

    // Everything that changes the events a cached Agenda date holds: the time zone, the overlap and the grouping.
    const agendaScopeKey: string = !hasAgendaLazyDates ? '' : JSON.stringify([
        'Agenda', activeViewProps.timezone ?? '', eventOverlap, groupedResourceFields,
        activeViewProps.group?.resources, activeViewProps.group?.byDate,
        activeViewProps.resources?.map((resource: SchedulerResource) => [resource.name, resource.field, resource.idField])
    ]);

    // Loads the events of the given Agenda dates and tells whether every one of them is loaded now (a cancelled, failed or stale
    // request leaves no entry). One cache entry per date, so a page that overlaps loaded dates only requests the rest.
    const loadAgendaDates: (dates: Date[], replacedEventIds?: Set<string>) => Promise<boolean> = async (
        dates: Date[], replacedEventIds?: Set<string>
    ): Promise<boolean> => {
        // Dates outside `minDate`/`maxDate` have nothing to show and are not requested.
        dates = dates.filter((date: Date): boolean => DateService.isDateWithinRange(date, dateRange));
        const cache: TimelineViewportCache<ViewportEvents> = viewportCacheRef.current;
        const unitKey: (date: Date) => string = (date: Date): string => `${agendaScopeKey}|${DateService.generateDateKey(date)}`;
        const cached: ViewportEvents = { processed: [], expanded: [] };
        const inFlight: Array<Promise<ViewportEvents>> = [];
        const missing: Date[] = [];
        dates.forEach((date: Date) => {
            const hit: ViewportEvents | undefined = cache.get(unitKey(date));
            const pending: Promise<ViewportEvents> | undefined = hit ? undefined : cache.getPending(unitKey(date));
            if (hit) {
                cached.processed.push(...hit.processed);
                cached.expanded.push(...hit.expanded);
            } else if (pending) { inFlight.push(pending); } else { missing.push(date); }
        });
        applyViewportEvents(cached);
        const settleInFlight: () => Promise<unknown> = (): Promise<unknown> =>
            Promise.all(inFlight.map((pending: Promise<ViewportEvents>) => pending.catch(() => undefined)));
        const isLoaded: () => boolean = (): boolean => dates.every((date: Date) => cache.get(unitKey(date)) !== undefined);
        if (missing.length === 0) {
            await settleInFlight();
            return isLoaded();
        }
        const requestGeneration: number = lazyDataGenerationRef.current;
        const state: { cancelled: boolean; tracked?: boolean } = { cancelled: false };
        const request: Promise<ViewportEvents> = requestViewportEvents({
            range: getRequestRange(missing) as { startDate: Date; endDate: Date }, dates: missing, state
        });
        let byDate: Map<string, ViewportEvents> | undefined;
        const dateEvents: (loaded: ViewportEvents, date: Date) => ViewportEvents = (loaded: ViewportEvents, date: Date): ViewportEvents => {
            byDate = byDate ?? groupEventsByDate(loaded, missing);
            return byDate.get(DateService.generateDateKey(date)) as ViewportEvents;
        };
        const requestedUnits: Map<Date, Promise<ViewportEvents>> = new Map(missing.map((date: Date) => {
            const unitRequest: Promise<ViewportEvents> = request.then((loaded: ViewportEvents) => dateEvents(loaded, date));
            unitRequest.catch(() => undefined);
            cache.setPending(unitKey(date), unitRequest);
            return [date, unitRequest];
        }));
        try {
            const loaded: ViewportEvents = await request;
            if (requestGeneration !== lazyDataGenerationRef.current || state.cancelled) { return false; }
            missing.forEach((date: Date) => cache.set(unitKey(date), dateEvents(loaded, date)));
            applyViewportEvents(loaded, undefined, undefined, replacedEventIds);
        } catch (error) {
            if (requestGeneration !== lazyDataGenerationRef.current) { return false; }
            dataManagerFailure(error as Error);
            throw error;
        } finally {
            requestedUnits.forEach((unitRequest: Promise<ViewportEvents>, date: Date) => cache.clearPending(unitKey(date), unitRequest));
            if (state.tracked) {
                inflightCountRef.current = Math.max(0, inflightCountRef.current - 1);
                setIsDataLoading(inflightCountRef.current > 0);
            }
        }
        await settleInFlight();
        return isLoaded();
    };
    const loadAgendaDatesRef: React.MutableRefObject<typeof loadAgendaDates> = useRef(loadAgendaDates);
    loadAgendaDatesRef.current = loadAgendaDates;
    const requestEventsForDates: (dates: Date[]) => Promise<boolean> = useCallback(
        (dates: Date[]): Promise<boolean> => loadAgendaDatesRef.current(dates), [lazyDataGeneration, dataManager, query]);

    // Stable across renders: the props it reads change identity on every render (mergeSchedulerProps), and a new identity
    // makes useLazyViewportEvents forget what it already requested. Only a real data source or view change recreates it.
    const requestEventsForViewport: (
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
    ) => Promise<void> = useCallback((
        resourceStartIndex: number, resourceEndIndex: number, resourceIds?: Array<string | number>
    ): Promise<void> => loadViewportEventsRef.current(resourceStartIndex, resourceEndIndex, resourceIds), [
        activeViewProps.viewType, activeViewProps.timezone, query, dataManager, lazyDataGeneration]);

    const refreshDataManager: () => void = useCallback(async (): Promise<void> => {
        if (!renderDates || renderDates.length === 0) { return; }
        // The Agenda shows its loading indicator for any request that leaves the page, not only for lazy loading.
        if ((hasLazyViewport && !hasAgendaLazyDates) || (activeViewProps.viewType === 'Agenda' && isRemoteRequest())) {
            setIsDataLoading(true);
        }
        let startDate: Date = renderDates[0];
        let endDate: Date = getRequestEndDate();
        if (activeViewProps.timezone) {
            startDate = Timezone.remove(startDate, activeViewProps.timezone);
            endDate = Timezone.remove(endDate, activeViewProps.timezone);
        }
        const dmQuery: Query = generateQuery(startDate, endDate);
        const dataRequestEvent: SchedulerDataRequestEvent = {
            startDate: startDate,
            endDate: endDate,
            cancel: false
        };
        const requestId: number = ++eagerRequestIdRef.current;

        let dmResult: Record<string, any> | Promise<Response> | Promise<Record<string, any>>;

        if (!(eventSettings?.dataSource instanceof DataManager) && onDataRequest) {
            try {
                await onDataRequest(dataRequestEvent);
            } catch (error) {
                // A failed request must end the loading state, like a failed DataManager request does.
                if (requestId === eagerRequestIdRef.current) { dataManagerFailure(error as Error); }
                return;
            }
            if (dataRequestEvent.cancel) {
                // This range was not loaded: clear the eager dedupe keys so a later effect fire retries it.
                lastRequestKeyRef.current = null;
                lastRequestDataManagerRef.current = null;
                lastRequestQueryRef.current = null;
                setIsDataLoading(false);
                return;
            }
            dmResult = Promise.resolve(dataRequestEvent as Record<string, any>);
        } else {
            dmResult = getData(dmQuery);
        }
        if (requestId !== eagerRequestIdRef.current) { return; }

        dmResult.then(
            (e: ReturnType) => { if (requestId === eagerRequestIdRef.current) { dataManagerSuccess(e); } }
        ).catch(
            (e: Error) => { if (requestId === eagerRequestIdRef.current) { dataManagerFailure(e); } }
        );
    }, [renderDates, getData, generateQuery, onDataRequest, dateRange, timezone, eventOverlap]);

    const updateEventDateTime: (eventData: EventModel) => EventModel =
    (eventData: EventModel): EventModel => {
        if (typeof eventData.startTime === 'string') {
            eventData.startTime = DateService.getDateFromString(eventData.startTime as unknown as string);
        }
        if (typeof eventData.endTime === 'string') {
            eventData.endTime = DateService.getDateFromString(eventData.endTime as unknown as string);
        }
        return eventData;
    };

    const processTimezoneEvent: (eventData: EventModel | Record<string, any>) => EventModel =
     (eventData: EventModel | Record<string, any>): EventModel => {
         const internalEvent: EventModel = makeInternalRecord(eventData as Record<string, any>, eventSettings?.fields);
         const updatedEvent: EventModel = updateEventDateTime(internalEvent);
         return EventService.processTimeZone([updatedEvent as EventModel], timezone, true)[0];
     };

    const processTimezoneEventsArray: (events?: EventModel[]) => EventModel[] =
    (events?: EventModel[]): EventModel[] => {
        return (events || []).map((e: EventModel) => processTimezoneEvent(e));
    };

    // Lazy Agenda CRUD: only the cached dates the change touches are invalidated and requested again; every event on screen stays until its
    // replacement arrives, and deleted events leave at once. Every date of a series is touched when the change belongs to a series.
    const refreshAgendaDates: (params: SaveChanges) => void = (params: SaveChanges): void => {
        const fields: typeof eventSettings.fields = eventSettings.fields;
        const known: EventModel[] = eventsProcessedRef.current ?? [];
        const ids: Set<string> = new Set();
        const spans: Array<[unknown, unknown]> = [];
        let isSeries: boolean = false;
        const collect: (record: Record<string, any> | string | number) => string | undefined = (
            record: Record<string, any> | string | number
        ): string | undefined => {
            const isObject: boolean = typeof record === 'object' && record !== null;
            const fieldsOf: Record<string, any> = isObject ? record as Record<string, any> : {};
            const id: unknown = isObject ? readField(fieldsOf, fields.id) : record;
            const seriesId: unknown = readField(fieldsOf, String(fields.recurrenceID ?? 'recurrenceID'));
            known.filter((event: EventModel) => String(event.id) === String(id) ||
                (!isNullOrUndefined(seriesId) &&
                    (String(event.id) === String(seriesId) || String(event.recurrenceID) === String(seriesId))) ||
                (!isNullOrUndefined(id) && String(event.recurrenceID) === String(id))).forEach((event: EventModel) => {
                ids.add(String(event.id));
                spans.push([event.startTime, event.endTime]);
                isSeries = isSeries || !!event.recurrenceRule || !isNullOrUndefined(event.recurrenceID);
            });
            if (isObject) {
                spans.push([readField(fieldsOf, fields.startTime), readField(fieldsOf, fields.endTime)]);
                isSeries = isSeries || !!readField(fieldsOf, String(fields.recurrenceRule ?? 'recurrenceRule'));
            }
            if (!isNullOrUndefined(id)) { ids.add(String(id)); }
            return isNullOrUndefined(id) ? undefined : String(id);
        };
        [...(params.addedRecords ?? []), ...(params.changedRecords ?? [])].forEach(collect);
        const deletedIds: Set<string> = new Set(
            (params.deletedRecords ?? []).map(collect).filter((id?: string) => id !== undefined) as string[]);
        const touched: Set<string> = new Set();
        spans.forEach(([start, end]: [unknown, unknown]) => {
            const first: Date = new Date(start as Date);
            const last: Date = new Date((end ?? start) as Date);
            if (isNaN(first.getTime()) || isNaN(last.getTime())) { isSeries = true; return; }
            for (let day: Date = new Date(first.getFullYear(), first.getMonth(), first.getDate());
                day <= last && touched.size < 400; day = DateService.addDays(day, 1)) {
                touched.add(DateService.generateDateKey(day));
            }
        });
        viewportCacheRef.current.prune((key: string): boolean =>
            !key.startsWith(`${agendaScopeKey}|`) || !(isSeries || touched.has(key.slice(key.lastIndexOf('|') + 1))));
        if (deletedIds.size > 0) {
            const isKept: (event: EventModel) => boolean = (event: EventModel): boolean =>
                !deletedIds.has(String(event.id)) && !deletedIds.has(String(event.recurrenceID));
            setEventsProcessed((current: EventModel[] = []) => current.filter(isKept));
            setEventsData((current: EventModel[] = []) => current.filter(isKept));
        }
        void loadAgendaDatesRef.current(renderDatesRef.current ?? [], ids).catch(() => undefined);
    };

    const refreshData: (args: CrudArgs) => void = useCallback((args: CrudArgs): void => {
        const actionArgs: SchedulerDataChangeEvent = {
            cancel: false,
            addedRecords: args.editParams.addedRecords,
            changedRecords: args.editParams.changedRecords,
            deletedRecords: args.editParams.deletedRecords
        };
        // Lazy viewport: only the resources the change touched are invalidated and refetched; the rest keeps its cache and stays on screen.
        const getAffectedResources: () => string[] | undefined = (): string[] | undefined => {
            const resourceField: string | undefined = getResourceField();
            if (!resourceField) { return undefined; }
            const records: Array<Record<string, any> | string | number> = [
                ...(args.editParams.addedRecords ?? []), ...(args.editParams.changedRecords ?? []),
                ...(args.editParams.deletedRecords ?? [])
            ];
            const recurrenceIdField: string = String(eventSettings.fields.recurrenceID ?? 'recurrenceID');
            return collectAffectedResourceIds(
                records, eventsProcessedRef.current ?? [], resourceField, eventSettings.fields.id, recurrenceIdField
            );
        };
        const refreshAfterChange: () => void = (): void => {
            // A CRUD change invalidates the last eagerly requested range: the next effect fire must re-query.
            lastRequestKeyRef.current = null;
            lastRequestDataManagerRef.current = null;
            lastRequestQueryRef.current = null;
            if (hasAgendaLazyDates) {
                refreshAgendaDates(args.editParams);
                return;
            }
            const affected: string[] | undefined = hasLazyViewport && !hasAgendaLazyDates ? getAffectedResources() : undefined;
            if (affected) {
                const loaded: string[] = affected.filter((id: string) => resourceIndexRef.current.has(id));
                affected.forEach((id: string) => {
                    // Only the affected resource's cached entries become stale; the other resources keep theirs.
                    const staleSuffix: string = `|${id}|${resourceVersionRef.current.get(id) ?? 0}`;
                    viewportCacheRef.current.prune((key: string): boolean => !key.endsWith(staleSuffix));
                    resourceVersionRef.current.set(id, (resourceVersionRef.current.get(id) ?? 0) + 1);
                });
                if (loaded.length > 0) {
                    // One request for every affected resource (a move between resources touches two), not one per resource.
                    const indexes: number[] = loaded.map((id: string) => resourceIndexRef.current.get(id) as number);
                    void loadViewportEventsRef.current(Math.min(...indexes), Math.max(...indexes), loaded, true).catch(() => undefined);
                }
                return;
            }
            viewportCacheRef.current.clear();
            resourceIndexRef.current.clear();
            bumpLazyDataGeneration();
            if (hasLazyViewport) {
                setEventsData([]);
                setEventsProcessed([]);
                return;
            }
            refreshDataManager();
        };
        if (dataManager.dataSource?.offline) {
            if (onDataChangeComplete) {
                onDataChangeComplete(actionArgs);
            }
            refreshAfterChange();
        } else {
            // The batch request is already on its way: show the loading state now, not when the data request starts.
            // The hold is released after `refreshAfterChange` has started its own tracked requests, so the state does not blink.
            const holdsLoading: boolean = hasLazyViewport && !hasAgendaLazyDates && isRemoteRequest();
            if (holdsLoading) {
                inflightCountRef.current += 1;
                setIsDataLoading(true);
            }
            const releaseLoading: () => void = (): void => {
                if (!holdsLoading) { return; }
                inflightCountRef.current = Math.max(0, inflightCountRef.current - 1);
                setIsDataLoading(inflightCountRef.current > 0);
            };
            args.promise.then(() => {
                if (onDataChangeComplete) {
                    onDataChangeComplete(actionArgs);
                }
                refreshAfterChange();
            }).catch((error: Error) => {
                if (onError) {
                    onError(error);
                }
            }).finally(releaseLoading);
        }
    }, [hasLazyViewport, hasAgendaLazyDates, agendaScopeKey, onDataChangeComplete, onError, refreshDataManager, dataManager,
        bumpLazyDataGeneration,
        eventSettings, activeViewProps.group, activeViewProps.resources]);

    const processAddEvent: (addArgs: SchedulerDataChangeEvent) => void = useCallback((addArgs: SchedulerDataChangeEvent): void => {
        const editParams: SaveChanges = { addedRecords: [], changedRecords: [], deletedRecords: [] };
        let promise: Promise<EventModel>;
        if (addArgs.addedRecords instanceof Array) {
            for (const event of addArgs.addedRecords as EventModel[]) {
                const tzEvent: EventModel = processTimezoneEvent(event);
                if (isNullOrUndefined(tzEvent.id) && (hasLazyViewport || tzEvent.recurrenceRule)) {
                    tzEvent.id = EventService.generateEventGuid();
                }
                editParams.addedRecords.push(makeExternalRecord(tzEvent, eventSettings.fields));
            }
            promise = dataManager.saveChanges(editParams, eventSettings.fields.id, getTable(), generateQuery()) as Promise<EventModel>;
        }
        const crudArgs: CrudArgs = {
            cancel: false,
            promise: promise,
            editParams: editParams
        };
        refreshData(crudArgs);
    }, [dataManager, eventSettings, getTable, generateQuery, refreshData, timezone, hasLazyViewport]);

    const processDeleteEvent: (deleteArgs: SchedulerDataChangeEvent, action?: CrudAction) => SaveChanges =
        useCallback((deleteArgs: SchedulerDataChangeEvent, action?: CrudAction): SaveChanges => {
            const editParams: SaveChanges = { addedRecords: [], changedRecords: [], deletedRecords: [] };
            if (action === 'DeleteOccurrence' || action === 'DeleteSeries') {
                for (const event of deleteArgs.deletedRecords as EventModel[]) {
                    const clonedEvent: EventModel = <EventModel>extend({}, event, null, true);
                    if (clonedEvent.recurrenceID) {
                        if (action === 'DeleteOccurrence') {
                            if (clonedEvent.recurrenceID !== clonedEvent.id) {
                                editParams.deletedRecords.push(processTimezoneEvent(clonedEvent));
                            } else {
                                clonedEvent.recurrenceException = getRecurrenceStringFromDate(clonedEvent.startTime);
                                const parentUpdate: EventModel =
                                    updateParentRecurrenceEvent(clonedEvent, eventSettings.fields, eventsProcessed);
                                editParams.changedRecords.push(processTimezoneEvent(parentUpdate));
                            }
                        } else if (action === 'DeleteSeries') {
                            const filterResult: { events: EventModel[]; parentEvent?: EventModel } =
                                filterEventsByRecurrenceIdWithParent(eventsProcessed || [], clonedEvent.recurrenceID);
                            let parentEvent: EventModel = filterResult.parentEvent;
                            let deleteEvents: EventModel[] = filterResult.events;
                            const tzDeleteEvents: EventModel[] = processTimezoneEventsArray(deleteEvents);
                            editParams.deletedRecords.push(...tzDeleteEvents);
                            if (parentEvent?.followingId) {
                                parentEvent = getFollowingParent(parentEvent, eventsProcessed);
                                deleteEvents = eventsProcessed?.filter((e: EventModel) => (e.recurrenceID || e.id) === parentEvent.id);
                                const tzDeleteEvents: EventModel[] = processTimezoneEventsArray(deleteEvents);
                                editParams.deletedRecords.push(...tzDeleteEvents);
                            } else {
                                const { followingParentEvents, followingOccurrences } =
                                    getFollowingParentEventsAndOccurrences(parentEvent, eventsProcessed);
                                const tzFollowingParentEvents: EventModel[] = processTimezoneEventsArray(followingParentEvents);
                                const tzFollowingOccurrences: EventModel[] = processTimezoneEventsArray(followingOccurrences);
                                editParams.deletedRecords.push(...tzFollowingParentEvents, ...tzFollowingOccurrences);
                            }
                        }
                    } else {
                        editParams.deletedRecords.push(processTimezoneEvent(clonedEvent));
                    }
                }
            } else if (action === 'DeleteFollowingEvents') {
                for (const event of deleteArgs.deletedRecords) {
                    const clonedEvent: Record<string, any> = <Record<string, any>>extend({}, event, null, true);
                    const parentEvent: EventModel = getRecurrenceParent(clonedEvent, eventsProcessed);
                    const { updatedParent, deletedEvents } =
                        deleteFollowingEvents(clonedEvent, eventsProcessed, parentEvent);
                    const tzChangeEvents: EventModel = processTimezoneEvent(updatedParent);
                    editParams.changedRecords.push(tzChangeEvents);
                    editParams.deletedRecords.push(...EventService.processTimeZone(deletedEvents));
                    const { followingParentEvents, followingOccurrences } =
                        getFollowingParentEventsAndOccurrences(parentEvent, eventsProcessed);
                    const tzFollowingParentEvents: EventModel[] = processTimezoneEventsArray(followingParentEvents);
                    const tzFollowingOccurrences: EventModel[] = processTimezoneEventsArray(followingOccurrences);
                    editParams.deletedRecords.push(...tzFollowingParentEvents, ...tzFollowingOccurrences);
                }
            } else {
                editParams.deletedRecords = editParams.deletedRecords.concat(EventService.processTimeZone(deleteArgs.deletedRecords));
            }
            convertEditParamsRecords(editParams);
            return editParams;
        }, [eventSettings, eventsProcessed, timezone]);

    const performDeleteEvent: (editParams: SaveChanges) => void =
        useCallback((editParams: SaveChanges): void => {
            let promise: Promise<any>;
            if (editParams.deletedRecords.length > 1 || editParams.changedRecords.length > 0) {
                promise = dataManager.saveChanges(editParams, eventSettings.fields.id, getTable(), generateQuery()) as Promise<any>;
            } else if (editParams.deletedRecords.length === 1) {
                promise = dataManager.remove(eventSettings.fields.id, editParams.deletedRecords[0],
                                             getTable(), generateQuery()) as Promise<any>;
            } else {
                promise = Promise.resolve();
            }
            const crudArgs: CrudArgs = {
                cancel: false,
                promise: promise,
                editParams: editParams
            };
            refreshData(crudArgs);
        }, [dataManager, eventSettings, getTable, generateQuery, refreshData]);

    const handleEditOccurrence: (records: EventModel[], editParams: SaveChanges) => void =
    (records: EventModel[], editParams: SaveChanges): void => {
        for (const event of records) {
            let clonedEvent: EventModel = <EventModel>extend({}, event, null, true);
            if (!clonedEvent.recurrenceID) { continue; }
            const isOccurrence: boolean = clonedEvent.id !== clonedEvent.recurrenceID;
            if (isOccurrence && !clonedEvent.recurrenceRule) {
                clonedEvent = updateEventDateTime(clonedEvent);
                const tzClonedEvent: EventModel = processTimezoneEvent(clonedEvent);
                editParams.changedRecords.push(tzClonedEvent);
                continue;
            }
            clonedEvent = updateEventDateTime(clonedEvent);
            if (!isOccurrence) {
                const parentEvent: EventModel = updateParentRecurrenceEvent(clonedEvent, eventSettings.fields, eventsProcessed);
                const foundFollowingParent: EventModel = getFollowingParent(parentEvent, eventsProcessed);
                // A copy: the found event is React state and must not change if the change is cancelled.
                const followingParent: EventModel = foundFollowingParent && { ...foundFollowingParent };
                if (followingParent && parentEvent.recurrenceException) {
                    if (followingParent.recurrenceException) {
                        const combined: string = `${followingParent.recurrenceException},${parentEvent.recurrenceException}`;
                        followingParent.recurrenceException = Array.from(new Set(combined.split(','))).join(',');
                    } else {
                        followingParent.recurrenceException = parentEvent.recurrenceException;
                    }
                }
                const tzClonedEvent: EventModel = processTimezoneEvent(parentEvent);
                if (followingParent) {
                    const tzfollowingParent: EventModel = processTimezoneEvent(followingParent);
                    editParams.changedRecords.push(tzClonedEvent, tzfollowingParent);
                } else {
                    editParams.changedRecords.push(tzClonedEvent);
                }
                clonedEvent.id = EventService.generateEventGuid();
                const tzProcessedEvent: EventModel = processTimezoneEvent(clonedEvent);
                editParams.addedRecords.push(tzProcessedEvent);
            } else {
                const tzClonedEvent: EventModel = processTimezoneEvent(clonedEvent);
                editParams.changedRecords.push(tzClonedEvent);
            }
        }
    };

    const handleEditSeries: (records: EventModel[], editParams: SaveChanges, action: string) => void =
    (records: EventModel[], editParams: SaveChanges, action: string): void => {
        for (const event of records) {
            const clonedEvent: EventModel = <EventModel>extend({}, event, null, true);
            if (clonedEvent.recurrenceID) {
                const filterResult: { events: EventModel[]; parentEvent?: EventModel } =
                    filterEventsByRecurrenceIdWithParent(eventsProcessed || [], clonedEvent.recurrenceID);
                let parentEvent: EventModel = filterResult.parentEvent || {};
                const filteredEvents: EventModel[] = filterResult.events;
                let isRegularEvent: boolean = true;
                let filterParent: { events: EventModel[]; parentEvent?: EventModel };
                if (parentEvent?.followingId) {
                    isRegularEvent = false;
                    parentEvent = getFollowingParent(parentEvent, eventsProcessed);
                    filterParent = filterEventsByRecurrenceIdWithParent(eventsProcessed || [], parentEvent.id, false);
                }

                clonedEvent.id = parentEvent?.id ?? clonedEvent.id;
                delete clonedEvent.recurrenceID;
                const { followingParentEvents, followingOccurrences } =
                    getFollowingParentEventsAndOccurrences(parentEvent, eventsProcessed);
                const tzFollowingParentEvents: EventModel[] = processTimezoneEventsArray(followingParentEvents);
                const tzFollowingOccurrences: EventModel[] = processTimezoneEventsArray(followingOccurrences);
                const tzFilterParent: EventModel[] = processTimezoneEventsArray(filterParent?.events);
                if (action === 'EditCurrentSeries') {
                    editParams.deletedRecords.push(...tzFollowingParentEvents);
                } else {
                    editParams.deletedRecords.push(...tzFollowingParentEvents, ...tzFollowingOccurrences, ...tzFilterParent);
                }
                if (action === 'EditSeries' || !clonedEvent.recurrenceRule || (!isRegularEvent && action === 'EditCurrentSeries')) {
                    delete clonedEvent.recurrenceException;
                    if (isRegularEvent || (!isRegularEvent && action === 'EditSeries')) {
                        const tzFiltered: EventModel[] = processTimezoneEventsArray(filteredEvents);
                        editParams.deletedRecords.push(...tzFiltered);
                    }
                    if (isRegularEvent || clonedEvent.id !== parentEvent?.id) {
                        editParams.addedRecords.push(processTimezoneEvent(clonedEvent));
                    } else {
                        clonedEvent.recurrenceException = undefined;
                        if (action === 'EditCurrentSeries') {
                            clonedEvent.recurrenceException = parentEvent?.recurrenceException;
                        }
                        editParams.changedRecords.push(processTimezoneEvent(clonedEvent));
                    }
                } else {
                    clonedEvent.recurrenceException = parentEvent?.recurrenceException;
                    editParams.changedRecords.push(processTimezoneEvent(clonedEvent));
                }
            }
        }
    };

    const handleFollowingEvents: (records: Record<string, any>[], editParams: SaveChanges, action: string) => void =
        (records: Record<string, any>[], editParams: SaveChanges, action: string): void => {
            for (const event of records) {
                const clonedEvent: Record<string, any> = <Record<string, any>>extend({}, event, null, true);
                if (clonedEvent.recurrenceID) {
                    let parentEvent: EventModel = {};
                    let filteredEvents: EventModel[] = (eventsProcessed || [])?.filter((e: EventModel) => {
                        if (e.id === clonedEvent.recurrenceID) {
                            parentEvent = e;
                        }
                        return e.recurrenceID === clonedEvent.recurrenceID && e.id !== clonedEvent.recurrenceID &&
                            (e.startTime.getTime() >= clonedEvent.startTime.getTime());
                    });
                    const { updatedParent, originalEvent, changedOccurrence } =
                        editFollowingEvents(clonedEvent, parentEvent);
                    if (parentEvent.followingId && action === 'EditFollowingEvents') {
                        updatedParent[eventSettings.fields.recurrenceException] = undefined;
                        filteredEvents = filteredEvents?.filter((e: EventModel) => e.id !== parentEvent.id);
                    } else if (!parentEvent.followingId && action === 'EditCurrentFollowingEvents') {
                        const updatedFilteredEvents: EventModel[] = filteredEvents?.filter((e: EventModel) =>
                            e.recurrenceID && e.id !== e.recurrenceID
                        ).map((e: EventModel) => {
                            const tz: EventModel = processTimezoneEvent(e);
                            return ({
                                ...makeExternalRecord(tz, eventSettings.fields),
                                [eventSettings.fields.id]: e.id,
                                [eventSettings.fields.recurrenceID]: originalEvent.id,
                                [eventSettings.fields.recurrenceRule]: originalEvent.recurrenceRule
                            } as EventModel);
                        }) || [];
                        editParams.changedRecords.push(...updatedFilteredEvents);
                    }
                    const tzUpdatedParent: EventModel = processTimezoneEvent(updatedParent);
                    editParams.changedRecords.push(tzUpdatedParent);
                    if (changedOccurrence) { editParams.deletedRecords.push(processTimezoneEvent(changedOccurrence)); }
                    const { followingParentEvents, followingOccurrences } =
                        getFollowingParentEventsAndOccurrences(parentEvent, eventsProcessed);
                    const tzFollowingParentEvents: EventModel[] = processTimezoneEventsArray(followingParentEvents);
                    const tzFollowingOccurrences: EventModel[] = processTimezoneEventsArray(followingOccurrences);
                    editParams.deletedRecords.push(...tzFollowingParentEvents, ...tzFollowingOccurrences);
                    if (!parentEvent.followingId || updatedParent.followingId) {
                        const tzOriginalEvent: EventModel = processTimezoneEvent(originalEvent);
                        editParams.addedRecords.push(tzOriginalEvent);
                    }

                    if (action === 'EditFollowingEvents') {
                        delete clonedEvent.recurrenceException;
                        const tzFiltered: EventModel[] = processTimezoneEventsArray(filteredEvents);
                        editParams.deletedRecords.push(...tzFiltered);
                    } else {
                        clonedEvent.recurrenceException = parentEvent.recurrenceException;
                    }
                }
            }
        };

    const handleDefaultEdit: (records: EventModel[] | EventModel, editParams: SaveChanges) => void =
    (records: EventModel[] | EventModel, editParams: SaveChanges): void => {
        if (records instanceof Array) {
            for (let event of records) {
                event = updateEventDateTime(<EventModel>extend({}, event, null, true));
                const eventData: EventModel[] = EventService.processTimeZone([event], timezone, true);
                editParams.changedRecords.push(eventData[0]);
            }
        } else {
            const eventData: EventModel[] = EventService.processTimeZone([records], timezone);
            editParams.changedRecords.push(updateEventDateTime(eventData[0]));
        }
    };

    const processSaveEvent: (saveArgs: SchedulerDataChangeEvent, action?: CrudAction) => SaveChanges =
        useCallback((saveArgs: SchedulerDataChangeEvent, action?: CrudAction): SaveChanges => {
            const editParams: SaveChanges = { addedRecords: [], changedRecords: [], deletedRecords: [] };
            switch (action) {
            case 'EditOccurrence':
                if (saveArgs.changedRecords instanceof Array && saveArgs.changedRecords.length > 0) {
                    handleEditOccurrence(saveArgs.changedRecords, editParams);
                }
                break;

            case 'EditCurrentSeries':
            case 'EditSeries':
                if (saveArgs.changedRecords instanceof Array && saveArgs.changedRecords.length > 0) {
                    handleEditSeries(saveArgs.changedRecords, editParams, action);
                }
                break;

            case 'EditFollowingEvents':
            case 'EditCurrentFollowingEvents':
                if (saveArgs.changedRecords instanceof Array && saveArgs.changedRecords.length > 0) {
                    handleFollowingEvents(saveArgs.changedRecords, editParams, action);
                }
                break;

            default:
                handleDefaultEdit(saveArgs.changedRecords, editParams);
                break;
            }
            convertEditParamsRecords(editParams);
            return editParams;
        }, [eventSettings, eventsData, eventsProcessed, updateEventDateTime]);

    const performSaveEvent: (editParams: SaveChanges) => void =
        useCallback((editParams: SaveChanges): void => {
            let promise: Promise<any>;
            if (editParams.changedRecords.length > 1 || editParams.addedRecords.length > 0 || editParams.deletedRecords.length > 0) {
                promise = dataManager.saveChanges(editParams, eventSettings.fields.id, getTable(), generateQuery()) as Promise<any>;
            } else if (editParams.changedRecords.length === 1) {
                promise =
                    dataManager.update(eventSettings.fields.id, editParams.changedRecords[0], getTable(), generateQuery()) as Promise<any>;
            } else {
                promise = Promise.resolve();
            }
            const crudArgs: CrudArgs = {
                cancel: false,
                promise: promise,
                editParams: editParams
            };
            refreshData(crudArgs);
        }, [dataManager, eventSettings, getTable, generateQuery, refreshData]);

    const addEvent: (eventData: Record<string, any> | Record<string, any>[]) => void =
    useCallback(async (eventData: Record<string, any> | Record<string, any>[]) => {
        if (eventSettings.allowAdding && !readOnly) {
            const rawEvents: Record<string, any>[] = (eventData instanceof Array) ? eventData : [eventData];
            if (rawEvents.length === 0) {
                return;
            }
            let addEvents: EventModel[] = rawEvents.map((e: Record<string, any>) => makeInternalRecord(e, eventSettings?.fields));
            if (addEvents.some((e: EventModel): boolean => !DateService.isEventWithinDateRange(e.startTime, e.endTime, dateRange))) {
                return;
            }

            if (eventsData && EventService.isBlockRange(addEvents, eventsData, groupedResourceFields)) {
                confirmationDialog?.show({
                    title: getString('alert'),
                    message: getString('blockAlert'),
                    confirmText: getString('ok'),
                    showCancel: false,
                    onConfirm: () => confirmationDialog?.hide()
                });
                return;
            }

            // Check for event overlap when eventOverlap is enabled
            if (eventOverlap === false && eventsData) {
                for (const newEvent of addEvents) {
                    if (EventService.checkEventOverlap(newEvent, eventsData, groupedResourceFields)) {
                        confirmationDialog?.show({
                            title: getString('eventOverlap'),
                            message: getString('overlapAlert'),
                            confirmText: getString('ok'),
                            showCancel: false,
                            onConfirm: () => confirmationDialog?.hide()
                        });
                        return;
                    }
                }
            }

            addEvents = addEvents.map((e: Record<string, any>) => makeExternalRecord(e, eventSettings?.fields));
            const addArgs: SchedulerDataChangeEvent = {
                cancel: false,
                addedRecords: addEvents,
                changedRecords: [],
                deletedRecords: []
            };
            if (onDataChangeStart) {
                onDataChangeStart(addArgs);
            }
            if (addArgs.cancel) {
                return;
            }
            if (addArgs.promise) {
                addArgs.promise.then((hasContinue: boolean) => {
                    if (hasContinue) {
                        processAddEvent(addArgs);
                    }
                }).catch((error: Error) => {
                    if (onError) {
                        onError(error);
                    }
                });
            } else {
                processAddEvent(addArgs);
            }
        }
    }, [eventSettings, readOnly, onDataChangeStart, onError, processAddEvent, eventOverlap, eventsData, confirmationDialog, getString,
        groupedResourceFields, dateRange]);

    const deleteEvent: (id: string | number | Record<string, any> | Record<string, any>[], action?: CrudAction) => void =
    useCallback(async (id: string | number | Record<string, any> | Record<string, any>[], action?: CrudAction) => {
        if (eventSettings.allowDeleting && !readOnly) {
            const rawEvents: (string | number | Record<string, any>)[] = (id instanceof Array ? id : [id]);
            if (rawEvents.length === 0) {
                return;
            }
            const deleteEvents: Record<string, any>[] = rawEvents.map(
                (e: string | number | Record<string, any>) =>
                    (typeof e === 'object' && e !== null) ? makeInternalRecord(e as Record<string, any>, eventSettings?.fields) : e
            ) as Record<string, any>[];
            const deleteArgs: SchedulerDataChangeEvent = {
                cancel: false,
                addedRecords: [], changedRecords: [], deletedRecords: deleteEvents
            };
            const editParams: SaveChanges = processDeleteEvent(deleteArgs, action);
            deleteArgs.addedRecords = editParams.addedRecords;
            deleteArgs.changedRecords = editParams.changedRecords;
            deleteArgs.deletedRecords = editParams.deletedRecords;
            if (onDataChangeStart) {
                onDataChangeStart(deleteArgs);
            }
            if (deleteArgs.cancel) {
                return;
            }
            if (deleteArgs.promise) {
                deleteArgs.promise.then((hasContinue: boolean) => {
                    if (hasContinue) {
                        performDeleteEvent(editParams);
                    }
                }).catch((error: Error) => {
                    if (onError) {
                        onError(error);
                    }
                });
            } else {
                performDeleteEvent(editParams);
            }
        }
    }, [eventSettings, readOnly, onDataChangeStart, onError, processDeleteEvent]);

    const saveEvent: (data: Record<string, any> | Record<string, any>[], action?: CrudAction) => void =
    useCallback(async (data: Record<string, any> | Record<string, any>[], action?: CrudAction) => {
        if (eventSettings.allowEditing && !readOnly) {
            const rawEvents: Record<string, any>[] = (data instanceof Array) ? data : [data];
            if (rawEvents.length === 0) {
                return;
            }
            const updateEvents: EventModel[] = rawEvents.map((e: Record<string, any>) => makeInternalRecord(e, eventSettings?.fields));
            const saveArgs: SchedulerDataChangeEvent = {
                cancel: false,
                addedRecords: [], changedRecords: updateEvents, deletedRecords: []
            };
            const editParams: SaveChanges = processSaveEvent(saveArgs, action);
            saveArgs.addedRecords = editParams.addedRecords;
            saveArgs.changedRecords = editParams.changedRecords;
            saveArgs.deletedRecords = editParams.deletedRecords;
            if (onDataChangeStart) {
                onDataChangeStart(saveArgs);
            }
            if (saveArgs.cancel) {
                return;
            }
            if (saveArgs.promise) {
                saveArgs.promise.then((hasContinue: boolean) => {
                    if (hasContinue) {
                        performSaveEvent(editParams);
                    }
                }).catch((error: Error) => {
                    if (onError) {
                        onError(error);
                    }
                });
            } else {
                performSaveEvent(editParams);
            }
        }
    }, [eventSettings, readOnly, onDataChangeStart, onError, processSaveEvent, eventsData]);

    useEffect(() => {
        const viewportConfigKey: string =
            `${dateRange?.min?.getTime() ?? ''}|${dateRange?.max?.getTime() ?? ''}:${timezone ?? ''}:${eventOverlap}`;
        if (!hasLazyViewport) {
            // Configuration changes (for example turning grouping on in Timeline year) rebuild `activeViewProps` and
            // the callbacks, re-firing this effect although the rendered range and the data source are unchanged and
            // its dates are already loaded. Skip only that churn (SCHED-NAV-012, SCH-RCT-020): explicit refreshes after
            // CRUD go through `refreshDataManager` directly and always re-query, a changed `eventSettings.query`
            // re-queries (it is part of the key), and a request cancelled through `onDataRequest` clears the keys
            // inside `refreshDataManager`, so the next effect fire retries the range.
            // minDate/maxDate are part of the key: they clip the expanded occurrences, so changing them must re-process the data.
            // The time zone and `eventOverlap` are part of the key too: they change which events show and where, so changing them must re-process the data.
            const rangeKey: string = renderDates.length > 0
                ? `${renderDates[0].getTime()}:${renderDates[renderDates.length - 1].getTime()}:` + viewportConfigKey : '';
            if (rangeKey !== '' && lastRequestQueryRef.current === query &&
                lastRequestKeyRef.current === rangeKey &&
                lastRequestDataManagerRef.current === dataManager) {
                return;
            }
            lastRequestKeyRef.current = rangeKey;
            lastRequestDataManagerRef.current = dataManager;
            lastRequestQueryRef.current = query;
            refreshDataManager();
            return;
        }
        const previousDataKey: DataManager | null = lazyPreviousDataKeyRef.current;
        const currentDataKey: DataManager = dataManager;
        if (previousDataKey === null) {
            lazyPreviousDataKeyRef.current = currentDataKey;
            lazyPreviousQueryRef.current = query;
            lazyPreviousCacheKeyRef.current = viewportConfigKey;
        } else if (previousDataKey !== currentDataKey || lazyPreviousQueryRef.current !== query ||
            lazyPreviousCacheKeyRef.current !== viewportConfigKey) {
            lazyPreviousDataKeyRef.current = currentDataKey;
            lazyPreviousQueryRef.current = query;
            lazyPreviousCacheKeyRef.current = viewportConfigKey;
            // A new source, date range limit, time zone or `eventOverlap` changes every loaded event: nothing of the old one
            // may stay on screen or in the resource bookkeeping.
            viewportCacheRef.current.clear();
            resourceIndexRef.current.clear();
            resourceVersionRef.current.clear();
            setEventsData([]);
            setEventsProcessed([]);
            bumpLazyDataGeneration();
            setIsDataLoading(false);
        }
    }, [hasLazyViewport, dataManager, query, renderDates, refreshDataManager, bumpLazyDataGeneration, viewportCacheRef]);

    useEffect(() => {
        // Lazy mode: evict events that fall outside the active render range when the dates change, so `eventsData` does not grow unboundedly across navigation.
        if (!activeViewProps.enableLazyLoading || !renderDates || renderDates.length === 0) { return; }
        const rangeStart: Date = renderDates[0];
        const rangeEnd: Date = DateService.addDays(new Date(renderDates[renderDates.length - 1].getTime()), 1);
        const overlapsRange: (event: EventModel) => boolean = (event: EventModel): boolean =>
            !event || !event.startTime ||
            (event.startTime < rangeEnd && (event.endTime ?? event.startTime) >= rangeStart);
        setEventsData((current: EventModel[] = []) => {
            const inRange: EventModel[] = current.filter(overlapsRange);
            return inRange.length === current.length ? current : inRange;
        });
        // Series parents and their exceptions stay: the recurrence edit and delete logic needs the whole series, not only its visible part.
        setEventsProcessed((current: EventModel[] = []) => {
            const inRange: EventModel[] = current.filter((event: EventModel) =>
                overlapsRange(event) || !!event.recurrenceRule || !isNullOrUndefined(event.recurrenceID));
            return inRange.length === current.length ? current : inRange;
        });
    }, [activeViewProps.enableLazyLoading, renderDates]);

    useEffect(() => {
        // Lazy Agenda: the initial window, a navigation or a data reset loads its dates; dates the scroll already loaded are cache hits.
        if (!hasAgendaLazyDates || !renderDates || renderDates.length === 0) { return; }
        void loadAgendaDatesRef.current(renderDates).catch(() => undefined);
    }, [hasAgendaLazyDates, renderDates, lazyDataGeneration, dataManager, query, agendaScopeKey]);

    return {
        eventsData,
        eventsProcessed,
        isDataLoading,
        requestEventsForViewport,
        requestEventsForDates,
        addEvent,
        deleteEvent,
        saveEvent
    };
};
