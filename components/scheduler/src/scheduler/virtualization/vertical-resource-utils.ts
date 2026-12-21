import { EventModel, SchedulerResource } from '../types/scheduler-types';
import { EventService } from '../services/EventService';
import { DateService } from '../services/DateService';
import { buildResourceEventIndex } from './timeline-row-cache';

/**
 * Returns the events that belong to one resource column. Equivalent to
 * `eventsData.filter(e => EventService.matchesResource(e, column, resources))`, answered from the index when the
 * column path has the same depth as the resource levels.
 *
 * @private
 * @param {Map<string, EventModel[]>} index The index from `getSharedResourceEventIndex` for the same events and resources.
 * @param {EventModel[]} eventsData The complete event collection.
 * @param {Array<string | number>} [groupOrder] The column's resource path.
 * @param {SchedulerResource[]} [resources] The resource configuration.
 * @returns {EventModel[]} The column's events.
 */
export const getColumnSourceEvents: (
    index: Map<string, EventModel[]>, eventsData: EventModel[], groupOrder?: (string | number)[], resources?: SchedulerResource[]
) => EventModel[] = (
    index: Map<string, EventModel[]>, eventsData: EventModel[], groupOrder?: (string | number)[], resources?: SchedulerResource[]
): EventModel[] => {
    if (!resources || resources.length === 0 || !Array.isArray(groupOrder)) { return eventsData; }
    if (groupOrder.length !== resources.length) {
        return eventsData.filter((event: EventModel): boolean => EventService.matchesResource(event, { groupOrder } as never, resources));
    }
    return index.get(groupOrder.join('/')) ?? [];
};

interface SharedIndexEntry {
    resources: SchedulerResource[] | undefined;
    index: Map<string, EventModel[]>;
}

/**
 * Builds the resource-path index used by grouped vertical views: `groupOrder.join('/')` to the events
 * `EventService.matchesResource` accepts for that path, in event order. It reuses the Timeline index and removes the
 * duplicate entries that arise when an event lists the same resource id twice.
 *
 * @private
 * @param {EventModel[]} [eventsData] The complete event collection.
 * @param {SchedulerResource[]} [resources] The resource configuration that defines the grouping levels.
 * @returns {Map<string, EventModel[]>} Events per resource path.
 */
const buildVerticalResourceEventIndex: (
    eventsData?: EventModel[], resources?: SchedulerResource[]
) => Map<string, EventModel[]> = (
    eventsData?: EventModel[], resources?: SchedulerResource[]
): Map<string, EventModel[]> => {
    const index: Map<string, EventModel[]> = buildResourceEventIndex(eventsData, resources);
    index.forEach((bucket: EventModel[], key: string): void => {
        const unique: Set<EventModel> = new Set<EventModel>(bucket);
        if (unique.size !== bucket.length) { index.set(key, Array.from(unique)); }
    });
    return index;
};

const sharedIndexes: WeakMap<EventModel[], SharedIndexEntry> = new WeakMap<EventModel[], SharedIndexEntry>();

/**
 * Returns the resource event index for an event collection, built once per `(eventsData, resources)` pair and shared by every
 * vertical pipeline (time slots, all-day row, Month rows). A new `eventsData` array (CRUD, a lazy-loaded block merging in)
 * or a new `resources` array yields a new index, so a stale index is never served.
 *
 * @private
 * @param {EventModel[]} [eventsData] The complete event collection.
 * @param {SchedulerResource[]} [resources] The resource configuration that defines the grouping levels.
 * @returns {Map<string, EventModel[]>} Events per resource path.
 */
export const getSharedResourceEventIndex: (
    eventsData?: EventModel[], resources?: SchedulerResource[]
) => Map<string, EventModel[]> = (
    eventsData?: EventModel[], resources?: SchedulerResource[]
): Map<string, EventModel[]> => {
    if (!eventsData) { return buildVerticalResourceEventIndex(eventsData, resources); }
    const cached: SharedIndexEntry | undefined = sharedIndexes.get(eventsData);
    if (cached && cached.resources === resources) { return cached.index; }
    const index: Map<string, EventModel[]> = buildVerticalResourceEventIndex(eventsData, resources);
    sharedIndexes.set(eventsData, { resources, index });
    return index;
};

/**
 * Maps `groupIndex` to its leaf resource.
 *
 * @private
 * @template L Leaf shape.
 * @param {L[]} leaves The leaf resources.
 * @returns {Map<number, L>} Leaves by group index.
 */
export const mapLeavesByGroupIndex: <L extends { groupIndex?: number }>(leaves: L[]) => Map<number, L> =
    <L extends { groupIndex?: number }>(leaves: L[]): Map<number, L> => {
        const map: Map<number, L> = new Map<number, L>();
        (leaves ?? []).forEach((leaf: L): void => {
            if (typeof leaf.groupIndex === 'number') { map.set(leaf.groupIndex, leaf); }
        });
        return map;
    };

