import * as React from 'react';
import {
    ComponentType,
    RefObject,
    forwardRef,
    useState,
    useEffect,
    useCallback,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    ReactNode
} from 'react';
import { GridRef, IGridBase } from '../types/grid.interfaces';
import { useGridMutableProvider } from '../contexts/GridProviders';
import { RowCellInfo } from '../types/cell-selection.interfaces';
import {
    StatusBarSettings,
    StatusBarItem,
    StatusBarPosition,
    StatusBarPanelInstance,
    StatusBarItemType,
    StatusBarModuleProps,
    StatusBarItemTemplateProps,
    SelectionAggregateFunction,
    StatusBarPanelParams,
    StatusBarModuleResult
} from '../types/status-bar.interfaces';

const statusPanelRegistries: WeakMap<
RefObject<GridRef>,
Map<string, StatusBarPanelInstance>
> = new WeakMap();

/**
 * Calculates aggregates for selected cells.
 *
 * @param {Array<unknown>} values - The array of selected cell values
 * @param {Array<SelectionAggregateFunction>} [allowedFunctions] - Restrict which aggregate functions to calculate
 * @returns {Partial<Record<SelectionAggregateFunction, number>>} Object mapping function names to calculated values
 */
function calculateSelectionAggregates(
    values: unknown[],
    allowedFunctions?: SelectionAggregateFunction[]
): Partial<Record<SelectionAggregateFunction, number>> {
    const numericValues: number[] = values
        .filter(
            (v: unknown) => typeof v === 'number' && Number.isFinite(v)
        )
        .map((v: unknown) => v as number);
    const nonEmptyCount: number = values.filter(
        (value: unknown) => value != null && value !== ''
    ).length;
    const functions: Set<SelectionAggregateFunction> = allowedFunctions
        ? new Set(
            allowedFunctions.filter(
                (v: SelectionAggregateFunction) => ['Sum', 'Average', 'Count', 'Min', 'Max'].includes(v)
            )
        )
        : new Set<SelectionAggregateFunction>(['Sum', 'Average', 'Count', 'Min', 'Max']);

    const result: Partial<Record<SelectionAggregateFunction, number>> = {};

    if (functions.has('Sum') && numericValues.length > 0) {
        result.Sum = numericValues.reduce((a: number, b: number) => a + b, 0);
    }

    if (functions.has('Average') && numericValues.length > 0) {
        const sum: number = numericValues.reduce(
            (a: number, b: number) => a + b,
            0
        );
        result.Average = sum / numericValues.length;
    }

    if (functions.has('Count') && nonEmptyCount > 0) {
        result.Count = nonEmptyCount;
    }

    if (functions.has('Min') && numericValues.length > 0) {
        result.Min = Math.min(...numericValues);
    }

    if (functions.has('Max') && numericValues.length > 0) {
        result.Max = Math.max(...numericValues);
    }

    return result;
}

/**
 * Resolves a known source count without scanning the source records.
 *
 * @param {Object|Array} dataSource - Grid data source
 * @returns {number | undefined} Known source record count
 */
function getSourceRowCount(dataSource: IGridBase['dataSource']): number | undefined {
    if (Array.isArray(dataSource)) {
        return dataSource.length;
    }
    return undefined;
}

/**
 * Renders a built-in status bar panel based on type.
 *
 * @param {StatusBarItemType} type - The type of panel to render
 * @param {StatusBarItem} item - The panel item configuration
 * @param {RefObject<GridRef>} gridRef - Reference to the Grid instance
 * @param {number | undefined} totalRowCount - Known total count of rows
 * @param {number | undefined} filteredRowCount - Known filtered count of rows
 * @param {number} selectedRowCount - Selected row count
 * @param {Array<unknown>} selectedCellValues - Values from selected cells
 * @param {string} locale - Current locale string
 * @returns {ReactNode} React node for the panel
 */
