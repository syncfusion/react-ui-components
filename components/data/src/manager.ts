/* eslint-disable valid-jsdoc */
/* eslint-disable security/detect-object-injection */
import { IFetch, Fetch } from '@syncfusion/react-base';
import { extend, isNullOrUndefined } from '@syncfusion/react-base';
import { DataUtil, Aggregates, Group } from './util';
import { Predicate, Query, QueryOptions } from './query';
import { ODataAdaptor, JsonAdaptor, CacheAdaptor, RemoteSaveAdaptor, RemoteOptions, CustomDataAdaptor, DataResult, Requests } from './adaptors';
/**
 * Provides data management capabilities for local and remote data sources.
 *
 * Supports CRUD operations, query execution, and data transformation through adaptors.
 * Commonly used with components that require structured data handling, such as grids, lists, and more.
 */
export class DataManager {
    /** @hidden */
    public adaptor: AdaptorOptions;
    /** @hidden */
    public defaultQuery: Query;
    /** @hidden */
    public dataSource: DataOptions;
    /** @hidden */
    public dateParse: boolean = true;
    /** @hidden */
    public timeZoneHandling: boolean = true;
    /** @hidden */
    public ready: Promise<Response>;
    /** @hidden */
    public get moduleName(): string { return 'datamanager' };
    private isDataAvailable: boolean;
    private persistQuery: object = {};
    private isInitialLoad: boolean = false;
    private requests: IFetch[] = [];
    private fetchDeffered: Deferred;
    private fetchReqOption: IFetch;
    private guidId: string;
    private previousCacheQuery: string;
    private isEnableCache: boolean = false;
    private cacheQuery: string;
    /** @hidden */
    public currentViewData: ReturnOption;

    /**
     * Constructor for DataManager class
     *
     * @param {DataOptions|JSON[]} dataSource?
     * @param {Query} query?
     * @param {AdaptorOptions|string} adaptor?
     * @param dataSource
     * @param query
     * @param adaptor
     * @hidden
     */
    constructor(dataSource?: DataOptions | JSON[] | Object[], query?: Query, adaptor?: AdaptorOptions | string) {
        this.isInitialLoad = true;
        this.isEnableCache = false;
        if (!dataSource && !this.dataSource) {
            dataSource = [];
        }
        adaptor = adaptor || (dataSource as DataOptions).adaptor;
        if (dataSource && (dataSource as DataOptions).timeZoneHandling === false) {
            this.timeZoneHandling = (dataSource as DataOptions).timeZoneHandling;
        }
        let data: DataOptions;
        if (dataSource instanceof Array) {
            data = {
                json: dataSource,
                offline: true
            };
        } else if (typeof dataSource === 'object') {
            if (!dataSource.json) {
                dataSource.json = [];
            }
            if (!dataSource.enablePersistence) {
                dataSource.enablePersistence = false;
            }
            if (!dataSource.id) {
                dataSource.id = '';
            }
            if (!dataSource.ignoreOnPersist) {
                dataSource.ignoreOnPersist = [];
            }
            data = {
                url: dataSource.url,
                insertUrl: dataSource.insertUrl,
                removeUrl: dataSource.removeUrl,
                updateUrl: dataSource.updateUrl,
                crudUrl: dataSource.crudUrl,
                batchUrl: dataSource.batchUrl,
                json: dataSource.json,
                headers: dataSource.headers,
                accept: dataSource.accept,
                data: dataSource.data,
                enableCache: dataSource.enableCache,
                timeTillExpiration: dataSource.timeTillExpiration,
                cachingPageSize: dataSource.cachingPageSize,
                enableCaching: dataSource.enableCaching,
                requestType: dataSource.requestType,
                key: dataSource.key,
                crossDomain: dataSource.crossDomain,
                jsonp: dataSource.jsonp,
                dataType: dataSource.dataType,
                offline: dataSource.offline !== undefined ? dataSource.offline
                    : dataSource.adaptor instanceof RemoteSaveAdaptor || dataSource.adaptor instanceof CustomDataAdaptor ?
                        false : dataSource.url ? false : true,
                requiresFormat: dataSource.requiresFormat,
                enablePersistence: dataSource.enablePersistence,
                id: dataSource.id,
                ignoreOnPersist: dataSource.ignoreOnPersist
            };
        } else {
            DataUtil.throwError('DataManager: Invalid arguments');
        }
        if (data.requiresFormat === undefined && !DataUtil.isCors()) {
            data.requiresFormat = isNullOrUndefined(data.crossDomain) ? true : data.crossDomain;
        }
        if (data.dataType === undefined) {
            data.dataType = 'json';
        }
        this.isEnableCache = data.enableCache;
        this.dataSource = data;
        this.defaultQuery = query;
        if (this.dataSource.enablePersistence && this.dataSource.id) {
            window.addEventListener('unload', this.setPersistData.bind(this));
        }

        if (data.url && data.offline && !data.json.length) {
            this.isDataAvailable = false;
            this.adaptor = <AdaptorOptions>adaptor || new ODataAdaptor();
            this.dataSource.offline = false;
            this.ready = this.executeQuery(query || new Query());
            this.ready.then((e: ReturnOption) => {
                this.dataSource.offline = true;
                this.isDataAvailable = true;
                data.json = (<Object[]>e.result);
                this.adaptor = new JsonAdaptor();
            });
        } else {
            this.adaptor = data.offline ? new JsonAdaptor() : new ODataAdaptor();
        }
        if (!data.jsonp && this.adaptor instanceof ODataAdaptor) {
            data.jsonp = 'callback';
        }
        this.adaptor = <AdaptorOptions>adaptor || this.adaptor;
        if (this.isEnableCache) {
            this.guidId = DataUtil.getGuid('cacheAdaptor');
            const obj: Object = { keys: [], results: [] };
            window.localStorage.setItem(this.guidId, JSON.stringify(obj));
        }
        if (data.enableCaching) {
            this.adaptor = new CacheAdaptor(<CacheAdaptor>this.adaptor, data.timeTillExpiration, data.cachingPageSize);
        }
        return this;
    }

