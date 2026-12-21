import {
    forwardRef,
    useRef,
    useImperativeHandle,
    Children,
    RefAttributes,
    ForwardRefExoticComponent,
    useMemo,
    useCallback,
    ReactElement,
    JSX,
    RefObject,
    Ref,
    useEffect,
    useState,
    useContext
} from 'react';
import { ITooltip, Tooltip } from '@syncfusion/react-popups/src/tooltip/index';
import { SortDirection, ActionType, ScrollMode, ColumnPinDirection } from '../types/enum';
import { RenderRef, ValueType, UseDataResult } from '../types/interfaces';
import type { editModule } from '../types/edit.interfaces';
import { RowCellInfo, CellIdentifier } from '../types/cell-selection.interfaces';
import { GridModules, GridProps, GridRef, IGridBase } from '../types/grid.interfaces';
import { FindAPI } from '../types/find.interfaces';
import { SideBar } from '../types/sidebar.interfaces';
import { PagerArgsInfo } from '../types/page.interfaces';
import { useGridComputedProps } from '../hooks/useGrid';
import { RenderBase } from '../views/Render';
import { ColumnProps } from '../types/column.interfaces';
import { GridComputedProvider, GridMutableProvider } from '../contexts/GridProviders';
import { ResizeColumn } from '../types/resize.interfaces';
import { AutoFitColumn } from '../types/auto-fit.interfaces';
import { ChevronDownFillIcon } from '@syncfusion/react-icons/src/icons/chevron-down-fill';
import { ChevronUpFillIcon } from '@syncfusion/react-icons/src/icons/chevron-up-fill';
import { executeGridAsyncAction, dispatchGridCancelBegin } from '../utils/utils';
import { buildOperatorsByType } from '../utils/inlineAdvancedFilterUtils';
import type { PivotModuleType, PivotViewProps } from '../../../grid';
import { ToolPanelHost, normalizeSideBar } from '../views/ToolPanelHost';
import { HighlightDataCellsOptions } from '../types/change-highlight.interfaces';
import type { OperatorModel, RuleGroup } from '@syncfusion/react-querybuilder';
import {
    FindDetailTemplateContext,
    FindDetailTemplateContextValue,
    FindGridContext,
    FindGridContextValue
} from '../contexts/FindContexts';
import { TreeGridRow } from '../types/treeData.interfaces';
import { Clipboard } from '../types/clipboard.interfaces';

/**
 * The Syncfusion React Grid component is a feature-rich, customizable data grid for building responsive, high-performance applications.
 * It supports advanced functionalities like sorting, filtering, paging, and editing, with flexible data binding to local or remote data sources.
 * Key features include customizable columns, aggregates, row templates, and built-in support for localization.
 * The component offers a robust API with methods for dynamic data manipulation and events for handling user interactions.
 *
 * ```typescript
 * import { Grid, Columns, Column } from '@syncfusion/react-grid';
 *
 * <Grid dataSource={data} pageSettings={{ enabled: true }}>
 *      <Columns>
 *          <Column field="OrderID" headerText="Order ID" width="120" textAlign="Right"/>
 *          <Column field="CustomerName" headerText="Customer Name" width="120"/>
 *          <Column field="Freight" format="C2" width="120" textAlign="Right"/>
 *          <Column field="OrderDate" headerText="Order Date" format="yMd" width="120" textAlign="Right"/>
 *          <Column field="ShipCountry" headerText="Ship Country" width="140"/>
 *      </Columns>
 * </Grid>
 * ```
 */