function renderBuiltInPanel(
    type: StatusBarItemType,
    item: StatusBarItem,
    gridRef: RefObject<GridRef>,
    totalRowCount: number | undefined,
    filteredRowCount: number | undefined,
    selectedRowCount: number,
    selectedCellValues: unknown[],
    locale: string
): ReactNode {
    const params: StatusBarPanelParams = item.statusPanelParams || {};
    const formatNumber: (value: number) => ReactNode = (value: number) => {
        if (typeof value !== 'number') {
            return '';
        }
        return params.valueFormatter
            ? params.valueFormatter({ value, panelType: type, locale, gridRef })
            : value.toLocaleString(locale);
    };

    switch (type) {
    case 'TotalAndFilteredRowCount': {
        if ((totalRowCount === 0 || totalRowCount === undefined) && filteredRowCount === 0) {
            return null;
        }
        const combinedLabel: string = 'Filtered/Total Rows:';
        const combinedCount: ReactNode = (
            <>
                {formatNumber(filteredRowCount ?? 0)} of {formatNumber(totalRowCount ?? 0)}
            </>
        );
        return (
            <div className="sf-grid-status-bar-panel-content">
                <span className="sf-grid-status-bar-label">{combinedLabel}</span>
                <span className="sf-grid-status-bar-value">{combinedCount}</span>
            </div>
        );
    }
    case 'TotalRowCount':
        if (totalRowCount === undefined || totalRowCount === 0) {
            return null;
        }
        return (
            <div className="sf-grid-status-bar-panel-content">
                <span className="sf-grid-status-bar-label">Total Rows:</span>
                <span className="sf-grid-status-bar-value">{formatNumber(totalRowCount)}</span>
            </div>
        );
    case 'FilteredRowCount':
        if (filteredRowCount === undefined || filteredRowCount === 0) {
            return null;
        }
        return (
            <div className="sf-grid-status-bar-panel-content">
                <span className="sf-grid-status-bar-label">Filtered Rows:</span>
                <span className="sf-grid-status-bar-value">{formatNumber(filteredRowCount)}</span>
            </div>
        );
    case 'SelectedRowCount':
        if (selectedRowCount === 0 || selectedRowCount === undefined) {
            return null;
        }
        return (
            <div className="sf-grid-status-bar-panel-content">
                <span className="sf-grid-status-bar-label">Selected Rows:</span>
                <span className="sf-grid-status-bar-value">{formatNumber(selectedRowCount)}</span>
            </div>
        );
    case 'SelectionAggregates': {
        const aggregates: Partial<Record<SelectionAggregateFunction, number>> = calculateSelectionAggregates(
            selectedCellValues,
            params.aggregateFunctions
        );
        const aggregateEntries: [string, number][] = Object.entries(aggregates).filter(
            (entry: [string, number | undefined]): entry is [string, number] => entry[1] !== undefined
        );
        if (aggregateEntries.length === 0) {
            return null;
        }
        return (
            <div className="sf-grid-status-bar-panel-content sf-grid-status-bar-aggregate-content">
                {aggregateEntries.map(([func, value]: [string, number | undefined], idx: number) => (
                    <React.Fragment key={func}>
                        {idx > 0 && <span className="sf-grid-status-bar-separator" aria-hidden="true" />}
                        <span className="sf-grid-status-bar-aggregate">
                            <span className="sf-grid-status-bar-label">{func}:</span>
                            <span className="sf-grid-status-bar-value">{formatNumber(value)}</span>
                        </span>
                    </React.Fragment>
                ))}
            </div>
        );
    }
    default:
        return null;
    }
}

interface StatusBarPanelProps {
    item: StatusBarItem;
    gridRef: RefObject<GridRef>;
    totalRowCount: number | undefined;
    filteredRowCount: number | undefined;
    selectedRowCount: number;
    selectedCellValues: unknown[];
    locale: string;
}

/**
 * Individual status bar panel component.
 *
 * @param {StatusBarPanelProps} props - Panel props
 * @param {React.ForwardedRef<StatusBarPanelInstance>} ref - Forwarded ref
 * @returns {ReactNode} Panel component
 */