    /**
     * Get the queries maintained in the persisted state.
     *
     * @private
     * @param {string} id - The identifier of the persisted query to retrieve.
     * @returns {object} The persisted data object.
     */
    public getPersistedData(id?: string): object {
        const persistedData: string = localStorage.getItem(id || this.dataSource.id);
        return JSON.parse(persistedData);
    }

     /**
     * Set the queries to be maintained in the persisted state.
     *
     * @private
     * @param {Event} e - The event parameter that triggers the setPersistData method.
     * @param {string} id - The identifier of the persisted query to set.
     * @param {object} persistData - The data to be persisted.
     * @returns {void} .
     */
    public setPersistData(e: Event, id?: string, persistData?:object): void {
        localStorage.setItem(id || this.dataSource.id, JSON.stringify(persistData || this.persistQuery));
    }

    private setPersistQuery(query: Query): Query {
        const persistedQuery: object = this.getPersistedData();
        if (this.isInitialLoad && persistedQuery && Object.keys(persistedQuery).length) {
            this.persistQuery = persistedQuery;
            (this.persistQuery as Query).queries = (this.persistQuery as Query).queries.filter((query: QueryOptions) => {
                if (this.dataSource.ignoreOnPersist && this.dataSource.ignoreOnPersist.length) {
                    if (query.fn && this.dataSource.ignoreOnPersist.some((keyword: string) => query.fn === keyword)) {
                        return false; // Exclude the matching query
                    }
                }

                if (query.fn === 'onWhere') {
                    const { e } = query;
                    if (e && e.isComplex && e.predicates instanceof Array) {
                        const allPredicates: Predicate[] = e.predicates.map((predicateObj: Predicate) => {
                            if (predicateObj.predicates && predicateObj.predicates instanceof Array) {
                                // Process nested predicate array
                                const nestedPredicates: Predicate[] = predicateObj.predicates.map((nestedPredicate: Predicate) => {
                                    const { field, operator, value, ignoreCase, ignoreAccent, matchCase, filterComparer } = nestedPredicate;
                                    return new Predicate(field, operator, value, ignoreCase, ignoreAccent, matchCase, false, filterComparer);
                                });
                                return predicateObj.condition === 'and' ? Predicate.and(nestedPredicates) : Predicate.or(nestedPredicates);
                            } else {
                                // Process individual predicate
                                const { field, operator, value, ignoreCase, ignoreAccent, matchCase, filterComparer } = predicateObj;
                                return new Predicate(field, operator, value, ignoreCase, ignoreAccent, matchCase, false, filterComparer);
                            }
                        });
                        query.e = new Predicate(allPredicates[0], e.condition, allPredicates.slice(1));
                    }
                }
                return true; // Keep all other queries
            });
            const newQuery: Query = extend(new Query(), this.persistQuery) as Query;
            this.isInitialLoad = false;
            return (newQuery);
        }
        else {
            this.persistQuery = query;
            this.isInitialLoad = false;
            return query;
        }
    }

    /**
     * Overrides DataManager's default query with given query.
     *
     * @private
     * @param  {Query} query - Defines the new default query.
     */
    public setDefaultQuery(query: Query): DataManager {
        this.defaultQuery = query;
        return this;
    }

    /**
     * Executes the specified query against the local data source.
     *
     * If no query is provided, the default query is used. Throws an error if neither is available.
     *
     * @param {Query} query - Defines the query used to retrieve data from the local source.
     *
     * @return {Object[]} - Returns the result set after applying the query to the local data.
     */
    public executeLocal(query?: Query): Object[] {
        if (!this.defaultQuery && !(query instanceof Query)) {
            DataUtil.throwError('DataManager - executeLocal() : A query is required to execute');
        }

        if (!this.dataSource.json) {
            DataUtil.throwError('DataManager - executeLocal() : Json data is required to execute');
        }

        if (this.dataSource.enablePersistence && this.dataSource.id) {
            query = this.setPersistQuery(query);
        }

        query = query || this.defaultQuery;
        
        const result: ReturnOption = this.adaptor.processQuery(this, query);

        if (query.subQuery) {
            const from: string = query.subQuery.fromTable;
            const lookup: Object = query.subQuery.lookups;
            const res: [{ [key: string]: Object[] }] = query.isCountRequired ? <[{ [key: string]: Object[] }]>result.result :
                <[{ [key: string]: Object[] }]>result;

            if (lookup && lookup instanceof Array) {
                DataUtil.buildHierarchy(query.subQuery.fKey, from, res as Group, lookup as Group, query.subQuery.key);
            }

            for (let j: number = 0; j < res.length; j++) {
                if (res[j][from] instanceof Array) {
                    res[j] = extend({}, {}, res[j]) as { [key: string]: Object[] };
                    res[j][from] = this.adaptor.processResponse(
                        query.subQuery.using(new DataManager(res[j][from].slice(0) as JSON[])).executeLocal(),
                        this, query);
                }
            }
        }
        return this.adaptor.processResponse(result, this, query);
    }

