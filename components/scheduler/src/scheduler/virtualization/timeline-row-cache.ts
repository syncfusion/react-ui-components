import { isNullOrUndefined } from '@syncfusion/react-base';
import { EventModel, SchedulerResource } from '../types/scheduler-types';
import { TimelineResourceRowMeta } from '../services/ResourceGroupingService';

export interface TimelineRenderContext {
    view: string;
    renderDatesKey: string;
    interval?: number;
    timeScaleKey: string;
    timezone?: string;
    ignoreWhitespace?: boolean;
    timeFormat?: string;
    locale?: string;
    headerRows?: unknown[];
    startHour: string;
    endHour: string;
    eventHeight: number;
    maxEventsStack?: number;
    rowAutoHeight: boolean;
    isRtl: boolean;
}

export interface TimelineResourceRowCacheEntry<T> {
    resourceKey: string;
    renderContextKey: string;
    value: T;
}

export const getTimelineResourceKey: (row: TimelineResourceRowMeta) => string = (
    row: TimelineResourceRowMeta
): string => {
    const resourceId: unknown = row.resource?.idField && row.resourceData
        ? row.resourceData[row.resource.idField]
        : undefined;
    const resourceName: string = row.resource?.name ?? '';
    const groupOrder: string = (row.groupOrder ?? []).join('/');
    return `${resourceName}:${String(resourceId ?? '')}/${groupOrder}`;
};

export const getTimelineRenderContextKey: (context: TimelineRenderContext) => string = (
    context: TimelineRenderContext
): string => JSON.stringify(context);

export const getTimelineRowCacheKey: (
    row: TimelineResourceRowMeta, context: TimelineRenderContext
) => string = (row: TimelineResourceRowMeta, context: TimelineRenderContext): string =>
    `${getTimelineResourceKey(row)}|${getTimelineRenderContextKey(context)}`;

const eventIdentityMap: WeakMap<EventModel, number> = new WeakMap<EventModel, number>();
let nextEventIdentity: number = 0;

export const getTimelineEventSignature: (events: EventModel[]) => string = (events: EventModel[]): string =>
    events.map((event: EventModel): string => {
        let identity: number | undefined = eventIdentityMap.get(event);
        if (identity === undefined) {
            identity = ++nextEventIdentity;
            eventIdentityMap.set(event, identity);
        }
        const content: Array<[string, unknown]> = Object.keys(event).sort().map((field: string) => {
            const value: unknown = (event as Record<string, unknown>)[field as string];
            return [field, value instanceof Date ? value.getTime() : value];
        });
        let renderFields: string;
        try {
            renderFields = JSON.stringify(content);
        } catch {
            renderFields = JSON.stringify([
                event.subject, event.isAllDay, event.isReadonly, event.isBlock,
                event.recurrenceRule, event.recurrenceException, event.recurrenceID
            ]);
        }
        return `${identity}:${event.guid ?? event.id ?? ''}:${event.startTime?.getTime() ?? 0}-${event.endTime?.getTime() ?? 0}:${renderFields}`;
    }).join(',');

/**
 * Cache of per-resource-row computed results, keeping only the latest render context of each resource, keyed by stable
 *
 * @private
 */
export class TimelineRowCache<T> {
    private readonly entries: Map<string, TimelineResourceRowCacheEntry<T>> = new Map();
    public get(key: string): TimelineResourceRowCacheEntry<T> | undefined {
        const entry: TimelineResourceRowCacheEntry<T> | undefined = this.entries.get(key);
        if (entry) {
            this.entries.delete(key);
            this.entries.set(key, entry);
        }
        return entry;
    }

    public set(key: string, entry: TimelineResourceRowCacheEntry<T>): void {
        // Entries of the same resource under another render context (date range, view, timezone, ...) are stale.
        this.deleteResource(entry.resourceKey);
        this.entries.set(key, entry);
    }

    public deleteResource(resourceKey: string): void {
        for (const [key, entry] of this.entries) {
            if (entry.resourceKey === resourceKey) {
                this.entries.delete(key);
            }
        }
    }

    public hasResource(resourceKey: string): boolean {
        for (const entry of this.entries.values()) {
            if (entry.resourceKey === resourceKey) {
                return true;
            }
        }
        return false;
    }

    public clear(): void {
        this.entries.clear();
    }

    public get size(): number {
        return this.entries.size;
    }
}

/**
 * Builds a resource-path lookup index so timeline virtualization can retrieve a resource
 * row's events in O(1) instead of scanning the complete event collection per row.
 *
 * The index key mirrors `EventService.matchesResource` exactly: for every event, the
 * cartesian product of its resource-field values (one id per grouping level) is registered,
 * so `index.get(groupOrder.join('/'))` returns precisely the events `matchesResource` would.
 *
 * @param {EventModel[]} [eventsData] - Complete event collection for the active view
 * @param {SchedulerResource[]} [resources] - Resource configurations (defines field mappings)
 * @returns {Map<string, EventModel[]>} Lookup keyed by `groupOrder.join('/')`
 *
 * @private
 */
export const buildResourceEventIndex: (
    eventsData?: EventModel[],
    resources?: SchedulerResource[]
) => Map<string, EventModel[]> = (
    eventsData?: EventModel[],
    resources?: SchedulerResource[]
): Map<string, EventModel[]> => {
    const index: Map<string, EventModel[]> = new Map<string, EventModel[]>();
    if (!eventsData || eventsData.length === 0 || !resources || resources.length === 0) {
        return index;
    }
    for (const event of eventsData) {
        let paths: string[][] = [[]];
        let hasMissingLevel: boolean = false;
        for (let i: number = 0; i < resources.length; i++) {
            const eventResourceValue: string | number | (string | number)[] =
                event[resources[parseInt(i.toString(), 10)].field] as string | number | (string | number)[];
            if (isNullOrUndefined(eventResourceValue)) {
                hasMissingLevel = true;
                break;
            }
            const ids: (string | number)[] = Array.isArray(eventResourceValue)
                ? eventResourceValue as (string | number)[] : [eventResourceValue as string | number];
            const nextPaths: string[][] = [];
            for (const path of paths) {
                for (const id of ids) {
                    nextPaths.push([...path, String(id)]);
                }
            }
            paths = nextPaths;
        }
        if (hasMissingLevel) {
            continue;
        }
        for (const path of paths) {
            const key: string = path.join('/');
            const bucket: EventModel[] | undefined = index.get(key);
            if (bucket) {
                bucket.push(event);
            } else {
                index.set(key, [event]);
            }
        }
    }
    return index;
};