/**
 * Returns the events of one leaf that fall in the render range, taken from the index. Equivalent to
 * `filterEventsByDateRange(eventsData, dates).filter(e => matchesResource(e, leaf, resources))`, in event order.
 *
 * @private
 * @param {Map<string, EventModel[]>} index The shared resource event index.
 * @param {EventModel[]} eventsData The complete event collection.
 * @param {Array<string | number>} [groupOrder] The leaf's resource path.
 * @param {SchedulerResource[]} [resources] The resource configuration.
 * @param {Date[]} renderDates The rendered dates.
 * @returns {EventModel[]} The leaf's events in range.
 */
export const getLeafRangeEvents: (
    index: Map<string, EventModel[]>, eventsData: EventModel[], groupOrder: (string | number)[] | undefined,
    resources: SchedulerResource[] | undefined, renderDates: Date[]
) => EventModel[] = (
    index: Map<string, EventModel[]>, eventsData: EventModel[], groupOrder: (string | number)[] | undefined,
    resources: SchedulerResource[] | undefined, renderDates: Date[]
): EventModel[] => EventService.filterEventsByDateRange(
    getColumnSourceEvents(index, eventsData, groupOrder, resources), renderDates
);

/**
 * Inputs of `getMaxEventsPerCell`.
 *
 * @private
 */
interface MaxEventsPerCellInput {
    leaves: Array<{ groupIndex?: number; groupOrder?: (string | number)[] }>;
    resources?: SchedulerResource[];
    eventsData: EventModel[];
    index: Map<string, EventModel[]>;
    renderDates: Date[];
    /** `month` mirrors `EventService.processDayEvents`; `allDay` mirrors the all-day collection of `useAllDayEvents`. */
    mode: 'month' | 'allDay';
    /** All-day mode only: the eligibility predicate applied after the range filter. */
    isEligible?: (event: EventModel) => boolean;
}

const addCellCounts: (
    event: EventModel, renderDates: Date[], mode: 'month' | 'allDay', counts: Map<string, number>
) => void = (event: EventModel, renderDates: Date[], mode: 'month' | 'allDay', counts: Map<string, number>): void => {
    if (!event.startTime || !event.endTime || event.isBlock) { return; }
    const bump: (key: string) => void = (key: string): void => { counts.set(key, (counts.get(key) ?? 0) + 1); };
    if (!EventService.isMultiDayEvent(event)) {
        bump(DateService.generateDateKey(event.startTime));
        return;
    }
    const startDate: Date = DateService.normalizeDate(event.startTime);
    const endDate: Date = DateService.normalizeDate(event.endTime);
    if (mode === 'month') {
        const includeEndMidnight: boolean = event.isAllDay ? true : !DateService.isMidnight(event.endTime);
        for (const date of renderDates) {
            const current: Date = DateService.normalizeDate(date);
            if (current >= startDate && (current < endDate || (current.getTime() === endDate.getTime() && includeEndMidnight))) {
                bump(DateService.generateDateKey(current));
            }
        }
        return;
    }
    const renderEndDate: Date = (!event.isAllDay && DateService.isMidnight(event.endTime)) ? DateService.addDays(endDate, -1) : endDate;
    for (const date of renderDates) {
        const current: Date = DateService.normalizeDate(date);
        if (current >= startDate && current <= renderEndDate) { bump(DateService.generateDateKey(current)); }
    }
};

/**
 * The largest number of non-block events any single date cell of any leaf resource holds. It counts the events that
 * `EventService.processDayEvents` (Month) or the all-day collection would place in each cell, without assigning lanes, so it
 * gives the same maximum as the full per-resource pipeline at a fraction of the cost. It reads only the events currently in
 * `eventsData`, so for lazily loaded data it describes what has been loaded, as the full pipeline does.
 *
 * @private
 * @param {MaxEventsPerCellInput} input Leaves, data, index, dates and the counting mode.
 * @returns {number} The maximum cell count.
 */
export const getMaxEventsPerCell: (input: MaxEventsPerCellInput) => number = (input: MaxEventsPerCellInput): number => {
    const { leaves, resources, eventsData, index, renderDates, mode, isEligible } = input;
    if (!renderDates?.length || !eventsData?.length || !leaves?.length) { return 0; }
    let max: number = 0;
    for (const leaf of leaves) {
        if (typeof leaf.groupIndex !== 'number') { continue; }
        const inRange: EventModel[] = getLeafRangeEvents(index, eventsData, leaf.groupOrder, resources, renderDates);
        const counts: Map<string, number> = new Map<string, number>();
        for (const event of inRange) {
            if (mode === 'allDay' && isEligible && !isEligible(event)) { continue; }
            addCellCounts(event, renderDates, mode, counts);
        }
        counts.forEach((count: number): void => { if (count > max) { max = count; } });
    }
    return max;
};