    /**
     * Executes the specified query against either a local or remote data source.
     *
     * The operation is asynchronous and returns a `Promise` that resolves or rejects once the action is completed.
     * If a function is passed instead of a query, it is treated as the `done` callback.
     *
     * @param {Query | Function} query - Defines the query used to retrieve data, or a callback function.
     * @param {Function} done - Specifies the callback function triggered when the `Promise` is resolved.
     * @param {Function} fail - Specifies the callback function triggered when the `Promise` is rejected.
     * @param {Function} always - Specifies the callback function triggered when the `Promise` is either resolved or rejected.
     *
     * @return {Promise<Response>} - Returns a `Promise` that resolves with the query result or rejects with an error.
     */
    public executeQuery(query: Query | Function, done?: Function, fail?: Function, always?: Function): Promise<Response> {
        const makeRequest: string = 'makeRequest';
        if (this.dataSource.enablePersistence && this.dataSource.id) {
            query = this.setPersistQuery(query as Query);
        }
        if (typeof query === 'function') {
            always = fail;
            fail = done;
            done = <Function>query;
            query = null;
        }

        if (!query) {
            query = this.defaultQuery;
        }

        if (!(query instanceof Query)) {
            DataUtil.throwError('DataManager - executeQuery() : A query is required to execute');
        }

        const deffered: Deferred = new Deferred();
        let args: Object = { query: query };

        if (!this.dataSource.offline && (this.dataSource.url !== undefined && this.dataSource.url !== '')
            || (!isNullOrUndefined(this.adaptor[makeRequest])) || this.isCustomDataAdaptor(this.adaptor)) {
            const result: ReturnOption = this.isEnableCache ? this.processQuery(query as Query) :  this.adaptor.processQuery(this, query);
            if (!isNullOrUndefined(this.adaptor[makeRequest])) {
                this.adaptor[makeRequest](result, deffered, args, <Query>query);
            } else if (!isNullOrUndefined(result.url) || this.isCustomDataAdaptor(this.adaptor)) {
                this.requests = [];
                this.makeRequest(result, deffered, args, <Query>query);
            } else {
                args = DataManager.getDeferedArgs(<Query>query, result as ReturnOption, args as ReturnOption, this.isEnableCache);
                deffered.resolve(args);
            }
        } else {
            DataManager.nextTick(
                () => {
                    const res: Object[] = this.executeLocal(<Query>query);
                    args = DataManager.getDeferedArgs(<Query>query, res as ReturnOption, args as ReturnOption, this.isEnableCache);
                    deffered.resolve(args);
                });
        }
        if (done || fail) {
            deffered.promise.then(<(value: Object) => Object> done, <(value: Object) => Object> fail);
        }
        if (always) {
            deffered.promise.then(<(value: Object) => Object> always, <(value: Object) => Object> always);
        }

        return deffered.promise as Promise<Response>;
    }

    protected getQueryRequest(query: Query): Requests {
        const req: Requests = { sorts: [], groups: [], filters: [], searches: [], aggregates: [] };
        req.sorts = Query.filterQueries(query.queries, 'onSortBy');
        req.groups = Query.filterQueries(query.queries, 'onGroup');
        req.filters = Query.filterQueries(query.queries, 'onWhere');
        req.searches = Query.filterQueries(query.queries, 'onSearch');
        req.aggregates = Query.filterQueries(query.queries, 'onAggregates');
        return req;
    }


    private generateKey(url: string, query: Query): string {
        const queries: Requests = this.getQueryRequest(query);
        const singles: Object = Query.filterQueryLists(query.queries, ['onSelect', 'onPage', 'onSkip', 'onTake', 'onRange']);
        let key: string = url;
        const page: string = 'onPage';
        const skip: string = 'onSkip';
        queries.sorts.forEach((obj: QueryOptions) => {
            key += obj.e.direction + obj.e.fieldName;
        });
        queries.groups.forEach((obj: QueryOptions) => {
            key += obj.e.fieldName;
        });
        queries.searches.forEach((obj: QueryOptions) => {
            key += obj.e.searchKey;
        });

        for (let filter: number = 0; filter < queries.filters.length; filter++) {
            const currentFilter: QueryOptions = queries.filters[filter];
            if (currentFilter.e.isComplex) {
                const newQuery: Query = query.clone();
                newQuery.queries = [];
                for (let i: number = 0; i < currentFilter.e.predicates.length; i++) {
                    newQuery.queries.push({ fn: 'onWhere', e: currentFilter.e.predicates[i], filter: query.queries.filter });
                }
                key += currentFilter.e.condition + this.generateKey(url, newQuery);
            } else {
                key += currentFilter.e.field + currentFilter.e.operator + currentFilter.e.value;
            }
        }
        if (!isNullOrUndefined(this.previousCacheQuery) && this.previousCacheQuery !== key) {
            const obj: Object = { keys: [], results: [] };
            window.localStorage.setItem(this.guidId, JSON.stringify(obj));
        }
        this.previousCacheQuery = key;
        if (page in singles) {
            key += singles[page].pageIndex;
        } else if (skip in singles) {
            key += 'skip' + singles[skip].nos;
        }
        return key;
    }

