import { useCallback, RefObject, useEffect, useState, Dispatch, SetStateAction, useMemo } from 'react';
import { FilterEvent, FilterSettings, FilterPredicates, filterModule, FilterProperties, IFilterOperator, CustomOperators } from '../types/filter.interfaces';
import { ActionType, ScrollMode } from '../types/enum';
import { VirtualSettings } from '../types/virtualization.interface';
import { GridRef } from '../types/grid.interfaces';
import { IColumnBase, ColumnProps } from '../types/column.interfaces';
import { closest, matches } from '@syncfusion/react-base/src/dom';
import { extend, isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { IL10n } from '@syncfusion/react-base/src/l10n';
import {
    getActualPropFromColl, iterateArrayOrObject, executeGridAsyncAction, dispatchGridCancelBegin, getBuiltInStringOperators
} from '../utils/utils';
import { ServiceLocator, IValueFormatter, ValueType } from '../types/interfaces';
import { FilterBase } from '../views/FilterBar';
import { ExcelFilter } from '../views/common/Excel-CheckBox-filter';
import { DataManager, DataUtil } from '@syncfusion/react-data';

/**
 * CSS selectors used throughout the filter module
 */
const FILTER_SELECTORS: Record<string, string> = {
    CLEAR_ICON: '.sf-clear-icon',
    FILTER_ROW: '.sf-filter-row',
    FILTER_INPUT: '.sf-filter-row input',
    DATEPICKER: '.sf-datepicker',
    FILTERBAR_DROPDOWN: '.sf-filterbar-dropdown',
    FILTER_TEXT: '.sf-filter-text',
    GRID_FILTERBAR: '.sf-grid-filterbar',
    POPUP_OPEN: '.sf-popup-open',
    SF_CELL: '.sf-cell',
    LIST_ITEM: '.sf-list-item',
    HEADER_TH: 'th'
} as const;

/**
 * Filter action and mode constants
 */
const FILTER_ACTIONS: Record<string, string> = {
    FILTER: 'filter',
    ACTION_COMPLETE: 'actionComplete'
} as const;

const FILTER_TYPES: Record<string, string> = {
    FILTER_BAR: 'FilterBar'
} as const;

const FILTER_IDENTIFIERS: Record<string, string> = {
    GRID_COLUMN: 'grid-column',
    FILTER_BARCELL_SUFFIX: '_filterBarcell',
    POPUP_SUFFIX: '_popup'
} as const;

/**
 * Custom hook to manage filter state and configuration
 *
 * @private
 * @param {RefObject<GridRef>} gridRef - Reference to the grid component
 * @param {FilterSettings} filterSetting - Reference to the filter settings
 * @param {Function} setGridAction - Function to update grid actions
 * @param {ServiceLocator} serviceLocator - Defines the service locator
 * @param {Function} setCurrentPage - State Dispatch Function to update grid currentPage
 * @param {Function} virtualSettings - virtualization settings
 * @param {Function} scrollMode - scroll mode setting
 * @returns {filterModule} An object containing various filter-related state and API
 */
const useFilter: (gridRef?: RefObject<GridRef>, filterSetting?: FilterSettings,
    setGridAction?: (action: FilterEvent | Record<string, unknown>) => void,
    serviceLocator?: ServiceLocator, setCurrentPage?: Dispatch<SetStateAction<number>>, virtualSettings?: VirtualSettings,
    scrollMode?: ScrollMode) => filterModule = (gridRef?: RefObject<GridRef>,
                                                filterSetting?: FilterSettings,
                                                setGridAction?: (action: FilterEvent | Record<string, unknown>) => void,
                                                serviceLocator?: ServiceLocator,
                                                setCurrentPage?: Dispatch<SetStateAction<number>>,
                                                virtualSettings?: VirtualSettings,
                                                scrollMode?: ScrollMode) => {
    const formatter: IValueFormatter = serviceLocator?.getService<IValueFormatter>('valueFormatter');
    const localization: IL10n = serviceLocator?.getService<IL10n>('localization');
    const [filterSettings, setFilterSettings] = useState<FilterSettings>(filterSetting);
    const getFilterProperties: FilterProperties = {
        currentTarget: null,
        isMultiSort: false,
        column: {},
        value: null,
        filterByMethod: true,
        predicate: 'and',
        operator: null,
        fieldName: null,
        ignoreAccent: null,
        caseSensitive: null,
        actualPredicate: {},
        values: {},
        cellText: {},
        refresh: true,
        contentRefresh: true,
        initialLoad: null,
        filterStatusMsg: null,
        skipStringInput: ['>', '<', '='],
        skipNumberInput: ['=', ' ', '!'],
        timer: null
    };

    const filterOperators: IFilterOperator = useMemo(() => ({
        contains: 'contains', endsWith: 'endsWith', equal: 'equal', greaterThan: 'greaterThan', greaterThanOrEqual: 'greaterThanOrEqual',
        lessThan: 'lessThan', lessThanOrEqual: 'lessThanOrEqual', notEqual: 'notEqual', startsWith: 'startsWith', wildCard: 'wildcard',
        isNull: 'isNull', isNotNull: 'isNotNull', like: 'like'
    }), []);

    const customOperators: CustomOperators = useMemo(() => ({
        stringOperator: getBuiltInStringOperators(localization),
        numberOperator: [
            { value: 'equal', text: localization?.getConstant('equal') },
            { value: 'greaterThan', text: localization?.getConstant('greaterThan') },
            { value: 'greaterThanOrEqual', text: localization?.getConstant('greaterThanOrEqual') },
            { value: 'lessThan', text: localization?.getConstant('lessThan') },
            { value: 'lessThanOrEqual', text: localization?.getConstant('lessThanOrEqual') },
            { value: 'notEqual', text: localization?.getConstant('notEqual') },
            { value: 'isNull', text: localization?.getConstant('isNull') },
            { value: 'isNotNull', text: localization?.getConstant('isNotNull') }
        ],
        dateOperator: [
            { value: 'equal', text: localization?.getConstant('equal') },
            { value: 'between', text: localization?.getConstant('between') },
            { value: 'greaterThan', text: localization?.getConstant('greaterThan') },
            { value: 'greaterThanOrEqual', text: localization?.getConstant('greaterThanOrEqual') },
            { value: 'lessThan', text: localization?.getConstant('lessThan') },
            { value: 'lessThanOrEqual', text: localization?.getConstant('lessThanOrEqual') },
            { value: 'notEqual', text: localization?.getConstant('notEqual') },
            { value: 'isNull', text: localization?.getConstant('isNull') },
            { value: 'isNotNull', text: localization?.getConstant('isNotNull') }
        ],
        datetimeOperator: [
            { value: 'equal', text: localization?.getConstant('equal') },
            { value: 'greaterThan', text: localization?.getConstant('greaterThan') },
            { value: 'greaterThanOrEqual', text: localization?.getConstant('greaterThanOrEqual') },
            { value: 'lessThan', text: localization?.getConstant('lessThan') },
            { value: 'lessThanOrEqual', text: localization?.getConstant('lessThanOrEqual') },
            { value: 'notEqual', text: localization?.getConstant('notEqual') },
            { value: 'isNull', text: localization?.getConstant('isNull') },
            { value: 'isNotNull', text: localization?.getConstant('isNotNull') }
        ],
        dateonlyOperator: [
            { value: 'equal', text: localization?.getConstant('equal') },
            { value: 'between', text: localization?.getConstant('between') },
            { value: 'greaterThan', text: localization?.getConstant('greaterThan') },
            { value: 'greaterThanOrEqual', text: localization?.getConstant('greaterThanOrEqual') },
            { value: 'lessThan', text: localization?.getConstant('lessThan') },
            { value: 'lessThanOrEqual', text: localization?.getConstant('lessThanOrEqual') },
            { value: 'notEqual', text: localization?.getConstant('notEqual') },
            { value: 'isNull', text: localization?.getConstant('isNull') },
            { value: 'isNotNull', text: localization?.getConstant('isNotNull') }
        ],
        booleanOperator: [
            { value: 'equal', text: localization?.getConstant('equal') },
            { value: 'notEqual', text: localization?.getConstant('notEqual') }
        ],
        ...filterSettings?.operators as CustomOperators
    }), [localization, filterSettings?.operators]);

    const resetVirtualCacheViewCurrentPage: () => void = () => {
        if (gridRef.current?.contentScrollRef && scrollMode === ScrollMode.Virtual && virtualSettings.enableRow &&
            virtualSettings.enableCache) {
            setCurrentPage(1); // To maintain scroll position, additional handling of scrollTop, rowHeight, and row ranges is required. so followed our competitors and ej2 behavior.
        }
    };

    // In virtual scroll mode, skip the confirm on edit check only when batch edit is not active with pending unsaved changes.
    const shouldSkipConfirmOnEdit: () => boolean = (): boolean => {
        const allowBatchSave: boolean = gridRef.current?.editModule?.editSettings?.allowBatchSave === true;
        const hasBatchChanges: boolean = !!gridRef.current?.editModule?.hasBatchChanges?.();
        return !!(scrollMode === ScrollMode.Virtual && !(allowBatchSave && hasBatchChanges));
    };

    const checkUnsavedEditsBeforeFilter: () => Promise<boolean> = useCallback(async (): Promise<boolean> => {
        // An active Cell Edit is always committed before the filter runs, so the
        // cell editor does not survive the data operation. This runs even when
        // the unsaved-changes confirmation is skipped, for example in virtual
        // scroll mode.
        const isCellEditClosed: boolean = await gridRef.current?.editModule?.closeActiveCellEdit?.() ?? true;
        if (!isCellEditClosed) {
            return false;
        }
        if (!shouldSkipConfirmOnEdit()) {
            const confirmResult: boolean = await gridRef.current?.editModule?.checkUnsavedChanges?.() ?? true;
            if (!isNullOrUndefined(confirmResult) && !confirmResult) {
                return false;
            }
        }
        return true;
    }, [gridRef]);

    const filterHandler: (fColl?: FilterPredicates[], action?: string, field?: string) => Promise<void> = async (
        fColl?: FilterPredicates[], action?: string, field?: string): Promise<void> => {
        const isSaved: boolean = await checkUnsavedEditsBeforeFilter();
        if (!isSaved) {
            return;
        }
        if (action === FILTER_ACTIONS.FILTER) {
            const args: FilterEvent = {
                cancel: false,
                currentFilterPredicate: fColl.filter((e: FilterPredicates) => e.field === field),
                currentFilterColumn: gridRef.current.getColumnByField(field),
                columns: fColl,
                action: ActionType.Filtering, requestType: ActionType.Filtering, type: ActionType.Filtering
            };
            gridRef.current.onFilterStart?.(args);
            if (args.cancel) {
                return;
            }
            if (gridRef.current?.editModule?.editSettings?.allowUndoRedo &&
                !await gridRef.current?.editModule?.confirmUndoRedoClear?.()) {
                return;
            }
            setFilterSettings((prev: FilterSettings) => ({ ...prev, columns: fColl }));
            setGridAction(args);
            gridRef.current?.clearUndoRedoHistory?.();
        } else {
            await removeFilteredColsByField(field);
        }
    };

    /**
     * update filterSettings properties filterModule
     */
    useEffect(() => {
        setFilterSettings(filterSetting);
        resetVirtualCacheViewCurrentPage();
    }, [filterSetting]);

    /**
     * update filterSettings for column uid
     */
    useEffect(() => {
        const columns: FilterPredicates[] = gridRef.current?.filterSettings.columns;
        for (const column of columns) {
            column.uid = gridRef.current?.getColumnByField(column.field)?.uid;
        }
        refreshFilterSettings();
        updateFilterMsg();
    }, [filterSettings]);

    /**
     * Initialize Filter Column when filterSetting column changes
     */
    useEffect(() => {
        if (gridRef.current.getColumns() && filterSettings?.columns?.length) {
            getFilterProperties.contentRefresh = false;
            getFilterProperties.initialLoad = true;
            for (const col of gridRef.current.filterSettings?.columns) {
                filterByColumn(
                    col.field, col.operator, col.value as string, col.predicate, col.caseSensitive,
                    col.ignoreAccent
                );
            }
            getFilterProperties.initialLoad = false;
            getFilterProperties.contentRefresh = true;
            updateFilterMsg();
        }
    }, []);

    /**
     * Handle grid-level key-press event
     */
    const mouseDownHandler: (e: React.MouseEvent) => void = useCallback((e: React.MouseEvent): void => {
        const target: Element = e.target as Element;
        if (filterSettings?.enabled && filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
            if (target.closest(FILTER_SELECTORS.HEADER_TH) &&
                target.closest(FILTER_SELECTORS.HEADER_TH).classList.contains(FILTER_SELECTORS.SF_CELL.slice(1)) &&
                (target.classList.contains(FILTER_SELECTORS.CLEAR_ICON.slice(1)) || target.closest(FILTER_SELECTORS.CLEAR_ICON))) {
                const targetText: HTMLInputElement = target.classList.contains(FILTER_SELECTORS.CLEAR_ICON.slice(1)) ?
                    target.previousElementSibling as HTMLInputElement : filterSettings?.enableFilterBarOperator ?
                        target.closest(FILTER_SELECTORS.CLEAR_ICON).previousElementSibling.previousElementSibling as HTMLInputElement :
                        target.closest(FILTER_SELECTORS.CLEAR_ICON).previousElementSibling as HTMLInputElement;
                removeFilteredColsByField((targetText.classList.contains(FILTER_SELECTORS.DATEPICKER.slice(1)) ?
                    targetText.parentElement : targetText).id.slice(0, -FILTER_IDENTIFIERS.FILTER_BARCELL_SUFFIX.length));
            }
            if (filterSettings?.enableFilterBarOperator &&
                (e.target as HTMLElement).classList.contains(FILTER_SELECTORS.LIST_ITEM.slice(1))) {
                const popupElement: Element | null = document.querySelector(FILTER_SELECTORS.POPUP_OPEN);
                const popupId: string | null = popupElement?.getAttribute('id');
                const inputId: string | null | undefined = popupId?.replace(FILTER_IDENTIFIERS.POPUP_SUFFIX, '');
                if (inputId && inputId.indexOf(FILTER_IDENTIFIERS.GRID_COLUMN) !== -1) {
                    const inputElement: HTMLElement | null = document.getElementById(inputId);
                    const filterTextElement: HTMLElement | null = inputElement?.closest(
                        FILTER_SELECTORS.GRID_FILTERBAR)?.querySelector(FILTER_SELECTORS.FILTER_TEXT) as HTMLElement;
                    filterTextElement?.focus();
                }
            }
        }
    }, [filterSettings, getFilterProperties]);

    /**
     * Handle grid-level key-press event
     */
    const keyUpHandler: (event: React.KeyboardEvent) => void = useCallback((event: React.KeyboardEvent): void => {
        const target: HTMLInputElement = event.target as HTMLInputElement;
        if (target && matches(target, FILTER_SELECTORS.FILTER_INPUT)) {
            const closeHeaderEle: Element | null = closest(target, `${FILTER_SELECTORS.FILTER_ROW} ${FILTER_SELECTORS.HEADER_TH}${FILTER_SELECTORS.SF_CELL}`);
            const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ? gridRef.current.stackedFlattedColumnProps
                : gridRef.current.columns;
            const filterBarField: string = target.id.endsWith(FILTER_IDENTIFIERS.FILTER_BARCELL_SUFFIX) ?
                target.id.slice(0, -FILTER_IDENTIFIERS.FILTER_BARCELL_SUFFIX.length) : '';
            const mappingUid: string | null | undefined = closeHeaderEle?.getAttribute('data-mappinguid');
            getFilterProperties.column = (filterBarField ?
                columnsDetails.find((col: ColumnProps) => col.field === filterBarField) : undefined) ??
                columnsDetails.find((col: ColumnProps) => col.uid === mappingUid) ??
                (gridRef.current.isStackedHeader || !filterBarField ? undefined :
                    gridRef.current.getColumns().find((col: ColumnProps) => col.field === filterBarField));
            if (getFilterProperties.column && (filterSettings?.mode === 'Immediate' ||
                (event.keyCode === 13 && !getFilterProperties.column.filterTemplate))) {
                getFilterProperties.value = target.value.trim();
                processFilter(event, target);
            }
        }
        if ((target.classList.contains(FILTER_SELECTORS.FILTERBAR_DROPDOWN.slice(1)) &&  event.keyCode === 27) || (document.querySelector(`${FILTER_SELECTORS.POPUP_OPEN}${FILTER_SELECTORS.FILTERBAR_DROPDOWN}`)
            && (event.keyCode === 13 ))) {
            const inputTarget: Element = closest(event.target as HTMLElement, FILTER_SELECTORS.GRID_FILTERBAR);
            const inputElement: HTMLInputElement | null = inputTarget?.querySelector('input') as HTMLInputElement;
            inputElement?.focus();
        }
    }, [filterSettings, getFilterProperties]);

    const processFilter: (e: React.KeyboardEvent, target: HTMLInputElement) => void = (
        e: React.KeyboardEvent, target: HTMLInputElement): void => {
        stopTimer();
        startTimer(e, target);
    };

    const startTimer: (e: React.KeyboardEvent, target: HTMLInputElement) => void = (
        e: React.KeyboardEvent, target: HTMLInputElement): void => {
        getFilterProperties.timer = window.setInterval(
            () => { onTimerTick(target); },
            e.keyCode === 13 ? 0 : filterSettings?.immediateModeDelay);
    };

    const stopTimer: () => void = (): void => {
        window.clearInterval(getFilterProperties.timer);
    };

    const grabColumnByUidFromAllCols: (uid: string, field?: string) => ColumnProps = useCallback(
        (uid: string, field?: string): ColumnProps => {
            let column: ColumnProps;
            const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ? gridRef.current.stackedFlattedColumnProps
                : gridRef.current.getColumns();
            const gCols: ColumnProps[] = columnsDetails ?? [];
            for (let i: number = 0; i < gCols?.length; i++) {
                if (uid === gCols?.[parseInt(i.toString(), 10)]?.uid || field === gCols?.[parseInt(i.toString(), 10)]?.field) {
                    column = gCols?.[parseInt(i.toString(), 10)];
                }
            }
            return column;
        }, [gridRef]);

    /**
     * Removes filtered column by field name.
     *
     * @private
     * @param {string} field - DDefines column field name to remove filter.
     * @param  {boolean} isClearFilterBar -  Specifies whether the filter bar value needs to be cleared.
     * @returns {void}
     */
    const removeFilteredColsByField: (field: string, isClearFilterBar?: boolean) => Promise<void> = async (
        field: string, isClearFilterBar?: boolean): Promise<void> => {

        let fCell: HTMLInputElement;
        const cols: FilterPredicates[] = gridRef.current.filterSettings?.columns;
        const colUid: string[] = cols.map((f: ColumnProps) => f.uid);
        const colField: string[] = cols.map((f: ColumnProps) => f.field);
        const filteredColsUid: string[] = colUid.filter((item: string, pos: number) => colUid.indexOf(item) === pos);
        const filteredColsFeild: string[] = colField.filter((item: string, pos: number) => colField.indexOf(item) === pos);
        for (let i: number = 0, len: number = filteredColsUid.length; i < len; i++) {
            cols[parseInt(i.toString(), 10)].uid = cols[parseInt(i.toString(), 10)].uid;
            const column: ColumnProps = grabColumnByUidFromAllCols(
                filteredColsUid[parseInt(i.toString(), 10)], filteredColsFeild[parseInt(i.toString(), 10)]);
            if (!isNullOrUndefined(column?.field) && column.field === field) {
                const currentPred: FilterPredicates = gridRef.current.filterSettings?.columns?.filter?.((e: FilterPredicates) => {
                    return e.uid === column.uid;
                })[0];
                if (gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR && !isClearFilterBar) {
                    const filterBarCellSelector: string = `[id='${column.field}_filterBarcell']`;
                    fCell = gridRef.current.headerPanelRef.querySelector(filterBarCellSelector) as HTMLInputElement;
                }
                const args: FilterEvent = {
                    cancel: false, requestType: ActionType.ClearFiltering, currentFilterPredicate: currentPred,
                    currentFilterColumn: column, action: ActionType.ClearFiltering
                };
                if (getFilterProperties.refresh) {
                    args.type = ActionType.Filtering;
                    const isSaved: boolean = await checkUnsavedEditsBeforeFilter();
                    if (!isSaved) {
                        return;
                    }
                    gridRef.current.onFilterStart?.(args);
                    if (args.cancel) {
                        refreshFilterSettings();
                        return;
                    }
                    if (gridRef.current?.editModule?.editSettings?.allowUndoRedo &&
                        !await gridRef.current?.editModule?.confirmUndoRedoClear?.()) {
                        return;
                    }
                }
                let colsLength: number = cols.length;
                while (colsLength--) {
                    if (cols[parseInt(colsLength.toString(), 10)] && (cols[parseInt(colsLength.toString(), 10)].uid === column.uid ||
                        cols[parseInt(colsLength.toString(), 10)].field === column.field)) {
                        cols.splice(colsLength, 1);
                        if (getFilterProperties.refresh) {
                            setFilterSettings((prevSettings: FilterSettings) => {
                                return { ...prevSettings, columns: cols.length === 0 ? [] : cols };
                            });
                            args.type = FILTER_ACTIONS.ACTION_COMPLETE;
                            setGridAction(args);
                            gridRef.current?.clearUndoRedoHistory?.();
                            resetVirtualCacheViewCurrentPage();
                        }
                    }
                }
                if (fCell) {
                    fCell.value = '';
                    fCell.setAttribute('value', '');
                    delete getFilterProperties?.value;
                }
                delete getFilterProperties.values[`${field}`];
                break;
            }
        }
        refreshFilterSettings();
        updateFilterMsg();
    };

    const onTimerTick: (target: HTMLInputElement) => Promise<void> = async (target: HTMLInputElement): Promise<void> => {
        const filterElement: HTMLInputElement = target;
        const filterValue: string = JSON.parse(JSON.stringify(filterElement.value));
        const columnField: string | undefined = getFilterProperties.column?.field;
        stopTimer();
        if (isNullOrUndefined(columnField)) {
            return;
        }
        // eslint-disable-next-line security/detect-object-injection
        getFilterProperties.cellText[columnField] = filterElement.value;
        if (isNullOrUndefined(getFilterProperties.value) || getFilterProperties.value === '') {
            await removeFilteredColsByField(columnField);
            return;
        }
        getFilterProperties.filterByMethod = false;
        if (!validateFilterValue(getFilterProperties.value as string)) {
            getFilterProperties.filterByMethod = true;
            return;
        }
        filterByColumn(
            getFilterProperties.column.field, getFilterProperties.operator, getFilterProperties.value, getFilterProperties.predicate,
            gridRef.current.filterSettings.caseSensitive, null);
        getFilterProperties.filterByMethod = true;
        filterElement.value = filterValue;
    };

    const validateFilterValue: (value: string) => boolean = (value: string): boolean => {
        let skipInput: string[];
        let index: number;
        getFilterProperties.caseSensitive = gridRef.current.filterSettings?.caseSensitive;
        const columnField: string | undefined = getFilterProperties.column?.field;
        if (isNullOrUndefined(columnField)) {
            return false;
        }
        const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ? gridRef.current.stackedFlattedColumnProps
            : gridRef.current.getColumns();
        const column: ColumnProps = columnsDetails.find((col: ColumnProps) => col.field === columnField);
        if (!column) {
            return false;
        }
        getFilterProperties.column = column;
        switch (getFilterProperties.column.type) {
        case 'number':
            if (getFilterProperties.column.filter.operator) {
                getFilterProperties.operator = getFilterProperties.column.filter.operator;
            } else {
                getFilterProperties.operator = filterOperators.equal;
            }
            skipInput = ['>', '<', '=', '!'];
            for (let i: number = 0; i < value.length; i++) {
                if (skipInput.indexOf(value[parseInt(i.toString(), 10)]) > -1) {
                    index = i;
                    break;
                }
            }
            getOperator(value.substring(index));
            if (index !== 0) {
                getFilterProperties.value = value.substring(0, index);
            }
            if (getFilterProperties.value !== '' && value.length >= 1 && (!isNullOrUndefined(getFilterProperties.column.format) || getFilterProperties.column.filter.filterBarType === 'NumericFilter')) {
                getFilterProperties.value = formatter.fromView(
                    getFilterProperties.value as string,
                    (getFilterProperties.column as IColumnBase).parseFn,
                    getFilterProperties.column.type
                );
            } else {
                getFilterProperties.value = parseFloat(getFilterProperties.value?.toString());
            }
            if (isNaN(getFilterProperties.value as number)) {
                getFilterProperties.filterStatusMsg = localization?.getConstant('invalidFilterMessage');
            }
            break;
        case 'date':
        case 'datetime':
            getFilterProperties.operator = filterOperators.equal;
            if (getFilterProperties.value !== '' && !(getFilterProperties.value instanceof Date) &&
                !isNullOrUndefined(getFilterProperties.column.format)) {
                if (isNullOrUndefined(getFilterProperties.column.filter?.filterBarType)) {
                    getOperator(value);
                }
                getFilterProperties.value  = formatter.fromView(
                    getFilterProperties.value as string,
                    (getFilterProperties.column as IColumnBase).parseFn,
                    getFilterProperties.column.type
                );
            } else {
                getFilterProperties.value = new Date(getFilterProperties.value as string);
            }
            if (isNullOrUndefined(getFilterProperties.value)) {
                getFilterProperties.filterStatusMsg = localization?.getConstant('invalidFilterMessage');
            }
            break;
        case 'string':
            getFilterProperties.caseSensitive = false;
            if (getFilterProperties.column.filter.operator) {
                getFilterProperties.operator = getFilterProperties.column.filter.operator;
            } else {
                if (value.indexOf('*') !== -1 || value.indexOf('?') !== -1 || value.indexOf('%3f') !== -1) {
                    getFilterProperties.operator = filterOperators.wildCard;
                } else if (value.indexOf('%') !== -1) {
                    getFilterProperties.operator = filterOperators.like;
                } else {
                    getFilterProperties.operator = filterOperators.startsWith;
                }
            }
            break;
        case 'boolean':
            if (value.toLowerCase() === 'true' || value === '1') {
                getFilterProperties.value = true;
            } else if (value.toLowerCase() === 'false' || value === '0') {
                getFilterProperties.value = false;
            } else if ((getFilterProperties.value as string).length) {
                getFilterProperties.filterStatusMsg = localization?.getConstant('invalidFilterMessage');
            }
            getFilterProperties.operator = filterOperators.equal;
            break;
        default:
            if (getFilterProperties.column.filter.operator) {
                getFilterProperties.operator = getFilterProperties.column.filter.operator;
            } else {
                getFilterProperties.operator = filterOperators.equal;
            }
        }
        return true;
    };

    const getOperator: (value: string) => void = (value: string): void => {
        const singleOp: string = value.charAt(0);
        const multipleOp: string = value.slice(0, 2);
        const operators: Object = extend(
            { '=': filterOperators.equal, '!': filterOperators.notEqual }, DataUtil.operatorSymbols);
        // eslint-disable-next-line no-prototype-builtins
        if (operators.hasOwnProperty(singleOp) || operators.hasOwnProperty(multipleOp)) {
            getFilterProperties.operator = operators[`${singleOp}`];
            getFilterProperties.value = value.substring(1);
            if (!getFilterProperties.operator) {
                getFilterProperties.operator = operators[`${multipleOp}`];
                getFilterProperties.value = value.substring(2);
            }
        }
        if (getFilterProperties.operator === filterOperators.lessThan || getFilterProperties.operator === filterOperators.greaterThan) {
            if ((getFilterProperties.value as string).charAt(0) === '=') {
                getFilterProperties.operator = getFilterProperties.operator + 'OrEqual';
                getFilterProperties.value = (getFilterProperties.value as string).substring(1);
            }
        }
    };

    const applyColumnFormat: (filterValue: ValueType) => void  = (
        filterValue: ValueType): void => {
        const getFlvalue: Date | number | string = (getFilterProperties.column.type === 'date' || getFilterProperties.column.type === 'datetime' || getFilterProperties.column.type === 'dateonly') ?
            filterValue === '' ? new Date(null) : new Date(filterValue as string) : parseFloat(filterValue as string);
        if ((getFilterProperties.column.type === 'date' || getFilterProperties.column.type === 'datetime' || getFilterProperties.column.type === 'dateonly') && filterValue &&
            Array.isArray(getFilterProperties.value) && (filterValue as string).split(',').length > 1) {
            getFilterProperties.values[getFilterProperties.column.field] = (((filterValue as string)).split(',')).map((val: string) => {
                if (val === '') {
                    val = null;
                }
                return setFormatForFlColumn(new Date(val), getFilterProperties.column);
            });
        } else {
            getFilterProperties.values[getFilterProperties.column.field] = setFormatForFlColumn(getFlvalue, getFilterProperties.column);
        }
    };

    const setFormatForFlColumn: (value: Date | number, column: ColumnProps) => string = (
        value: Date | number, column: ColumnProps): string => {
        return formatter.toView(value, (column as IColumnBase).formatFn)?.toString();
    };


    /**
     * Filters grid row by column name with the given options.
     *
     * @param  {string} fieldName - Defines the field name of the column.
     * @param  {string} operator - Defines the operator to filter records.
     * @param  {ValueType| ValueType[]} filterValue - Defines the value used to filter records.
     * @param  {string} predicate - Defines the relationship between one filter query and another by using AND or OR predicate.
     * @param  {boolean} caseSensitive - If match case is set to true, the grid filters the records with exact match. if false, it filters case
     * insensitive records (uppercase and lowercase letters treated the same).
     * @param  {boolean} ignoreAccent - If ignoreAccent set to true,
     * then filter ignores the diacritic characters or accents while filtering.
     *
     * @returns {void}
     */
    const filterByColumn: (fieldName: string, operator: string,
        filterValue: ValueType| ValueType[],
        predicate: string, caseSensitive: boolean, ignoreAccent: boolean
    ) => void  = (fieldName: string,
                  operator: string, filterValue: ValueType| ValueType[],
                  predicate: string, caseSensitive: boolean, ignoreAccent: boolean): void => {
        const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ? gridRef.current.stackedFlattedColumnProps
            : gridRef.current.getColumns();
        getFilterProperties.column = columnsDetails.find((col: ColumnProps) => col.field === fieldName);
        let filterCell: HTMLInputElement;
        if (gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR && gridRef.current.filterSettings?.enableFilterBarOperator
            && isNullOrUndefined(getFilterProperties.column.filterTemplate)) {
            operator = gridRef.current.getColumnByField(fieldName).filter?.operator || 'equal';
        }
        if (operator === 'like' && filterValue && (filterValue as string).indexOf('%') === -1) {
            filterValue = '%' + filterValue + '%';
        }
        if (!getFilterProperties.column || !getFilterProperties.column.allowFilter || gridRef.current?.filterSettings?.enabled === false) {
            return;
        }
        if (gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
            const filterBarCellSelector: string = `[id='${getFilterProperties.column.field}${FILTER_IDENTIFIERS.FILTER_BARCELL_SUFFIX}']`;
            filterCell = gridRef.current.headerPanelRef.querySelector(filterBarCellSelector) as HTMLInputElement;
        }
        getFilterProperties.predicate = predicate ? predicate : Array.isArray(filterValue) ? 'or' : 'and';
        getFilterProperties.value = filterValue as ValueType;
        getFilterProperties.caseSensitive = caseSensitive || false;
        getFilterProperties.ignoreAccent = getFilterProperties.ignoreAccent = !isNullOrUndefined(ignoreAccent) ?
            ignoreAccent : gridRef.current.filterSettings?.ignoreAccent;
        getFilterProperties.fieldName = fieldName;
        getFilterProperties.operator = operator;
        filterValue = !isNullOrUndefined(filterValue) ? filterValue.toString() : filterValue;
        if (filterValue === '') {
            filterValue = null;
        }
        if (getFilterProperties.column.type === 'number' || getFilterProperties.column.type === 'date') {
            getFilterProperties.caseSensitive = true;
        }
        if (filterCell && gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
            if ((filterValue && (filterValue as string).length < 1) || (!getFilterProperties.filterByMethod &&
                checkForSkipInput(getFilterProperties.column, (filterValue as string)))) {
                getFilterProperties.filterStatusMsg = (filterValue && (filterValue as string).length < 1) ? '' : localization?.getConstant('invalidFilterMessage');
                updateFilterMsg();
                return;
            }
            if (filterCell.value !== filterValue) {
                filterCell.value = (filterValue as string);
            }
        }
        if (!isNullOrUndefined(getFilterProperties.column.format)) {
            applyColumnFormat((filterValue as string));
            if (getFilterProperties.initialLoad && gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
                filterCell.value = getFilterProperties.values[getFilterProperties.column.field];
            }
        } else {
            getFilterProperties.values[getFilterProperties.column.field] = filterValue;
        }
        const predObj: FilterPredicates = {
            field: getFilterProperties.fieldName,
            predicate: predicate,
            caseSensitive: caseSensitive,
            ignoreAccent: ignoreAccent,
            operator: getFilterProperties.operator,
            value: getFilterProperties.value,
            type: getFilterProperties.column.type
        };
        const filterColumn: FilterPredicates[] = gridRef.current.filterSettings?.columns.filter((fColumn: FilterPredicates) => {
            return (fColumn.field === getFilterProperties.fieldName);
        });
        if (filterColumn?.length > 1 && !isNullOrUndefined(getFilterProperties.actualPredicate[getFilterProperties.fieldName])) {
            getFilterProperties.actualPredicate[getFilterProperties.fieldName].push(predObj);
        } else {
            getFilterProperties.actualPredicate[getFilterProperties.fieldName] = [predObj];
        }
        if (checkAlreadyColFiltered(getFilterProperties.column.field)) {
            return;
        }
        updateModel();
    };

    /**
     * Applies a date range filter to a `date` or `dateonly` column.
     *
     * @param {string} fieldName - Defines the column field
     * @param {Date | null} start - Defines the inclusive start date
     * @param {Date | null} end - Defines the inclusive end date
     * @param {string} columnType - Defines the column type
     * @returns {void}
     */
    const filterByDateRange: (fieldName: string, start: Date | null, end: Date | null,
        columnType?: 'date' | 'dateonly') => void = (fieldName: string, start: Date | null, end: Date | null,
                                                     columnType: 'date' | 'dateonly' = 'date'): void => {
        if ((!start && !end) || (start && end && end.getTime() < start.getTime())) {
            return;
        }
        const column: ColumnProps = gridRef.current.getColumnByField(fieldName);
        if (!column || !column.allowFilter || gridRef.current?.filterSettings?.enabled === false) {
            return;
        }
        const others: FilterPredicates[] = (gridRef.current.filterSettings?.columns || [])
            .filter((c: FilterPredicates) => c.field !== fieldName);
        const rangePredicate: FilterPredicates = {
            field: fieldName, uid: column.uid, predicate: 'and', operator: 'greaterThanOrEqual', value: start ?? end,
            isRangeFilter: true, rangeValue: { start: start, end: end }, columnType: columnType, type: columnType
        };
        filterHandler([rangePredicate].concat(others), FILTER_ACTIONS.FILTER, fieldName);
    };

    const checkForSkipInput: (column: ColumnProps, value: string) => boolean = useCallback(
        (column: ColumnProps, value: string): boolean => {
            let isSkip: boolean;
            if (column.type === 'number') {
                if (DataUtil.operatorSymbols[`${value}`] || getFilterProperties.skipNumberInput.indexOf(value) > -1) {
                    isSkip = true;
                }
            } else if (column.type === 'string') {
                for (const val of value) {
                    if (getFilterProperties.skipStringInput.indexOf(val) > -1) {
                        isSkip = true;
                    }
                }
            }
            return isSkip;
        }, []
    );

    const getFilteredColsIndexByField: (col: ColumnProps) => number = useCallback((col: ColumnProps): number => {
        const cols: FilterPredicates[] = gridRef.current.filterSettings?.columns;
        for (let i: number = 0, len: number = cols.length; i < len; i++) {
            if (cols[parseInt(i.toString(), 10)].uid === col.uid) {
                return i;
            }
        }
        return -1;
    }, [gridRef]);

    /**
     * To update filterSettings when applying filter.
     *
     * @returns {void}
     */
    const updateModel: () => void = async(): Promise<void> => {
        const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ?
            gridRef.current.stackedFlattedColumnProps : gridRef.current.getColumns();
        const column: ColumnProps = columnsDetails.find((col: ColumnProps) => col.field === getFilterProperties.fieldName);
        const filterCol: FilterPredicates[] = extend([], gridRef.current.filterSettings?.columns) as FilterPredicates[];
        const arrayVal: ValueType[] = Array.isArray(getFilterProperties.value) &&
            getFilterProperties.value.length ? getFilterProperties.value : [getFilterProperties.value];
        let currentFilterPredicate: FilterPredicates;
        const filterObjIndex: number = getFilteredColsIndexByField(getFilterProperties.column);
        const prevFilterObject: FilterPredicates = filterCol[parseInt(filterObjIndex.toString(), 10)];
        const moduleName : string = (gridRef.current.dataSource as DataManager).adaptor && (<{ getModuleName?: Function }>(
            gridRef.current.dataSource as DataManager).adaptor).getModuleName ? (<{ getModuleName?: Function }>(
                gridRef.current.dataSource as DataManager).adaptor).getModuleName() : undefined;
        for (let i: number = 0, len: number = arrayVal.length; i < len; i++) {
            const isMenuNotEqual: boolean = getFilterProperties.operator === 'notEqual';
            currentFilterPredicate = {
                field: getFilterProperties.fieldName, uid: column.uid, isForeignKey: false, operator: getFilterProperties.operator,
                value: arrayVal[parseInt(i.toString(), 10)], predicate: getFilterProperties.predicate,
                caseSensitive: getFilterProperties.caseSensitive, ignoreAccent: getFilterProperties.ignoreAccent,
                actualFilterValue: {}, actualOperator: {}
            };
            const index: number = getFilteredColsIndexByField(column);
            if (index > -1 && !Array.isArray(getFilterProperties.value)) {
                filterCol[parseInt(index.toString(), 10)] = currentFilterPredicate;
            } else {
                filterCol.push(currentFilterPredicate);
            }
            if ((prevFilterObject && (isNullOrUndefined(prevFilterObject.value)
                || prevFilterObject.value === '') && (prevFilterObject.operator === 'equal'
                || prevFilterObject.operator === 'notEqual')) && (moduleName !== 'ODataAdaptor' && moduleName !== 'ODataV4Adaptor')) {
                handleExistingFilterCleanup(getFilterProperties.fieldName, filterCol);
            }
            if (isNullOrUndefined(getFilterProperties.value) && (getFilterProperties.operator === 'equal' ||
                getFilterProperties.operator === 'notEqual') && (moduleName !== 'ODataAdaptor' && moduleName !== 'ODataV4Adaptor')) {
                handleExistingFilterCleanup(getFilterProperties.fieldName, filterCol);
                if (column.type === 'string') {
                    filterCol.push({
                        field: getFilterProperties.fieldName, ignoreAccent: getFilterProperties.ignoreAccent,
                        caseSensitive: getFilterProperties.caseSensitive, operator: getFilterProperties.operator,
                        predicate: isMenuNotEqual ? 'and' : 'or', value: '', uid: column.uid
                    });
                }
                filterCol.push({
                    field: getFilterProperties.fieldName, ignoreAccent: getFilterProperties.ignoreAccent,
                    caseSensitive: getFilterProperties.caseSensitive, operator: getFilterProperties.operator,
                    predicate: isMenuNotEqual ? 'and' : 'or', value: undefined, uid: column.uid
                });
                filterCol.push({
                    field: getFilterProperties.fieldName, ignoreAccent: getFilterProperties.ignoreAccent,
                    caseSensitive: getFilterProperties.caseSensitive, operator: getFilterProperties.operator,
                    predicate: isMenuNotEqual ? 'and' : 'or', value: null, uid: column.uid
                });
            }
        }

        const args: FilterEvent = {
            cancel: false, currentFilterPredicate: currentFilterPredicate,
            currentFilterColumn: getFilterProperties.column, columns: filterCol, action: ActionType.Filtering,
            requestType: ActionType.Filtering
        };
        if (getFilterProperties.contentRefresh) {
            args.type = ActionType.Filtering;
            const isSaved: boolean = await checkUnsavedEditsBeforeFilter();
            if (!isSaved) {
                return;
            }
            gridRef.current.onFilterStart?.(args);
            if (args.cancel) {
                dispatchGridCancelBegin(gridRef, ActionType.Filtering);
                return;
            }
        }
        if (getFilterProperties.contentRefresh &&
            gridRef.current?.editModule?.editSettings?.allowUndoRedo &&
            !await gridRef.current?.editModule?.confirmUndoRedoClear?.()) {
            return;
        }
        gridRef.current.filterSettings.columns = filterCol;
        if (getFilterProperties.contentRefresh) {
            setFilterSettings((prevSettings: FilterSettings) => {
                return { ...prevSettings, columns: gridRef.current.filterSettings?.columns || [] };
            });
            args.type = FILTER_ACTIONS.ACTION_COMPLETE;
            setGridAction(args);
            resetVirtualCacheViewCurrentPage();
        }
        refreshFilterSettings();
        updateFilterMsg();
    };

    const handleExistingFilterCleanup: (field: string, filterCol: FilterPredicates[]) => void = (
        field: string, filterCol: FilterPredicates[]): void => {
        for (let i: number = 0; i < filterCol.length; i++) {
            if (filterCol[`${i}`].field === field && (filterCol[`${i}`].operator === 'equal' || filterCol[`${i}`].operator === 'notEqual')
                && isNullOrUndefined(filterCol[`${i}`].value)) {
                filterCol.splice(i, 1);
                i = i - 1;
            }
        }
    };

    const refreshFilterSettings: () => void = (): void => {
        if (gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
            const filterColumn: FilterPredicates[] = gridRef.current.filterSettings?.columns ?? filterSettings?.columns ?? [];
            for (let i: number = 0; i < filterColumn?.length; i++) {
                getFilterProperties.column = grabColumnByUidFromAllCols(
                    filterColumn[parseInt(i.toString(), 10)].uid, filterColumn[parseInt(i.toString(), 10)].field);
                if (isNullOrUndefined(getFilterProperties.column)) {
                    continue;
                }
                let filterValue: ValueType | ValueType[] =
                    filterColumn[parseInt(i.toString(), 10)].value;
                filterValue = !isNullOrUndefined(filterValue) && filterValue.toString();
                if (!isNullOrUndefined(getFilterProperties.column.format) && !isNullOrUndefined(getFilterProperties.column.type)) {
                    applyColumnFormat(filterValue);
                } else {
                    const key: string = filterColumn[parseInt(i.toString(), 10)].field;
                    getFilterProperties.values[`${key}`] = filterColumn[parseInt(i.toString(), 10)].value;
                }
            }
        }
    };

    const formatRangeFilterMessage: (column: ColumnProps, range: { start?: Date | null, end?: Date | null }) => string = (
        column: ColumnProps, range: { start?: Date | null, end?: Date | null }): string => {
        const toText: (date: Date | null | undefined) => string = (date: Date | null | undefined): string => {
            if (isNullOrUndefined(date)) {
                return '(open)';
            }
            return !isNullOrUndefined(column.format) ?
                formatter.toView(date, (column as IColumnBase).formatFn).toString() : date.toLocaleDateString();
        };
        return toText(range?.start) + ' to ' + toText(range?.end);
    };

    const updateFilterMsg: () => void = (): void => {
        if (gridRef.current.filterSettings?.type === FILTER_TYPES.FILTER_BAR) {
            const gObj: GridRef  = gridRef.current;
            let getFormatFlValue: string;
            const columns: FilterPredicates[] = gObj.filterSettings?.columns ?? filterSettings?.columns ?? [];
            let column: ColumnProps;
            if (columns.length > 0 && getFilterProperties.filterStatusMsg !== localization?.getConstant('invalidFilterMessage')) {
                getFilterProperties.filterStatusMsg = '';
                for (let index: number = 0; index < columns.length; index++) {
                    column = grabColumnByUidFromAllCols(
                        columns[parseInt(index.toString(), 10)].uid, columns[parseInt(index.toString(), 10)].field);
                    if (isNullOrUndefined(column)) {
                        continue;
                    }
                    if (index) {
                        getFilterProperties.filterStatusMsg += ' && ';
                    }
                    if (columns[parseInt(index.toString(), 10)].isRangeFilter) {
                        getFilterProperties.filterStatusMsg += column.headerText + ': ' +
                            formatRangeFilterMessage(column, columns[parseInt(index.toString(), 10)].rangeValue);
                        continue;
                    }
                    if (!isNullOrUndefined(column.format) && !isNullOrUndefined(column.type)) {
                        const flValue: Date | number = (column.type === 'date' || column.type === 'datetime' || column.type === 'dateonly') ?
                            formatter.fromView(getFilterProperties.values[column.field], (column as IColumnBase).parseFn, (column.type === 'dateonly' ? 'date' : column.type)) : getFilterProperties.values[column.field];
                        if (!(column.type === 'date' || column.type === 'datetime' || column.type === 'dateonly')) {
                            getFormatFlValue = formatter.toView(flValue, (column as IColumnBase).parseFn).toString();
                        } else {
                            getFormatFlValue = setFormatForFlColumn(flValue, column);
                        }
                        getFilterProperties.filterStatusMsg += column.headerText + ': ' + getFormatFlValue;
                    } else {
                        getFilterProperties.filterStatusMsg += column.headerText + ': ' + getFilterProperties.values[column.field];
                    }
                }
            }
            if (gridRef.current.pageSettings?.enabled) {
                gridRef.current.setPagerMessage(getFilterProperties.filterStatusMsg);
                if (gridRef.current.height === '100%') {
                    gridRef.current.scrollModule.setPadding();
                }
            }

            getFilterProperties.filterStatusMsg = '';
        }

    };

    const checkAlreadyColFiltered: (field: string) => boolean = (field: string): boolean => {
        const columns: FilterPredicates[] = gridRef.current.filterSettings?.columns;
        for (const col of columns) {
            if (col.field === field && col.value === getFilterProperties.value &&
                col.operator === getFilterProperties.operator && col.predicate === getFilterProperties.predicate) {
                return true;
            }
        }
        return false;
    };

    const getColumnByUid: (uid: string) => ColumnProps = (uid: string): ColumnProps => {
        const columnsDetails: ColumnProps[] = gridRef.current.isStackedHeader ? gridRef.current.stackedFlattedColumnProps
            : gridRef.current.getColumns();
        return iterateArrayOrObject<ColumnProps, ColumnProps>(columnsDetails, (item: ColumnProps) => {
            if (item.uid === uid) {
                return item;
            }
            return undefined;
        })[0];
    };

    /**
     * Clears all the filtered rows of the Grid.
     *
     * @param {string[]} fields - Defines the Fields
     * @returns {void}
     */
    const clearFilter: (fields: string[]) => Promise<void> = async (fields: string[]): Promise<void> => {
        const cols: FilterPredicates[] = getActualPropFromColl(gridRef.current.filterSettings?.columns);
        if (!isNullOrUndefined(fields) && fields.length > 0) {
            getFilterProperties.refresh = false;
            const isSaved: boolean = await checkUnsavedEditsBeforeFilter();
            if (!isSaved) {
                return;
            }
            for (const field of fields) {
                await removeFilteredColsByField(field);
            }
            gridRef.current?.onRefreshStart?.({
                requestType: 'Refresh', name: 'onActionBegin'
            });
            if (gridRef.current.filterSettings?.columns.length === 0) {
                setFilterSettings((prevSettings: FilterSettings) => {
                    return { ...prevSettings, columns: [] };
                });
                setGridAction({
                    requestType: 'Refresh', name: 'onActionComplete'
                });
            } else {
                if (gridRef.current?.editModule?.editSettings?.allowUndoRedo &&
                    !await gridRef.current?.editModule?.confirmUndoRedoClear?.()) {
                    return;
                }
                setFilterSettings((prevSettings: FilterSettings) => {
                    return { ...prevSettings, columns: gridRef.current.filterSettings?.columns || [] };
                });
                setGridAction({
                    requestType: 'Refresh', name: 'onActionComplete'
                });
            }
            gridRef.current?.clearUndoRedoHistory?.();
            resetVirtualCacheViewCurrentPage();
            getFilterProperties.refresh = true;
            return;
        }
        for (let i: number = 0; i < cols.length; i++) {
            cols[parseInt(i.toString(), 10)].uid = cols[parseInt(i.toString(), 10)].uid;
        }
        const fieldsToClear: string[] = cols.reduce((fields: string[], predicate: FilterPredicates): string[] => {
            let field: string = predicate.field;
            if (isNullOrUndefined(field) && !isNullOrUndefined(predicate.uid)) {
                field = getColumnByUid(predicate.uid)?.field;
            }
            if (!isNullOrUndefined(field) && fields.indexOf(field) === -1) {
                fields.push(field);
            }
            return fields;
        }, []);
        const hasUnresolvedFilterColumn: boolean = cols.some((predicate: FilterPredicates): boolean => {
            let field: string = predicate.field;
            if (isNullOrUndefined(field) && !isNullOrUndefined(predicate.uid)) {
                field = getColumnByUid(predicate.uid)?.field;
            }
            return isNullOrUndefined(field);
        });
        getFilterProperties.refresh = false;
        const isSaved: boolean = await checkUnsavedEditsBeforeFilter();
        if (!isSaved) {
            return;
        }
        if (hasUnresolvedFilterColumn) {
            gridRef.current?.onRefreshStart?.({
                requestType: 'Refresh', name: 'onActionBegin'
            });
            setFilterSettings((prevSettings: FilterSettings) => {
                return { ...prevSettings, columns: [] };
            });
            setGridAction({
                requestType: 'Refresh', name: 'onActionComplete'
            });
            gridRef.current.headerPanelRef?.querySelectorAll<HTMLInputElement>('.sf-filter-row input').forEach(
                (input: HTMLInputElement): void => {
                    input.value = '';
                    input.setAttribute('value', '');
                });
            getFilterProperties.values = {};
            getFilterProperties.cellText = {};
            getFilterProperties.filterStatusMsg = '';
            resetVirtualCacheViewCurrentPage();
            getFilterProperties.refresh = true;
            return;
        }
        for (let i: number = 0, len: number = fieldsToClear.length; i < len; i++) {
            await removeFilteredColsByField(fieldsToClear[parseInt(i.toString(), 10)]);
        }
        getFilterProperties.refresh = true;
        if (fieldsToClear.length) {
            gridRef.current?.onRefreshStart?.({
                requestType: 'Refresh', name: 'onActionBegin'
            });
            if (gridRef.current.filterSettings?.columns.length === 0) {
                setFilterSettings((prevSettings: FilterSettings) => {
                    return { ...prevSettings, columns: [] };
                });
                setGridAction({
                    requestType: 'Refresh', name: 'onActionComplete'
                });
            } else {
                setFilterSettings((prevSettings: FilterSettings) => {
                    return { ...prevSettings, columns: gridRef.current.filterSettings?.columns || [] };
                });
                setGridAction({
                    requestType: 'Refresh', name: 'onActionComplete'
                });
            }
            resetVirtualCacheViewCurrentPage();
        }
        getFilterProperties.filterStatusMsg = '';
        refreshFilterSettings();
        updateFilterMsg();
    };

    return {
        filterByColumn,
        filterByDateRange,
        clearFilter,
        removeFilteredColsByField,
        keyUpHandler,
        filterHandler,
        mouseDownHandler,
        filterSettings,
        setFilterSettings,
        customOperators,
        getFilterProperties,
        FilterBase,
        ExcelFilter,
        filterByColumnAsync: (fieldName: string, filterOperator: string, filterValue: ValueType | ValueType[],
                              predicate?: string, caseSensitive?: boolean, ignoreAccent?: boolean): Promise<void> =>
            executeGridAsyncAction(gridRef, ActionType.Filtering,
                                   () => filterByColumn(fieldName, filterOperator, filterValue, predicate, caseSensitive, ignoreAccent)),
        clearFilteringAsync: (fields: string[]): Promise<void> =>
            executeGridAsyncAction(gridRef, ActionType.Refresh, () => clearFilter(fields))
    };
};
export { useFilter as FilterModule };