const GridBase: <T, >(props: Partial<IGridBase<T>> & RefAttributes<GridRef<T>>) => ReactElement =
    forwardRef<GridRef, Partial<IGridBase<unknown>>>(<T, >(props: Partial<IGridBase<T>>, ref: Ref<GridRef<T>>) => {
        const gridRef: RefObject<GridRef<T>> = useRef<GridRef<T>>(null);
        const webMcpGridRef: RefObject<GridRef<T>> = useRef<GridRef<T>>(null);
        const renderExposedRef: RefObject<RenderRef<T>> = useRef<RenderRef<T>>(null);
        const ellipsisTooltipRef: RefObject<ITooltip> = useRef<ITooltip>(null);
        const detailTemplateContext: FindDetailTemplateContextValue | null = useContext(FindDetailTemplateContext);
        const inheritedFindModule: FindAPI | undefined = detailTemplateContext?.findModule;
        const inheritedFindModuleFactory: GridModules<T>['FindModule'] | undefined = useMemo(
            (): GridModules<T>['FindModule'] | undefined => inheritedFindModule
                ? (): FindAPI => inheritedFindModule
                : undefined,
            [inheritedFindModule]
        );
        const gridModules: GridModules<T> | undefined = useMemo((): GridModules<T> | undefined => {
            if (!inheritedFindModuleFactory) {
                return props.modules;
            }
            const configuredModules: GridModules<T> | undefined = props.modules;
            const gridAllModules: GridModules<T>['GridAllModules'] | undefined =
                configuredModules?.GridAllModules
                    ? { ...configuredModules.GridAllModules, FindModule: inheritedFindModuleFactory }
                    : undefined;
            return {
                ...configuredModules,
                FindModule: inheritedFindModuleFactory,
                ...(gridAllModules ? { GridAllModules: gridAllModules } : {})
            };
        }, [inheritedFindModuleFactory, props.modules]);
        const resolvedProps: Partial<IGridBase<T>> = useMemo(
            (): Partial<IGridBase<T>> => ({ ...props, modules: gridModules }),
            [props, gridModules]
        );
        // Update gridRef with render properties when they become available
        useEffect(() => {
            gridRef.current = {
                ...gridRef.current,
                ...renderExposedRef.current,
                columns
            };
        }, [renderExposedRef.current]);
        const { gridAPI, gridInternal, gridScoped, advancedFilter, inlineAdvancedFilter } =
            useGridComputedProps(resolvedProps, gridRef, ellipsisTooltipRef);
        const operatorsByType: Record<string, OperatorModel[]> = useMemo(
            () => buildOperatorsByType(gridScoped.filterModule?.customOperators || {}),
            [gridScoped.filterModule?.customOperators]
        );
        // The inline Builder and toolbar Filter action share both feature gates.
        const inlineFilterModule: GridModules<T>['InlineFilterModule'] | undefined =
            gridModules?.InlineFilterModule ?? gridModules?.GridAllModules?.InlineFilterModule;
        // Injecting InlineFilterModule also provides its AdvancedFilterModule dependency.
        const advancedFilterModule: GridModules<T>['AdvancedFilterModule'] | undefined =
            gridModules?.AdvancedFilterModule ?? gridModules?.GridAllModules?.AdvancedFilterModule ??
            inlineFilterModule?.AdvancedFilterModule;
        const AdvancedFilterDialog: NonNullable<GridModules<T>['AdvancedFilterModule']>['Dialog'] | undefined =
            resolvedProps.enableAdvancedFilter === true ? advancedFilterModule?.Dialog : undefined;
        const InlineAdvancedFilter: NonNullable<GridModules<T>['InlineFilterModule']>['View'] | undefined =
            resolvedProps.inlineFilterSettings?.enabled === true ? inlineFilterModule?.View : undefined;
        const inlineAdvancedFilterEnabled: boolean = !!InlineAdvancedFilter;
        const inlineAdvancedFilterDialogEnabled: boolean = inlineAdvancedFilterEnabled && !!AdvancedFilterDialog;
        const { className, id, columns } = gridAPI;
        const WebMcpModuleComponent: GridModules<T>['WebMcpModule'] | undefined =
            props.enableWebMcp === true
                ? gridModules?.WebMcpModule ?? gridModules?.GridAllModules?.WebMcpModule
                : undefined;
        const { styles, setCurrentViewData, setCurrentPage,
            setTotalRecordsCount, setGridAction, setInitialLoad } = gridInternal;
        const { columnsDirective, groupModule, treeModule } = gridScoped;
        const findGridContext: FindGridContextValue = useMemo((): FindGridContextValue => ({
            findModule: gridScoped.findModule,
            gridRef: gridRef as RefObject<GridRef<unknown>>,
            gridId: id,
            pageSettings: gridAPI.pageSettings,
            findState: {
                query: gridScoped.findModule?.query ?? '',
                matches: gridScoped.findModule?.matches ?? [],
                activeMatchIndex: gridScoped.findModule?.activeMatchIndex ?? -1,
                caseSensitive: Boolean(gridScoped.findModule?.findSettings.caseSensitive),
                searchDetail: Boolean(gridScoped.findModule?.findSettings.searchDetail)
            }
        }), [gridScoped.findModule, gridScoped.findModule?.query, gridScoped.findModule?.matches,
            gridScoped.findModule?.activeMatchIndex, gridScoped.findModule?.findSettings.caseSensitive,
            gridScoped.findModule?.findSettings.searchDetail, id, gridAPI.pageSettings]);
        const [isToolPanelOpen, setIsToolPanelOpen] = useState<boolean>(() => {
            const sideBar: SideBar<T> | undefined = props.sideBar;
            if (!sideBar || sideBar.enabled === false) {
                return false;
            }
            return sideBar.openByDefault === true;
        });
        const handleColumnChooserOpenChange: (isOpen: boolean) => void = useCallback((isOpen: boolean): void => {
            if (isOpen) {
                setIsToolPanelOpen(false);
            }
        }, []);
        const handleToolPanelOpenChange: (isOpen: boolean, isColumnPanel?: boolean) => void = useCallback(
            (isOpen: boolean, isColumnPanel?: boolean): void => {
                if (isOpen && isColumnPanel) {
                    renderExposedRef.current?.closeColumnChooser();
                }
                setIsToolPanelOpen(isOpen);
            }, []);
        const handleGridKeyDownWithToolPanel: (e: React.KeyboardEvent<HTMLDivElement>) => void =
            (e: React.KeyboardEvent<HTMLDivElement>): void => {
                const target: HTMLElement = e.target as HTMLElement;
                if (e.key === 'Escape' && isToolPanelOpen && !e.defaultPrevented &&
                !target.closest('.sf-grid-edit-cell, .sf-grid-edit-row, .sf-grid-edit-form, .sf-grid-add-row, .sf-popup, .sf-dialog, .sf-excel-filter')) {
                // An open sidebar has priority for Escape, wherever focus is: close it instead of moving Grid focus.
                    e.preventDefault();
                    e.stopPropagation();
                    const host: Element | null = e.currentTarget.querySelector('.sf-grid-tool-panel-host');
                    setIsToolPanelOpen(false);
                    const button: HTMLElement | null = document.getElementById(`sf-tool-panel-button-${host?.getAttribute('data-active-panel')}`);
                    button?.focus();
                    // Grid focus handling queues animation-frame focus moves; restore after they have run.
                    requestAnimationFrame(() => requestAnimationFrame(() => button?.focus()));
                    return;
                }
                if (gridAPI.allowKeyboard) {
                    gridInternal.handleGridKeyDown(e);
                }
            };
        const resizeColumns: (columns: ResizeColumn[]) => void = (columns: ResizeColumn[]): void => {
            gridScoped.resizeModule?.resizeColumns?.(columns);
        };
        const autoFitColumns: (columns?: AutoFitColumn[]) => void = (columns?: AutoFitColumn[]): void => {
            gridScoped.autoFitModule?.autoFitColumns?.(columns);
        };
        const reorderColumnByIndex: (fromIndex: number, toIndex: number) => Promise<void> =
            async (fromIndex: number, toIndex: number): Promise<void> => {
                await gridScoped.reorderModule?.reorderColumnByIndex(fromIndex, toIndex);
            };
        const reorderColumns: (fieldName: string | string[], toIndex: number) => Promise<void> =
            async (fieldName: string | string[], toIndex: number): Promise<void> => {
                await gridScoped.reorderModule?.reorderColumns(fieldName, toIndex);
            };

        // Initialize gridRef with all the properties
        if (gridRef.current === null) {
            gridRef.current = {
                // Grid specific properties
                element: null,
                getColumns: () => (gridScoped?.uiColumns.current ?? columns).map((col: ColumnProps<T>) => ({ ...col })),
                currentViewData: [],
                focusModule: gridScoped.focusModule,
                selectionModule: gridScoped.selectionModule,
                cellSelectionModule: gridScoped.cellSelectionModule,
                pageSettings: gridAPI.pageSettings,
                // Filter method
                filterByColumn: (fieldName: string, filterOperator: string,
                                 filterValue: ValueType | number[] | string[] | Date[] | boolean[],
                                 predicate?: string, caseSensitive?: boolean,
                                 ignoreAccent?: boolean) => {
                    gridScoped.filterModule?.filterByColumn?.(fieldName, filterOperator, filterValue, predicate
                        , caseSensitive, ignoreAccent);
                },
                clearFilter: (fields?: string[]) => {
                    gridScoped.filterModule?.clearFilter?.(fields);
                },
                removeFilteredColsByField: (field?: string, isClearFilterBar?: boolean) => {
                    gridScoped.filterModule?.removeFilteredColsByField?.(field, isClearFilterBar);
                },
                filterByColumnAsync: (fieldName: string, filterOperator: string,
                                      filterValue: ValueType | number[] | string[] | Date[] | boolean[],
                                      predicate?: string, caseSensitive?: boolean, ignoreAccent?: boolean) => {
                    return gridScoped.filterModule?.filterByColumnAsync?.(fieldName, filterOperator, filterValue, predicate,
                                                                          caseSensitive, ignoreAccent);
                },
                clearFilteringAsync: (fields: string[]) => {
                    return gridScoped.filterModule?.clearFilteringAsync?.(fields);
                },
                // Search method
                search: (searchString: string) => {
                    gridScoped.searchModule?.search(searchString);
                },
                searchAsync: (searchString: string) => {
                    return gridScoped.searchModule?.searchAsync?.(searchString);
                },
                // Find methods are independent of the Search row-filter module.
                find: (query: string) => {
                    gridScoped.findModule?.find(query);
                },
                findNext: () => {
                    gridScoped.findModule?.findNext();
                },
                findPrevious: () => {
                    gridScoped.findModule?.findPrevious();
                },
                findGoTo: (matchNumber: number) => {
                    gridScoped.findModule?.findGoTo(matchNumber);
                },
                findClearActive: () => {
                    gridScoped.findModule?.findClearActive();
                },
                findGetTotalMatches: () => gridScoped.findModule?.findGetTotalMatches() ?? 0,
                findGetActiveMatch: () => gridScoped.findModule?.findGetActiveMatch() ?? 0,

                // Sort method
                sortByColumn: (columnName: string, sortDirection: SortDirection | string, isMultiSort?: boolean) => {
                    gridScoped.sortModule?.sortByColumn?.(columnName, sortDirection, isMultiSort);
                },
                removeSortColumn: (columnName: string) => {
                    gridScoped.sortModule?.removeSortColumn?.(columnName);
                },
                clearSort: (fields?: string[]) => {
                    gridScoped.sortModule?.clearSort?.(fields);
                },
                sortColumnAsync: (columnName: string, sortDirection: SortDirection | string, isMultiSort?: boolean) => {
                    return gridScoped.sortModule?.sortColumnAsync?.(columnName, sortDirection, isMultiSort);
                },
                removeSortColumnAsync: (columnName: string) => {
                    return gridScoped.sortModule?.removeSortColumnAsync?.(columnName);
                },
                clearSortingAsync: (fields?: string[]) => {
                    return gridScoped.sortModule?.clearSortingAsync?.(fields);
                },

                //page Method
                goToPage: async (pageNo: number) => {
                    const args: PagerArgsInfo = {
                        cancel: false, currentPage: pageNo,
                        previousPage: gridAPI.pageSettings.currentPage, requestType: ActionType.Paging
                    };
                    args.type = 'pageChanging';
                    const activeEditModule: editModule | undefined = gridRef.current?.editModule ?? gridScoped?.editModule;
                    const confirmResult: boolean = gridAPI.virtualizationSettings?.scrollMode === ScrollMode.Virtual ||
                        gridAPI.virtualizationSettings?.scrollMode === ScrollMode.Infinite ? true :
                        await activeEditModule?.checkUnsavedChanges?.() ?? true;
                    if (!confirmResult) {
                        return;
                    }
                    props.onPageChangeStart?.(args);
                    if (args.cancel) {
                        dispatchGridCancelBegin(gridRef, ActionType.Paging);
                        return;
                    }
                    setCurrentPage(pageNo);
                    setGridAction(args);
                },
                goToPageAsync: (pageNo: number) => {
                    return executeGridAsyncAction(gridRef, ActionType.Paging, () => gridRef.current.goToPage(pageNo));
                },
                setPagerMessage: (message: string) => {
                    renderExposedRef.current?.pagerRef?.updateExternalMessage(message);
                },
                getDataModule: () => {
                    return gridScoped.dataModule as UseDataResult;
                },
                get selectedRowIndexes(): number[] {
                    return gridScoped.selectionModule.selectedRowIndexes;
                },
                getSelectedRows: () => {
                    return gridScoped.selectionModule.selectedRows as HTMLTableRowElement[];
                },
                getSelectedRecords: () => {
                    return gridScoped.selectionModule.getSelectedRecords() as T[];
                },
                getPersistSelectedData: () => {
                    return gridScoped.selectionModule.getPersistSelectedData() as T[];
                },
                getSelectedRowIndexes: () => {
                    return gridScoped.selectionModule.getSelectedRowIndexes() as number[];
                },
                getCurrentViewRecords: () => gridScoped?.currentViewData as T[],
                selectRow: (rowIndex: number, isToggle?: boolean) => {
                    gridScoped.selectionModule.selectRow(rowIndex, isToggle);
                },
                selectRows: (rowIndexes: number[]) => {
                    gridScoped.selectionModule.selectRows(rowIndexes);
                },
                selectRowByRange: (startIndex: number, endIndex: number) => {
                    gridScoped.selectionModule.selectRowByRange(startIndex, endIndex);
                },
                clearRowSelection: (indexes: number[]) => {
                    gridScoped.selectionModule.clearRowSelection(indexes);
                },
                clearSelection: () => {
                    gridScoped.selectionModule.clearSelection();
                },
                pinRows: (rows: T[], position: 'top' | 'bottom' = 'top') => {
                    gridScoped.pinningModule?.updatePinnedRowsState(rows, true, position);
                },
                unpinRows: (rows: T[]) => {
                    gridScoped.pinningModule?.updatePinnedRowsState(rows, false);
                },
                pinColumn: (field: string, direction: ColumnPinDirection.Left | ColumnPinDirection.Right | string) => {
                    gridScoped.pinningModule?.pinColumn(field, direction);
                },
                unpinColumn: (field: string) => {
                    gridScoped.pinningModule?.unpinColumn(field);
                },

                // Edit methods
                isEdit: gridScoped.editModule?.isEdit || false,
                editSettings: gridScoped.editModule?.editSettings || {},
                editRowIndex: gridScoped.editModule?.editRowIndex || -1,
                editData: (gridScoped.editModule?.editData as T | null) ||
                    null,
                editRecord: gridScoped.editModule?.editRecord,
                saveDataChanges: gridScoped.editModule?.saveDataChanges,
                cancelDataChanges: gridScoped.editModule?.cancelDataChanges,
                addRecord: gridScoped.editModule?.addRecord,
                deleteRecord: gridScoped.editModule?.deleteRecord,
                addRecordAsync: gridScoped.editModule?.addRecordAsync,
                deleteRecordAsync: gridScoped.editModule?.deleteRecordAsync,
                updateRecordAsync: gridScoped.editModule?.updateRecordAsync,
                setRowData: gridAPI.setRowData,
                updateRecord: gridScoped.editModule?.updateRecord,
                setCellValue: gridAPI.setCellValue,
                saveBulkChanges: gridAPI.saveBulkChanges,
                setRowDataAsync: gridAPI.setRowDataAsync,
                setCellValueAsync: gridAPI.setCellValueAsync,
                saveBulkChangesAsync: gridAPI.saveBulkChangesAsync,
                validateEditForm: gridScoped.editModule?.validateEditForm,
                validateField: gridScoped.editModule?.validateField,
                expandedGroupCountRef: gridScoped.expandedGroupCountRef,
                treeToggleNodeExpansion: treeModule?.toggleNodeExpansion,
                treeExpandRow: treeModule?.expandRow,
                treeCollapseRow: treeModule?.collapseRow,
                treeNormalizedData: treeModule?.normalizedData,
                treeExpandedKeys: treeModule?.expandedKeys,
                // Rebuilds the hierarchy from the authoritative source collection.
                // The row drag-and-drop flow calls this seam after it commits a
                // structural change in place, so the normalized rows and the
                // rendered tree follow the committed hierarchy.
                treeRefreshData: treeModule?.refreshTreeData,
                treeCanReparentRow: treeModule?.canReparentRow,
                treeReparentRow: treeModule?.reparentRow,
                resizeColumns,
                autoFitColumns,
                reorderColumnByIndex,
                reorderColumns,
                reorderModule: gridScoped.reorderModule,
                // Advanced Filter imperative methods.
                openAdvancedFilterDialog: () => advancedFilter?.api.openDialog(),
                closeAdvancedFilterDialog: () => advancedFilter?.api.closeDialog(),
                applyAdvancedFilter: (rule: RuleGroup): void => {
                    advancedFilter?.api.applyRule(rule);
                },
                resetAdvancedFilter: (): void => {
                    advancedFilter?.api.resetRule();
                },
                getAdvancedFilter: () => advancedFilter?.api.getRule() ?? null,
                clearInlineFilter: (): void => {
                    inlineAdvancedFilter?.clear();
                },
                cancelInlineFilter: (): void => {
                    inlineAdvancedFilter?.cancel();
                },
                isInlineAdvancedFilterEnabled: () => inlineAdvancedFilterDialogEnabled,
                setAdvancedFilter: (rule: RuleGroup | null) =>
                    advancedFilter?.api.setRule(rule),
                highlightDataCells: (options: HighlightDataCellsOptions) => {
                    gridScoped.changeHighlightModule?.highlightDataCells?.(options);
                },
                getStatusPanel: <TPanel, >(key: string): TPanel | undefined => {
                    return gridScoped.statusBarModule?.getPanel(key) as TPanel | undefined;
                },

                // Include all public API computed properties
                ...gridAPI,
                ...renderExposedRef.current
            };
        }

        // Update gridRef with render properties when they become available
        useEffect(() => {
            gridRef.current = {
                ...gridRef.current,
                columns: (gridScoped?.uiColumns.current ?? columns).map((col: ColumnProps<T>) => ({ ...col })),
                getColumns: () => (gridScoped?.uiColumns.current ?? columns).map((col: ColumnProps<T>) => ({ ...col })),
                currentViewData: gridScoped?.currentViewData as T[],
                editModule: gridScoped.editModule,
                // Update edit methods directly on gridRef
                editCell: gridScoped.editModule?.editCell,
                isEdit: gridScoped.editModule?.isEdit,
                editSettings: gridScoped.editModule?.editSettings,
                editRowIndex: gridScoped.editModule?.editRowIndex,
                editData: gridScoped.editModule?.editData as T | null,
                getCurrentViewRecords: () => gridScoped?.currentViewData as T[],
                pinRows: (rows: T[], position: 'top' | 'bottom' = 'top') => {
                    gridScoped.pinningModule?.updatePinnedRowsState(rows, true, position);
                },
                unpinRows: (rows: T[]) => {
                    gridScoped.pinningModule?.updatePinnedRowsState(rows, false);
                },
                pinColumn: (field: string, direction: ColumnPinDirection.Left | ColumnPinDirection.Right | string) => {
                    gridScoped.pinningModule?.pinColumn(field, direction);
                },
                unpinColumn: (field: string) => {
                    gridScoped.pinningModule?.unpinColumn(field);
                },
                // The tree commands are refreshed here because the internal gridRef
                // literal is built only once (when it is null). A binding captured at
                // first render would hold a stale `expandedKeys` closure, so a second
                // toggle through the imperative handle would flip nothing.
                treeToggleNodeExpansion: (treeKey: string, rowData: TreeGridRow): void => {
                    gridScoped.treeModule?.toggleNodeExpansion?.(treeKey, rowData);
                },
                treeExpandRow: (treeKey: string, rowData: TreeGridRow): void => {
                    gridScoped.treeModule?.expandRow?.(treeKey, rowData);
                },
                treeCollapseRow: (treeKey: string, rowData: TreeGridRow): void => {
                    gridScoped.treeModule?.collapseRow?.(treeKey, rowData);
                },
                // The clipboard module is refreshed here for the same reason the
                // tree commands are: the imperative handle is built once, so a
                // binding captured at first render would expose an undefined
                // clipboard module (it is constructed after the handle snapshot).
                clipboardModule: gridScoped.clipboardModule,
                openAdvancedFilterDialog: () => advancedFilter?.api.openDialog(),
                closeAdvancedFilterDialog: () => advancedFilter?.api.closeDialog(),
                applyAdvancedFilter: (rule: RuleGroup): void => {
                    advancedFilter?.api.applyRule(rule);
                },
                resetAdvancedFilter: (): void => {
                    advancedFilter?.api.resetRule();
                },
                getAdvancedFilter: () => advancedFilter?.api.getRule() ?? null,
                clearInlineFilter: (): void => {
                    inlineAdvancedFilter?.clear();
                },
                cancelInlineFilter: (): void => {
                    inlineAdvancedFilter?.cancel();
                },
                isInlineAdvancedFilterEnabled: () => inlineAdvancedFilterDialogEnabled,
                setAdvancedFilter: (rule: RuleGroup | null) =>
                    advancedFilter?.api.setRule(rule)
            };
            gridRef.current.pageSettings.currentPage = gridScoped.currentPage;
            gridRef.current.pageSettings.totalRecordsCount = gridScoped.totalRecordsCount;
            // Keep the tree views fresh: `treeExpandedKeys` is the Set the imperative
            // handle exposes, and a stale copy would misreport the expansion state
            // after every toggle.
            gridRef.current.treeExpandedKeys = gridScoped.treeModule?.expandedKeys;
            gridRef.current.treeNormalizedData = gridScoped.treeModule?.normalizedData;
            // Keep the clipboard module reference fresh on the imperative handle
            // too, in case a consumer reads it via the grid ref directly.
            gridRef.current.clipboardModule = gridScoped.clipboardModule;
        }, [gridScoped.currentPage, gridScoped.totalRecordsCount, gridScoped.editModule, gridScoped.uiColumns.current,
            gridScoped.pinningModule, gridScoped.currentViewData, gridScoped.treeModule, gridScoped.clipboardModule,
            inlineAdvancedFilter?.clear,
            inlineAdvancedFilter?.cancel, advancedFilter?.api.openDialog, advancedFilter?.api.closeDialog,
            advancedFilter?.api.applyRule, advancedFilter?.api.resetRule, advancedFilter?.api.getRule,
            advancedFilter?.api.setRule]);

        /**
         * Memoized ref callback to attach DOM element to gridRef
         * Updates gridRef.element without creating new function on every render
         */
        const attachGridElement: (el: HTMLDivElement) => void = useCallback((el: HTMLDivElement) => {
            if (gridRef.current) {
                gridRef.current.element = el;
            }
        }, []);

        const capturePublicGridApi: <TGridApi extends GridRef<T>>(gridApi: TGridApi) => TGridApi =
            useCallback(<TGridApi extends GridRef<T>, >(gridApi: TGridApi): TGridApi => {
                webMcpGridRef.current = gridApi;
                return gridApi;
            }, []);

        // Expose the same public handle to consumers and WebMCP tool execution.
        useImperativeHandle(ref, () => capturePublicGridApi({
            ...gridRef.current,
            ...renderExposedRef.current,
            openAdvancedFilterDialog: () => advancedFilter?.api.openDialog(),
            closeAdvancedFilterDialog: () => advancedFilter?.api.closeDialog(),
            applyAdvancedFilter: (rule: RuleGroup): void => {
                advancedFilter?.api.applyRule(rule);
            },
            resetAdvancedFilter: (): void => {
                advancedFilter?.api.resetRule();
            },
            getAdvancedFilter: () => advancedFilter?.api.getRule() ?? null,
            setAdvancedFilter: (rule: RuleGroup | null) =>
                advancedFilter?.api.setRule(rule),
            // Expose the live tree views through accessors. A plain property would
            // capture the value from the render that created this handle, so after a
            // row drag (which rebuilds the hierarchy and remaps the expansion state)
            // the consumer would keep reading the pre-drop snapshot. Reading through
            // `gridRef.current` also avoids the one-render lag between this handle
            // and the internal ref that `useGrid` refreshes in its own effect.
            get currentViewData(): T[] {
                return gridRef.current?.currentViewData as T[];
            },
            get treeNormalizedData(): any[] | undefined {
                return gridRef.current?.treeNormalizedData;
            },
            get treeExpandedKeys(): Set<string> | undefined {
                return gridRef.current?.treeExpandedKeys;
            },
            // The clipboard module is published as a live property accessor for
            // the same reason the tree views are: a plain property would capture
            // the first render's value (when the module is still being constructed),
            // so consumers like the context menu would read an undefined module.
            get clipboardModule(): Clipboard | undefined {
                return (gridRef.current as { clipboardModule?: Clipboard } | null)?.clipboardModule;
            },
            // Tree expansion commands read the live module through gridRef so the
            // imperative handle never holds a stale `expandedKeys` closure. A plain
            // binding would capture the first render's toggle, whose closure saw the
            // initial expansion state, so a second toggle would flip nothing.
            treeToggleNodeExpansion: (treeKey: string, rowData: TreeGridRow): void => {
                (gridRef.current?.treeToggleNodeExpansion as
                    ((treeKey: string, rowData: TreeGridRow) => void) | undefined)?.(treeKey, rowData);
            },
            treeExpandRow: (treeKey: string, rowData: TreeGridRow): void => {
                (gridRef.current?.treeExpandRow as
                    ((treeKey: string, rowData: TreeGridRow) => void) | undefined)?.(treeKey, rowData);
            },
            treeCollapseRow: (treeKey: string, rowData: TreeGridRow): void => {
                (gridRef.current?.treeCollapseRow as
                    ((treeKey: string, rowData: TreeGridRow) => void) | undefined)?.(treeKey, rowData);
            },
            // The row-level TreeGrid clipboard commands are read through the live
            // module, for the same reason the tree expansion commands above are:
            // the imperative handle is built once, so a plain binding would capture
            // the first render's clipboard module, which does not yet exist when the
            // handle is created.
            copyTreeRowToClipboard: (rowIndex: number): Promise<boolean> => {
                return (gridRef.current?.copyTreeRowToClipboard as
                    ((index: number) => Promise<boolean>) | undefined)?.(rowIndex) ?? Promise.resolve(false);
            },
            cutTreeRowToClipboard: (rowIndex: number): Promise<boolean> => {
                return (gridRef.current?.cutTreeRowToClipboard as
                    ((index: number) => Promise<boolean>) | undefined)?.(rowIndex) ?? Promise.resolve(false);
            },
            getLastCopyText: (): string => {
                return (gridRef.current?.getLastCopyText as (() => string) | undefined)?.() ?? '';
            },
            getHeaderContent: () => renderExposedRef.current.headerPanelRef,
            getContent: () => renderExposedRef.current.contentPanelRef,
            findSettings: gridScoped.findModule?.findSettings ?? gridAPI.findSettings,
            find: (query: string) => gridScoped.findModule?.find(query),
            findNext: () => gridScoped.findModule?.findNext(),
            findPrevious: () => gridScoped.findModule?.findPrevious(),
            findGoTo: (matchNumber: number) => gridScoped.findModule?.findGoTo(matchNumber),
            findClearActive: () => gridScoped.findModule?.findClearActive(),
            findGetTotalMatches: () => gridScoped.findModule?.findGetTotalMatches() ?? 0,
            findGetActiveMatch: () => gridScoped.findModule?.findGetActiveMatch() ?? 0,
            isEdit: gridScoped.editModule?.isEdit,
            editRecord: gridScoped.editModule?.editRecord,
            saveDataChanges: (rowElement?: HTMLTableRowElement) => {
                return (gridScoped.editModule?.saveDataChanges as Function)?.(
                    undefined, undefined, undefined,
                    gridScoped.commandColumnModule?.commandEdit.current ? rowElement?.getAttribute('data-uid') : undefined
                );
            },
            cancelDataChanges: (rowElement?: HTMLTableRowElement) => {
                return (gridScoped.editModule?.cancelDataChanges as Function)?.(
                    undefined, gridScoped.commandColumnModule?.commandEdit.current ? rowElement?.getAttribute('data-uid') : undefined
                );
            },
            addRecord: gridScoped.editModule?.addRecord,
            deleteRecord: gridScoped.editModule?.deleteRecord,
            addRecordAsync: gridScoped.editModule?.addRecordAsync,
            deleteRecordAsync: gridScoped.editModule?.deleteRecordAsync,
            updateRecordAsync: gridScoped.editModule?.updateRecordAsync,
            // Cell Edit Mode methods
            editCell: gridScoped.editModule?.editCell,
            saveCellChanges: gridScoped.editModule?.saveCellChanges,
            cancelCellChanges: gridScoped.editModule?.cancelCellChanges,
            setRowData: gridAPI.setRowData,
            updateRecord: gridScoped.editModule?.updateRecord,
            setCellValue: gridAPI.setCellValue,
            setRowDataAsync: gridAPI.setRowDataAsync,
            setCellValueAsync: gridAPI.setCellValueAsync,
            validateEditForm: gridScoped.editModule?.validateEditForm,
            validateField: gridScoped.editModule?.validateField,
            getCurrentViewRecords: () => gridRef.current?.currentViewData as T[],
            get selectedRowIndexes(): number[] {
                return gridScoped.selectionModule.selectedRowIndexes;
            },
            // Cell selection methods
            selectCell: (rowKey: string | number, fieldName: string) => {
                gridScoped.cellSelectionModule?.selectCell(rowKey, fieldName);
            },
            selectCells: (cells: RowCellInfo[]) => {
                gridScoped.cellSelectionModule?.selectCells(cells);
            },
            selectCellsByRange: (start: CellIdentifier, end: CellIdentifier) => {
                gridScoped.cellSelectionModule?.selectCellsByRange(start, end);
            },
            clearCellSelection: () => {
                gridScoped.cellSelectionModule?.clearCellSelection();
            },
            getSelectedCellsData: () => {
                return gridScoped.cellSelectionModule?.getSelectedCellsData?.();
            },
            // Grouping methods and state (ATOMIC pattern: exposed directly)
            groupColumn: groupModule?.groupColumn,
            ungroupColumn: groupModule?.ungroupColumn,
            clearGrouping: groupModule?.clearGrouping,
            // Tree mode gains a tree branch on the same names: tree and group
            // modes are mutually exclusive, so exactly one binding is live.
            expandAll: treeModule ? treeModule.expandAll : groupModule?.expandAll,
            collapseAll: treeModule ? treeModule.collapseAll : groupModule?.collapseAll,
            groupColumnAsync: (fields: string[], isResetRequired?: boolean) =>
                groupModule?.groupColumnAsync?.(fields, isResetRequired),
            ungroupColumnAsync: (fields: string[]) => groupModule?.ungroupColumnAsync?.(fields),
            clearGroupingAsync: () => groupModule?.clearGroupingAsync?.(),
            // Expose grouping state for ContentRows integration
            isGroupExpanded: groupModule?.isGroupExpanded,
            expandedGroupCountRef: gridScoped.expandedGroupCountRef,
            resizeColumns,
            autoFitColumns,
            reorderColumnByIndex,
            reorderColumns,
            reorderModule: gridScoped.reorderModule,
            highlightDataCells: (options: HighlightDataCellsOptions) => {
                // Delegate to change highlight module if available
                gridScoped.changeHighlightModule?.highlightDataCells?.(options);
            }
        }), [capturePublicGridApi, gridRef.current, renderExposedRef.current, gridScoped, gridAPI,
            advancedFilter?.api.openDialog, advancedFilter?.api.closeDialog, advancedFilter?.api.applyRule,
            advancedFilter?.api.resetRule, advancedFilter?.api.getRule, advancedFilter?.api.setRule]);

        // Calculate column count for accessibility
        const colCount: number = useMemo(() => {
            return Children.count(((columnsDirective).props as { children: ReactElement }).children);
        }, [columnsDirective]);

        // Conditionally render resize helper only when resizing
        const resizeHelper: JSX.Element | null = useMemo(() => {
            if (!gridScoped.resizeModule?.resizeHelper.resizing) {
                return null;
            }
            return <div className='sf-grid-resize-helper' style={{
                height: gridScoped.resizeModule?.resizeHelper.height,
                top: gridScoped.resizeModule?.resizeHelper.top,
                left: gridScoped.resizeModule?.resizeHelper.left
            }} />;
        }, [gridScoped.resizeModule?.resizeHelper]);

        const reorderHelper: JSX.Element | null = useMemo(() => {
            if (!gridScoped.reorderModule?.reorderHelper.reordering) {
                return null;
            }
            return (
                <>
                    <ChevronDownFillIcon className='sf-grid-reorder-helper' style={{
                        top: gridScoped.reorderModule?.reorderHelper.top,
                        left: gridScoped.reorderModule?.reorderHelper.left
                    }} />
                    <ChevronUpFillIcon className='sf-grid-reorder-helper' style={{
                        top: gridScoped.reorderModule?.reorderHelper.bottom,
                        left: gridScoped.reorderModule?.reorderHelper.left
                    }} />
                </>
            );
        }, [gridScoped.reorderModule?.reorderHelper]);

        // Conditionally render ellipsis tooltip only when needed
        const ellipsisTooltip: JSX.Element | null = useMemo(() => {
            if (!gridInternal.isEllipsisTooltip) {
                return null;
            }
            return (
                <Tooltip
                    {...gridInternal.clipModeSettings?.tooltipProps}
                    key={id + '_EllipsisTooltip'}
                    ref={ellipsisTooltipRef}
                    opensOn={'Custom'}
                    className={`sf-ellipsis-tooltip ${gridScoped.cssClass}`}
                    target={undefined}
                    content={() => <div>{gridInternal.getEllipsisTooltipContent()}</div>}
                />
            );
        }, [gridInternal.isEllipsisTooltip, id, gridScoped.cssClass,
            gridInternal.getEllipsisTooltipContent, gridInternal.clipModeSettings]);

        // Memoize the inline Advanced Filter surface. It is rendered as a stable
        // sibling between the Grid header and the Grid content (per the DOM
        // contract) and can be moved under an external parent at runtime.
        const inlineFilterHostRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
        const inlineAdvancedFilterNode: JSX.Element | null = useMemo(() => {
            if (!InlineAdvancedFilter || !inlineAdvancedFilter) {
                return null;
            }
            return (
                <InlineAdvancedFilter
                    enabled={true}
                    settings={props.inlineFilterSettings ?? {}}
                    controller={inlineAdvancedFilter}
                    builderEnabled={inlineAdvancedFilterDialogEnabled}
                    onOpenDialog={(): void => advancedFilter?.api.openDialog()}
                    hostRef={inlineFilterHostRef}
                />
            );
        }, [inlineAdvancedFilterEnabled, inlineAdvancedFilterDialogEnabled, inlineAdvancedFilter, advancedFilter,
            props.inlineFilterSettings, InlineAdvancedFilter]);

        // Memoize render component to prevent unnecessary re-renders
        const renderComponent: JSX.Element = useMemo(() => {
            return (
                <RenderBase<T>
                    ref={renderExposedRef}
                    onColumnChooserOpenChange={handleColumnChooserOpenChange}
                    inlineAdvancedFilter={inlineAdvancedFilterNode}
                    inlineAdvancedFilterHostRef={inlineFilterHostRef}
                    children={((columnsDirective).props as { children: ReactElement }).children}
                />
            );
        }, [columnsDirective, handleColumnChooserOpenChange, inlineAdvancedFilterNode]);
        const isToolPanelEnabled: boolean = normalizeSideBar(props.sideBar).length > 0;

        return (
            <FindGridContext.Provider value={findGridContext}>
                <GridComputedProvider<T> grid={useMemo(() => ({
                    ...gridRef.current, ...gridAPI, setCurrentViewData, setCurrentPage,
                    setTotalRecordsCount, setGridAction, setInitialLoad,
                    openColumnChooser: renderExposedRef.current?.openColumnChooser,
                    isInlineAdvancedFilterEnabled: (): boolean => inlineAdvancedFilterDialogEnabled
                }), [gridAPI, setCurrentViewData, setCurrentPage,
                    setTotalRecordsCount, setGridAction, setInitialLoad, renderExposedRef.current?.openColumnChooser,
                    inlineAdvancedFilterDialogEnabled])}>
                    <GridMutableProvider<T> grid={gridScoped}>
                        {WebMcpModuleComponent && (
                            <WebMcpModuleComponent
                                gridRef={webMcpGridRef}
                                enabled={true}
                                settings={props.webMcpSettings}
                                gridId={id}
                                onBeforeWebMcpToolExecute={props.onBeforeWebMcpToolExecute}
                            />
                        )}
                        <div
                            ref={attachGridElement}
                            id={id}
                            className={`${className}${isToolPanelEnabled ? ' sf-tool-panel-enabled' : ''}`}
                            role='grid'
                            tabIndex={-1}
                            aria-colcount={colCount}
                            aria-rowcount={gridScoped?.currentViewData?.length}
                            aria-busy={renderExposedRef.current?.isContentBusy}
                            style={styles}
                            onMouseOut={gridInternal.handleGridMouseOut}
                            onMouseOver={gridInternal.handleGridMouseOver}
                            onMouseDown={gridInternal.handleGridMouseDown}
                            onKeyDown={gridAPI.allowKeyboard || isToolPanelOpen ? handleGridKeyDownWithToolPanel : undefined}
                            onKeyUp={gridInternal.handleGridKeyUp}
                            onClick={gridInternal.handleGridClick}
                            onDoubleClick={gridInternal.handleGridDoubleClick}
                            onFocus={gridInternal.handleGridFocus}
                            onBlur={gridInternal.handleGridBlur}
                            onMouseUp={props.onMouseUp}
                            onPointerDown={gridInternal.handleGridPointerDown}
                            onPointerUp={gridInternal.handleGridPointerUp}
                        >
                            <ToolPanelHost
                                sideBar={props.sideBar}
                                modules={props.modules}
                                rowData={gridScoped?.currentViewData as T[]}
                                isOpen={isToolPanelOpen}
                                onOpenChange={handleToolPanelOpenChange}
                            />
                            {isToolPanelEnabled ? <div className='sf-grid-main'>
                                {renderComponent}
                            </div> : renderComponent}
                            {ellipsisTooltip}
                            {resizeHelper}
                            {reorderHelper}
                            {/* Add ConfirmDialog component for inline editing confirmation dialogs */}
                            {gridScoped.editModule && gridScoped.editModule?.isDialogOpen && (() => {
                                const { ConfirmDialog } = gridScoped.editModule;
                                return (<ConfirmDialog
                                    isOpen={gridScoped.editModule?.isDialogOpen}
                                    config={gridScoped.editModule?.dialogConfig}
                                    onConfirm={gridScoped.editModule?.onDialogConfirm}
                                    onCancel={gridScoped.editModule?.onDialogCancel}
                                />);
                            })()
                            }
                            {/* Add DeleteDialog component for selection-based delete operations */}
                            {gridScoped.editModule && gridScoped.editModule?.isDeleteDialogOpen &&
                                gridAPI.selectionSettings?.persistSelection && (() => {
                                const { DeleteDialog } = gridScoped.editModule;
                                return (<DeleteDialog
                                    isOpen={gridScoped.editModule?.isDeleteDialogOpen || false}
                                    onConfirm={gridScoped.editModule?.onSelectionDeleteConfirm}
                                    onCancel={gridScoped.editModule?.onSelectionDeleteCancel}
                                    onDialogOpen={gridAPI.onDeleteDialogOpen}
                                />);
                            })()
                            }
                            {/* Add AdvancedFilterDialog component when Advanced Filter is enabled */}
                            {AdvancedFilterDialog && advancedFilter && advancedFilter.isDialogOpen && (
                                <AdvancedFilterDialog
                                    isOpen={advancedFilter.isDialogOpen}
                                    draftRule={advancedFilter.advancedFilterDraft}
                                    onRuleChange={(rule: RuleGroup): void => advancedFilter.api.setRule(rule)}
                                    fieldCatalogue={advancedFilter.fieldCatalogue}
                                    operatorsByType={operatorsByType}
                                    onApply={(): void => {
                                        const draft: RuleGroup | null = advancedFilter.advancedFilterDraft;
                                        if (draft) {
                                            advancedFilter.api.applyRule(draft);
                                        } else {
                                            advancedFilter.api.resetRule();
                                        }
                                    }}
                                    onCancel={(): void => advancedFilter.api.closeDialog()}
                                    onAttachQueryBuilder={advancedFilter.api.attachQueryBuilder}
                                    validationErrors={advancedFilter.validationErrors}
                                    dialogInstance={advancedFilter.dialogInstance}
                                />
                            )}
                        </div>
                    </GridMutableProvider>
                </GridComputedProvider>
            </FindGridContext.Provider>
        );
    }
    ) as <T, >(props: Partial<IGridBase<T>> & RefAttributes<GridRef<T>>) => ReactElement;