    private processQuery(query: Query): Object {
        const key: string = this.generateKey(this.dataSource.url, query);
        const cachedItems: DataResult = JSON.parse(window.localStorage.getItem(this.guidId));
        const data: DataResult = cachedItems ? cachedItems.results[cachedItems.keys.indexOf(key)] : null;
        if (data != null) {
            return DataUtil.parse.parseJson(data);
        }
        return this.adaptor.processQuery(this, query);
    }

    private static getDeferedArgs(query: Query, result: ReturnOption, args?: ReturnOption, isEnableCache?: boolean): Object {
        if (query.isCountRequired) {
            args.result = result.result;
            args.count = result.count;
            args.aggregates = result.aggregates;
        } else if (isEnableCache && !Array.isArray(result) && result.result &&
            Array.isArray(result.result)) {
            args = {...args, ...result};
        } else {
            args.result = result;
        }
        return args;
    }
    private static nextTick(fn: Function): void {
        /* eslint-disable @typescript-eslint/no-explicit-any */
        // tslint:disable-next-line:no-any
        ((<any>window).setImmediate || window.setTimeout)(fn, 0);
        /* eslint-enable @typescript-eslint/no-explicit-any */
    }
    private extendRequest(url: Object, fnSuccess: Function, fnFail: Function): Object {
        return extend(
            {}, {
                type: 'GET',
                dataType: this.dataSource.dataType,
                crossDomain: this.dataSource.crossDomain,
                jsonp: this.dataSource.jsonp,
                cache: true,
                processData: false,
                onSuccess: fnSuccess,
                onFailure: fnFail
            },
            url);
    }
    // tslint:disable-next-line:max-func-body-length
    private makeRequest(url: ReturnOption, deffered: Deferred, args?: RequestOptions, query?: Query): Object {
        let isSelector: boolean = !!query.subQuerySelector;
        const fnFail: Function = (e: string) => {
            args.error = e;
            deffered.reject(args);
        };
        const process: Function = (
            data: Object, count: number, xhr: Request, request: IFetch, actual: Object,
            aggregates: Aggregates, virtualSelectRecords?: Object, distinctCount?: number) => {
            args.xhr = xhr;
            args.count = count ? parseInt(count.toString(), 10) : 0;
            args.result = data;
            args.request = request;
            args.aggregates = aggregates;
            args.actual = actual;
            args.virtualSelectRecords = virtualSelectRecords;
            args.distinctCount = distinctCount ? parseInt(distinctCount.toString(), 10) : 0;
            deffered.resolve(args);
        };
        const fnQueryChild: Function = (data: Object[], selector: Object) => {
            const subDeffer: Deferred = new Deferred();
            const childArgs: Object = { parent: args };
            query.subQuery.isChild = true;
            const subUrl: Object = this.adaptor.processQuery(this, query.subQuery, data ? this.adaptor.processResponse(data) : selector);
            const childReq: Object = this.makeRequest(subUrl, subDeffer, childArgs, query.subQuery);
            if (!isSelector) {
                subDeffer.then(
                    (subData: { count: number, xhr: Request }) => {
                        if (data) {
                            DataUtil.buildHierarchy(
                                query.subQuery.fKey, query.subQuery.fromTable, data as Group,
                                subData as Group, query.subQuery.key);
                            process(data, subData.count, subData.xhr);
                        }
                    },
                    fnFail);
            }
            return childReq;
        };
        const fnSuccess: Function = (data: string | Object, request: IFetch) => {
            if (this.isGraphQLAdaptor(this.adaptor)) {
                // tslint:disable-next-line:no-string-literal
                if (!isNullOrUndefined(data['errors'])) {
                    // tslint:disable-next-line:no-string-literal
                    return fnFail(data['errors'], request);
                }
            }
            if (this.isCustomDataAdaptor(this.adaptor)) {
                request = extend({}, this.fetchReqOption, request) as IFetch;
            }
            if (request.contentType.indexOf('xml') === -1 && this.dateParse && !this.isEnableCache) {
                data = DataUtil.parse.parseJson(data);
            }
            let result: ReturnOption;
            let promise: Promise<Object> = (<Promise<Object>>this.afterReponseRequest(data));
            promise.then((data: Object) => {
                result = this.adaptor.processResponse(data, this, query, request.fetchRequest, request);
                if (this.isEnableCache) {
                    /* eslint-enable prefer-spread */
                    const key: string = query ? this.generateKey(this.dataSource.url, query) : this.dataSource.url;
                    let obj: DataResult = {};
                    obj = JSON.parse(window.localStorage.getItem(this.guidId));
                    const index: number = obj.keys.indexOf(key);
                    if (index !== -1) {
                        (<Object[]>obj.results).splice(index, 1);
                        obj.keys.splice(index, 1);
                    }
                    let nextKey: string | null = null;
                    let nextToken: string | null = null;

                    if (data['@odata.nextLink']) {
                        // OData standard pagination link returned by Microsoft APIs (e.g., Microsoft Graph)
                        nextKey = '@odata.nextLink';
                        nextToken = data['@odata.nextLink'];

                    } else if (data['next']) {
                        // Generic REST API pagination field commonly used to provide the next page URL/token
                        nextKey = 'next';
                        nextToken = data['next'];

                    } else if (data['continuationToken']) {
                        // Azure services pagination token (e.g., Azure Storage, Resource Manager, Graph APIs)
                        nextKey = 'continuationToken';
                        nextToken = data['continuationToken'];

                    } else if (data['LastEvaluatedKey']) {
                        // AWS pagination key (e.g., DynamoDB scan/query response, S3 list operations)
                        nextKey = 'LastEvaluatedKey';
                        nextToken = data['LastEvaluatedKey'];

                    } else if (data['next_page_token']) {
                        // gRPC or Google-style APIs pagination token
                        nextKey = 'next_page_token';
                        nextToken = data['next_page_token'];

                    } else if (data['pageInfo']) {
                        // GraphQL-style pagination metadata (typically contains endCursor for next page)
                        nextKey = 'pageInfo';
                        nextToken = data['pageInfo'];

                    } else if (data['hasMore']) {
                        // Boolean flag indicating if more data is available (no explicit token provided)
                        nextKey = 'hasMore';
                        nextToken = data['hasMore'];
                    }
                    if (!result?.result && Array.isArray(result)) {
                        obj.results[obj.keys.push(key) - 1] = { keys: key, result: result, timeStamp: new Date(),
                            ...(nextKey && nextToken ? { [nextKey]: nextToken } : {})
                        };
                    } else {
                        obj.results[obj.keys.push(key) - 1] = { keys: key, result: result.result, timeStamp: new Date(), count: result.count };
                    }
                    window.localStorage.setItem(this.guidId, JSON.stringify(obj));
                }
                if (request.contentType.indexOf('xml') === -1 && this.dateParse && this.isEnableCache) {
                    result = DataUtil.parse.parseJson(result);
                }
                let count: number = 0;
                let distinctCount: number = 0;
                let aggregates: Aggregates = null;
                const virtualSelectRecords: string = 'virtualSelectRecords';
                const virtualRecords: { virtualSelectRecords: Object } =
                    (<{ [key: string]: { virtualSelectRecords: Object } }>data)[virtualSelectRecords];
                if (query.isCountDistinct) {
                    distinctCount = data['distinctCount'];
                }
                if (query.isCountRequired) {
                    count = result.count;
                    aggregates = result.aggregates;
                    result = result.result;
                }
                if (!query.subQuery) {
                    process(result, count, request.fetchRequest, request.type, data, aggregates, virtualRecords, distinctCount);
                    return;
                }
                if (!isSelector) {
                    fnQueryChild(result, request);
                };
            }).catch((e: Error) => this.dataManagerFailure(e, deffered, args));
        };
        let req: Object = this.extendRequest(url, fnSuccess, fnFail);
        if (!this.isCustomDataAdaptor(this.adaptor)) {
            let promise: Promise<Object> = (<Promise<Object>>this.useMiddleware(req));
            let fetch: IFetch;
            promise.then((response: any) => {
                fetch = Fetch(req);
                fetch.beforeSend = () => {              
                    this.beforeSend(fetch.fetchRequest, fetch, response);
                };
                req = fetch.send();
                (<Promise<Response>>req).catch((e: Error) => true);
                this.requests.push(fetch);
            }).catch((e: Error) => this.dataManagerFailure(e, deffered, args));
        } else {
            this.fetchReqOption = req as IFetch;
            const request: FetchOption = req;
            (<{ options?: RemoteOptions }>this.adaptor).options.getData({
                data: request.data,
                onSuccess: request.onSuccess, onFailure: request.onFailure
            });
        }
        if (isSelector) {
            let promise: Promise<Object[]>;
            const res: Object[] = query.subQuerySelector.call(this, { query: query.subQuery, parent: query });
            if (res && res.length) {
                promise = Promise.all([req, fnQueryChild(null, res)]);
                promise.then((...args: Object[][]) => {
                    const result: Object[] = args[0];
                    let pResult: ReturnOption = this.adaptor.processResponse(
                        result[0], this, query, this.requests[0].fetchRequest, this.requests[0]);
                    let count: number = 0;
                    if (query.isCountRequired) {
                        count = pResult.count;
                        pResult = pResult.result;
                    }
                    let cResult: ReturnOption = this.adaptor.processResponse(
                        result[1], this, query.subQuery, this.requests[1].fetchRequest, this.requests[1]);
                    count = 0;
                    if (query.subQuery.isCountRequired) {
                        count = cResult.count;
                        cResult = cResult.result;
                    }
                    DataUtil.buildHierarchy(query.subQuery.fKey, query.subQuery.fromTable, pResult, cResult, query.subQuery.key);
                    isSelector = false;
                    process(pResult, count, this.requests[0].fetchRequest);
                });
            } else {
                isSelector = false;
            }
        }
        return req;
    }

