import { Predicate, Query, QueryOptions, DataResult } from '@syncfusion/react-data';

/**
 * Represents one cached page response for the custom data binding paging cache.
 *
 * The `queryContext` is stored in the shape produced by reading the
 * result-affecting entries of `Query.queries`, per the DataManager
 * `enableCache` query-context reference (`react-data/src/manager.ts:360-399`):
 * sorts (direction + fieldName), groups (fieldName), searches (searchKey),
 * and filters (field + operator + value, recursive for complex predicates).
 */
export interface CacheEntry<T> {
    /** Page start index the response was produced for. */
    skip: number;
    /** Page size the response was produced for. */
    take: number;
    /**
     * Snapshot of the query-context descriptors used to build the cache key.
     * Composition mirrors the DataManager reference; only result-affecting
     * components (sorts, groups, searches, filters) are captured — paging
     * parameters live in `skip`/`take`.
     */
    queryContext: {
        sorts: { direction: string; fieldName: string }[];
        groups: string[];
        searches: { searchKey: string | number | boolean }[];
        filters: { field: string | string[]; operator: string; value: string | number | Date | boolean | Predicate | Predicate[]; }[];
    };
    /** Page records returned by the custom binding response. */
    records: T[];
    /** Total record count returned by the custom binding response. */
    totalCount?: number;
    /**
     * Full response payload as served by the app (shallow copy). Preserves the
     * infinite-scroll continuation fields (`@odata.nextLink`, `next`, `hasMore`,
     * `pageInfo`, ...) so a cache hit replays the same end-of-data signal.
     */
    response?: Object;
}

/**
 * Map-based paging cache bound to the Grid instance. Keys are deterministic
 * strings produced by `generateCacheKey` (skip + take + query context).
 * There is no TTL, size limit, or LRU eviction — this mirrors the DataManager
 * enableCache path (react-data/src/manager.ts:402-410), which has none.
 * `timeTillExpiration` and `cachingPageSize` belong to the separate
 * `enableCaching`/CacheAdaptor path (react-data/src/manager.ts:149-151).
 * Unlike the DataManager (localStorage), this cache lives only in memory and
 * requires no serialization of user records.
 *
 * @template T The record type of the custom-binding response.
 */
export type PagingCache<T> = Map<string, CacheEntry<T>>;

/** Query-context snapshot shape used for cache keys (see CacheEntry). */
type QueryContextSnapshot = CacheEntry<never>['queryContext'];

/**
 * Extracts the paging parameters (skip, take) from a Query.
 *
 * The Grid's generateQuery produces either an onPage entry - page of pageIndex
 * and pageSize, see react-data/src/query.ts:411 - or an onSkip entry
 * (react-data/src/query.ts:464). Both are read
 * here so the key address is normalized regardless of which operation the
 * Grid used. `take` is always included in the key so a page-size change can
 * never alias an existing entry (the DataManager key uses `pageIndex` or
 * `skip` alone, `react-data/src/manager.ts:394-398`).
 *
 * @param {Query} query - The generated query to read paging entries from.
 * @returns {Object} The normalized page address (skip and take).
 */
const getPagingArgs: (query: Query) => { skip: number; take: number } = (query: Query): { skip: number; take: number } => {
    const singles: { [key: string]: QueryOptions } = {};
    for (const q of query.queries as QueryOptions[]) {
        if ((q.fn === 'onPage' || q.fn === 'onSkip') && singles[`${q.fn}`] === undefined) {
            singles[`${q.fn}`] = q.e as QueryOptions;
        }
    }
    let skip: number = 0;
    let take: number = 0;
    if (singles.onPage) {
        skip = ((singles.onPage.pageIndex - 1) * singles.onPage.pageSize) || 0;
        take = singles.onPage.pageSize || 0;
    } else if (singles.onSkip) {
        skip = singles.onSkip.nos || 0;
    }
    return { skip, take };
};