type StatusBarPanelType = React.ForwardRefExoticComponent<
StatusBarPanelProps & React.RefAttributes<StatusBarPanelInstance>
>;
const StatusBarPanel: StatusBarPanelType = forwardRef<StatusBarPanelInstance, StatusBarPanelProps>(
    (props: StatusBarPanelProps, ref: React.ForwardedRef<StatusBarPanelInstance>): ReactNode => {
        const {
            item,
            gridRef,
            totalRowCount,
            filteredRowCount,
            selectedRowCount,
            selectedCellValues,
            locale
        }: StatusBarPanelProps = props;
        const panelKey: string | undefined = item.key;
        const panelInstance: StatusBarPanelInstance = useMemo(
            () => ({ key: panelKey, type: item.type }),
            [panelKey, item.type]
        );
        const templateRef: RefObject<StatusBarPanelInstance> = useRef<StatusBarPanelInstance>(null);

        useImperativeHandle(ref, () => panelInstance, [panelInstance]);

        useLayoutEffect(() => {
            const registry: Map<string, StatusBarPanelInstance> | undefined =
                statusPanelRegistries.get(gridRef);
            if (!panelKey || !registry) {
                return undefined;
            }
            const instance: StatusBarPanelInstance = item.type === 'Custom'
                ? templateRef.current ?? panelInstance
                : panelInstance;
            registry.set(panelKey, instance);
            return () => {
                if (registry.get(panelKey) === instance) {
                    registry.delete(panelKey);
                }
            };
        }, [gridRef, item.template, item.type, panelInstance, panelKey]);

        if (item.type === 'SelectionAggregates' && selectedCellValues.length === 0) {
            return null;
        }

        if (item.type === 'Custom' && item.template) {
            const Template: ComponentType<StatusBarItemTemplateProps> = item.template as ComponentType<StatusBarItemTemplateProps>;
            return (
                <Template
                    gridRef={gridRef}
                    totalRowCount={totalRowCount}
                    filteredRowCount={filteredRowCount}
                    selectedRowCount={selectedRowCount}
                    selectedCellValues={selectedCellValues}
                    statusPanelParams={item.statusPanelParams}
                    ref={templateRef}
                />
            );
        }

        const panelContent: ReactNode = renderBuiltInPanel(
            item.type,
            item,
            gridRef,
            totalRowCount,
            filteredRowCount,
            selectedRowCount,
            selectedCellValues,
            locale
        );
        if (panelContent === null) {
            return null;
        }

        return (
            <div className="sf-grid-status-bar-panel">
                {panelContent}
            </div>
        );
    }
);

StatusBarPanel.displayName = 'StatusBarPanel';

/**
 * Main status bar view component.
 *
 * @param {StatusBarModuleProps} props - Module props
 * @param {React.ForwardedRef<unknown>} _ref - Forwarded ref
 * @returns {ReactNode} Status bar component
 */