    /**
     * @param {Error} e - specifies the string
     * @param {Deferred} deffered - specifies the deffered
     * @param {RequestOptions} args - specifies the RequestOptions
     * @hidden
     */
    public dataManagerFailure(e: Error, deffered: Deferred, args?: RequestOptions): void {
        args.error = e;
        deffered.reject(args);
    }

    

    private async afterReponseRequest(data: string | Object): Promise<Object> { 
        const reponse: Object = await this.applyPostRequestMiddlewares(data);
        const deffered: Deferred = new Deferred();
        deffered.resolve(reponse);
        return deffered.promise as Promise<Response>;
    }

    /**
     * Processes the middleware stack after receiving the response.
     *
     * @private
     * @param {Response} response - The response object.
     * @returns {Response} - The potentially modified response.
     */

    public async applyPostRequestMiddlewares(response: string | Object): Promise<Object> { 
        return response;
    }

    /**
     * Registers a new middleware in the DataManager.
     *
     * @private
     * @param {Middleware} middleware - The middleware instance to register.
     * @returns {void}
     */
    public async useMiddleware(request: Object): Promise<Object> { 
        const reponse: Object = await this.applyPreRequestMiddlewares(request);
        const deffered: Deferred = new Deferred();
        deffered.resolve(reponse);
        return deffered.promise as Promise<Response>;
    }