/**
 * Serializes one predicate per the DataManager filter composition
 * (`react-data/src/manager.ts:376-388`): `field` + `operator` + `value` for
 * simple predicates, recursive for complex (`isComplex`) predicates, joined
 * with the predicate condition.
 *
 * @param {Predicate} predicate - The filter predicate to serialize.
 * @param {string[]} parts - Accumulator for the serialized fragments.
 * @returns {void}
 */
const serializeFilter: (predicate: Predicate, parts: string[]) => void = (predicate: Predicate, parts: string[]): void => {
    const p: QueryOptions = predicate as unknown as QueryOptions;
    if (p.isComplex) {
        parts.push(`${p.condition}`);
        for (const sub of p.predicates) {
            serializeFilter(sub, parts);
        }
    } else {
        parts.push(`${p.field}${p.operator}${p.value}`);
    }
};

/**
 * Reads the query-context descriptors from a Query, following the DataManager
 * `enableCache` reference composition (`react-data/src/manager.ts:360-399`).
 * Paging entries are intentionally excluded — the address is (skip, take).
 *
 * @param {Query} query - The generated query to read context descriptors from.
 * @returns {QueryContextSnapshot} The query-context snapshot used for key generation.
 */
export const getQueryContext: (query: Query) => QueryContextSnapshot =
    (query: Query): QueryContextSnapshot => {
        const context: QueryContextSnapshot = {
            sorts: [], groups: [], searches: [], filters: []
        };
        for (const q of query.queries as QueryOptions[]) {
            const e: QueryOptions = (q.e ?? q) as QueryOptions;
            switch (q.fn) {
            case 'onSortBy':
                context.sorts.push({ direction: `${e.direction}`, fieldName: `${e.fieldName}` });
                break;
            case 'onGroup':
                context.groups.push(`${e.fieldName}`);
                break;
            case 'onSearch':
                context.searches.push({ searchKey: e.searchKey });
                break;
            case 'onWhere': {
                const parts: string[] = [];
                serializeFilter(e as unknown as Predicate, parts);
                context.filters.push({
                    field: `${e.isComplex ? e.condition : e.field}`,
                    operator: `${e.isComplex ? '' : e.operator}`,
                    value: parts.join('')
                });
                break;
            }
            default:
                break;
            }
        }
        return context;
    };

/**
 * Generates a deterministic cache key composed of the page address
 * (`skip` AND `take` — both paging parameters, so a page-size change always
 * yields a distinct key) and the query context (sorts, groups, searches,
 * filters — per the DataManager `enableCache` reference composition,
 * `react-data/src/manager.ts:360-399`). This is not an exact DataManager key
 * match: the DataManager's page-address component is `pageIndex` or `skip`
 * alone (`react-data/src/manager.ts:394-398`).
 *
 * @param {number} skip - Page start index.
 * @param {number} take - Page size; a change always yields a distinct key.
 * @param {QueryContextSnapshot} queryContext - Query-context snapshot (sorts, groups, searches, filters).
 * @returns {string} The same string for the same (skip, take, query context); different whenever any component differs.
 */
export const generateCacheKey: (skip: number, take: number, queryContext: QueryContextSnapshot) => string =
    (skip: number, take: number, queryContext: QueryContextSnapshot): string => {
        const sorts: string = (queryContext?.sorts || []).map((s: { direction: string; fieldName: string }) =>
            `${s.direction}${s.fieldName}`).join('');
        const groups: string = (queryContext?.groups || []).join('');
        const searches: string = (queryContext?.searches || []).map((s: { searchKey: string | number | boolean }) =>
            `${s.searchKey}`).join('');
        const filters: string = (queryContext?.filters || []).map(
            (f: { field: string | string[]; operator: string; value: string | number | Date | boolean | Predicate | Predicate[] }) =>
                `${f.field}${f.operator}${f.value}`).join('');
        return `${skip}:${take}:${sorts}|${groups}|${searches}|${filters}`;
    };