/**
 * Grid component that provides a data grid with sorting, filtering, and other features.
 * Wraps the GridBase component with a Provider for localization and RTL support.
 *
 * @param {Partial<GridProps>} props - Configuration for the grid
 * @param {RefObject<GridRef>} ref - Forwarded ref that exposes imperative methods
 * @returns {JSX.Element} The rendered grid component
 */
export const Grid: <T>(props: Partial<GridProps<T>> & RefAttributes<GridRef<T>>) => ReactElement | null =
    forwardRef<GridRef, Partial<GridProps>>(
        <T, >(props: Partial<GridProps<T>>, ref: Ref<GridRef<T>>) => {
            const pivotModule: PivotModuleType = props.modules?.PivotModule || props.modules?.GridAllModules?.PivotModule;
            const PivotView: <T>(props: PivotViewProps<T>) => ReactElement = pivotModule?.View;
            useEffect(() => {
                if (props.pivotSettings?.enabled && !PivotView) {
                    props.onPivotError?.({ code: 'InvalidSettings', message: 'Inject PivotModule to enable pivot mode.' });
                }
            }, [props.pivotSettings?.enabled, PivotView]);
            if (props.pivotSettings?.enabled && !PivotView) {
                return <div role="alert">Inject PivotModule to enable pivot mode.</div>;
            }
            if (PivotView && props.pivotSettings) {
                return <PivotView<T> gridProps={props} gridRef={ref} />;
            }
            return (
                <GridBase<T> ref={ref} {...props} />
            );
        }) as <T>(props: Partial<GridProps<T>> & RefAttributes<GridRef<T>>) => ReactElement | null;

export { GridBase };

(Grid as ForwardRefExoticComponent<Partial<GridProps> & RefAttributes<GridRef>>).displayName = 'Grid';
(GridBase as ForwardRefExoticComponent<Partial<IGridBase<unknown>> & RefAttributes<GridRef>>).displayName = 'GridBase';