    /**
     * Processes the middleware stack before sending the request.
     *
     * @private
     * @param {Request} request - The request object.
     * @returns {Request} - The potentially modified request.
     */
    public async applyPreRequestMiddlewares(request: Object): Promise<Object> { 
        return request;
    }


    private beforeSend(request: Request, settings?: IFetch, response?: Object): void {
        this.adaptor.beforeSend(this, request, settings);
        let headers: Object[] = [];
        if (this.dataSource.headers) {
            headers = headers.concat(this.dataSource.headers);
        }
        let props: Object[];
        if (response && (<{ headers: Object[] }>response).headers) {
            headers = headers.concat((<{ headers: Object[] }>response).headers);
        }
        for (let i: number = 0; headers && i < headers.length; i++) {
            props = [];
            const keys: string[] = Object.keys(headers[i]);
            for (const prop of keys) {
                props.push(prop);
                request.headers.set(prop, (<{ [key: string]: string }>headers[i])[prop]);
            }
        }
    }

    
    /**
     * Saves multiple changes—such as additions, updates, and deletions—to the specified data source.
     *
     * When the data source is remote, all changes are submitted in a single request.
     * If `tableName` is a `Query` instance, it is treated as the query and the table name is ignored.
     *
     * @param {Object} changes - Defines the set of CRUD operations to be performed.
     * @param {string} key - Specifies the primary key field used to identify records.
     * @param {string | Query} tableName - Specifies the target table name or a `Query` instance.
     * @param {Query} query - Defines the query context for the batch operation.
     * @param {Object} original - Provides the original data set for comparison or tracking.
     *
     * @returns {Object | Promise<Object>} A `Promise` resolving to the result of the batch operation, or the result object directly in offline mode.
     */
    public saveChanges(
        changes: Object, key?: string, tableName?: string | Query, query?: Query, original?: Object, payload?: Object): Promise<Object> | Object {

        if (tableName instanceof Query) {
            query = <Query>tableName;
            tableName = null;
        }

        const args: Object = {
            url: tableName,
            key: key || this.dataSource.key
        };

        const req: Object = this.adaptor.batchRequest(this, changes, args, query || new Query(), original, payload);

        const dofetchRequest: string = 'dofetchRequest';

        if (this.dataSource.offline) {
            return req;
        }

        if (!isNullOrUndefined(this.adaptor[dofetchRequest])) {
            return this.adaptor[dofetchRequest](req);
        } else if (!this.isCustomDataAdaptor(this.adaptor)) {
            const deff: Deferred = new Deferred();
            const fetch: IFetch = Fetch(req);
            fetch.beforeSend = () => {
                this.beforeSend(fetch.fetchRequest, fetch);
            };
            fetch.onSuccess = (data: string | Object, request: IFetch) => {
                if (this.isGraphQLAdaptor(this.adaptor)) {
                    // tslint:disable-next-line:no-string-literal
                    if (!isNullOrUndefined(data['errors'])) {
                        // tslint:disable-next-line:no-string-literal
                        fetch.onFailure(new Error(JSON.stringify(data['errors'])));
                    }
                }
                deff.resolve(this.adaptor.processResponse(
                    data, this, null, request.fetchRequest, request, changes, args));
            };
            fetch.onFailure = (e: Error) => {
                deff.reject([{ error: e.message }]); 
            };;
            (<Promise<Response>>fetch.send()).catch((e: Error) => true); // to handle the failure requests.
            return deff.promise;
        } else {
            return this.dofetchRequest(req, (<{ options?: RemoteOptions }>this.adaptor).options.batchUpdate, changes);
        }
    }

    
    /**
     * Inserts a new record into the specified table or data source.
     *
     * If `tableName` is a `Query` instance, it will be treated as the query and the table name will be ignored.
     * The method supports both offline and remote data operations based on the `DataManager` configuration.
     *
     * @param {Object} data - The data object to be inserted.
     * @param {string | Query} tableName - Specifies the target table name or a `Query` instance.
     * @param {Query} query - Defines the query context for the insert operation.
     * @param {number} position - Specifies the index at which the data should be inserted.
     *
     * @returns {Object | Promise<Object>} The inserted record or a `Promise` resolving to the inserted record, depending on the data source mode.
     */
    public insert(data: Object, tableName?: string | Query, query?: Query, position?: number): Object | Promise<Object> {
        if (tableName instanceof Query) {
            query = <Query>tableName;
            tableName = null;
        }

        const req: Object = this.adaptor.insert(this, data, tableName, query, position);

        const dofetchRequest: string = 'dofetchRequest';

        if (this.dataSource.offline) {
            return req;
        }

        if (!isNullOrUndefined(this.adaptor[dofetchRequest])) {
            return this.adaptor[dofetchRequest](req);
        } else {
            return this.dofetchRequest(req, (<{ options?: RemoteOptions }>this.adaptor).options.addRecord);
        }
    }