/**
 * Returns the cached entry for the given key, or null on a miss.
 * No expiration check exists — the DataManager `enableCache` path has none
 * (`react-data/src/manager.ts:402-410`).
 *
 * @param {string} cacheKey - The cache key produced by `generateCacheKey`.
 * @param {PagingCache<T>} cache - The paging cache bound to the Grid instance.
 * @returns {CacheEntry<T> | null} The cached entry, or null when absent.
 */
export const getCachedResponse: <T>(cacheKey: string, cache: PagingCache<T>) => CacheEntry<T> | null =
    <T>(cacheKey: string, cache: PagingCache<T>): CacheEntry<T> | null => {
        return cache.get(cacheKey) ?? null;
    };

/**
 * Stores a page response in the cache. No size limits and no LRU eviction —
 * the DataManager `enableCache` path has none.
 *
 * @param {string} cacheKey - The cache key produced by `generateCacheKey`.
 * @param {CacheEntry<T>} entry - The page response to store.
 * @param {PagingCache<T>} cache - The paging cache bound to the Grid instance.
 * @returns {void}
 */
export const setCachedResponse: <T>(cacheKey: string, entry: CacheEntry<T>, cache: PagingCache<T>) => void =
    <T>(cacheKey: string, entry: CacheEntry<T>, cache: PagingCache<T>): void => {
        cache.set(cacheKey, entry);
    };

/**
 * Clears the cache when the query-context portion of the key differs from the
 * previous one, mirroring the DataManager `generateKey` reset behavior
 * (`react-data/src/manager.ts:389-393`). When the context key changes, the
 * entire cache is reset; subsequent page requests repopulate it under the new
 * context.
 *
 * @param {string} queryContextKey - The current query-context key.
 * @param {string} previousKey - The previously seen query-context key (undefined on first use).
 * @param {PagingCache<T>} cache - The paging cache bound to the Grid instance.
 * @returns {boolean} true when the cache was cleared (context changed), false otherwise.
 */
export const clearCacheOnQueryContextChange: <T>(queryContextKey: string, previousKey: string, cache: PagingCache<T>) => boolean =
    <T>(queryContextKey: string, previousKey: string, cache: PagingCache<T>): boolean => {
        if (previousKey !== undefined && previousKey !== null && previousKey !== queryContextKey) {
            cache.clear();
            return true;
        }
        return false;
    };

/**
 * Checks whether a custom-binding response should be cached. The response must
 * carry a page-records collection; the total count is optional (infinite scrolling) but, when present, must be numeric; failed responses
 * (the DataManager rejects its cache key on failure,
 * `react-data/src/manager.ts:949-953`) or malformed payloads must not be
 * cached.
 *
 * @param {DataResult} response - The custom-binding response payload.
 * @returns {boolean} true when the response carries page records and a numeric or absent count.
 */
export const isCacheableResponse: (response: DataResult) => boolean =
    (response: DataResult): boolean => {
        if (response === null || response === undefined) {
            return false;
        }
        if (!Array.isArray(response.result)) {
            return false;
        }
        return response.count === undefined || response.count === null || typeof response.count === 'number';
    };

/**
 * Extracts the paging parameters (skip, take) from the generated Query.
 * Exposed for the cache integration in `useData`.
 *
 * @param {Query} query - The generated query to read paging entries from.
 * @returns {Object} The normalized page address (skip and take).
 */
export const getQueryPagingArgs: (query: Query) => { skip: number; take: number } = getPagingArgs;

/**
 * Builds the payload returned on a cache hit. The original response (including
 * continuation-token fields) is replayed; `result`/`count` come from the entry.
 *
 * @param {CacheEntry<T>} entry - The cached entry.
 * @returns {DataResult} The response to hand back to the Grid.
 */
export const toCachedResponse: <T>(entry: CacheEntry<T>) => DataResult =
    <T>(entry: CacheEntry<T>): DataResult => {
        const payload: DataResult = { ...(entry.response as DataResult), result: entry.records };
        if (entry.totalCount !== undefined) {
            payload.count = entry.totalCount;
        }
        return payload;
    };