type StatusBarViewType = React.ForwardRefExoticComponent<
StatusBarModuleProps & React.RefAttributes<unknown>
>;
const StatusBarView: StatusBarViewType = forwardRef<unknown, StatusBarModuleProps>(
    (props: StatusBarModuleProps, _ref: React.ForwardedRef<unknown>): ReactNode => {
        const { gridRef, gridProps, statusBarSettings } = props;
        const gridState: ReturnType<typeof useGridMutableProvider> = useGridMutableProvider();
        const [, setSelectionVersion] = useState<number>(0);
        useEffect(() => {
            const gridElement: HTMLElement | undefined = gridRef.current?.element;
            const OnSelectionChange: () => void = (): void => {
                setSelectionVersion((version: number) => version + 1);
            };
            gridElement?.addEventListener('selectionChanged', OnSelectionChange);
            return () => gridElement?.removeEventListener('selectionChanged', OnSelectionChange);
        }, [gridRef]);
        const sourceRowCount: number | undefined = getSourceRowCount(gridProps.dataSource);
        const estimatedTotalRowCount: number | undefined =
            gridProps.pageSettings?.estimatedTotalRecordsCount ?? undefined;
        const hasActiveFilter: boolean = !!gridState.filterModule?.filterSettings?.columns?.length;
        const hasActiveSearch: boolean = !!gridState.searchModule?.searchSettings?.value;
        const hasActiveFilterOrSearch: boolean = hasActiveFilter || hasActiveSearch;
        const resultCount: number | undefined = gridState.isInitialLoad
            ? undefined
            : gridState.totalRecordsCount;
        const totalRowCount: number | undefined = sourceRowCount ?? estimatedTotalRowCount ??
            (!hasActiveFilterOrSearch ? resultCount : undefined);
        const filteredRowCount: number | undefined = hasActiveFilterOrSearch
            ? resultCount : 0;
        const selectedRecords: ReturnType<GridRef['getSelectedRecords']> | undefined =
            gridRef.current?.getSelectedRecords?.();
        const selectedRowCount: number = Array.isArray(selectedRecords)
            ? selectedRecords.length
            : selectedRecords
                ? selectedRecords.isSelectAll
                    ? Math.max(0, (gridState.totalRecordsCount ?? 0) - selectedRecords.primaryKeys.length)
                    : selectedRecords.primaryKeys.length || gridRef.current?.getSelectedRowIndexes?.().length || 0
                : 0;
        const selectedCells: RowCellInfo[] = gridProps.selectionSettings?.type === 'Cell'
            ? gridRef.current?.cellSelectionModule?.getSelectedCellsData?.() : [];
        const selectedCellValues: unknown[] = selectedCells.flatMap(
            (selectedRow: RowCellInfo) =>
                selectedRow.fieldNames.map((fieldName: string): unknown => {
                    const rowData: RowCellInfo['data'] = selectedRow.data;
                    return rowData && Object.prototype.hasOwnProperty.call(rowData, fieldName)
                        ? Reflect.get(rowData, fieldName)
                        : undefined;
                })
        );
        const locale: string = gridProps.locale || 'en-US';

        const items: StatusBarItem[] = useMemo(() => statusBarSettings?.items ?? [], [statusBarSettings?.items]);

        const renderPositionGroup: (position: StatusBarPosition | undefined) => ReactNode = useCallback(
            (position: StatusBarPosition | undefined): ReactNode => {
                const filteredItems: StatusBarItem[] = items.filter(
                    (item: StatusBarItem) => (item.position || 'Right') === position
                );
                const positionClass: string = (position).toLowerCase();
                return filteredItems.length > 0 ? (
                    <div className={`sf-grid-status-bar-${positionClass}`}>
                        {filteredItems.map((item: StatusBarItem, i: number) => {
                            const key: string = item.key || `panel-${position}-${i}`;
                            return (
                                <StatusBarPanel
                                    key={key}
                                    item={item}
                                    gridRef={gridRef}
                                    totalRowCount={totalRowCount}
                                    filteredRowCount={filteredRowCount}
                                    selectedRowCount={selectedRowCount}
                                    selectedCellValues={selectedCellValues}
                                    locale={locale}
                                />
                            );
                        })}
                    </div>
                ) : null;
            },
            [
                items,
                gridRef,
                totalRowCount,
                filteredRowCount,
                selectedRowCount,
                selectedCellValues,
                locale
            ]
        );

        return (
            <div className="sf-grid-status-bar" role="status" aria-live="polite" aria-atomic="true">
                <div className="sf-grid-status-bar-left">
                    {renderPositionGroup('Left')}
                </div>
                <div className="sf-grid-status-bar-center">
                    {renderPositionGroup('Center')}
                </div>
                <div className="sf-grid-status-bar-right">
                    {renderPositionGroup('Right')}
                </div>
            </div>
        );
    }
);

StatusBarView.displayName = 'StatusBarView';

/**
 * Status Bar module factory function.
 *
 * @param {RefObject<GridRef>} gridRef - Reference to the Grid instance
 * @param {StatusBarSettings | undefined} settings - Status bar settings
 * @param {Partial<IGridBase>} gridProps - Grid properties
 * @returns {StatusBarModuleResult} The status bar module result
 */
function StatusBarModule(
    gridRef: RefObject<GridRef>,
    settings: StatusBarSettings | undefined,
    gridProps: Partial<IGridBase>
): StatusBarModuleResult {
    const panelKeys: Set<string> = new Set();
    for (const item of settings?.items || []) {
        if (item.key && panelKeys.has(item.key)) {
            throw new Error(`Status bar panel keys must be unique. Duplicate key: "${item.key}".`);
        }
        if (item.key) {
            panelKeys.add(item.key);
        }
    }

    let panelRegistry: Map<string, StatusBarPanelInstance> | undefined = statusPanelRegistries.get(gridRef);
    if (!panelRegistry) {
        panelRegistry = new Map();
        statusPanelRegistries.set(gridRef, panelRegistry);
    }
    return {
        View: StatusBarView,
        gridRef,
        gridProps,
        /**
         * Get a status bar panel by key.
         *
         * @param {string} key - Panel key
         * @returns {StatusBarPanelInstance | undefined} Panel instance or undefined
         */
        getPanel: (key: string): StatusBarPanelInstance | undefined => {
            return panelRegistry.get(key);
        }
    };
}

export {
    StatusBarModule,
    StatusBarPanel,
    StatusBarView,
    calculateSelectionAggregates,
    renderBuiltInPanel
};
