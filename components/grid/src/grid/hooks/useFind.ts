import {
    Dispatch,
    MutableRefObject,
    RefObject,
    SetStateAction,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react';
import { getValue } from '@syncfusion/react-base/src/util';
import { DataManager, DataResult } from '@syncfusion/react-data';
import { ColumnProps } from '../types/column.interfaces';
import {
    FindAPI,
    FindDetailGrid,
    FindDetailTemplate,
    FindMatch,
    FindSettings
} from '../types/find.interfaces';
import { GridRef } from '../types/grid.interfaces';
import { GroupedData } from '../types/grouping.interfaces';
import { PageSettings } from '../types/page.interfaces';
import { ToolbarModule } from './useToolbar';

/**
 * Mutable snapshot of the live Find state.
 *
 * @private
 */
interface FindLiveState {
    query: string;
    findSettings: FindSettings;
    matches: FindMatch[];
    activeMatchIndex: number;
}

/**
 * Stable Find navigation reference that follows the latest mounted detail grid.
 *
 * @private
 */
interface FindDetailGridRefTarget {
    source: RefObject<GridRef<unknown>>;
    stable: RefObject<GridRef<unknown>>;
}

/**
 * Compares two arrays by entry identity without depending on their array identities.
 *
 * @private
 * @template T - Array entry type.
 * @param {T[]} first - First array.
 * @param {T[]} second - Second array.
 * @returns {boolean} Whether both arrays contain the same entries in the same order.
 */
const hasSameReferences: <T>(first: T[], second: T[]) => boolean = <T, >(first: T[], second: T[]): boolean => {
    if (first.length !== second.length) {
        return false;
    }
    const secondIterator: IterableIterator<T> = second[Symbol.iterator]();
    for (const value of first) {
        if (value !== secondIterator.next().value) {
            return false;
        }
    }
    return true;
};

/**
 * Compares the column properties that determine whether a nested Find registration changes.
 *
 * @private
 * @param {ColumnProps<unknown>[]} first - First column list.
 * @param {ColumnProps<unknown>[]} second - Second column list.
 * @returns {boolean} Whether the Find-relevant column properties are unchanged.
 */
const hasSameFindColumns: (first: ColumnProps<unknown>[], second: ColumnProps<unknown>[]) => boolean =
    (first: ColumnProps<unknown>[], second: ColumnProps<unknown>[]): boolean => {
        if (first.length !== second.length) {
            return false;
        }
        const secondIterator: IterableIterator<ColumnProps<unknown>> = second[Symbol.iterator]();
        for (const column of first) {
            const nextColumn: ColumnProps<unknown> | undefined = secondIterator.next().value;
            if (!nextColumn || column.field !== nextColumn.field || column.type !== nextColumn.type ||
                column.visible !== nextColumn.visible) {
                return false;
            }
        }
        return true;
    };

/**
 * Scrolls the active match into view and positions the grid content for it.
 *
 * @private
 * @param {GridRef<unknown> | GridRef<T>} targetGrid - Grid that owns the active match.
 * @param {FindMatch} match - The active match.
 * @param {number} pageSize - Page size of the owning grid.
 * @param {boolean} shouldNavigatePages - Whether the match is addressed through paging.
 * @returns {void}
 */
const scrollActiveMatchIntoView: <T>(
    targetGrid: GridRef<unknown> | GridRef<T>,
    match: FindMatch,
    pageSize: number,
    shouldNavigatePages: boolean
) => void = <T, >(
    targetGrid: GridRef<unknown> | GridRef<T>,
    match: FindMatch,
    pageSize: number,
    shouldNavigatePages: boolean
): void => {
    const content: HTMLDivElement = targetGrid.contentScrollRef;
    if (content) {
        const offset: number = shouldNavigatePages ? match.rowIndex % pageSize : match.rowIndex;
        const rowHeight: number = targetGrid.rowHeight ?? 0;
        if (rowHeight > 0) {
            content.scrollTop = offset * rowHeight;
        }
    }
    requestAnimationFrame((): void => {
        const activeCell: Element | null = targetGrid.element?.querySelector('.sf-grid-find-active-match') ?? null;
        if (activeCell instanceof HTMLElement && typeof activeCell.scrollIntoView === 'function') {
            activeCell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    });
    return undefined;
};

/**
 * Manages Find query state, logical matches, and match navigation.
 *
 * @private
 * @template T - The grid row data type.
 * @param {RefObject<GridRef<T>>} gridRef - Grid API reference used for page navigation.
 * @param {FindSettings} findSetting - Find configuration.
 * @param {(GroupedData<T> | T)[]} currentViewData - Records in the current grid view.
 * @param {DataManager | DataResult | T[]} dataSource - Grid data source.
 * @param {ColumnProps<T>[]} columns - Visible data columns in display order.
 * @param {number} currentPage - Current page number.
 * @param {PageSettings} pageSettings - Grid paging configuration.
 * @returns {FindAPI} Find settings, match state, and navigation operations.
 */
export const useFind: <T>(
    gridRef?: RefObject<GridRef<T>>,
    findSetting?: FindSettings,
    currentViewData?: (GroupedData<T> | T)[],
    dataSource?: DataManager | DataResult | T[],
    columns?: ColumnProps<T>[],
    currentPage?: number,
    pageSettings?: PageSettings
) => FindAPI = <T, >(
    gridRef?: RefObject<GridRef<T>>,
    findSetting?: FindSettings,
    currentViewData: (GroupedData<T> | T)[] = [],
    dataSource?: DataManager | DataResult | T[],
    columns: ColumnProps<T>[] = [],
    currentPage: number = 1,
    pageSettings?: PageSettings
): FindAPI => {
    const [findSettings, setFindSettings]: [FindSettings, Dispatch<SetStateAction<FindSettings>>] = useState<FindSettings>({
        enabled: true,
        caseSensitive: false,
        currentPageOnly: false,
        searchDetail: true
    });
    const [query, setQuery] = useState<string>('');
    const [activeMatchIndex, setActiveMatchIndex] = useState<number>(-1);
    const [allPageRecords, setAllPageRecords] = useState<T[]>();
    const [detailGrids, setDetailGrids] = useState<Map<string, FindDetailGrid>>(
        (): Map<string, FindDetailGrid> => new Map<string, FindDetailGrid>()
    );
    const [detailTemplates, setDetailTemplates] = useState<Map<string, FindDetailTemplate>>(
        (): Map<string, FindDetailTemplate> => new Map<string, FindDetailTemplate>()
    );
    const activeMatchCleared: MutableRefObject<boolean> = useRef<boolean>(false);
    /**
     * Live enabled state holder for the stable user-directed Find operations.
     * The Find API instance is captured once, so operations read the current
     * enabled setting through this ref instead of a stale closure.
     */
    const enabledRef: MutableRefObject<boolean> = useRef<boolean>(true);
    enabledRef.current = findSettings.enabled !== false;
    const detailGridRefTargets: MutableRefObject<Map<string, FindDetailGridRefTarget>> =
        useRef<Map<string, FindDetailGridRefTarget>>(
            new Map<string, FindDetailGridRefTarget>()
        );

    useEffect(() => {
        detailGridRefTargets.current.forEach((_: FindDetailGridRefTarget, id: string) => {
            if (!detailGrids.has(id)) {
                detailGridRefTargets.current.delete(id);
            }
        });
    }, [detailGrids]);

    useEffect(() => {
        setFindSettings({
            enabled: findSetting?.enabled ?? true,
            caseSensitive: findSetting?.caseSensitive ?? false,
            currentPageOnly: findSetting?.currentPageOnly ?? false,
            searchDetail: findSetting?.searchDetail ?? true
        });
    }, [findSetting?.enabled, findSetting?.caseSensitive, findSetting?.currentPageOnly, findSetting?.searchDetail]);

    useEffect(() => {
        if (findSettings.currentPageOnly) {
            setAllPageRecords(undefined);
            return undefined;
        }
        if (dataSource instanceof DataManager && Array.isArray(dataSource.dataSource?.json)) {
            setAllPageRecords(undefined);
            return undefined;
        }
        let cancelled: boolean = false;
        const updateRecords: (value: unknown) => void = (value: unknown): void => {
            if (cancelled) {
                return;
            }
            if (Array.isArray(value)) {
                setAllPageRecords(value as T[]);
            } else if (value && typeof value === 'object' && 'result' in value &&
                Array.isArray((value as DataResult).result)) {
                setAllPageRecords((value as DataResult).result as T[]);
            } else {
                setAllPageRecords(undefined);
            }
        };
        const processedData: unknown = gridRef?.current?.getData?.(true);
        if (processedData && typeof (processedData as Promise<unknown>).then === 'function') {
            void Promise.resolve(processedData).then(updateRecords).catch(() => updateRecords(undefined));
        } else {
            updateRecords(processedData);
        }
        return () => {
            cancelled = true;
        };
    }, [gridRef, currentViewData, dataSource, columns, currentPage, findSettings.currentPageOnly]);

    const records: T[] = useMemo((): T[] => {
        if (findSettings.currentPageOnly) {
            return currentViewData.filter((record: GroupedData<T> | T): record is T =>
                record !== null && typeof record === 'object' && !('items' in record));
        }
        if (allPageRecords !== undefined) {
            return allPageRecords;
        }
        if (Array.isArray(dataSource)) {
            return dataSource;
        }
        if (dataSource instanceof DataManager) {
            const json: unknown = dataSource.dataSource?.json;
            return Array.isArray(json) ? json as T[] : currentViewData as T[];
        }
        if (dataSource && typeof dataSource === 'object' && 'result' in dataSource &&
            Array.isArray((dataSource as DataResult).result)) {
            return (dataSource as DataResult).result as T[];
        }
        return currentViewData.filter((record: GroupedData<T> | T): record is T =>
            record !== null && typeof record === 'object' && !('items' in record));
    }, [findSettings.currentPageOnly, currentViewData, dataSource, allPageRecords]);

    const registerDetailGrid: FindAPI['registerDetailGrid'] = useCallback((detailGrid: FindDetailGrid): void => {
        let refTarget: FindDetailGridRefTarget | undefined = detailGridRefTargets.current.get(detailGrid.id);
        if (refTarget) {
            refTarget.source = detailGrid.gridRef;
        } else {
            const newRefTarget: FindDetailGridRefTarget = {
                source: detailGrid.gridRef,
                stable: {
                    get current(): GridRef<unknown> | null {
                        return newRefTarget.source.current;
                    }
                }
            };
            detailGridRefTargets.current.set(detailGrid.id, newRefTarget);
            refTarget = newRefTarget;
        }
        const registeredDetailGrid: FindDetailGrid = {
            ...detailGrid,
            gridRef: refTarget.stable
        };
        setDetailGrids((currentGrids: Map<string, FindDetailGrid>) => {
            const current: FindDetailGrid | undefined = currentGrids.get(registeredDetailGrid.id);
            const sameRecords: boolean = Boolean(current &&
                hasSameReferences(current.records, registeredDetailGrid.records));
            const sameColumns: boolean = Boolean(current &&
                hasSameFindColumns(current.columns, registeredDetailGrid.columns));
            const samePageSettings: boolean = current?.pageSettings?.enabled ===
                registeredDetailGrid.pageSettings?.enabled && current?.pageSettings?.pageSize ===
                registeredDetailGrid.pageSettings?.pageSize;
            if (current && current.parentRecord === registeredDetailGrid.parentRecord &&
                sameRecords && sameColumns && current.gridRef === registeredDetailGrid.gridRef && samePageSettings) {
                return currentGrids;
            }
            const nextGrids: Map<string, FindDetailGrid> = new Map<string, FindDetailGrid>(currentGrids);
            nextGrids.set(registeredDetailGrid.id, registeredDetailGrid);
            return nextGrids;
        });
    }, []);

    const unregisterDetailGrid: FindAPI['unregisterDetailGrid'] = useCallback((id: string): void => {
        detailGridRefTargets.current.delete(id);
        setDetailGrids((currentGrids: Map<string, FindDetailGrid>) => {
            if (!currentGrids.has(id)) {
                return currentGrids;
            }
            const nextGrids: Map<string, FindDetailGrid> = new Map<string, FindDetailGrid>(currentGrids);
            nextGrids.delete(id);
            return nextGrids;
        });
    }, []);

    const registerDetailTemplate: FindAPI['registerDetailTemplate'] = useCallback(
        (detailTemplate: FindDetailTemplate): void => {
            setDetailTemplates((currentTemplates: Map<string, FindDetailTemplate>) => {
                const current: FindDetailTemplate | undefined = currentTemplates.get(detailTemplate.id);
                const currentTextFingerprint: string | undefined = current
                    ? JSON.stringify(current.textNodes.map((textNode: FindDetailTemplate['textNodes'][number]) =>
                        [textNode.field, textNode.text]))
                    : undefined;
                const nextTextFingerprint: string = JSON.stringify(detailTemplate.textNodes.map(
                    (textNode: FindDetailTemplate['textNodes'][number]) => [textNode.field, textNode.text]
                )) ?? '';
                const sameTextNodes: boolean = currentTextFingerprint === nextTextFingerprint;
                if (current && current.parentRecord === detailTemplate.parentRecord &&
                    current.rowIndex === detailTemplate.rowIndex && current.gridRef === detailTemplate.gridRef &&
                    current.pageSettings === detailTemplate.pageSettings && sameTextNodes) {
                    return currentTemplates;
                }
                const nextTemplates: Map<string, FindDetailTemplate> =
                    new Map<string, FindDetailTemplate>(currentTemplates);
                nextTemplates.set(detailTemplate.id, detailTemplate);
                return nextTemplates;
            });
        },
        []
    );

    const unregisterDetailTemplate: FindAPI['unregisterDetailTemplate'] = useCallback((id: string): void => {
        setDetailTemplates((currentTemplates: Map<string, FindDetailTemplate>) => {
            if (!currentTemplates.has(id)) {
                return currentTemplates;
            }
            const nextTemplates: Map<string, FindDetailTemplate> =
                new Map<string, FindDetailTemplate>(currentTemplates);
            nextTemplates.delete(id);
            return nextTemplates;
        });
    }, []);

    const unregisterDetailGridsForParent: FindAPI['unregisterDetailGridsForParent'] = useCallback(
        (parentRecord: unknown): void => {
            setDetailGrids((currentGrids: Map<string, FindDetailGrid>) => {
                const nextGrids: Map<string, FindDetailGrid> = new Map<string, FindDetailGrid>(currentGrids);
                const removedParents: Set<unknown> = new Set<unknown>([parentRecord]);
                let didRemove: boolean = true;
                while (didRemove) {
                    didRemove = false;
                    currentGrids.forEach((detailGrid: FindDetailGrid) => {
                        if (removedParents.has(detailGrid.parentRecord) && nextGrids.has(detailGrid.id)) {
                            nextGrids.delete(detailGrid.id);
                            detailGrid.records.forEach((record: unknown) => removedParents.add(record));
                            didRemove = true;
                        }
                    });
                }
                return nextGrids.size === currentGrids.size ? currentGrids : nextGrids;
            });
        },
        []
    );

    const matches: FindMatch[] = useMemo((): FindMatch[] => {
        if (!query) {
            return [];
        }
        const searchableColumns: ColumnProps<T>[] = columns.filter((column: ColumnProps<T>) =>
            column.visible !== false && typeof column.field === 'string' && column.field.length > 0 &&
            column.type !== 'command' && column.type !== 'checkbox');
        const searchQuery: string = findSettings.caseSensitive ? query : query.toLowerCase();
        const found: FindMatch[] = [];
        const detailsByParent: Map<unknown, FindDetailGrid[]> = new Map<unknown, FindDetailGrid[]>();
        const templatesByParent: Map<unknown, FindDetailTemplate[]> = new Map<unknown, FindDetailTemplate[]>();
        if (findSettings.searchDetail) {
            detailGrids.forEach((detailGrid: FindDetailGrid) => {
                const associatedGrids: FindDetailGrid[] = detailsByParent.get(detailGrid.parentRecord) ?? [];
                associatedGrids.push(detailGrid);
                detailsByParent.set(detailGrid.parentRecord, associatedGrids);
            });
            detailTemplates.forEach((detailTemplate: FindDetailTemplate) => {
                const associatedTemplates: FindDetailTemplate[] =
                    templatesByParent.get(detailTemplate.parentRecord) ?? [];
                associatedTemplates.push(detailTemplate);
                templatesByParent.set(detailTemplate.parentRecord, associatedTemplates);
            });
        }
        const appendRecordMatches: <TRow>(
            record: TRow,
            recordColumns: ColumnProps<TRow>[],
            rowIndex: number,
            targetGridRef?: RefObject<GridRef<unknown>>,
            targetGridId?: string,
            targetPageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>
        ) => void = <TRow, >(
            record: TRow,
            recordColumns: ColumnProps<TRow>[],
            rowIndex: number,
            targetGridRef?: RefObject<GridRef<unknown>>,
            targetGridId?: string,
            targetPageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>
        ): void => {
            if (record === null || typeof record !== 'object') {
                return;
            }
            const visibleColumns: ColumnProps<TRow>[] = recordColumns.filter((column: ColumnProps<TRow>) =>
                column.visible !== false && typeof column.field === 'string' && column.field.length > 0 &&
                column.type !== 'command' && column.type !== 'checkbox');
            visibleColumns.forEach((column: ColumnProps<TRow>) => {
                const value: unknown = getValue(column.field, record);
                if (value === null || value === undefined) {
                    return;
                }
                const text: string = String(value);
                if (!text || !searchQuery) {
                    return;
                }
                const comparable: string = findSettings.caseSensitive ? text : text.toLowerCase();
                let occurrenceIndex: number = comparable.indexOf(searchQuery);
                const occurrences: number = occurrenceIndex < 0 ? 0 :
                    comparable.split(searchQuery).length - 1;
                if (occurrences <= 0) {
                    return;
                }
                let ordinal: number = 0;
                while (occurrenceIndex >= 0) {
                    found.push({
                        record,
                        field: column.field,
                        rowIndex,
                        occurrenceIndex: ordinal,
                        occurrenceCount: occurrences,
                        isDetail: targetGridRef !== undefined,
                        gridId: targetGridId,
                        gridRef: targetGridRef,
                        pageSettings: targetPageSettings
                    });
                    ordinal += 1;
                    occurrenceIndex = comparable.indexOf(searchQuery, occurrenceIndex + searchQuery.length);
                }
            });
        };
        const appendDetailMatches: (parentRecord: unknown, ancestors: Set<object>) => void =
            (parentRecord: unknown, ancestors: Set<object>): void => {
                const associatedTemplates: FindDetailTemplate[] = templatesByParent.get(parentRecord) ?? [];
                associatedTemplates.forEach((detailTemplate: FindDetailTemplate) => {
                    detailTemplate.textNodes.forEach((textNode: FindDetailTemplate['textNodes'][number]) => {
                        const text: string = textNode.text;
                        const comparable: string = findSettings.caseSensitive ? text : text.toLowerCase();
                        let occurrenceIndex: number = comparable.indexOf(searchQuery);
                        const occurrences: number = occurrenceIndex < 0 ? 0 :
                            comparable.split(searchQuery).length - 1;
                        if (occurrences <= 0) {
                            return;
                        }
                        let ordinal: number = 0;
                        while (occurrenceIndex >= 0) {
                            found.push({
                                record: detailTemplate.parentRecord,
                                field: textNode.field,
                                rowIndex: detailTemplate.rowIndex,
                                occurrenceIndex: ordinal,
                                occurrenceCount: occurrences,
                                isDetail: true,
                                gridId: detailTemplate.id,
                                gridRef: detailTemplate.gridRef,
                                pageSettings: detailTemplate.pageSettings
                            });
                            ordinal += 1;
                            occurrenceIndex = comparable.indexOf(searchQuery, occurrenceIndex + searchQuery.length);
                        }
                    });
                });
                const associatedGrids: FindDetailGrid[] = detailsByParent.get(parentRecord) ?? [];
                associatedGrids.forEach((detailGrid: FindDetailGrid) => {
                    detailGrid.records.forEach((record: unknown, rowIndex: number) => {
                        appendRecordMatches(
                            record,
                            detailGrid.columns,
                            rowIndex,
                            detailGrid.gridRef,
                            detailGrid.id,
                            detailGrid.pageSettings
                        );
                        if (record !== null && typeof record === 'object' && !ancestors.has(record)) {
                            ancestors.add(record);
                            appendDetailMatches(record, ancestors);
                            ancestors.delete(record);
                        }
                    });
                });
            };
        records.forEach((record: T, rowIndex: number) => {
            appendRecordMatches(record, searchableColumns, rowIndex);
            if (record !== null && typeof record === 'object') {
                appendDetailMatches(record, new Set<object>([record]));
            }
        });
        return found;
    }, [query, findSettings.caseSensitive, findSettings.searchDetail, records, columns, detailGrids, detailTemplates]);

    const matchByRecordField: WeakMap<object, Map<string, FindMatch[]>> = useMemo(() => {
        const indexes: WeakMap<object, Map<string, FindMatch[]>> = new WeakMap<object, Map<string, FindMatch[]>>();
        matches.forEach((match: FindMatch) => {
            if (match.record === null || typeof match.record !== 'object') {
                return;
            }
            let fields: Map<string, FindMatch[]> | undefined = indexes.get(match.record as object);
            if (!fields) {
                fields = new Map<string, FindMatch[]>();
                indexes.set(match.record as object, fields);
            }
            const list: FindMatch[] = fields.get(match.field) ?? [];
            list.push(match);
            fields.set(match.field, list);
        });
        return indexes;
    }, [matches]);

    const matchByIndex: Map<number, FindMatch> = useMemo((): Map<number, FindMatch> => {
        return new Map<number, FindMatch>(matches.map((match: FindMatch, index: number) => [index, match]));
    }, [matches]);
    const matchByGridPosition: Map<string, Map<number, Map<string, FindMatch[]>>> = useMemo(() => {
        const indexes: Map<string, Map<number, Map<string, FindMatch[]>>> =
            new Map<string, Map<number, Map<string, FindMatch[]>>>();
        matches.forEach((match: FindMatch) => {
            if (!match.gridId) {
                return;
            }
            let rows: Map<number, Map<string, FindMatch[]>> | undefined = indexes.get(match.gridId);
            if (!rows) {
                rows = new Map<number, Map<string, FindMatch[]>>();
                indexes.set(match.gridId, rows);
            }
            let fields: Map<string, FindMatch[]> | undefined = rows.get(match.rowIndex);
            if (!fields) {
                fields = new Map<string, FindMatch[]>();
                rows.set(match.rowIndex, fields);
            }
            const cellMatches: FindMatch[] = fields.get(match.field) ?? [];
            cellMatches.push(match);
            fields.set(match.field, cellMatches);
        });
        return indexes;
    }, [matches]);

    /**
     * Live match index holders.
     *
     * `getMatchState` is exposed through a stable API instance that nested detail grids
     * capture once. These refs keep that captured callback resolving the current match
     * index and per-record match map instead of the values from the render in which it
     * was created.
     */
    interface FindMatchStateRef {
        matchByRecordField: WeakMap<object, Map<string, FindMatch[]>>;
        matchByIndex: Map<number, FindMatch>;
        matchByGridPosition: Map<string, Map<number, Map<string, FindMatch[]>>>;
        activeMatchIndex: number;
    }
    const matchStateRefs: RefObject<FindMatchStateRef> = useRef<FindMatchStateRef>({
        matchByRecordField, matchByIndex, matchByGridPosition, activeMatchIndex
    });
    matchStateRefs.current = { matchByRecordField, matchByIndex, matchByGridPosition, activeMatchIndex };

    const getLiveMatchState: FindAPI['getMatchState'] = useCallback((
        record: unknown,
        field: string,
        gridId?: string,
        rowIndex?: number
    ): {
        isMatch: boolean;
        isActive: boolean;
        activeOccurrence: number;
    } => {
        const current: FindMatchStateRef = matchStateRefs.current as FindMatchStateRef;
        const positionedMatches: FindMatch[] | undefined = gridId !== undefined && rowIndex !== undefined
            ? current.matchByGridPosition.get(gridId)?.get(rowIndex)?.get(field)
            : undefined;
        const recordMatches: FindMatch[] | undefined = record !== null && typeof record === 'object'
            ? current.matchByRecordField.get(record as object)?.get(field)
            : undefined;
        const cellMatches: FindMatch[] | undefined = positionedMatches?.length ? positionedMatches : recordMatches;
        if (!cellMatches || cellMatches.length === 0) {
            return { isMatch: false, isActive: false, activeOccurrence: -1 };
        }
        const activeMatch: FindMatch | undefined = current.matchByIndex.get(current.activeMatchIndex);
        const isActive: boolean = activeMatch !== undefined && cellMatches.indexOf(activeMatch) >= 0;
        return {
            isMatch: true,
            isActive,
            activeOccurrence: isActive ? (activeMatch as FindMatch).occurrenceIndex : -1
        };
    }, []);

    useEffect(() => {
        setActiveMatchIndex((previousIndex: number) => {
            if (!matches.length) {
                return -1;
            }
            if (previousIndex < 0 && activeMatchCleared.current) {
                return previousIndex;
            }
            return previousIndex < 0 || previousIndex >= matches.length ? 0 : previousIndex;
        });
    }, [matches]);

    const find: (searchQuery: string) => void = useCallback((searchQuery: string): void => {
        if (!enabledRef.current) {
            return;
        }
        activeMatchCleared.current = false;
        setQuery(searchQuery ?? '');
        setActiveMatchIndex(searchQuery ? 0 : -1);
    }, []);

    /**
     * Live state holder.
     *
     * The Find API is handed to nested detail grids, which capture the instance that
     * existed when they were created. Exposing the mutable state through this holder
     * keeps that captured reference current, so a detail grid always observes the
     * parent's latest query, settings, and matches.
     */
    const liveState: RefObject<FindLiveState> = useRef<FindLiveState>({
        query: '', findSettings: { caseSensitive: false, currentPageOnly: false, searchDetail: true },
        matches: [], activeMatchIndex: -1
    });
    liveState.current = { query, findSettings, matches, activeMatchIndex };

    const findNext: () => void = useCallback((): void => {
        if (!enabledRef.current) {
            return;
        }
        activeMatchCleared.current = false;
        const matchCount: number = liveState.current.matches.length;
        setActiveMatchIndex((previousIndex: number) => matchCount ? (previousIndex + 1 + matchCount) % matchCount : -1);
    }, []);

    const findPrevious: () => void = useCallback((): void => {
        if (!enabledRef.current) {
            return;
        }
        activeMatchCleared.current = false;
        const matchCount: number = liveState.current.matches.length;
        setActiveMatchIndex((previousIndex: number) => matchCount
            ? previousIndex < 0 ? matchCount - 1 : (previousIndex - 1 + matchCount) % matchCount
            : -1);
    }, []);

    const findGoTo: (matchNumber: number) => void = useCallback((matchNumber: number): void => {
        if (!enabledRef.current) {
            return;
        }
        if (Number.isInteger(matchNumber) && matchNumber > 0 && matchNumber <= liveState.current.matches.length) {
            activeMatchCleared.current = false;
            setActiveMatchIndex(matchNumber - 1);
        }
    }, []);

    const findClearActive: () => void = useCallback((): void => {
        if (!enabledRef.current) {
            return;
        }
        activeMatchCleared.current = true;
        setActiveMatchIndex(-1);
    }, []);

    const findGetTotalMatches: () => number = useCallback((): number => liveState.current.matches.length, []);

    const findGetActiveMatch: () => number = useCallback((): number =>
        liveState.current.activeMatchIndex >= 0 ? liveState.current.activeMatchIndex + 1 : 0, []);

    const apiRef: RefObject<FindAPI> = useRef<FindAPI>(null as unknown as FindAPI);
    if (apiRef.current === null) {
        apiRef.current = {
            get query(): string { return liveState.current.query; },
            get findSettings(): FindSettings { return liveState.current.findSettings; },
            get matches(): FindMatch[] { return liveState.current.matches; },
            get activeMatchIndex(): number { return liveState.current.activeMatchIndex; },
            find,
            findNext,
            findPrevious,
            findGoTo,
            findClearActive,
            findGetTotalMatches,
            findGetActiveMatch,
            setFindSettings,
            registerDetailGrid,
            unregisterDetailGrid,
            registerDetailTemplate,
            unregisterDetailTemplate,
            unregisterDetailGridsForParent,
            getMatchState: getLiveMatchState,
            ToolbarModule
        };
    }
    const findApi: FindAPI = apiRef.current;

    useEffect(() => {
        const match: FindMatch | undefined = matchByIndex.get(activeMatchIndex);
        if (!match) {
            return undefined;
        }
        const targetGrid: GridRef<unknown> | GridRef<T> | null | undefined =
            match.gridRef ? match.gridRef.current : gridRef?.current;
        if (!targetGrid) {
            return undefined;
        }
        const targetPageSettings: Pick<PageSettings, 'enabled' | 'pageSize'> | undefined =
            match.pageSettings ?? pageSettings;
        const pageSize: number = targetPageSettings?.pageSize ?? 0;
        const shouldNavigatePages: boolean = match.isDetail
            ? pageSize > 0
            : targetPageSettings?.enabled === true && pageSize > 0 && !findSettings.currentPageOnly;
        if (shouldNavigatePages) {
            const targetPage: number = Math.floor(match.rowIndex / pageSize) + 1;
            if (match.isDetail || targetPage !== currentPage) {
                // `goToPage` is asynchronous because it awaits the unsaved-changes check.
                // Awaiting it keeps the page switch and the scroll positioning in the same
                // navigation, so the active match is brought into view on the target page.
                void Promise.resolve(targetGrid.goToPage(targetPage)).then((): void => {
                    scrollActiveMatchIntoView(targetGrid, match, pageSize, shouldNavigatePages);
                });
                return undefined;
            }
        }
        scrollActiveMatchIntoView(targetGrid, match, pageSize, shouldNavigatePages);
        return undefined;
    }, [matchByIndex, activeMatchIndex, pageSettings?.enabled, pageSettings?.pageSize, currentPage,
        findSettings.currentPageOnly, gridRef]);

    return findApi;
};

export { useFind as FindModule };