    /**
     * Removes a record from the data source using the specified key field and value.
     *
     * If the data source is remote, the removal is performed via a fetch request.
     * If `tableName` is a `Query` instance, it is treated as the query and the table name is ignored.
     *
     * @param {string} keyField - Specifies the column primary key field used to identify the record.
     * @param {Object} value - Defines the value to match against the specified column primary key field.
     * @param {string|Query} tableName - Specifies the target table name or a `Query` instance.
     * @param {Query} query - Defines the query context for the remove operation.
     *
     * @return {Object | Promise<Object>} - Returns the result of the remove operation, either directly or as a `Promise` based on the data source mode.
     */
    public remove(keyField: string, value: Object, tableName?: string | Query, query?: Query): Object | Promise<Object> {
        if (typeof value === 'object') {
            value = DataUtil.getObject(keyField, value);
        }

        if (tableName instanceof Query) {
            query = <Query>tableName;
            tableName = null;
        }

        const res: Object = this.adaptor.remove(this, keyField, value, tableName, query);

        const dofetchRequest: string = 'dofetchRequest';

        if (this.dataSource.offline) {
            return res;
        }

        if (!isNullOrUndefined(this.adaptor[dofetchRequest])) {
            return this.adaptor[dofetchRequest](res);
        } else {
            const remove: Function = (<{ options?: RemoteOptions }>this.adaptor).options.deleteRecord;
            return this.dofetchRequest(res, remove);
        }
    }
    /**
     * Updates an existing record in the specified data source.
     *
     * If `tableName` is a `Query` instance, it is treated as the query and the table name is ignored.
     * When caching is enabled, the query key is generated for cache tracking.
     *
     * @param {string} keyField - Specifies the column field used to identify the record.
     * @param {Object} value - Defines the updated data object for the specified record.
     * @param {string|Query} tableName - Specifies the target table name or a `Query` instance.
     * @param {Query} query - Defines the query context for the update operation.
     * @param {Object} original - Provides the original data object for comparison or tracking.
     *
     * @return {Object | Promise<Object>} - Returns the result of the update operation, either directly or as a `Promise` based on the data source mode.
     */
    public update(keyField: string, value: Object, tableName?: string | Query, query?: Query, original?: Object): Object | Promise<Object> {

        if (tableName instanceof Query) {
            query = <Query>tableName;
            tableName = null;
        }

        if (this.isEnableCache) {
            this.cacheQuery = this.generateKey(this.dataSource.url, query);
        }

        const res: Object = this.adaptor.update(this, keyField, value, tableName, query, original);

        const dofetchRequest: string = 'dofetchRequest';

        if (this.dataSource.offline) {
            return res;
        }

        if (!isNullOrUndefined(this.adaptor[dofetchRequest])) {
            return this.adaptor[dofetchRequest](res);
        } else {
            const update: Function = (<{ options?: RemoteOptions }>this.adaptor).options.updateRecord;
            return this.dofetchRequest(res, update);
        }
    }

    private isCustomDataAdaptor(dataSource: AdaptorOptions): boolean {
        return (<{ getModuleName?: Function }>this.adaptor).getModuleName &&
            (<{ getModuleName?: Function }>this.adaptor).getModuleName() === 'CustomDataAdaptor';
    }

    private isGraphQLAdaptor(dataSource: AdaptorOptions): boolean {
        return (<{ getModuleName?: Function }>this.adaptor).getModuleName &&
            (<{ getModuleName?: Function }>this.adaptor).getModuleName() === 'GraphQLAdaptor';
    }

    private successFunc(record: string | Object, request: IFetch, changes?: Object): void {
        if (this.isGraphQLAdaptor(this.adaptor)) {
            const data: Object = typeof record === 'object' ? record : JSON.parse(record as string);
            // tslint:disable-next-line:no-string-literal
            if (!isNullOrUndefined(data['errors'])) {
                // tslint:disable-next-line:no-string-literal
                this.failureFunc(JSON.stringify(data['errors']));
            }
        }
        if (this.isCustomDataAdaptor(this.adaptor)) {
            request = extend({}, this.fetchReqOption, request) as IFetch;
        }
        try {
            DataUtil.parse.parseJson(record);
        } catch (e) {
            record = [];
        }

        if (this.isEnableCache) {
            const requests: { action: string, keyColumn: string, key: number | string, value: object } = JSON.parse((<{ data: string }>request).data);
            if (requests.action === 'insert' || requests.action === 'remove') {
                const obj: Object = { keys: [], results: [] };
                window.localStorage.setItem(this.guidId, JSON.stringify(obj));
            } else if (requests.action === 'update') {
                const cachedItems: DataResult = JSON.parse(window.localStorage.getItem(this.guidId));
                const data: DataResult = cachedItems ? cachedItems.results[cachedItems.keys.indexOf(this.cacheQuery)] : null;
                if (data && data.result) {
                    let cacheData: Object[] = <[{ [key: string]: Object[] }]>data.result;
                    for (let i: number = 0; i < cacheData.length; i++) {
                        if (cacheData[i][requests.keyColumn] === requests.key) {
                            cacheData[i] = requests.value;
                            window.localStorage.setItem(this.guidId, JSON.stringify(cachedItems));
                            break;
                        }
                    }
                }
            }
        }
        
        record = this.adaptor.processResponse(DataUtil.parse.parseJson(record), this, null, request.fetchRequest, request, changes);
        this.fetchDeffered.resolve(record);
    }

    private failureFunc (e: string): void  {
        if (this.isEnableCache) {
            this.cacheQuery = '';
        }
        this.fetchDeffered.reject([{ error: e }]);
    }

    private dofetchRequest(res: Object, fetchFunc?: Function, changes?: Object): Promise<Response> {

        res = extend(
            {}, {
                type: 'POST',
                contentType: 'application/json; charset=utf-8',
                processData: false
            },
            res);
        this.fetchDeffered = new Deferred();

        if (!this.isCustomDataAdaptor(this.adaptor)) {
            const fetch: IFetch = Fetch(res);

            fetch.beforeSend = () => {
                this.beforeSend(fetch.fetchRequest, fetch);
            };
            fetch.onSuccess = this.successFunc.bind(this);
            fetch.onFailure = this.failureFunc.bind(this);
            (<Promise<Response>>fetch.send()).catch((e: Error) => true); // to handle the failure requests.
        } else {
            this.fetchReqOption = res as IFetch;
            fetchFunc.call(this, {
                data: (res as FetchOption).data, onSuccess: this.successFunc.bind(this),
                onFailure: this.failureFunc.bind(this),
                changes: changes
            });
        }
        return this.fetchDeffered.promise as Promise<Response>;
    }

    public clearPersistence(): void {
        window.removeEventListener('unload', this.setPersistData.bind(this));
        this.dataSource.enablePersistence = false;
        this.persistQuery = {};
        window.localStorage.setItem(this.dataSource.id, '[]');
    }
}

/**
 * Deferred is used to handle asynchronous operation.
 *
 * @private
 */
export class Deferred {
    /**
     * Resolve a Deferred object and call doneCallbacks with the given args.
     */
    public resolve: Function;
    /**
     * Reject a Deferred object and call failCallbacks with the given args.
     */
    public reject: Function;
    /**
     * Promise is an object that represents a value that may not be available yet, but will be resolved at some point in the future.
     */
    public promise: Promise<Object> = new Promise((resolve: Function, reject: Function) => {
        this.resolve = resolve;
        this.reject = reject;
    });
    /**
     * Defines the callback function triggers when the Deferred object is resolved.
     */
    public then: Function = this.promise.then.bind(this.promise);
    /**
     * Defines the callback function triggers when the Deferred object is rejected.
     */
    public catch: Function = this.promise.catch.bind(this.promise);
}

/**
 * @hidden
 */
export interface DataOptions {
    url?: string;
    adaptor?: AdaptorOptions;
    insertUrl?: string;
    removeUrl?: string;
    updateUrl?: string;
    crudUrl?: string;
    batchUrl?: string;
    json?: Object[];
    headers?: Object[];
    accept?: boolean;
    data?: JSON;
    enableCache?: boolean;
    timeTillExpiration?: number;
    cachingPageSize?: number;
    enableCaching?: boolean;
    requestType?: string;
    key?: string;
    crossDomain?: boolean;
    jsonp?: string;
    dataType?: string;
    offline?: boolean;
    requiresFormat?: boolean;
    timeZoneHandling?: boolean;
    id?: string;
    enablePersistence?: boolean;
    ignoreOnPersist?: string[];
}

/**
 * @hidden
 */
export interface ReturnOption {
    result?: ReturnOption;
    count?: number;
    url?: string;
    aggregates?: Aggregates;
    distinctCount?: number;
}

/**
 * @hidden
 */
export interface FetchOption {
    onSuccess?: Function;
    onFailure?: Function;
    data?: string;
}

/**
 * @hidden
 */
export interface RequestOptions {
    xhr?: Request;
    count?: number;
    result?: ReturnOption;
    request?: IFetch;
    aggregates?: Aggregates;
    actual?: Object;
    virtualSelectRecords?: Object;
    error?: string | Error;
    distinctCount?: number;
}

/**
 * @hidden
 */
export interface AdaptorOptions {
    processQuery?: Function;
    processResponse?: Function;
    beforeSend?: Function;
    batchRequest?: Function;
    insert?: Function;
    remove?: Function;
    update?: Function;
    key?: string;
}
