import {
    useCallback, useRef, useState, useEffect, RefObject,
    MouseEvent, KeyboardEvent, FocusEvent,
    useMemo
} from 'react';
import { IRow, ICell } from '../types/interfaces';
import { VirtualSettings } from '../types/virtualization.interface';
import { ScrollMode, GroupType } from '../types/enum';
import { UseCommandColumnResult } from '../types/command.interfaces';
import { GridRef } from '../types/grid.interfaces';
import { ColumnProps } from '../types/column.interfaces';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { IFocusMatrix, FocusStrategyCallbacks, FocusStrategyResult, FocusedCellInfo, CellFocusEvent, Matrix, SwapInfo} from '../types/focus.interfaces';
import { parseUnit, getAllContentRows, isRowPinningEnabled } from '../utils/utils';
// CSS class constants
const CSS_FOCUSED: string = 'sf-focused';
const CSS_FOCUS: string = 'sf-focus';

/**
 * IFocusMatrix class for tracking focusable cells
 *
 * @returns {IFocusMatrix} An object with methods for managing a matrix of focusable cells
 * @private
 */
export const createMatrix: () => IFocusMatrix = (): IFocusMatrix => {
    const matrix: number[][] = [];
    let current: number[] = [];
    let columns: number = 0;
    let rows: number = 0;

    /**
     * Sets a cell's focusable state in the matrix
     *
     * @param {number} rowIndex - Row index of the cell
     * @param {number} columnIndex - Column index of the cell
     * @param {boolean} [allow] - Whether the cell is focusable
     * @returns {void}
     */
    const set: (rowIndex: number, columnIndex: number, allow?: boolean) => void =
    (rowIndex: number, columnIndex: number, allow?: boolean): void => {
        // Ensure indices are within bounds
        rowIndex = Math.max(0, Math.min(rowIndex, rows));
        columnIndex = Math.max(0, Math.min(columnIndex, columns));

        // Ensure the row array exists
        matrix[rowIndex as number] = matrix[rowIndex as number] || [];

        // Set the cell value
        matrix[rowIndex as number][columnIndex as number] = allow ? 1 : 0;
    };

    /**
     * Checks if a cell value is invalid (0 or undefined)
     *
     * @param {number} value - Cell value to check
     * @returns {boolean} Whether the value is invalid
     */
    const inValid: (value: number) => boolean = (value: number): boolean => {
        return value === 0 || value === undefined;
    };

    /**
     * Finds the first valid cell in a vector
     *
     * @param {number[]} vector - Array of cell values
     * @param {number} index - Starting index
     * @param {number[]} navigator - Navigation direction
     * @param {boolean} [moveTo] - Whether to move to the first cell
     * @param {string} [action] - Navigation action
     * @returns {number|null} Index of the first valid cell or null if none found
     */
    const first: (
        vector: number[],
        index: number,
        navigator: number[],
        moveTo?: boolean,
        action?: string
    ) => number = (
        vector: number[],
        index: number,
        navigator: number[],
        moveTo?: boolean,
        action?: string
    ): number => {
        // Check if we're out of bounds or if there are no valid cells, visible state change helping codes
        if (((index < 0 || index === vector.length) && inValid(vector[index as number])
        && (action !== 'upArrow' && action !== 'downArrow')) || !vector.some((v: number) => v === 1)) {
            return null;
        }

        // If current cell is valid, return its index
        if (!inValid(vector[index as number])) {
            return index;
        }

        // Otherwise, recursively find the next valid cell
        const nextIndex: number = (['upArrow', 'downArrow', 'shiftUp', 'shiftDown'].indexOf(action) !== -1) ?
            (moveTo ? 0 : ++index) : index + navigator[1];

        return first(vector, nextIndex, navigator, false, action);
    };

    /**
     * Finds the next or previous valid cell index in the matrix
     *
     * @param {number[]} checkCellIndex - Current cell index
     * @param {boolean} next - Whether to find next (true) or previous (false) cell
     * @returns {number[]} Next or previous valid cell index
     */
    const findCellIndex: (checkCellIndex: number[], next: boolean) => number[] = (checkCellIndex: number[], next: boolean): number[] => {
        const cellIndex: number[] = [...checkCellIndex];
        let currentCellIndexPass: boolean = false;

        if (next) {
            // Find next valid cell
            for (let i: number = cellIndex[0]; i < matrix.length; i++) {
                const rowCell: number[] = matrix[i as number];

                for (let j: number = 0; rowCell && j < rowCell.length; j++) {
                    if (currentCellIndexPass && matrix[i as number][j as number] === 1) {
                        return [i, j];
                    }
                    if (!currentCellIndexPass && i === cellIndex[0] && j === cellIndex[1]) {
                        currentCellIndexPass = true;
                    }
                }
            }
        } else {
            // Find previous valid cell
            for (let i: number = cellIndex[0]; i >= 0; i--) {
                const rowCell: number[] = matrix[i as number];

                for (let j: number = rowCell.length - 1; rowCell && j >= 0; j--) {
                    if (currentCellIndexPass && matrix[i as number][j as number] === 1) {
                        return [i, j];
                    }
                    if (!currentCellIndexPass && i === cellIndex[0] && j === cellIndex[1]) {
                        currentCellIndexPass = true;
                    }
                }
            }
        }

        return cellIndex;
    };

    /**
     * Gets the next valid cell based on navigation parameters
     *
     * @param {number} rowIndex - Current row index
     * @param {number} columnIndex - Current column index
     * @param {number[]} navigator - Navigation direction
     * @param {string} [action] - Navigation action
     * @param {Function} [validator] - Function to validate cell
     * @param {Object} [active] - Active matrix info
     * @returns {number[]} Next valid cell coordinates
     */
    const get: (
        rowIndex: number,
        columnIndex: number,
        navigator: number[],
        action?: string,
        validator?: Function,
        active?: Object
    ) => number[] = (
        rowIndex: number,
        columnIndex: number,
        navigator: number[],
        action?: string,
        validator?: Function,
        active?: Object
    ): number[] => {
        const tmp: number = columnIndex;

        // Check if we're trying to navigate before the first row
        if (rowIndex + navigator[0] < 0) {
            return [rowIndex, columnIndex];
        }

        // Calculate new row index within bounds
        rowIndex = Math.max(0, Math.min(rowIndex + navigator[0], rows));

        // Check if row exists
        if (!matrix[rowIndex as number]) {
            return null;
        }

        // Calculate new column index within bounds
        columnIndex = Math.max(0, Math.min(columnIndex + navigator[1], matrix[rowIndex as number].length - 1));

        // Check if we're trying to navigate past the last column
        if (tmp + navigator[1] > matrix[rowIndex as number].length - 1 && validator(rowIndex, columnIndex, action)) {
            return [rowIndex, Math.min(tmp, matrix[rowIndex as number].length - 1)];
        }

        // Find first valid cell in the row
        const firstIndex: number = first(matrix[rowIndex as number], columnIndex, navigator, true, action);
        columnIndex = firstIndex === null ? tmp : firstIndex;
        const val: number = matrix[rowIndex as number]?.[columnIndex as number];

        // Special handling for down arrow at the last row
        if (rowIndex === rows && action === 'downArrow') {
            navigator[0] = -1;
        }

        // Recursively find valid cell if current is invalid
        return inValid(val) || !validator(rowIndex, columnIndex, action) ?
            get(rowIndex, tmp, navigator, action, validator,
                active) : [rowIndex, columnIndex];
    };

    /**
     * Selects a cell in the matrix
     *
     * @param {number} rowIndex - Row index to select
     * @param {number} columnIndex - Column index to select
     * @returns {void}
     */
    const select: (rowIndex: number, columnIndex: number) => void = (rowIndex: number, columnIndex: number): void => {
        rowIndex = Math.max(0, Math.min(rowIndex, rows));
        columnIndex = Math.max(0, Math.min(columnIndex, matrix[rowIndex as number]?.length - 1 || 0));

        // Create a new array instead of modifying the existing one
        current = [rowIndex, columnIndex];

        if (matrix?.[rowIndex as number] && !matrix?.[rowIndex as number]?.[columnIndex as number]) {
            matrix[rowIndex as number][columnIndex as number] = 1;
        }
    };

    /**
     * Generates a matrix from row data
     *
     * @param {Array<IRow<ColumnProps>>} rowsData - Array of row data
     * @param {Function} selector - Function to determine if a cell is focusable
     * @param {boolean} [isRowTemplate] - Whether the row is a template
     * @returns {Array<Array<number>>} The generated matrix
     */
    const generate: (
        rowsData: IRow<ColumnProps>[],
        selector: Function,
        isRowTemplate?: boolean
    ) => number[][] = (
        rowsData: IRow<ColumnProps>[],
        selector: Function,
        isRowTemplate?: boolean
    ): number[][] => {
        // Update the rows count BEFORE generating the matrix
        rows = rowsData.length - 1;

        // Clear existing matrix
        matrix.length = 0;

        for (let i: number = 0; i < rowsData.length && Array.isArray(rowsData[i as number]?.cells); i++) {
            const cells: ICell<ColumnProps>[] = rowsData[i as number]?.cells?.filter((c: ICell<ColumnProps>) => c.isSpanned !== true);

            // Update columns count
            columns = Math.max(cells.length - 1, columns || 0);

            let incrementNumber: number = 0;
            for (let j: number = 0; j < cells.length; j++) {
                incrementNumber++;

                // Set cell focusability
                set(i, j, rowsData[i as number].visible === false ?
                    false : selector(rowsData[i as number], cells[j as number], isRowTemplate));
            }

            columns = Math.max(incrementNumber - 1, columns || 0);
        }

        return matrix;
    };

    return {
        matrix,
        current,
        get columns(): number { return columns; },
        set columns(value: number) { columns = value; },
        get rows(): number { return rows; },
        set rows(value: number) { rows = value; },
        set,
        get,
        select,
        generate,
        inValid,
        first,
        findCellIndex
    };
};

/**
 * Custom hook for managing focus strategy in grid
 * Implements matrix-based navigation similar to the original class implementation
 *
 * @private
 * @param {number} headerRowCount - Number of header rows
 * @param {number} contentRowCount - Number of content rows
 * @param {number} aggregateRowCount - Number of aggregate rows
 * @param {ColumnProps} columns - columns state
 * @param {RefObject<GridRef>} gridRef - Reference to the grid
 * @param {VirtualSettings} virtualSettings - virtual settings
 * @param {number} virtualChangeDetectedPageSize - Row DOM virtualization last row cell focus handling purpose.
 * @param {FocusStrategyCallbacks} callbacks - Optional callbacks for focus events
 * @param {UseCommandColumnResult} commandColumnModule - Reference to the command column module
 * @param {number} totalRecordsCount - Updated unknown count infinitescroll totalRecordsCount
 * @param {number} expansionState - Updated expansion state totalcount
 * @returns {FocusStrategyResult} Focus strategy methods and state
 */
export const useFocusStrategy: (
    headerRowCount: number,
    contentRowCount: number,
    aggregateRowCount: number,
    columns: ColumnProps[],
    gridRef: RefObject<GridRef>,
    virtualSettings: VirtualSettings,
    virtualChangeDetectedPageSize: number,
    callbacks?: FocusStrategyCallbacks,
    commandColumnModule?: UseCommandColumnResult,
    totalRecordsCount?: number,
    expansionState?: Map<number, boolean>
) => FocusStrategyResult = (
    headerRowCount: number,
    contentRowCount: number,
    aggregateRowCount: number,
    columns: ColumnProps[],
    gridRef: RefObject<GridRef>,
    virtualSettings: VirtualSettings,
    virtualChangeDetectedPageSize: number,
    callbacks?: FocusStrategyCallbacks,
    commandColumnModule?: UseCommandColumnResult,
    totalRecordsCount?: number,
    expansionState?: Map<number, boolean>
) => {
    // Create content, header, and aggregate matrices
    const contentMatrix: RefObject<IFocusMatrix> = useRef(createMatrix());
    const headerMatrix: RefObject<IFocusMatrix> = useRef(createMatrix());
    const aggregateMatrix: RefObject<IFocusMatrix> = useRef(createMatrix());

    // State for tracking focused cell - single source of truth
    const focusedCell: RefObject<FocusedCellInfo> = useRef<FocusedCellInfo>({
        rowIndex: -1,
        virtualAriaRowIndex: -1,
        colIndex: -1,
        virtualAriaColIndex: -1,
        isHeader: false,
        skipAction: false,
        outline: true
    });
    const lastFocusedCell: RefObject<FocusedCellInfo> = useRef<FocusedCellInfo>(null);

    // State for tracking grid focus
    const [isGridFocused, setIsGridFocused] = useState<boolean>(false);
    const [updateLastFirstIndexes, setUpdateLastFirstIndexes] = useState<Object>({});
    const focusByClick: boolean = useRef<boolean>(false).current;
    const lastEvent: RefObject<KeyboardEvent | MouseEvent> = useRef<KeyboardEvent | MouseEvent>(null);

    // Ref for swap info
    const swapInfo: RefObject<SwapInfo> = useRef<SwapInfo>({
        swap: false,
        toHeader: false,
        toMatrix: 'Content'
    });

    // Ref for active matrix
    const activeMatrix: RefObject<Matrix> = useRef<Matrix>('Content');

    // Ref for previous indexes
    const prevIndexes: RefObject<{ rowIndex?: number, cellIndex?: number }> = useRef<{ rowIndex?: number, cellIndex?: number }>({});

    // Key action mappings
    const keyActions: RefObject<{
        [key: string]: [number, number]
    }> = useRef({
        'rightArrow': [0, 1],
        'tab': [0, 1],
        'leftArrow': [0, -1],
        'shiftTab': [0, -1],
        'upArrow': [-1, 0],
        'downArrow': [1, 0],
        'shiftUp': [-1, 0],
        'shiftDown': [1, 0],
        'shiftRight': [0, 1],
        'shiftLeft': [0, -1]
    });

    // Key indexes by action
    const indexesByKey: (action: string) => number[] = useCallback((action: string): number[] => {
        const matrix: IFocusMatrix = getActiveMatrix();
        const opt: { [key: string]: number[] } = {
            'home': [matrix.current[0], -1, 0, 1],
            'end': [matrix.current[0], matrix.columns + 1, 0, -1],
            'ctrlHome': [0, -1, 0, 1],
            'ctrlEnd': [matrix.rows, matrix.columns + 1, 0, -1]
        };
        return opt[action as string] || null;
    }, []);

    /**
     * Get the active matrix
     *
     * @returns {IFocusMatrix} The active matrix
     */
    const getActiveMatrix: () => IFocusMatrix = useCallback(() => {
        switch (activeMatrix.current) {
        case 'Content': return contentMatrix.current;
        case 'Aggregate': return aggregateMatrix.current;
        case 'Header':
        default: return headerMatrix.current;
        }
    }, []);

    /**
     * Get the aggregate matrix
     *
     * @returns {IFocusMatrix} The aggregate matrix
     */
    const getAggregateMatrix: () => IFocusMatrix = useCallback(() => {
        return aggregateMatrix.current;
    }, []);

    /**
     * Set the active matrix
     *
     * @param {(Matrix)} matrixType - The matrix type to set as active
     * @returns {void}
     */
    const setActiveMatrix: (matrixType: Matrix) => void = useCallback((matrixType: Matrix) => {
        activeMatrix.current = matrixType;
    }, []);

    const firstFocusableHeaderCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = headerMatrix.current;
        return matrix.matrix?.[0]?.[0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
    }, [activeMatrix.current, headerMatrix.current, columns, isGridFocused, updateLastFirstIndexes]);

    const lastFocusableHeaderCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = headerMatrix.current;
        const lastFocusableHeaderCellIndex: number[] = (matrix.matrix?.[matrix.rows]?.[matrix.columns] === 1 ?
            [matrix.rows, matrix.columns] :
            matrix.findCellIndex([matrix.rows, matrix.columns], matrix.matrix?.[matrix.rows]?.[matrix.columns] !== 0));
        return lastFocusableHeaderCellIndex;
    }, [activeMatrix.current, headerMatrix.current, columns, isGridFocused, updateLastFirstIndexes]);

    const firstFocusableContentCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = contentMatrix.current;
        return matrix.matrix?.[0]?.[0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
    }, [activeMatrix.current, contentMatrix.current, columns, isGridFocused, gridRef.current?.contentSectionRef?.children?.length,
        updateLastFirstIndexes]);

    const lastFocusableContentCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = contentMatrix.current;
        return matrix.matrix?.[matrix.rows]?.[matrix.columns] === 1 ? [matrix.rows, matrix.columns] :
            matrix.findCellIndex([matrix.rows, matrix.columns], matrix.matrix?.[matrix.rows]?.[matrix.columns] !== 0);
    }, [activeMatrix.current, contentMatrix.current, columns, isGridFocused, gridRef.current?.contentSectionRef?.children?.length,
        updateLastFirstIndexes]);

    const firstFocusableAggregateCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = aggregateMatrix.current;
        return matrix.matrix?.[0]?.[0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
    }, [activeMatrix.current, aggregateMatrix.current, columns, isGridFocused, aggregateRowCount, updateLastFirstIndexes]);

    const lastFocusableAggregateCellIndex: number[] = useMemo(() => {
        const matrix: IFocusMatrix = aggregateMatrix.current;
        const lastFocusableAggregateCellIndex: number[] = (matrix.matrix?.[matrix.rows]?.[matrix.columns] === 1 ?
            [matrix.rows, matrix.columns] :
            matrix.findCellIndex([matrix.rows, matrix.columns], matrix.matrix?.[matrix.rows]?.[matrix.columns] !== 0));
        return lastFocusableAggregateCellIndex;
    }, [activeMatrix.current, aggregateMatrix.current, columns, isGridFocused, aggregateRowCount,
        gridRef.current?.getFooterRowsObject?.(), updateLastFirstIndexes]);

    /**
     * Validator function for cell navigation
     *
     * @returns {Function} Validator function
     */
    const validator: () => Function = useCallback(() => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        return (_rowIndex: number, _columnIndex: number, _action?: string) => {
            return true;
        };
    }, []);

    const debounceFirstVirtualRowCellFocusHelper: (currentMatrix: number[]) => void = useCallback((currentMatrix: number[]) => {
        const { scrollModule, getRowsObject, getVisibleColumns, headerScrollRef, contentScrollRef,
            footerScrollRef, visibleStackedHeaderColumns, isStackedHeader } = gridRef.current;
        const { virtualRowInfo, virtualColumnInfo } = scrollModule;
        const contentRowsObject: IRow<ColumnProps>[] = getRowsObject();
        const visibleColumns: ColumnProps[] = isStackedHeader ? visibleStackedHeaderColumns : getVisibleColumns();
        if (virtualSettings?.enableRow && activeMatrix.current === 'Content' &&
            contentRowsObject?.[0]?.rowIndex > 0) {
            virtualRowInfo.isFocusScrollOffsetChange = true;
            virtualRowInfo.scrollFocusCurrentAriaRowIndex = currentMatrix[0];
            virtualColumnInfo.scrollFocusCurrentAriaColIndex = currentMatrix[1];
            contentScrollRef.scrollTop = 0;
        }
        if (virtualSettings?.enableColumn && columns[0 as number]?.uid !== visibleColumns?.[0]?.uid) {
            virtualRowInfo.scrollFocusCurrentAriaRowIndex = currentMatrix[0];
            virtualColumnInfo.isFocusScrollOffsetChange = true;
            virtualColumnInfo.scrollFocusCurrentAriaColIndex = currentMatrix[1];
            if (headerScrollRef) {
                headerScrollRef.scrollLeft = 0;
            }
            if (contentScrollRef) {
                contentScrollRef.scrollLeft = 0;
            }
            if (footerScrollRef) {
                footerScrollRef.scrollLeft = 0;
            }
        }
    }, [activeMatrix.current, columns, updateLastFirstIndexes, virtualSettings]);

    const debounceLastVirtualRowCellFocusHelper: (isCellNotRequiredToUpdate?: boolean) => void =
        useCallback((isCellNotRequiredToUpdate: boolean = true) => {
            const matrix: IFocusMatrix = getActiveMatrix();
            const { scrollModule, getRowsObject, getVisibleColumns, headerScrollRef, contentScrollRef,
                footerScrollRef, virtualizationSettings, pageSettings, enableRtl, groupSettings, isStackedHeader,
                stackedRowEntries, visibleStackedHeaderColumns, filterSettings } = gridRef.current;
            const { virtualRowInfo, virtualColumnInfo } = scrollModule;
            const { scrollMode } = virtualizationSettings;
            const contentRowsObject: IRow<ColumnProps>[] = getRowsObject();
            const currentVirtualContentLastRowIndex: number = contentRowsObject?.[contentRowsObject.length - 1]?.rowIndex;
            const originalContentLastRowIndex: number = (groupSettings.enabled && groupSettings.columns?.length ? totalRecordsCount :
                (scrollMode === ScrollMode.Virtual || scrollMode === ScrollMode.Infinite ? pageSettings?.totalRecordsCount :
                    (contentRowCount < virtualChangeDetectedPageSize ? contentRowCount : virtualChangeDetectedPageSize))) - 1;
            const visibleColumns: ColumnProps[] = isStackedHeader ? visibleStackedHeaderColumns : getVisibleColumns();
            if (virtualSettings?.enableRow && activeMatrix.current === 'Content' &&
                currentVirtualContentLastRowIndex < originalContentLastRowIndex) {
                virtualRowInfo.isFocusScrollOffsetChange = true;
                virtualRowInfo.scrollFocusCurrentAriaRowIndex = (groupSettings.enabled && groupSettings.columns?.length ?
                    totalRecordsCount : (scrollMode === ScrollMode.Virtual || scrollMode === ScrollMode.Infinite ?
                        pageSettings?.totalRecordsCount : virtualChangeDetectedPageSize)) - 1;
                if (isCellNotRequiredToUpdate) {
                    virtualColumnInfo.scrollFocusCurrentAriaColIndex = visibleColumns?.length - 1;
                }
                contentScrollRef.scrollTop = contentScrollRef?.scrollHeight;
            }
            if (virtualSettings?.enableColumn && isCellNotRequiredToUpdate
                && columns[columns.length - 1 as number]?.uid !== visibleColumns?.[visibleColumns?.length - 1]?.uid) {
                if (!virtualRowInfo.isFocusScrollOffsetChange) {
                    virtualRowInfo.scrollFocusCurrentAriaRowIndex = matrix.rows;
                }
                virtualColumnInfo.isFocusScrollOffsetChange = true;
                const stackHeaderAriaColIndex: number = stackedRowEntries?.[stackedRowEntries?.length - 1 as number]?.length - 1;
                virtualColumnInfo.scrollFocusCurrentAriaColIndex = isStackedHeader && activeMatrix.current === 'Header' &&
                filterSettings.enabled && filterSettings.type !== 'FilterBar' ? stackHeaderAriaColIndex : visibleColumns?.length - 1;
                if (headerScrollRef) {
                    headerScrollRef.scrollLeft = enableRtl ?
                        -(headerScrollRef?.scrollWidth) : headerScrollRef?.scrollWidth;
                }
                if (contentScrollRef) {
                    contentScrollRef.scrollLeft = enableRtl ?
                        -(contentScrollRef?.scrollWidth) : contentScrollRef?.scrollWidth;
                }
                if (footerScrollRef) {
                    footerScrollRef.scrollLeft = enableRtl ?
                        -(footerScrollRef?.scrollWidth) : footerScrollRef?.scrollWidth;
                }
            }
        }, [activeMatrix.current, columns, contentRowCount, updateLastFirstIndexes, virtualSettings,
            totalRecordsCount, virtualChangeDetectedPageSize]);

    /**
     * Get the current from action
     *
     * @param {string} action - Navigation action
     * @param {number[]} navigator - Navigation direction
     * @param {boolean} [isPresent] - Whether the action is present
     * @param {KeyboardEvent} [_e] - Keyboard event
     * @returns {number[]|null} Current cell coordinates
     */
    const getCurrentFromAction: (
        action: string,
        navigator: number[],
        isPresent?: boolean,
        _e?: KeyboardEvent
    ) => number[] = useCallback((
        action: string,
        navigator: number[] = [0, 0],
        _isPresent?: boolean,
        e?: KeyboardEvent
    ): number[] => {
        const matrix: IFocusMatrix = getActiveMatrix();
        const { scrollModule, isSpannedColumns, isMasterDetail, contentScrollRef, enableRtl, getVisibleColumns, groupSettings,
            contentSectionRef, isStackedHeader, stackedRowEntries, filterSettings, visibleStackedHeaderColumns } = gridRef.current;
        const { virtualRowInfo, virtualColumnInfo } = scrollModule;
        const visibleColumns: ColumnProps[] = isStackedHeader ? visibleStackedHeaderColumns : getVisibleColumns();
        const isGroupRowsSpan: boolean = (groupSettings?.enabled && groupSettings?.columns?.length &&
            groupSettings.type === GroupType.GroupRows && !!contentSectionRef?.querySelector('.sf-grid-groupcaptionrow'));
        const isSpan: boolean = isSpannedColumns || isMasterDetail || isGroupRowsSpan;

        // Get current indexes based on action
        const [rowIndex, cellIndex, rN, cN] = indexesByKey(action) || [...matrix.current, ...navigator];

        const currentFirstFocusableCellIndex: number = activeMatrix.current === 'Content'
            ? firstFocusableContentCellIndex[1]
            : activeMatrix.current === 'Aggregate'
                ? firstFocusableAggregateCellIndex[1]
                : firstFocusableHeaderCellIndex[1];

        const currentLastFocusableCellIndex: number = activeMatrix.current === 'Content'
            ? lastFocusableContentCellIndex[1]
            : activeMatrix.current === 'Aggregate'
                ? lastFocusableAggregateCellIndex[1]
                : lastFocusableHeaderCellIndex[1];

        const isStackedFilterRow: boolean = isStackedHeader && activeMatrix.current === 'Header' && rowIndex + 1 > stackedRowEntries.length
            && filterSettings.enabled && filterSettings.type === 'FilterBar';
        const currentTargetElement: HTMLElement | null = isStackedFilterRow ? focusedCell.current?.element :
            focusedCell.current?.element?.querySelector('[data-mappinguid]');
        const mappingUid: string | null = currentTargetElement?.getAttribute('data-mappinguid');

        // ===== Get the last visible columns UID from the viewPort for spanning cells =====
        const HeaderRows: NodeListOf<Element> | undefined = gridRef.current?.getHeaderTable().querySelectorAll('tr');
        const currentHeaderRow: HTMLCollectionOf<HTMLTableCellElement> | undefined =
            (HeaderRows?.[rowIndex as number] as HTMLTableRowElement)?.cells;
        const currentfirstVisibleCellUid: string | null = currentHeaderRow?.[0]?.querySelector('.sf-filter-cell') ?
            currentHeaderRow?.[0]?.getAttribute('data-mappinguid') :
            currentHeaderRow?.[0]?.querySelector('[data-mappinguid]')?.getAttribute('data-mappinguid') ?? null;
        const currentLastVisibleCellUid: string | null = currentHeaderRow?.[currentHeaderRow?.length - 1]?.querySelector('.sf-filter-cell') ?
            currentHeaderRow?.[currentHeaderRow?.length - 1]?.getAttribute('data-mappinguid') :
            currentHeaderRow?.[currentHeaderRow?.length - 1]?.querySelector('[data-mappinguid]')?.getAttribute('data-mappinguid') ?? null;
        const visibleHeaderColumns: ColumnProps<unknown>[] | HTMLCollectionOf<HTMLTableCellElement> =
            isStackedHeader && activeMatrix.current === 'Header' ? currentHeaderRow : virtualColumnInfo?.visibleHeaderColumns;
        const firstVisibleColumnUid: string = isStackedHeader && activeMatrix.current === 'Header' ? stackedRowEntries[rowIndex as number]
            ? stackedRowEntries[rowIndex as number][0].uid : virtualColumnInfo?.visibleStackedHeaderColumns?.[0].uid :
            visibleColumns?.[0]?.uid;
        const lastVisibleColumnUid: string = isStackedHeader && activeMatrix.current === 'Header' && stackedRowEntries[rowIndex as number]
            ? stackedRowEntries[rowIndex as number][stackedRowEntries[rowIndex as number].length - 1]?.uid
            : visibleColumns?.[visibleColumns?.length - 1]?.uid;
        const isFirstColumnVisible: boolean = isStackedHeader && activeMatrix.current === 'Header' ? currentfirstVisibleCellUid === firstVisibleColumnUid
            : columns[0 as number]?.uid === firstVisibleColumnUid;
        const isVirtualColumnOffsetChangeAllowed: boolean = !isNextCommandItem(e) && virtualSettings?.enableColumn;
        const isLastColumnNotVisible: boolean = isStackedHeader && activeMatrix.current === 'Header' ? currentLastVisibleCellUid !== lastVisibleColumnUid
            : columns[columns.length - 1 as number]?.uid !== lastVisibleColumnUid;
        const isVirtualColumnScrollDestination: boolean = isVirtualColumnOffsetChangeAllowed && isLastColumnNotVisible;
        const scrollEndPosition: number = enableRtl ? -(contentScrollRef?.scrollWidth) : contentScrollRef?.scrollWidth;

        // Handle special actions
        if (action === 'ctrlHome') {
            const firstCell: number[] = matrix.matrix[0][0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
            debounceFirstVirtualRowCellFocusHelper(firstCell);
            // First cell of first row
            switch (activeMatrix.current) {
            case 'Content': return firstFocusableContentCellIndex;
            case 'Aggregate': return firstFocusableAggregateCellIndex;
            case 'Header':
            default: return firstFocusableHeaderCellIndex;
            }
        } else if (action === 'ctrlEnd') {
            debounceLastVirtualRowCellFocusHelper();
            // Last cell of last row
            const lastCellIndex: number = matrix?.matrix?.[lastFocusableHeaderCellIndex[0]]?.length - 1;
            const lastFocusableHeaderColIndex: number = Math.min(lastFocusableHeaderCellIndex[1], lastCellIndex);
            switch (activeMatrix.current) {
            case 'Content': return lastFocusableContentCellIndex;
            case 'Aggregate': return lastFocusableAggregateCellIndex;
            case 'Header':
            default: return [lastFocusableHeaderCellIndex[0], lastFocusableHeaderColIndex];
            }
        } else if (action === 'home') {
            // First cell of current row
            const firstColIndex: number = currentFirstFocusableCellIndex;
            if (virtualSettings?.enableColumn && scrollModule && !isFirstColumnVisible) {
                virtualColumnInfo.isFocusScrollOffsetChange = true;
                virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex;
                virtualColumnInfo.scrollFocusCurrentAriaColIndex = 0;
                contentScrollRef.scrollLeft = 0;
            }
            return [rowIndex, firstColIndex];
        } else if (action === 'end') {
            // Last cell of current row
            const lastColIndex: number = currentLastFocusableCellIndex;
            if (virtualSettings?.enableColumn && scrollModule && isLastColumnNotVisible) {
                virtualColumnInfo.isFocusScrollOffsetChange = true;
                virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex;
                virtualColumnInfo.scrollFocusCurrentAriaColIndex = activeMatrix.current === 'Header' && isStackedHeader ?
                    stackedRowEntries[rowIndex as number] ? stackedRowEntries[rowIndex as number].length - 1 :
                        virtualColumnInfo.visibleStackedHeaderColumns.length - 1 : visibleColumns?.length - 1;
                contentScrollRef.scrollLeft = scrollEndPosition;
            }
            return [rowIndex, Math.min(lastColIndex, matrix?.matrix?.[rowIndex as number]?.length - 1)];
        }

        // ===== Get the last visible columns UID from the viewPort for spanning cells =====
        const contentRows: HTMLTableRowElement[] = getAllContentRows(gridRef, 'tr.sf-grid-content-row:not(.sf-grid-add-row)');
        const currentRow: HTMLTableRowElement | undefined = contentRows?.[rowIndex as number] as HTMLTableRowElement;
        const currentCells: HTMLTableCellElement | undefined = currentRow?.cells?.[cellIndex as number];
        // A full-width row renders a single spanning cell: it is both the first and last focusable cell of its row
        const isFullWidthRow: boolean = activeMatrix.current === 'Content' && currentRow?.classList.contains('sf-full-width-row') === true;

        const isAtEndOfRow: boolean = isFullWidthRow ? true : ((isSpan || (activeMatrix.current === 'Header' && isStackedHeader))
            && (virtualSettings?.enableColumn || isMasterDetail))
            ? matrix.current[1] >= matrix?.matrix?.[rowIndex as number]?.length - 1
            : cellIndex >= currentLastFocusableCellIndex;

        const isAtStartOfRow: boolean = isFullWidthRow ? true : (isSpan || (activeMatrix.current === 'Header' && isStackedHeader))
            && (virtualSettings?.enableColumn || isMasterDetail)
            ? matrix.current[1] <= 0
            : cellIndex <= currentFirstFocusableCellIndex;

        let isLastColumnsUid: string | undefined = activeMatrix.current === 'Header' && isStackedHeader
            ? mappingUid : columns?.[cellIndex as number]?.uid;
        if (isSpan && isAtEndOfRow) {
            isLastColumnsUid = activeMatrix.current === 'Header'
                ? (visibleHeaderColumns?.[cellIndex as number] as ColumnProps)?.uid
                : gridRef.current?.getRowInfo?.(currentCells)?.column?.uid;
        }
        const isLastColumnsUidVisible: boolean = isLastColumnsUid === lastVisibleColumnUid;
        const isLastColumnsUidFirstVisible: boolean = isLastColumnsUid === firstVisibleColumnUid;
        const isLastActualColumn: boolean = isStackedHeader && activeMatrix.current === 'Header' ? cellIndex === currentHeaderRow.length - 1
            : cellIndex === columns.length - 1;

        // For tab/shift+tab navigation at boundaries
        if (action === 'tab' && isAtEndOfRow) {
            if (isFullWidthRow) {
                // A full-width row has a single spanning cell: Tab always moves to the first cell of the next row
                if (rowIndex + 1 < matrix.matrix.length) {
                    const nextCell: number[] = [rowIndex + 1, currentFirstFocusableCellIndex];
                    matrix.select(nextCell[0], nextCell[1]);
                    return nextCell;
                }
                return [rowIndex, cellIndex];
            }
            const currentHeaderCellIndex: number = activeMatrix.current === 'Header' && !isStackedHeader && currentHeaderRow ?
                (currentHeaderRow[cellIndex as number] === focusedCell.current?.element ? cellIndex : -1) : -1;
            const nextHeaderCell: HTMLTableCellElement | undefined = currentHeaderCellIndex > -1 ?
                currentHeaderRow?.[currentHeaderCellIndex + 1] : undefined;
            const nextHeaderCellIndex: number = parseUnit(nextHeaderCell?.getAttribute('data-colindex')) - 1;
            if (nextHeaderCell && nextHeaderCellIndex > cellIndex && !nextHeaderCell.classList.contains('sf-display-none')) {
                const nextCell: number[] = [rowIndex, nextHeaderCellIndex];
                matrix.select(nextCell[0], nextCell[1]);
                return nextCell;
            }
            if (rowIndex < matrix.rows || isStackedFilterRow) {
                // Get first column index for next row
                const firstColIndex: number = currentFirstFocusableCellIndex;

                // Virtual column handling for both span and non-span cases
                if (isVirtualColumnOffsetChangeAllowed && !isFirstColumnVisible) {
                    if (scrollModule && isLastColumnsUidVisible) {
                        virtualColumnInfo.isFocusScrollOffsetChange = true;
                        virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex + 1;
                        virtualColumnInfo.scrollFocusCurrentAriaColIndex = 0;
                        contentScrollRef.scrollLeft = 0;
                        if (isStackedHeader && activeMatrix.current === 'Header' && rowIndex + 1 > stackedRowEntries.length) {
                            const nextCell: number[] = [rowIndex, cellIndex];
                            matrix.select(nextCell[0], nextCell[1]);
                            return nextCell;
                        }
                    } else if (isLastActualColumn && !isLastColumnsUidVisible) {
                        // prevent swap
                        virtualColumnInfo.isFocusScrollOffsetChange = true;
                        virtualColumnInfo.scrollFocusCurrentAriaColIndex = matrix.current[1] + 1;
                        contentScrollRef.scrollLeft = contentScrollRef.scrollLeft + parseFloat(visibleColumns?.[visibleColumns?.length - 1]?.width + '') + 1;
                        if (isStackedHeader && activeMatrix.current === 'Header') {
                            const nextCell: number[] = [rowIndex, matrix.current[1] + 1];
                            matrix.select(nextCell[0], nextCell[1]);
                            return nextCell;
                        }
                    } else {
                        const nextCell: number[] = [matrix.current[0], matrix.current[1] + 1];
                        matrix.select(nextCell[0], nextCell[1]);
                        return nextCell;
                    }
                } else if (!(isSpan || isStackedHeader) && isVirtualColumnScrollDestination && isLastActualColumn
                && !isLastColumnsUidVisible) {
                    // Handle virtual column scrolling for NON-SPANNING columns
                    // prevent swap
                    virtualColumnInfo.isFocusScrollOffsetChange = true;
                    virtualColumnInfo.scrollFocusCurrentAriaColIndex = matrix.current[1] + 1;
                    contentScrollRef.scrollLeft = contentScrollRef.scrollLeft + parseFloat(visibleColumns?.[visibleColumns?.length - 1]?.width + '') + 1;
                }
                if (rowIndex + 1 < matrix.matrix.length) {
                    const nextCell: number[] = [rowIndex + 1, firstColIndex];
                    matrix.select(nextCell[0], nextCell[1]);
                    return nextCell;
                }
            } else if (isVirtualColumnOffsetChangeAllowed && !isFirstColumnVisible) {
                // swap purpose maintain virtual col index
                if (scrollModule && isLastColumnsUidVisible) {
                    virtualColumnInfo.isFocusScrollOffsetChange = true;
                    virtualColumnInfo.scrollFocusCurrentAriaColIndex = 0;
                    contentScrollRef.scrollLeft = 0;
                }
            } else if (activeMatrix.current === 'Header' && isVirtualColumnScrollDestination && !isLastActualColumn) {
                virtualColumnInfo.isFocusScrollOffsetChange = true;
                virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex;
                virtualColumnInfo.scrollFocusCurrentAriaColIndex = matrix.current[1] + 1;
                contentScrollRef.scrollLeft = contentScrollRef.scrollLeft +
                    parseFloat(visibleColumns?.[visibleColumns?.length - 1]?.width + '') + 1;
                const nextCell: number[] = [rowIndex, matrix.current[1] + 1];
                matrix.select(nextCell[0], nextCell[1]);
                return nextCell;
            } else if (isVirtualColumnOffsetChangeAllowed && isLastActualColumn && !isLastColumnsUidVisible) {
                // prevent swap
                virtualColumnInfo.isFocusScrollOffsetChange = true;
                virtualColumnInfo.scrollFocusCurrentAriaColIndex = matrix.current[1] + 1;
                contentScrollRef.scrollLeft = contentScrollRef.scrollLeft + parseFloat(visibleColumns?.[visibleColumns?.length - 1]?.width as number + '') + 1;
                if (isStackedHeader && activeMatrix.current === 'Header' && rowIndex + 1 > stackedRowEntries.length - 1) {
                    const nextCell: number[] = [rowIndex, matrix.current[1] + 1];
                    matrix.select(nextCell[0], nextCell[1]);
                    return nextCell;
                }
            }
        } else if (action === 'shiftTab' && isAtStartOfRow) {
            // At the beginning of a row, move to the last cell of the previous row
            if (isFullWidthRow && rowIndex > 0) {
                // A full-width row has a single spanning cell: Shift+Tab always moves to the last cell of the previous row
                const prevFullWidthCell: number[] = [rowIndex - 1, currentLastFocusableCellIndex];
                matrix.select(prevFullWidthCell[0], prevFullWidthCell[1]);
                return prevFullWidthCell;
            }
            if (rowIndex > 0) {
                // Get last column index (different logic for spanning vs non-spanning)
                const lastColIndex: number = (activeMatrix.current === 'Content' && isSpan) || (isStackedHeader && activeMatrix.current === 'Header')
                    ? matrix?.matrix?.[rowIndex - 1]?.length - 1 : currentLastFocusableCellIndex;
                // Virtual column handling with spanning: need to scroll to last column first to render them in DOM
                const stackHeaderAriaColIndex: number = stackedRowEntries?.[rowIndex - 1]?.length - 1;
                if (isVirtualColumnScrollDestination && (isSpan || isStackedHeader) && visibleHeaderColumns.length
                    !== visibleColumns.length) {
                    // For spanning: scroll to end to render last columns for previous row
                    virtualRowInfo.isFocusScrollOffsetChange = true;
                    virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex - 1;
                    virtualColumnInfo.isFocusScrollOffsetChange = true;
                    virtualColumnInfo.scrollFocusCurrentAriaColIndex = isStackedHeader && activeMatrix.current === 'Header' ? stackHeaderAriaColIndex : visibleColumns?.length - 1;
                    contentScrollRef.scrollLeft = scrollEndPosition;
                } else if (isVirtualColumnScrollDestination && !(isSpan || isStackedHeader)) {
                    // For non-spanning: check if at first visible column, then move left or to previous row
                    if (scrollModule && isLastColumnsUidFirstVisible) {
                        virtualColumnInfo.isFocusScrollOffsetChange = true;
                        virtualRowInfo.scrollFocusCurrentAriaRowIndex = rowIndex - 1;
                        virtualColumnInfo.scrollFocusCurrentAriaColIndex = isStackedHeader && activeMatrix.current === 'Header' ? stackHeaderAriaColIndex : visibleColumns?.length - 1;
                        contentScrollRef.scrollLeft = scrollEndPosition;
                    } else {
                        // At first visible column but not first actual column - move to previous column in same row
                        const prevCell: number[] = [matrix.current[0], matrix.current[1] - 1];
                        matrix.select(prevCell[0], prevCell[1]);
                        return prevCell;
                    }
                }
                const prevCell: number[] = [rowIndex - 1, lastColIndex];
                matrix.select(prevCell[0], prevCell[1]);
                return prevCell;
            } else if (isVirtualColumnScrollDestination) {
                // Handle edge case: at first row, maintain virtual column index
                const isStackedFilterBar: boolean = isStackedHeader && filterSettings.enabled && filterSettings.type === 'FilterBar';
                const isStackedHeaderLastRowCell: boolean = activeMatrix.current === 'Content' && isStackedHeader && visibleHeaderColumns.length !== visibleColumns.length && rowIndex === 0 && cellIndex === 0;
                if (scrollModule && ((isLastColumnsUidFirstVisible && visibleHeaderColumns.length !== visibleColumns.length) ||
                    (activeMatrix.current === 'Content' && virtualColumnInfo?.columns[0]?.uid === 'empty-cell-uid')) || isStackedHeaderLastRowCell) {
                    virtualColumnInfo.isFocusScrollOffsetChange = true;
                    virtualColumnInfo.scrollFocusCurrentAriaColIndex = isStackedHeaderLastRowCell && !isStackedFilterBar ?
                        stackedRowEntries?.[stackedRowEntries?.length - 1].length - 1 : visibleColumns.length - 1;
                    contentScrollRef.scrollLeft = scrollEndPosition;
                }
            }
        }

        // Get next valid cell
        const current: number[] = matrix.get(
            rowIndex,
            cellIndex,
            [rN, cN],
            action,
            validator(),
            { matrix: matrix }
        );

        return current;
    }, [getActiveMatrix, indexesByKey, validator, debounceFirstVirtualRowCellFocusHelper,
        firstFocusableContentCellIndex,
        lastFocusableContentCellIndex,
        firstFocusableHeaderCellIndex,
        lastFocusableHeaderCellIndex,
        firstFocusableAggregateCellIndex,
        lastFocusableAggregateCellIndex,
        activeMatrix.current, virtualSettings, totalRecordsCount, virtualChangeDetectedPageSize]);

    /**
     * Retrieves all command item buttons from a command cell element
     * Queries for all button elements within the specified command cell container
     *
     * @param {HTMLElement} element - The command cell element containing command buttons
     * @returns {HTMLElement[]} Array of button elements found in the command cell
     * @private
     */
    const getCommandItems: (element: HTMLElement) => HTMLElement[] = (element: HTMLElement): HTMLElement[] => {
        return [...element.querySelectorAll('button')];
    };

    /**
     * Navigates to the next or previous command item button based on keyboard input
     * Handles arrow key and Tab navigation within command cells
     *
     * @param {KeyboardEvent} e - Keyboard event from arrow or tab keys
     * @returns {HTMLElement} The next command item button element to focus, or undefined if at boundary
     * @private
     * @description Moves left with ArrowLeft/Shift+Tab or right with ArrowRight/Tab
     */
    const nextCommandItem: (e: KeyboardEvent) => HTMLElement = (e: KeyboardEvent): HTMLElement => {
        const target: HTMLElement = e.target as HTMLElement;
        const commandItems: HTMLElement[] = getCommandItems(target.closest('.sf-grid-command-cell'));
        const targetIndex: number = commandItems.indexOf(target);
        return e.key === 'ArrowLeft' || (e.shiftKey && e.key === 'Tab') ? commandItems[targetIndex - 1] : commandItems[targetIndex + 1];
    };

    /**
     * Checks if keyboard event should trigger navigation within command items
     * Validates that the event is within a command cell and is a navigation key
     *
     * @param {KeyboardEvent} e - Keyboard event to validate
     * @returns {boolean} True if navigation should occur within command items, false otherwise
     * @private
     * @description Returns true when event is ArrowRight/ArrowLeft/Tab and there's a next command item available
     */
    const isNextCommandItem: (e: KeyboardEvent) => boolean = (e: KeyboardEvent): boolean => {
        return (e?.target as HTMLElement)?.closest('.sf-grid-command-cell')
            && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab')
            && nextCommandItem(e) ? true : false;
    };

    /**
     * Handle key press event
     *
     * @param {KeyboardEvent} e - Keyboard event
     * @returns {boolean} Whether the key press was handled
     */
    const onKeyPress: (e: KeyboardEvent) => boolean = useCallback((e: KeyboardEvent): boolean => {
        const isMacLike: boolean = /(Mac)/i.test(navigator.platform);
        let action: string = '';

        // Convert key to action
        switch (e.key) {
        case 'ArrowRight': action = 'rightArrow'; break;
        case 'ArrowLeft': action = 'leftArrow'; break;
        case 'ArrowUp': action = e.shiftKey ? 'shiftUp' : 'upArrow'; break;
        case 'ArrowDown': action = e.shiftKey ? 'shiftDown' : 'downArrow'; break;
        case 'Tab': action = e.shiftKey ? 'shiftTab' : 'tab'; break;
        case 'Home': action = e.ctrlKey || (isMacLike && e.metaKey) ? 'ctrlHome' : 'home'; break;
        case 'End': action = e.ctrlKey || (isMacLike && e.metaKey) ? 'ctrlEnd' : 'end'; break;
        default: return true; // Not a navigation key
        }

        // Handle Mac-specific key combinations
        if (isMacLike && e.metaKey && ['downArrow', 'upArrow', 'leftArrow', 'rightArrow'].indexOf(action) !== -1) {
            return true;
        }

        // Get navigation vectors
        const navigators: number[] = keyActions.current[action as string];

        // Get current position from action
        const matrix: IFocusMatrix = getActiveMatrix();

        let current: number[] = getCurrentFromAction(action, navigators, action in keyActions.current, e);
        if ((e.shiftKey && e.key === 'Tab') && (e.target as HTMLElement)?.closest?.('.sf-grid-filterbar') && !(e.target as HTMLElement)?.classList.contains('sf-input') &&
            (e.target as HTMLElement)?.classList.contains('sf-filterbar-dropdown')) {
            current = matrix.current;
        }
        const commandItem: boolean = isNextCommandItem(e);
        current = commandItem ? matrix.current : current;
        if (!current) { return true; }

        const {
            getRowsObject,
            pageSettings,
            scrollModule,
            virtualizationSettings,
            getVisibleColumns,
            groupSettings,
            stackedRowEntries,
            isStackedHeader,
            stackedFlattedColumnProps
        } = gridRef.current;
        const { scrollMode } = virtualizationSettings;
        const { totalRecordsCount } = pageSettings;
        const contentRowsObject: IRow<ColumnProps>[] = getRowsObject?.();

        const visibleColumns: ColumnProps[] = isStackedHeader && activeMatrix.current === 'Header' ?
            stackedRowEntries[current[0] as number] ? stackedRowEntries[current[0] as number] :
                scrollModule?.virtualColumnInfo?.visibleStackedHeaderColumns : getVisibleColumns?.();
        if (groupSettings.type === GroupType.GroupRows && (action === 'downArrow' || action === 'upArrow') &&
            contentRowsObject?.[current[0]]?.isCaptionRow) {
            current[1] = Math.max(0, Math.min(current[1] + navigators[1], matrix.matrix[current[0] as number].length - 1));
        }
        const isVirtualContentRowTopOrBottom: boolean = (action === 'downArrow' || action === 'upArrow') &&
            (!virtualSettings.enableRow || contentRowsObject?.[0]?.rowIndex === 0 ||
                (contentRowsObject?.[contentRowsObject.length - 1]?.rowIndex === (groupSettings.enabled && groupSettings.columns?.length ?
                    totalRecordsCount : (scrollMode === ScrollMode.Virtual || scrollMode === ScrollMode.Infinite ? totalRecordsCount :
                        (contentRowCount < virtualChangeDetectedPageSize ? contentRowCount : virtualChangeDetectedPageSize))) - 1) ||
                ((activeMatrix.current === 'Content' || activeMatrix.current === 'Header') && !contentRowsObject.length));
        const isVirtualContentRowLeftOrRight: boolean = !virtualSettings.enableColumn
            || (activeMatrix.current === 'Content'
                && scrollModule?.virtualColumnInfo?.columns[0]?.uid === 'empty-cell-uid')
            || scrollModule?.virtualColumnInfo?.isFocusScrollOffsetChange
            || (visibleColumns[0]?.uid === columns[0]?.uid
                && visibleColumns[visibleColumns.length - 1]?.uid === columns[columns.length - 1]?.uid
                || scrollModule?.virtualColumnInfo?.visibleHeaderColumns?.length === visibleColumns?.length)
            || (isStackedHeader && activeMatrix.current === 'Header'
                && stackedFlattedColumnProps.length === columns.length);

        // Check if we're at the boundary of the current matrix
        const isAtHeaderBottom: boolean = activeMatrix.current === 'Header' &&
            current.toString() === headerMatrix.current.current.toString() && action === 'downArrow';
        const isAtContentTop: boolean = activeMatrix.current === 'Content' && isVirtualContentRowTopOrBottom &&
            current.toString() === contentMatrix.current.current.toString() && action === 'upArrow';
        const isAtContentBottom: boolean = activeMatrix.current === 'Content' && isVirtualContentRowTopOrBottom &&
            current.toString() === contentMatrix.current.current.toString() && action === 'downArrow';
        const isAtAggregateTop: boolean = activeMatrix.current === 'Aggregate' &&
            current.toString() === aggregateMatrix.current.current.toString() && action === 'upArrow';
        const isAtAggregateBottom: boolean = activeMatrix.current === 'Aggregate' &&
            current.toString() === aggregateMatrix.current.current.toString() && action === 'downArrow';
        const isAtHeaderRight: boolean = activeMatrix.current === 'Header' && isVirtualContentRowLeftOrRight &&
            current.toString() === headerMatrix.current.current.toString() && action === 'tab';
        const isAtContentLeft: boolean = activeMatrix.current === 'Content' && isVirtualContentRowLeftOrRight &&
            current.toString() === contentMatrix.current.current.toString() && action === 'shiftTab' && !commandItem;
        const isAtContentRight: boolean = activeMatrix.current === 'Content' && isVirtualContentRowLeftOrRight &&
            current.toString() === contentMatrix.current.current.toString() && action === 'tab' && !commandItem;
        const isAtAggregateLeft: boolean = activeMatrix.current === 'Aggregate' && isVirtualContentRowLeftOrRight &&
            current.toString() === aggregateMatrix.current.current.toString() && action === 'shiftTab';
        const isAtAggregateRight: boolean = activeMatrix.current === 'Aggregate' && isVirtualContentRowLeftOrRight &&
            current.toString() === aggregateMatrix.current.current.toString() && action === 'tab';

        // Handle boundary navigation between header, content, and aggregate
        if (isAtHeaderBottom || isAtHeaderRight) {
            swapInfo.current = { swap: true, toMatrix: 'Content' };
            return false;
        } else if (isAtContentTop || isAtContentLeft) {
            swapInfo.current = { swap: true, toMatrix: 'Header' };
            return false;
        } else if ((isAtContentBottom || isAtContentRight) && aggregateRowCount > 0) {
            swapInfo.current = { swap: true, toMatrix: 'Aggregate' };
            return false;
        } else if (isAtAggregateTop || isAtAggregateLeft) {
            swapInfo.current = { swap: true, toMatrix: 'Content' };
            return false;
        } else if (isAtAggregateBottom || isAtAggregateRight) {
            // From aggregate, exit the grid (no more matrices below)
            return false;
        }

        // Update matrix selection - IMPORTANT: Create a new array to ensure React detects the change
        matrix.select(current[0], current[1]);

        // This line is key for keyboard navigation to work properly
        // We need to create a new array to ensure the reference changes
        matrix.current = [...current];

        return true;
    }, [getCurrentFromAction, getActiveMatrix, activeMatrix.current, focusedCell.current, virtualSettings]);

    /**
     * Clear focus indicator without changing focus state
     * Used when focus moves out of grid or during specific actions
     *
     * @returns {void}
     */
    const clearIndicator: () => void = useCallback((): void => {
        if (focusedCell.current.element) {
            // Remove focus classes directly from DOM
            focusedCell.current.element.classList.remove(CSS_FOCUSED, CSS_FOCUS);
            focusedCell.current.elementToFocus.classList.remove(CSS_FOCUSED, CSS_FOCUS);
        }
    }, [focusedCell.current]);

    /**
     * Remove focus from current cell - update state and DOM
     *
     * @returns {void}
     */
    const removeFocus: () => void = useCallback((): void => {
        if (focusedCell.current.element) {
            // Remove focus classes directly from DOM
            focusedCell.current.element.classList.remove(CSS_FOCUSED, CSS_FOCUS);
            focusedCell.current.element.tabIndex = -1;
        }
        // Update state
        focusedCell.current = {
            rowIndex: -1,
            virtualAriaRowIndex: -1,
            colIndex: -1,
            virtualAriaColIndex: -1,
            isHeader: false,
            skipAction: false,
            outline: true
        };
    }, [focusedCell.current]);

    const removeFocusTabIndex: () => void = (): void => {
        // Find the currently focused cell and remove focus
        const currentFocusedCell: NodeListOf<Element> = gridRef.current?.element?.
            querySelectorAll('[tabindex="0"]:not([data-role="page"], [data-role="page"] *, [role="toolbar"], [role="toolbar"] *, .sf-group-drop-area, .sf-group-drop-area *, .sf-filter-row *, .sf-grid-edit-form *)');
        currentFocusedCell?.forEach((cell: HTMLElement) => {
            cell.classList.remove(CSS_FOCUSED, CSS_FOCUS);
            cell.tabIndex = -1;
        });
    };

    /**
     * Add focus to a cell - update state and DOM
     *
     * @param {FocusedCellInfo} info - Cell info to focus
     * @param {KeyboardEvent} [e] - Keyboard event
     * @param {FocusEvent} [focus] - Optional React focus event for programmatic focus handling
     * @returns {void}
     */
    const addFocus: (info: FocusedCellInfo, e?: KeyboardEvent | MouseEvent, focus?: FocusEvent) => void =
        useCallback((info: FocusedCellInfo, e?: KeyboardEvent | MouseEvent, focus?: FocusEvent): void => {
            removeFocusTabIndex();

            const newInfo: FocusedCellInfo = {
                ...info,
                outline: info.outline !== false && !info.element?.closest?.('tr.sf-filter-row .sf-cell') &&
                    !info.element?.querySelector('.sf-grid-checkselectall.sf-disabled'), // Default to true if not explicitly set to false
                element: info.element,
                elementToFocus: info.elementToFocus
            };

            // Update the focused cell state
            focusedCell.current = lastFocusedCell.current = newInfo;

            // Add focus classes directly to DOM
            if (newInfo.outline) {
                newInfo.element?.classList.add(CSS_FOCUSED);
            }
            newInfo.elementToFocus?.classList.add(CSS_FOCUS);

            // Set tabIndex - ensure only one element has tabIndex=0
            if (newInfo.element) {
                newInfo.element.tabIndex = 0;
            }
            const rowObject: IRow<ColumnProps> = gridRef.current?.getRowsObject?.()?.[newInfo.rowIndex];

            // Focus the element using DOM API
            requestAnimationFrame(() => {
                let firstFocusableElement: HTMLElement = newInfo.elementToFocus?.querySelector(
                    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                );
                if ((e?.target as HTMLElement)?.closest?.('.sf-filterbar-dropdown') && e?.type === 'click') {
                    firstFocusableElement = newInfo?.elementToFocus?.querySelector('.sf-filterbar-dropdown');
                }
                if (newInfo.element?.closest('.sf-grid-command-cell') && (((e as KeyboardEvent)?.key === 'ArrowRight'
                    || (e as KeyboardEvent)?.key === 'ArrowLeft' || (e as KeyboardEvent)?.key === 'Tab' ||
                    (lastEvent.current?.type === 'keydown' && (lastEvent.current as KeyboardEvent)?.key === 'Tab')) ||
                    !isNullOrUndefined(focus) || e?.type === 'click')) {
                    if (!isNullOrUndefined(focus) || e?.type === 'click') {
                        firstFocusableElement = (e?.type === 'click' ? e.target : focus.target) as HTMLElement;
                    } else if ((e?.target as HTMLElement)?.closest('.sf-grid-command-cell')) {
                        const commandItem: HTMLElement = nextCommandItem(e as KeyboardEvent<Element>);
                        firstFocusableElement = (commandItem ? commandItem : e.target) as HTMLElement;
                    } else {
                        const commandItems: HTMLElement[] = getCommandItems(newInfo.element);
                        firstFocusableElement = (e as KeyboardEvent)?.key === 'ArrowLeft' || ((e?.shiftKey &&
                            (e as KeyboardEvent)?.key === 'Tab') || (lastEvent.current?.shiftKey &&
                                (lastEvent.current as KeyboardEvent)?.key === 'Tab')) ?
                            commandItems[commandItems.length - 1] : commandItems[0];
                    }
                }
                const container: HTMLDivElement | null = newInfo.isHeader ? gridRef.current?.headerScrollRef : (newInfo.isAggregate ?
                    gridRef.current?.footerScrollRef : gridRef.current?.contentScrollRef);
                const element: HTMLElement | null =
                    (firstFocusableElement ?? newInfo.elementToFocus)?.
                        closest?.('.sf-grid-content-row td.sf-cell, .sf-grid-header-row th.sf-cell, .sf-grid-summary-row td.sf-cell, .sf-filter-row th.sf-cell');
                // A full-width row cell spans the entire grid width by design; it must not trigger
                // horizontal scroll-into-view (which would set virtual-column focus scroll flags
                // that never clear and block subsequent keyboard focus moves).
                const isFullWidthRowCell: boolean = element?.closest('tr.sf-full-width-row') !== null;

                if (container && element && !isFullWidthRowCell && !gridRef.current?.cellSelectionModule?.isDragging) {
                    const containerRect: DOMRect = container.getBoundingClientRect();
                    const elementRect: DOMRect = element.getBoundingClientRect();
                    const isRegularContentCell: boolean = activeMatrix.current === 'Content' &&
                        !element.closest('.sf-pinned-table');

                    if (isRegularContentCell && isRowPinningEnabled(gridRef.current?.pinningSettings)) {
                        const contentPanelRect: DOMRect | undefined = gridRef.current?.contentPanelRef?.getBoundingClientRect?.();
                        const pinnedTopHeight: number = gridRef.current?.pinnedTopTableRef?.totalRenderedRowHeight?.current ??
                            gridRef.current?.getPinnedTopTable?.()?.getBoundingClientRect().height ?? 0;
                        const pinnedBottomHeight: number = gridRef.current?.pinnedBottomTableRef?.totalRenderedRowHeight?.current ??
                            gridRef.current?.getPinnedBottomTable?.()?.getBoundingClientRect().height ?? 0;
                        const viewportTop: number = Math.max(containerRect.top, (contentPanelRect?.top ?? containerRect.top) +
                            pinnedTopHeight);
                        const viewportBottom: number = Math.min(containerRect.bottom, (contentPanelRect?.bottom ?? containerRect.bottom) -
                            pinnedBottomHeight);

                        if (elementRect.top < viewportTop) {
                            container.scrollTop += elementRect.top - viewportTop;
                        } else if (elementRect.bottom > viewportBottom) {
                            container.scrollTop += elementRect.bottom - viewportBottom;
                        }
                    }

                    const detectVirtualColumnOffsetChange: () => void = () => {
                        gridRef.current?.element?.removeEventListener('virtualColumnOffsetChange', detectVirtualColumnOffsetChange);
                        if (!gridRef.current.scrollModule.virtualRowInfo.isFocusScrollOffsetChange &&
                            !gridRef.current.scrollModule.virtualColumnInfo.isFocusScrollOffsetChange) {
                            if (newInfo.isHeader === true) {
                                gridRef.current.scrollModule.virtualColumnInfo.isFocusScrollOffsetChange = true;
                                gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex = newInfo.colIndex;
                            } else {
                                gridRef.current.scrollModule.virtualRowInfo.isFocusScrollOffsetChange = true;
                                gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex = newInfo.rowIndex;
                            }
                        }
                    };
                    // Scroll left if element is partially hidden on the left
                    const mappingUid: string | null = newInfo.elementToFocus?.querySelector('.sf-grid-header-cell')?.
                        getAttribute('data-mappinguid') ?? newInfo.elementToFocus.getAttribute('data-mappinguid');
                    gridRef.current.scrollModule.virtualColumnInfo.prevStackedFocusCell.isHiddenCellFocus = false;
                    if ((e && !isNullOrUndefined(e?.type)) || (gridRef.current.isStackedHeader &&
                        (gridRef.current.scrollModule.virtualColumnInfo.prevStackedFocusCell?.mappingUid === mappingUid
                            && gridRef.current.scrollModule.virtualColumnInfo.prevStackedFocusCell?.width !== element.offsetWidth))) {
                        if (elementRect.left < containerRect.left) {
                            if (virtualSettings.enableColumn) {
                                gridRef.current?.element?.addEventListener('virtualColumnOffsetChange', detectVirtualColumnOffsetChange);
                                const nextScrollLeft: number = (gridRef.current?.scrollModule?.virtualColumnInfo?.offsetX ?? 0) +
                                    element.offsetLeft;
                                gridRef.current.scrollModule.virtualColumnInfo.prevStackedFocusCell = {
                                    mappingUid: mappingUid,
                                    width: element.offsetWidth,
                                    isHiddenCellFocus : true
                                };
                                if (nextScrollLeft < container.scrollLeft) {
                                    container.scrollLeft = nextScrollLeft;
                                }
                                else {
                                    gridRef.current?.element?.removeEventListener('virtualColumnOffsetChange', detectVirtualColumnOffsetChange);
                                }
                            } else {
                                container.scrollLeft = element.offsetLeft;
                            }
                        }
                        // Scroll right if element is partially hidden on the right
                        else if (elementRect.right > containerRect.right) {
                            if (virtualSettings.enableColumn) {
                                gridRef.current?.element?.addEventListener('virtualColumnOffsetChange', detectVirtualColumnOffsetChange);
                                const nextScrollLeft: number = (gridRef.current?.scrollModule?.virtualColumnInfo?.offsetX ?? 0) +
                                    element.offsetLeft + element.offsetWidth - container.clientWidth;
                                gridRef.current.scrollModule.virtualColumnInfo.prevStackedFocusCell = {
                                    mappingUid: mappingUid,
                                    width: element.offsetWidth,
                                    isHiddenCellFocus : true
                                };
                                if (nextScrollLeft > container.scrollLeft) {
                                    container.scrollLeft = nextScrollLeft;
                                }
                                else {
                                    gridRef.current?.element?.removeEventListener('virtualColumnOffsetChange', detectVirtualColumnOffsetChange);
                                }
                            } else {
                                container.scrollLeft = (element.offsetLeft + element.offsetWidth - container.clientWidth);
                            }
                        }
                    }
                }
                if (firstFocusableElement) {
                    firstFocusableElement.focus();
                } else {
                    newInfo.elementToFocus?.focus();
                }
            });

            // Notify cell focused
            const matrix: IFocusMatrix = getActiveMatrix();
            const args: CellFocusEvent = {
                element: newInfo.elementToFocus,
                parent: newInfo.element,
                indexes: matrix.current,
                byKey: e ? e.type === 'keydown' : !!e,
                byClick: e ? e.type === 'click' : !e,
                keyArgs: e,
                isJump: swapInfo.current.swap,
                container: {
                    isContent: activeMatrix.current === 'Content',
                    isHeader: activeMatrix.current === 'Header'
                },
                outline: newInfo.outline,
                swapInfo: swapInfo.current,
                rowIndex: newInfo.rowIndex,
                columnIndex: newInfo.colIndex,
                virtualAriaRowIndex: newInfo.virtualAriaRowIndex,
                virtualAriaColIndex: newInfo.virtualAriaColIndex,
                column:  gridRef.current?.isStackedHeader ? gridRef.current?.visibleStackedHeaderColumns[newInfo.colIndex] :
                    gridRef.current.getVisibleColumns()[newInfo.colIndex],
                data: rowObject?.data,
                event: e
            };

            callbacks?.onCellFocus?.(args);

            // Update previous indexes
            const [rowIndex, cellIndex]: number[] = matrix.current;
            prevIndexes.current = { rowIndex, cellIndex };
        }, [getActiveMatrix, callbacks, focusedCell.current, activeMatrix.current, gridRef, virtualSettings]);

    /**
     * Handle click event
     *
     * @param {MouseEvent} e - Mouse event
     * @param {boolean} [_force] - Force flag
     * @returns {boolean} Whether the click was handled
     */
    const onClick: (e: MouseEvent, _force?: boolean) => boolean =
        useCallback((e: MouseEvent,
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
                     _force?: boolean): boolean => {
            const target: HTMLElement = e.target as HTMLElement;
            const cellElement: HTMLTableCellElement = target.closest('td, th') as HTMLTableCellElement;

            if (!cellElement) { return false; }

            const rowElement: HTMLTableRowElement = cellElement.closest('tr');

            const isHeader: boolean = cellElement.tagName.toLowerCase() === 'th';
            const isAggregate: boolean = cellElement.closest('.sf-grid-summary-row') !== null;
            if (isHeader) {
                setActiveMatrix('Header');
            } else if (isAggregate) {
                setActiveMatrix('Aggregate');
            } else {
                setActiveMatrix('Content');
            }

            const matrix: IFocusMatrix = getActiveMatrix();
            let rows: HTMLCollectionOf<HTMLTableRowElement> | HTMLTableRowElement[];
            if (isHeader) {
                rows = gridRef.current?.getHeaderTable()?.rows;
            } else if (isAggregate) {
                rows = gridRef.current?.getFooterRows();
            } else {
                const contentRows: HTMLTableRowElement[] = gridRef.current?.isEdit &&
                        gridRef.current?.editModule?.isShowAddNewRowActive ? getAllContentRows(gridRef, 'tr.sf-grid-content-row:not(.sf-grid-add-row)') : getAllContentRows(gridRef);
                rows = contentRows;
            }

            if (!rows) { return false; }

            const rowIndex: number = Array.from(rows instanceof HTMLTableElement ? rows.rows : rows).indexOf(rowElement);
            const cellColumnIndex: string | null = cellElement.getAttribute('aria-colindex') ?? cellElement.getAttribute('data-colindex');
            let cellIndex: number = cellColumnIndex ? parseUnit(cellColumnIndex) - 1 : -1;
            if (cellIndex < 0) {
                cellIndex = Array.from(rowElement.cells).indexOf(cellElement);
            }

            if (rowIndex < 0 || cellIndex < 0) { return false; }

            // Before cell focus event
            const beforeArgs: CellFocusEvent = {
                cancel: false,
                byKey: false,
                byClick: true,
                rowIndex: rowIndex,
                columnIndex: cellIndex,
                element: cellElement
            };

            callbacks?.beforeCellFocus?.(beforeArgs);
            if (beforeArgs.cancel) { return false; }

            // Update the matrix selection
            matrix.select(rowIndex, cellIndex);
            // Create a new array to ensure the reference changes
            matrix.current = [rowIndex, cellIndex];

            // Create focus info for the clicked cell
            const info: FocusedCellInfo = {
                rowIndex: rowIndex,
                colIndex: cellIndex,
                isHeader: isHeader,
                isAggregate: isAggregate,
                element: cellElement,
                elementToFocus: cellElement,
                virtualAriaRowIndex: parseUnit(rowElement?.getAttribute('aria-rowindex')),
                virtualAriaColIndex: parseUnit(cellElement?.getAttribute('aria-colindex')),
                outline: true
            };

            // Add focus to the clicked cell
            addFocus(info, e);

            // Notify cell clicked
            const args: CellFocusEvent = {
                element: cellElement,
                parent: cellElement,
                indexes: [rowIndex, cellIndex],
                byKey: false,
                byClick: true,
                isJump: false,
                container: {
                    isContent: !isHeader && !isAggregate,
                    isHeader: isHeader,
                    isAggregate: isAggregate
                },
                outline: true,
                rowIndex: rowIndex,
                columnIndex: cellIndex,
                column: gridRef.current.getVisibleColumns()[parseInt(cellIndex.toString(), 10)],
                data: isHeader || isAggregate ? undefined : gridRef.current.getRowsObject()[parseInt(rowIndex.toString(), 10)]?.data,
                event: e
            };
            callbacks?.onCellClick?.(args);

            return true;
        }, [getActiveMatrix, setActiveMatrix, gridRef, callbacks, addFocus, removeFocus, activeMatrix.current]);

    /**
     * Get focus info for the current cell
     *
     * @returns {FocusedCellInfo} Focus info
     */
    const getFocusInfo: () => FocusedCellInfo = useCallback((): FocusedCellInfo => {
        const info: FocusedCellInfo = {
            rowIndex: 0,
            colIndex: 0,
            isHeader: false
        };
        const matrix: IFocusMatrix = getActiveMatrix();
        const [rowIndex, cellIndex]: number[] = matrix.current;

        matrix.current = [rowIndex, cellIndex];

        const isContent: boolean = activeMatrix.current === 'Content';
        const isAggregate: boolean = activeMatrix.current === 'Aggregate';
        let table: HTMLTableElement | HTMLTableRowElement[] | undefined;
        if (isContent) {
            table = getAllContentRows(gridRef);
        } else if (isAggregate) {
            table = gridRef.current?.getFooterTable?.();
        } else {
            table = gridRef.current?.getHeaderTable?.();
        }

        const rows: HTMLCollectionOf<HTMLTableRowElement> | NodeListOf<HTMLTableRowElement> | HTMLTableRowElement[] =
            gridRef.current?.isEdit && gridRef.current?.editModule?.isShowAddNewRowActive ? table instanceof HTMLTableElement
                ? table.querySelectorAll('tr.sf-grid-content-row:not(.sf-grid-add-row)')
                : (table).filter((row: HTMLTableRowElement) => row.matches('tr.sf-grid-content-row:not(.sf-grid-add-row)'))
                : table instanceof HTMLTableElement ? table.rows : table;

        if (!table || !rows || rowIndex >= rows.length) {
            return info;
        }

        const row: HTMLTableRowElement | undefined = rows[rowIndex as number];
        if (!row) { return info; }

        // A full-width row renders a single spanning cell for any matrix column index
        info.element = (row.classList.contains('sf-full-width-row') ? row.cells[0] :
            row.cells[cellIndex as number]) as HTMLElement;
        info.virtualAriaRowIndex = parseUnit(row?.getAttribute('aria-rowindex'));
        info.virtualAriaColIndex = parseUnit(info.element?.getAttribute('aria-colindex'));

        if (!info.element) {
            return info;
        }

        info.elementToFocus = info.element;
        info.outline = true;
        info.uid = row.getAttribute('data-uid');
        info.isHeader = !isContent && !isAggregate;
        info.isAggregate = isAggregate;
        info.rowIndex = rowIndex;
        info.colIndex = cellIndex;

        return info;
    }, [getActiveMatrix, gridRef, activeMatrix.current]);

    /**
     * Focus a cell
     *
     * @param {KeyboardEvent} [e] - Keyboard event
     * @param {FocusEvent} [focus] - Optional React focus event for inline edit form focus handling
     * @returns {void}
     */
    const focus: (e?: KeyboardEvent, focus?: FocusEvent) => void =
    useCallback((e?: KeyboardEvent, focus?: FocusEvent): void => {
        if (gridRef.current?.scrollModule?.virtualRowInfo.isFocusScrollOffsetChange ||
            gridRef.current?.scrollModule?.virtualColumnInfo.isFocusScrollOffsetChange) { return; }
        // Get the current matrix
        const matrix: IFocusMatrix = getActiveMatrix();

        // Get the current position from the matrix
        const [rowIndex, cellIndex]: number[] = matrix.current;

        // Get the table based on active matrix
        let table: HTMLTableElement | HTMLTableRowElement[] | null;
        switch (activeMatrix.current) {
        case 'Content':
            table = getAllContentRows(gridRef);
            break;
        case 'Aggregate':
            table = gridRef.current?.getFooterTable?.();
            break;
        case 'Header':
        default:
            table = gridRef.current?.getHeaderTable?.();
            break;
        }

        // Create focus info object
        const info: FocusedCellInfo = {
            rowIndex,
            colIndex: cellIndex,
            isHeader: activeMatrix.current === 'Header',
            isAggregate: activeMatrix.current === 'Aggregate',
            outline: true
        };

        const rows: HTMLCollectionOf<HTMLTableRowElement> | NodeListOf<HTMLTableRowElement> | HTMLTableRowElement[] =
            gridRef.current?.isEdit && gridRef.current?.editModule?.isShowAddNewRowActive ? table instanceof HTMLTableElement
                ? table.querySelectorAll('tr.sf-grid-content-row:not(.sf-grid-add-row)')
                : (table).filter((row: HTMLTableRowElement) => row.matches('tr.sf-grid-content-row:not(.sf-grid-add-row)'))
                : table instanceof HTMLTableElement ? table.rows : table;
        const contentRow: HTMLTableRowElement | undefined = (isRowPinningEnabled(gridRef.current?.pinningSettings) &&
            activeMatrix.current === 'Content') ? Array.from(rows).find((row: HTMLTableRowElement) =>
                parseUnit(row.getAttribute('data-rowindex')) === rowIndex + 1) : rows?.[rowIndex as number];
        if (table && rows.length > rowIndex && rows[rowIndex as number] && contentRow && (contentRow?.classList.contains('sf-grid-edit-row')
            || contentRow?.classList.contains('sf-grid-add-row')) && (!isNullOrUndefined(e?.key) || !isNullOrUndefined(focus))) {
            removeFocusTabIndex();
            if (!isNullOrUndefined(focus)) { return; }
            const uid: string = contentRow?.getAttribute('data-uid');
            const isShiftTab: boolean = e.key === 'Tab' && e.shiftKey;
            if (commandColumnModule) {
                const { commandEdit, commandEditInlineFormRef, commandAddInlineFormRef } = commandColumnModule;
                if (contentRow?.classList.contains('sf-grid-add-row')) {
                    (commandEdit.current ? commandAddInlineFormRef.current[`${uid}`] :
                        gridRef.current.addInlineRowFormRef).current.focusFirstField(isShiftTab, true);
                } else {
                    (commandEdit.current ? commandEditInlineFormRef.current[`${uid}`] :
                        gridRef.current.editInlineRowFormRef).current.focusFirstField(isShiftTab);
                }
            }
            return;
        }
        const rowCells: HTMLCollectionOf<HTMLTableCellElement> = contentRow?.cells;
        const isFullWidthRow: boolean = contentRow?.classList.contains('sf-full-width-row') === true;
        // A full-width row renders a single spanning cell regardless of the matrix column count
        const isOutOfBounds: boolean = !isFullWidthRow && cellIndex >= rowCells?.length;

        // Find the element in the DOM
        if (table && contentRow && (isFullWidthRow ? rowCells.length > 0 : (rowCells.length > cellIndex
                || ((gridRef.current?.isSpannedColumns || gridRef.current.isMasterDetail) && isOutOfBounds)))) {
            info.element = isFullWidthRow ? rowCells?.[0] as HTMLElement :
                ((gridRef.current?.isSpannedColumns || gridRef.current.isMasterDetail) && isOutOfBounds ?
                    rowCells?.[rowCells.length - 1] : rowCells?.[cellIndex as number] as HTMLElement);
            info.elementToFocus = info.element;
            info.virtualAriaRowIndex = parseUnit(contentRow?.getAttribute('aria-rowindex'));
            info.virtualAriaColIndex = parseUnit(info.element?.getAttribute('aria-colindex'));

            const isInMaskVirtualLoadingCell: boolean | Element = info.element?.querySelector('.sf-cell .sf-skeleton');
            if (isInMaskVirtualLoadingCell && ['ArrowUp', 'ArrowDown'].includes(e?.key)) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            // If we found an element, add focus to it
            addFocus(info, e, focus);
            return;
        }
    }, [getFocusInfo, getActiveMatrix, activeMatrix.current, gridRef, addFocus, activeMatrix.current]);

    /**
     * Handle Tab navigation exit from inline edit rows back to the data grid
     *
     * @param {KeyboardEvent} e - Keyboard event (typically Tab or Shift+Tab)
     * @returns {void}
     * @private
     */
    const editToRow: (e: KeyboardEvent) => void = useCallback((e: KeyboardEvent): void => {
        const rows: HTMLTableRowElement[] = [...getAllContentRows(gridRef)];
        const index: number = rows.indexOf((e.target as HTMLElement).closest('.sf-grid-content-row'));
        const nextIndex: number = index + 1;
        const previousIndex: number = index - 1;
        const isTabForward: boolean = e.key === 'Tab' && !e.shiftKey;
        const isTabBackward: boolean = e.key === 'Tab' && e.shiftKey;
        const nextContentCell: boolean = isTabForward && nextIndex <= lastFocusableContentCellIndex[0]
            && !(rows[`${nextIndex}`].classList.contains('sf-grid-edit-row') || rows[`${nextIndex}`].classList.contains('sf-grid-add-row')) ? true : false;
        const previousContentCell: boolean = isTabBackward && previousIndex >= 0
            && !(rows[`${previousIndex}`].classList.contains('sf-grid-edit-row') || rows[`${previousIndex}`].classList.contains('sf-grid-add-row')) ? true : false;
        const nextAggregateCell: boolean = isTabForward && index === lastFocusableContentCellIndex[0]
            && aggregateRowCount > 0 ? true : false;
        const previousHeaderCell: boolean = isTabBackward && index === 0 ? true : false;

        if (nextContentCell || nextAggregateCell || previousContentCell || previousHeaderCell) {
            e.preventDefault();
            e.stopPropagation();
            setActiveMatrix(nextAggregateCell ? 'Aggregate' : previousHeaderCell ? 'Header' : 'Content');
            const matrix: IFocusMatrix = getActiveMatrix();
            const current: number[] = nextAggregateCell ? firstFocusableAggregateCellIndex : nextContentCell
                ? [nextIndex, firstFocusableContentCellIndex[1]] : previousContentCell
                    ? [previousIndex, lastFocusableContentCellIndex[1]] : previousHeaderCell ? lastFocusableHeaderCellIndex : [0, 0];
            matrix.select(current[0], current[1]);
            matrix.current = [...current];
            focus(e);
        }
    }, [lastFocusableContentCellIndex,
        firstFocusableAggregateCellIndex,
        firstFocusableContentCellIndex,
        lastFocusableHeaderCellIndex
    ]);

    /**
     * Add outline to the focused cell
     * Used by Alt+W shortcut
     *
     * @returns {void}
     */
    const addOutline: () => void = useCallback(() => {
        const info: FocusedCellInfo = getFocusInfo();
        info.element?.classList.add(CSS_FOCUSED);
        info.elementToFocus?.classList.add(CSS_FOCUS);
    }, [getFocusInfo]);

    /**
     * Handle keyboard navigation
     *
     * @param {KeyboardEvent} event - Keyboard event
     * @returns {void}
     */
    const handleKeyDown: (event: KeyboardEvent) => void = useCallback((event: KeyboardEvent): void => {
        lastEvent.current = event;
        // Enhanced edit mode detection and handling
        const isGridInEditMode: boolean = gridRef.current?.isEdit || false;

        // Enhanced detection for edit context elements
        const activeElement: HTMLElement | null = document.activeElement as HTMLElement;
        const isInEditCell: boolean | Element = activeElement && (
            activeElement.closest('.sf-grid-edit-cell') ||
            activeElement.closest('.sf-grid-edit-row') ||
            activeElement.closest('.sf-grid-add-row')
        );
        const isInFilterBar: boolean | Element = activeElement?.closest('.sf-filter-row .sf-cell');
        if ((!event.shiftKey && event.key === 'Tab') && (event.target as HTMLElement)?.closest?.('.sf-grid-filterbar') && (event.target as HTMLElement)?.classList.contains('sf-input') &&
            !(event.target as HTMLElement)?.classList.contains('sf-filterbar-dropdown')) {
            return;
        }

        if ((event.target as HTMLElement).closest('.sf-cell') && (event.target as HTMLElement).querySelector('.sf-resize-handler') && event.altKey
            && (event.keyCode === 39 || event.keyCode === 37)) {
            return;
        }

        // Toolbar inputs (Find/Search) own their keyboard behavior: the grid's
        // cell-focus matrix must not preventDefault Tab/Shift+Tab there, so native
        // DOM-order traversal across the Find controls keeps working.
        if ((event.target as HTMLElement).closest?.('.sf-toolbar')) {
            return;
        }

        // Enhanced edit mode handling for proper Tab navigation between fields
        // Prevent grid navigation from interfering with edit field focus
        // Based on the information in your clipboard, this ensures Tab navigation works properly within edit forms
        if ((isGridInEditMode && isInEditCell)) {
            if (event.key === 'Tab') {
                // Allow Tab navigation between edit fields
                // Don't prevent default - let the EditForm component handle field navigation
                // This enables the proper Tab navigation exit behavior where continuous Tab/Shift+Tab
                // will eventually save the form and focus the saved row's first visible cell
                return;
            } else if (event.key === 'Enter') {
                // Allow Enter to save/commit edit - let it bubble up to EditCell
                // Don't prevent default to allow proper form submission
                return;
            } else if (event.key === 'Escape') {
                // Allow Escape to cancel edit - let it bubble up to EditCell
                // Don't prevent default to allow proper edit cancellation
                return;
            } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
                // Allow text cursor movement within inputs during editing
                // Don't block these keys - let them work normally within input fields
                // This is essential for proper text editing experience
                return;
            } else if (event.key.length === 1 || ['Backspace', 'Delete', 'Insert'].includes(event.key)) {
                // Allow all typing and editing keys to work normally
                // This includes letters, numbers, symbols, and basic editing keys
                return;
            } else {
                // Allow all other keys for normal input behavior (Ctrl+C, Ctrl+V, etc.)
                return;
            }
        }

        // Enhanced filter bar handling - allow normal input behavior
        if (isInFilterBar) {
            if (event.key !== 'Tab') {
                // Allow Tab navigation in filter bar
                return;
            }
        }

        // Only set grid as focused if it's not already and we're not in edit mode
        // This prevents focus interference during editing
        if (!isGridFocused && !isGridInEditMode) {
            setIsGridFocused(true);
        }

        // Skip if not a navigation key or grid's inputs controls non tab keys behavior
        if ((!isNavigationKey(event) && !(getNavigationDirection(event) === 'escape'
            || getNavigationDirection(event) === 'ctrlPlusA' || getNavigationDirection(event) === 'space')) || (!event.key.includes('Tab')
            && document.activeElement.tagName === 'INPUT'
            && document.activeElement.closest('.sf-filter-row .sf-cell'))) { return; }

        // Prevent default browser behavior for navigation keys
        event.preventDefault();

        // Before cell focus event
        const beforeArgs: CellFocusEvent = {
            cancel: false,
            byKey: true,
            byClick: false,
            keyArgs: event,
            rowIndex: focusedCell.current.rowIndex,
            columnIndex: focusedCell.current.colIndex
        };

        callbacks?.beforeCellFocus?.(beforeArgs);
        if (beforeArgs.cancel) { return; }

        // Process key press
        const result: boolean | undefined = onKeyPress(event);

        if (result === false) {
            // Handle boundary navigation
            if (swapInfo.current.swap) {
                const { scrollModule, getVisibleColumns, isStackedHeader, filterSettings } = gridRef.current;
                const { virtualRowInfo, virtualColumnInfo } = scrollModule;
                // Determine target matrix from swap info
                const targetMatrix: Matrix = swapInfo.current.toMatrix || 'Content';
                setActiveMatrix(targetMatrix);

                // Get the appropriate matrix after switching
                const matrix: IFocusMatrix = getActiveMatrix();

                // Determine the action from the key event
                const action: string = getNavigationDirection(event);

                if (targetMatrix === 'Header') {
                    // Moving to header - find appropriate header cell based on navigation direction
                    if (matrix.matrix?.length > 0 && columns?.length > 0) {
                        if (action === 'upArrow' || action === 'shiftTab') {
                            // When moving up to header or shift+tab to header, go to the last cell in the header
                            const lastHeaderRow: number = matrix.matrix?.length - 1;
                            const lastHeaderCol: number = action === 'upArrow' && (contentRowCount > 0 || aggregateRowCount > 0) ?
                                Math.min(focusedCell.current.colIndex, matrix.matrix?.[lastHeaderRow as number]?.length - 1) :
                                (action === 'upArrow' ? firstFocusableHeaderCellIndex[1] :
                                    isStackedHeader && filterSettings.type === 'FilterBar' ? lastFocusableHeaderCellIndex[1] :
                                        Math.min(lastFocusableHeaderCellIndex[1], matrix.matrix?.[lastHeaderRow as number]?.length - 1));
                            matrix.select(lastHeaderRow, lastHeaderCol);
                            matrix.current = [lastHeaderRow, lastHeaderCol];
                        }
                    }
                } else if (targetMatrix === 'Content') {
                    // Moving to content - find appropriate content cell based on navigation direction
                    if (contentRowCount > 0 && columns?.length > 0) {
                        if (action === 'downArrow' || action === 'tab') {
                            // When moving down to content or tab to content, go to the first cell in content
                            const firstContentCol: number = action === 'downArrow' ? focusedCell.current.colIndex :
                                (firstFocusableContentCellIndex[1]);
                            matrix.select(0, firstContentCol);
                            matrix.current = [0, firstContentCol];
                            if (virtualSettings?.enableRow || virtualSettings?.enableColumn) {
                                if (action === 'tab') {
                                    const firstCell: number[] = matrix.matrix?.[0]?.[0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
                                    debounceFirstVirtualRowCellFocusHelper(firstCell);
                                }
                            }
                        } else if (action === 'upArrow' || action === 'shiftTab') {
                            // When moving up to content from aggregate or shift+tab from aggregate
                            const lastContentRow: number = matrix.matrix?.length - 1 || 0;
                            const lastContentCol: number = action === 'upArrow' ? focusedCell.current.colIndex :
                                lastFocusableContentCellIndex[1];
                            matrix.select(lastContentRow, lastContentCol);
                            matrix.current = [lastContentRow, lastContentCol];
                            if (virtualSettings?.enableRow || virtualSettings?.enableColumn) {
                                if (action === 'shiftTab') {
                                    debounceLastVirtualRowCellFocusHelper();
                                } else {
                                    debounceLastVirtualRowCellFocusHelper(false);
                                    if (virtualRowInfo?.isFocusScrollOffsetChange && !virtualColumnInfo.isFocusScrollOffsetChange) {
                                        virtualColumnInfo.isFocusScrollOffsetChange = true;
                                        virtualColumnInfo.scrollFocusCurrentAriaColIndex = matrix.current[1]; // swap occurs
                                    }
                                }
                            }
                        }
                    } else if (virtualSettings?.enableColumn && contentRowCount === 0 && action === 'downArrow' &&
                        columns[0]?.uid !== getVisibleColumns?.()[0]?.uid) {
                        debounceFirstVirtualRowCellFocusHelper([0, 0]);
                    }
                } else if (targetMatrix === 'Aggregate') {
                    // Moving to aggregate - find appropriate aggregate cell based on navigation direction
                    if (aggregateRowCount > 0 && columns?.length > 0) {
                        if (action === 'downArrow' || action === 'tab') {
                            // When moving down to aggregate or tab to aggregate, go to the first cell in aggregate
                            const firstAggregateCol: number = action === 'downArrow' ? focusedCell.current.colIndex :
                                firstFocusableAggregateCellIndex[1];
                            matrix.select(0, firstAggregateCol);
                            matrix.current = [0, firstAggregateCol];
                        }
                    }
                }
                if (virtualColumnInfo?.isFocusScrollOffsetChange && !virtualRowInfo?.isFocusScrollOffsetChange) {
                    virtualRowInfo.isFocusScrollOffsetChange = true;
                    virtualRowInfo.scrollFocusCurrentAriaRowIndex = matrix.current[0]; // swap occurs
                }
                focus(event);
                // Reset swap info
                swapInfo.current = { swap: false, toHeader: false, toMatrix: 'Content' };
            }
            return;
        }

        // Focus the cell
        focus(event);
    }, [isGridFocused, setIsGridFocused, focusedCell.current, onKeyPress, setActiveMatrix, getActiveMatrix, focus, callbacks,
        headerRowCount, contentRowCount, aggregateRowCount, columns?.length, activeMatrix.current, addFocus, virtualSettings]);

    /**
     * Handle grid-level click event
     *
     * @param {MouseEvent} event - Mouse event
     * @returns {void}
     */
    const handleGridClick: (event: MouseEvent) => void = useCallback((event: MouseEvent): void => {
        lastEvent.current = event;
        if (!isGridFocused) {
            setIsGridFocused(true);
        }
        if ((event?.target as HTMLElement)?.closest('.sf-grid-edit-form')) {
            removeFocusTabIndex();
        }
        onClick(event);
    }, [onClick, setIsGridFocused, isGridFocused]);

    const generateHeaderFilterRow: (rows?: IRow<ColumnProps>[]) => void = (rows?: IRow<ColumnProps>[]): void => {
        const length: number = headerMatrix.current.matrix.length;
        if (gridRef.current.filterSettings?.enabled && gridRef.current.filterSettings?.type === 'FilterBar') {
            headerMatrix.current.rows = ++headerMatrix.current.rows;
            const visibleStackedHeaderColumns: ColumnProps[] = gridRef.current?.scrollModule.virtualColumnInfo.visibleStackedHeaderColumns;
            const cells: ICell<ColumnProps>[] | ColumnProps[] = gridRef.current.isStackedHeader ? visibleStackedHeaderColumns :
                rows[0]?.cells;
            let incrementNumber: number = 0;
            for (let i: number = 0; i < cells?.length; i++) {
                headerMatrix.current.set(
                    length, incrementNumber,
                    cells[parseInt(i.toString(), 10)].visible && gridRef.current.isStackedHeader ?
                        (cells as ColumnProps[])[parseInt(i.toString(), 10)]?.allowFilter !== false :
                        (cells as ICell<ColumnProps>[])[parseInt(i.toString(), 10)]?.column.allowFilter !== false);
                incrementNumber++;
            }
        }
    };

    /**
     * Initialize matrices when row or column count changes
     */
    useEffect(() => {
        // Initialize content matrix
        const isRowTemplate: boolean = !isNullOrUndefined(gridRef.current.rowTemplate);
        let isLastFirstUpdateRequired: boolean = false;
        if (contentRowCount > 0 && columns?.length > 0) {
            // Create proper row models similar to the original implementation
            // Use Array.from with index parameter to avoid unused variables
            const previousContentColumns: number = contentMatrix.current.columns;
            const previousContentRows: number = contentMatrix.current.rows;
            let rows: IRow<ColumnProps>[] = gridRef.current.getRowsObject();
            if (commandColumnModule) {
                const { commandEdit, commandAddRef } = commandColumnModule;
                const commandAdd: boolean = commandEdit.current && commandAddRef.current.length ? true : false;
                if (commandAdd) {
                    rows = gridRef.current.editSettings.newRowPosition === 'Top' ? [...commandAddRef.current, ...rows] :
                        [...rows, ...commandAddRef.current];
                }
            }

            contentMatrix.current.rows = (rows?.length ?? contentRowCount) - 1;
            contentMatrix.current.columns = columns?.length - 1;

            // Generate matrix with proper selector function
            contentMatrix.current.generate(rows, (row: IRow<ColumnProps>, cell: ICell<ColumnProps>) => {
                return (row.isDataRow && cell.visible && (cell.isDataCell)) ||
                (cell.column && cell.visible);
            }, isRowTemplate);

            isLastFirstUpdateRequired = previousContentColumns !== contentMatrix.current.columns ||
                previousContentRows !== contentMatrix.current.rows;
        } else {
            contentMatrix.current.matrix[0] = [1]; // empty no records cell [1]
        }

        // Initialize header matrix
        if (headerRowCount > 0 && columns?.length > 0) {
            // Create proper header row models
            // Use Array.from with index parameter to avoid unused variables
            const previousHeaderColumns: number = headerMatrix.current.columns;
            const previousHeaderRows: number = headerMatrix.current.rows;
            const rows: IRow<ColumnProps>[] = gridRef.current.getHeaderRowsObject();

            headerMatrix.current.rows = headerRowCount - 1;
            headerMatrix.current.columns = columns?.length - 1;

            // Generate matrix with proper selector function for headers
            // Use destructuring to ignore the first parameter
            headerMatrix.current.generate(rows, (_unusedRow: IRow<ColumnProps>, cell: ICell<ColumnProps>) => {
                return cell.visible && (cell.column.field !== undefined || cell.column.headerText !== undefined || cell.isTemplate ||
                cell.column.template !== undefined || cell.column.headerTemplate !== undefined ||
                (cell.column.type === 'checkbox' && contentRowCount > 0));
            }, isRowTemplate);
            generateHeaderFilterRow(rows);

            isLastFirstUpdateRequired = isLastFirstUpdateRequired || (contentRowCount === 0 && columns?.length === 1 ? false :
                previousHeaderColumns !== headerMatrix.current.columns || previousHeaderRows !== headerMatrix.current.rows);
        }

        // Initialize aggregate matrix
        if (aggregateRowCount > 0 && columns?.length > 0) {
            // Create proper aggregate row models
            const previousAggregateColumns: number = aggregateMatrix.current.columns;
            const previousAggregateRows: number = aggregateMatrix.current.rows;
            const rows: IRow<ColumnProps>[] = gridRef.current.getFooterRowsObject ? gridRef.current.getFooterRowsObject() : [];

            aggregateMatrix.current.rows = aggregateRowCount - 1;
            aggregateMatrix.current.columns = columns?.length - 1;

            // Generate matrix with proper selector function for aggregates
            aggregateMatrix.current.generate(rows, (row: IRow<ColumnProps>, cell: ICell<ColumnProps>) => {
                return row.isAggregateRow && cell.visible;
            }, isRowTemplate);

            isLastFirstUpdateRequired = isLastFirstUpdateRequired || (contentRowCount === 0 && columns?.length === 1 ? false :
                previousAggregateColumns !== aggregateMatrix.current.columns || previousAggregateRows !== aggregateMatrix.current.rows);
        }
        if (isLastFirstUpdateRequired) {
            const focusedElement: HTMLElement = focusedCell.current?.element || focusedCell.current?.elementToFocus;
            const focusedCellElement: HTMLTableCellElement = focusedElement?.closest('td, th');
            if (gridRef.current?.element?.contains(focusedElement) && focusedCellElement) {
                focusedCell.current.colIndex = parseFloat(focusedCellElement?.getAttribute('data-colindex')) - 1;
            }
            setUpdateLastFirstIndexes({});
        }
        else {
            const updateCurrentMatrix: (matrix: IFocusMatrix, rowGroup: 'tbody' | 'thead' | 'tfoot') => void =
                (matrix: IFocusMatrix, rowGroup: 'tbody' | 'thead' | 'tfoot'): void => {
                    const currentFocusedCellElement: HTMLTableCellElement = document.activeElement?.closest(
                        `${rowGroup}${rowGroup === 'thead' ? ' th' : ' td'}`
                    ) ?? gridRef.current.element?.querySelector('.sf-cell.sf-focused[tabindex="0"], .sf-cell.sf-focus[tabindex="0"]') as HTMLTableCellElement;
                    let currentFocusedRowElement: HTMLTableRowElement;
                    if (virtualSettings?.enableRow) {
                        currentFocusedRowElement = currentFocusedCellElement?.closest?.(rowGroup + ' tr');
                    }
                    let firstValidCell: number[];
                    if (currentFocusedRowElement || currentFocusedCellElement?.closest(rowGroup)) {
                        const currentFocusedRowIndex: number = !currentFocusedRowElement ? -1 :
                            (isRowPinningEnabled(gridRef.current?.pinningSettings) && rowGroup === 'tbody' &&
                            currentFocusedRowElement.hasAttribute('data-rowindex')) ?
                                parseUnit(currentFocusedRowElement.getAttribute('data-rowindex')) - 1 :
                                Array.from(currentFocusedRowElement.parentElement.children).indexOf(currentFocusedRowElement);
                        const currentMatrix: [number, number] = [!currentFocusedRowElement ? matrix?.current[0] : currentFocusedRowIndex,
                            virtualSettings?.enableColumn ?
                                (isNaN(parseFloat(currentFocusedCellElement?.getAttribute('data-colindex')) - 1) ?
                                    Array.from(currentFocusedCellElement.parentElement.children).indexOf(currentFocusedCellElement) : // filterbar cells do not contains data-colindex
                                    parseFloat(currentFocusedCellElement?.getAttribute('data-colindex')) - 1) : matrix?.current[1]];
                        matrix.select(currentMatrix[0], currentMatrix[1]);
                        // Initialize current position to first valid cell
                        firstValidCell = currentMatrix;
                    } else {
                        // Initialize current position to first valid cell
                        firstValidCell = matrix?.matrix?.[0]?.[0] === 1 ? [0, 0] :
                            matrix.findCellIndex([0, 0], true);
                    }
                    matrix.current = [...firstValidCell];
                };
            if (contentRowCount > 0 && columns?.length > 0) {
                updateCurrentMatrix(contentMatrix.current, 'tbody');
            }
            if (headerRowCount > 0 && columns?.length > 0) {
                updateCurrentMatrix(headerMatrix.current, 'thead');
            }
            if (aggregateRowCount > 0 && columns?.length > 0) {
                updateCurrentMatrix(aggregateMatrix.current, 'tfoot');
            }
            if ((virtualSettings?.enableColumn &&
                gridRef.current.scrollModule.virtualColumnInfo.isFocusScrollOffsetChange) ||
                ((virtualSettings?.enableRow || virtualSettings?.enableColumn) &&
                gridRef.current.scrollModule.virtualRowInfo.isFocusScrollOffsetChange)) {
                gridRef.current.scrollModule.virtualColumnInfo.isFocusScrollOffsetChange = false;
                gridRef.current.scrollModule.virtualRowInfo.isFocusScrollOffsetChange = false;
                const visibleColumns: ColumnProps[] = gridRef.current?.getVisibleColumns?.();
                if (activeMatrix.current === 'Header') {
                    const rowIndex: number = isNaN(gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex) ?
                        focusedCell.current.rowIndex : gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex;
                    const colIndex: number = gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex ===
                        (gridRef.current.isStackedHeader && gridRef.current.stackedRowEntries?.[rowIndex as number] ?
                            gridRef.current.stackedRowEntries?.[rowIndex as number]?.length - 1
                            : visibleColumns.length - 1) ? gridRef.current.isStackedHeader ?
                            headerMatrix.current.matrix[rowIndex as number].length - 1 : headerMatrix.current.columns
                        : (!isNaN(gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex) ?
                            gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex :
                            headerMatrix.current.current[1]);
                    const headerRow: HTMLTableRowElement | undefined = gridRef.current?.getHeaderTable?.()?.rows?.[rowIndex as number];
                    const focusedHeaderCellIndex: number = focusedCell.current.isHeader && focusedCell.current.virtualAriaColIndex > 0 ?
                        Array.from(headerRow?.cells ?? []).findIndex((cell: HTMLTableCellElement) =>
                            parseUnit(cell.getAttribute('aria-colindex')) === focusedCell.current.virtualAriaColIndex) : -1;
                    const focusColumnIndex: number = focusedHeaderCellIndex > -1 ? focusedHeaderCellIndex : colIndex;
                    requestAnimationFrame(() => {
                        navigateToCell(rowIndex, focusColumnIndex, 'Header');
                        headerMatrix.current.current = [rowIndex, focusColumnIndex];
                    });
                } else if (activeMatrix.current === 'Aggregate') {
                    const colIndex: number = gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex ===
                        visibleColumns.length - 1 ? aggregateMatrix.current.columns :
                        (!isNaN(gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex) ?
                            gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex :
                            aggregateMatrix.current.current[1]);
                    const rowIndex: number = isNaN(gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex) ?
                        focusedCell.current.rowIndex : gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex;
                    navigateToCell(rowIndex, colIndex, 'Aggregate');
                    aggregateMatrix.current.current = [rowIndex, colIndex];
                } else if (activeMatrix.current === 'Content') {
                    const rowIndex: number = gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex ===
                        (gridRef.current.groupSettings.enabled && gridRef.current.groupSettings.columns?.length ? totalRecordsCount :
                            (gridRef.current?.virtualizationSettings?.scrollMode === ScrollMode.Virtual ||
                            gridRef.current?.virtualizationSettings?.scrollMode === ScrollMode.Infinite ?
                                gridRef.current?.pageSettings?.totalRecordsCount : virtualChangeDetectedPageSize)) - 1 ?
                        contentMatrix.current.rows : (isNaN(gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex) ?
                            focusedCell.current.rowIndex : gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex);
                    const colIndex: number = gridRef.current.scrollModule?.virtualColumnInfo?.scrollFocusCurrentAriaColIndex ===
                        visibleColumns?.length - 1 ? ((gridRef.current?.isSpannedColumns || gridRef.current.isMasterDetail) ?
                            contentMatrix.current?.matrix?.[rowIndex as number]?.length - 1 : contentMatrix.current?.columns) :
                        (!isNaN(gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex) ?
                            gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex :
                            contentMatrix.current.current[1]);
                    if ((lastEvent.current?.type === 'click' || (lastEvent.current as KeyboardEvent)?.key === 'Enter') &&
                        (lastEvent.current?.target as HTMLElement)?.closest('.sf-grid-command-items')) {
                        requestAnimationFrame(() => {
                            (gridRef.current?.addInlineRowFormRef.current ??
                                gridRef.current?.editInlineRowFormRef.current)?.focusFirstField();
                        });
                    } else {
                        navigateToCell(rowIndex, colIndex, 'Content');
                    }
                    contentMatrix.current.current = [rowIndex, colIndex];
                }
                gridRef.current.scrollModule.virtualRowInfo.scrollFocusCurrentAriaRowIndex = NaN;
                gridRef.current.scrollModule.virtualColumnInfo.scrollFocusCurrentAriaColIndex = NaN;
            }
            else if (!gridRef.current?.element?.contains(document.activeElement) && (!focusedCell.current.outline ||
                !gridRef.current?.element?.contains(focusedCell.current.element ?? focusedCell.current.elementToFocus)) &&
                (!virtualSettings.enableColumn || columns?.[0]?.uid === gridRef.current?.getVisibleColumns?.()?.[0]?.uid)) {
                setFirstFocusableTabIndex();
                if (focusedCell.current.isHeader && focusedCell.current.rowIndex !== -1
                    && focusedCell.current.colIndex !== -1) {
                    headerMatrix.current.current = [focusedCell.current.rowIndex, focusedCell.current.colIndex];
                }
            }
        }
    }, [headerRowCount, contentRowCount, aggregateRowCount, columns?.length, columns, commandColumnModule?.commandAddRef.current.length,
        updateLastFirstIndexes, gridRef.current?.scrollModule?.virtualRowInfo?.startIndex,
        gridRef.current?.scrollModule?.virtualColumnInfo?.startIndex, totalRecordsCount, expansionState]);
    useEffect(() => {
        if (isGridFocused && focusedCell.current.rowIndex === -1 && focusedCell.current.colIndex === -1 &&
                activeMatrix.current === 'Content') {
            setLastContentCellTabIndex();
        }
    }, [isGridFocused]);
    useEffect(() => {
        return () => {
            lastEvent.current = null;
        };
    }, []);
    /**
     * Set the first focusable element's tabIndex to 0
     * This is used to allow users to tab into the grid
     *
     * @returns {void}
     */
    const setFirstFocusableTabIndex: () => void = useCallback(() => {
        if (!gridRef.current || !gridRef.current.element) { return; }

        // Set grid element tabIndex to -1
        gridRef.current.element.tabIndex = -1;

        // Clear any existing tabIndex=0 and focus classes
        const currentFocusableCell: HTMLElement | null = gridRef.current.element.querySelector('th[tabindex="0"]');
        if (currentFocusableCell) {
            (currentFocusableCell as HTMLElement).tabIndex = -1;
            currentFocusableCell.classList.remove(CSS_FOCUSED, CSS_FOCUS);
        }

        // For basic grid, set first visible header cell tabIndex to 0
        if (columns?.length > 0 && gridRef.current.allowKeyboard) {
            const headerTable: HTMLTableElement = gridRef.current.getHeaderTable();
            if (headerTable && headerTable.rows.length > 0) {
                // Set active matrix to header
                setActiveMatrix('Header');

                // Get the active matrix (which should now be the header matrix)
                const matrix: IFocusMatrix = getActiveMatrix();
                const firstFocusableActiveCellIndex: number[] = firstFocusableHeaderCellIndex;
                // Use the first focusable cell index from the matrix
                if (firstFocusableActiveCellIndex &&
                    firstFocusableActiveCellIndex.length === 2 &&
                    firstFocusableActiveCellIndex[0] >= 0 &&
                    firstFocusableActiveCellIndex[1] >= 0 &&
                    firstFocusableActiveCellIndex[0] < headerTable.rows.length &&
                    headerTable.rows[firstFocusableActiveCellIndex[0]] &&
                    firstFocusableActiveCellIndex[1] < headerTable.rows[firstFocusableActiveCellIndex[0]].cells.length) {

                    const firstHeaderCell: HTMLElement =
                        headerTable.rows[firstFocusableActiveCellIndex[0]].cells[firstFocusableActiveCellIndex[1]];

                    if (firstHeaderCell && !firstHeaderCell.classList.contains('sf-display-none')) {
                        // Set tabIndex to 0 for first cell
                        firstHeaderCell.tabIndex = 0;

                        // Update the matrix current position
                        matrix.select(firstFocusableActiveCellIndex[0], firstFocusableActiveCellIndex[1]);
                        matrix.current = [...firstFocusableActiveCellIndex]; // Create a new array to ensure React detects the change
                        return;
                    }
                }

                // Fallback to first visible header cell if the calculated one is hidden or invalid
                const firstVisibleHeaderCell: HTMLElement = headerTable.querySelector('.sf-grid-header-row .sf-cell:not(.sf-display-none)') as HTMLElement;
                if (firstVisibleHeaderCell) {
                    firstVisibleHeaderCell.tabIndex = 0;

                    // Find the row and cell index of this element
                    const row: HTMLTableRowElement | null = firstVisibleHeaderCell.closest('tr');
                    const rowIndex: number = Array.from(headerTable.rows).indexOf(row as HTMLTableRowElement);
                    const cellIndex: number = Array.from(row.cells).indexOf(firstVisibleHeaderCell as HTMLTableCellElement);

                    // Update the matrix current position
                    matrix.select(rowIndex, cellIndex);
                    matrix.current = [rowIndex, cellIndex];
                }
            }
        }
    }, [gridRef, columns?.length, setActiveMatrix, getActiveMatrix,
        firstFocusableContentCellIndex,
        firstFocusableHeaderCellIndex
    ]);

    /**
     * Check if a key event is for navigation
     *
     * @param {KeyboardEvent} event - Keyboard event
     * @returns {boolean} Whether the key is for navigation
     */
    const isNavigationKey: (event: KeyboardEvent) => boolean = useCallback((event: KeyboardEvent): boolean => {
        return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'].includes(event.key);
    }, []);

    /**
     * Get navigation direction from key event
     *
     * @param {KeyboardEvent} event - Keyboard event
     * @returns {string|null} Navigation direction
     */
    const getNavigationDirection: (event: KeyboardEvent) => string = useCallback((event: KeyboardEvent): string => {
        if (event.code === 'Space') {
            return 'space';
        }
        switch (event.key) {
        case 'ArrowUp': return event.shiftKey ? 'shiftUp' : 'upArrow';
        case 'ArrowDown': return event.shiftKey ? 'shiftDown' : 'downArrow';
        case 'ArrowLeft': return 'leftArrow';
        case 'ArrowRight': return 'rightArrow';
        case 'Tab': return event.shiftKey ? 'shiftTab' : 'tab';
        case 'Home': return event.ctrlKey ? 'ctrlHome' : 'home';
        case 'End': return event.ctrlKey ? 'ctrlEnd' : 'end';
        case 'Escape': return 'escape';
        case 'a': return event.ctrlKey ? 'ctrlPlusA' : 'a';
        default: return null;
        }
    }, []);

    /**
     * Set the last content or aggregate cell's tabIndex to 0
     * This helps with backward tabbing from elements after the grid
     *
     * @returns {void}
     */
    const setLastContentCellTabIndex: () => void = useCallback(() => {
        // Clear any existing tabIndex=0 in content or aggregate cells
        const currentFocusableContentCell: HTMLElement | null = getAllContentRows(gridRef)?.filter((row: HTMLTableRowElement) => row.querySelector('[tabindex="0"]:not(.sf-grid-edit-form *)'))[0];
        if (currentFocusableContentCell && !gridRef.current.isEdit) {
            (currentFocusableContentCell as HTMLElement).tabIndex = -1;
            currentFocusableContentCell.classList.remove(CSS_FOCUSED, CSS_FOCUS);
        }

        const currentFocusableAggregateCell: HTMLElement | null = gridRef.current?.getFooterTable?.()?.querySelector('[tabindex="0"]');
        if (currentFocusableAggregateCell && !gridRef.current.isEdit) {
            (currentFocusableAggregateCell as HTMLElement).tabIndex = -1;
            currentFocusableAggregateCell.classList.remove(CSS_FOCUSED, CSS_FOCUS);
        }

        // Use aggregate if available, otherwise use content
        if (aggregateRowCount > 0 && columns?.length > 0 && gridRef.current.allowKeyboard) {
            const aggregateTable: HTMLTableElement | null = gridRef.current?.getFooterTable?.();
            if (aggregateTable && aggregateTable.rows.length > 0) {
                const lastFocusableActiveCellIndex: number[] = lastFocusableAggregateCellIndex;
                // Use the last focusable cell index from the matrix
                if (lastFocusableActiveCellIndex && lastFocusableActiveCellIndex.length === 2) {
                    const [rowIndex, colIndex] = lastFocusableActiveCellIndex;

                    // Ensure the indices are valid
                    if (rowIndex >= 0 && rowIndex < aggregateTable.rows.length &&
                        colIndex >= 0 && aggregateTable.rows[rowIndex as number] &&
                        colIndex < aggregateTable.rows[rowIndex as number].cells.length) {

                        const cell: HTMLTableCellElement = aggregateTable.rows[rowIndex as number].cells[colIndex as number];

                        if (cell && !cell.classList.contains('sf-display-none')) {
                            // Set tabIndex to 0 for last aggregate cell
                            cell.tabIndex = 0;

                            // Update the aggregate matrix to reflect this cell as the current one
                            aggregateMatrix.current.select(rowIndex, colIndex);
                            aggregateMatrix.current.current = [rowIndex, colIndex];

                            // Set active matrix to aggregate
                            setActiveMatrix('Aggregate');
                            return;
                        }
                    }
                }
            }
        }

        // Fallback to content if aggregate is not available
        const contentTable: HTMLTableRowElement[] | null = getAllContentRows(gridRef);
        if (contentTable && contentTable.length > 0 && gridRef.current.allowKeyboard) {
            const spanContentMatrix: number[][] = contentMatrix.current.matrix;
            const lastFocusableActiveCellIndex: number[] = (gridRef.current?.isSpannedColumns || gridRef.current.isMasterDetail) ?
                [spanContentMatrix?.length - 1, spanContentMatrix[lastFocusableContentCellIndex[0]].length - 1] :
                lastFocusableContentCellIndex;
            // Use the last focusable cell index from the matrix
            if (lastFocusableActiveCellIndex && lastFocusableActiveCellIndex.length === 2) {
                const [rowIndex, colIndex] = lastFocusableActiveCellIndex;

                // Ensure the indices are valid
                if (rowIndex >= 0 && rowIndex < contentTable.length &&
                    colIndex >= 0 && contentTable[rowIndex as number] &&
                    colIndex < contentTable[rowIndex as number].cells.length) {

                    const cell: HTMLTableCellElement = contentTable[rowIndex as number].cells[colIndex as number];

                    if (cell && !cell.classList.contains('sf-display-none')) {
                        // Set tabIndex to 0 for last content cell
                        cell.tabIndex = 0;

                        // Update the content matrix to reflect this cell as the current one
                        contentMatrix.current.select(rowIndex, colIndex);
                        contentMatrix.current.current = [rowIndex, colIndex];

                        // Set active matrix to content
                        setActiveMatrix('Content');
                        return;
                    }
                }
            }
        }
    }, [gridRef,
        lastFocusableContentCellIndex,
        lastFocusableHeaderCellIndex,
        lastFocusableAggregateCellIndex,
        contentMatrix, aggregateMatrix, setActiveMatrix, aggregateRowCount, columns?.length
    ]);

    /**
     * Set grid focus state
     *
     * @param {boolean} focused - Whether the grid is focused
     * @returns {void}
     */
    const setGridFocus: (focused: boolean) => void = useCallback((focused: boolean): void => {
        if (!gridRef.current?.allowKeyboard) { return; }
        // Check if grid is in edit mode before changing focus
        const isGridInEditMode: boolean = (gridRef.current?.isEdit && !commandColumnModule?.commandEdit.current) || false;

        // Update the grid focus state
        setIsGridFocused(focused);

        if (isGridInEditMode) {
            return;
        }
        // Enhanced focus management for Tab navigation exit behavior
        // Based on the information in your clipboard, this handles the case where focus moves out of grid
        // and then user presses Tab/Shift+Tab to return to the grid
        if (!focused) {
            // Only reset focus state if NOT in edit mode
            // Use requestAnimationFrame to ensure DOM is ready
            requestAnimationFrame(() => {
                // 1. Remove focus from current cell
                removeFocus();

                // 2.  Reset active matrix to header for proper Tab navigation return behavior
                setActiveMatrix('Header');

                // 3. Set tabIndex for proper Tab navigation when returning to the grid
                // This ensures that when focus returns to grid via Tab/Shift+Tab,
                // it goes to the appropriate cell (first visible for Tab, last visible for Shift+Tab)
                setFirstFocusableTabIndex();
                setLastContentCellTabIndex();

                // 4. Reset previous indexes to ensure clean state
                prevIndexes.current = {};

                // 5. Clear any focus indicators
                clearIndicator();
            });
        } else {
            // When grid gains focus, ensure proper tabIndex setup
            // This handles the case where user tabs back into the grid
            // Set up proper focus targets for Tab navigation return
            setFirstFocusableTabIndex();
            setLastContentCellTabIndex();
        }
    }, [removeFocus, setActiveMatrix, setFirstFocusableTabIndex, setLastContentCellTabIndex, clearIndicator, gridRef]);

    /**
     * Navigate to a specific cell
     *
     * @param {number} rowIndex - Row index
     * @param {number} colIndex - Column index
     * @param {(Matrix)} [matrixType] - Matrix type for the cell
     * @returns {void}
     */
    const navigateToCell: (rowIndex: number, colIndex: number, matrixType?: Matrix, virtualFocusDebounceTimer?: NodeJS.Timeout,
        preventColIndexUpdate?: boolean) => void =
        useCallback((rowIndex: number, colIndex: number, matrixType: Matrix = 'Content', virtualFocusDebounceTimer?: NodeJS.Timeout,
                     preventColIndexUpdate?: boolean) => {
            if (!gridRef.current?.allowKeyboard) { return; }
            // Set the active matrix
            setActiveMatrix(matrixType);

            // Get the active matrix
            const matrix: IFocusMatrix = getActiveMatrix();

            // Check if the cell is valid
            if (rowIndex >= 0 && colIndex >= 0) {
                // Before cell focus event
                const beforeArgs: CellFocusEvent = {
                    cancel: false,
                    byKey: false,
                    byClick: false,
                    rowIndex: rowIndex,
                    columnIndex: colIndex
                };

                callbacks?.beforeCellFocus?.(beforeArgs);
                if (beforeArgs.cancel) { return; }

                // Update the matrix selection
                if (!preventColIndexUpdate) {
                    colIndex = Math.min(colIndex, matrix?.matrix?.[rowIndex as number]?.length - 1);
                }
                matrix.select(rowIndex, colIndex);
                // Create a new array to ensure the reference changes
                matrix.current = [rowIndex, colIndex];

                // Get the table based on matrix type
                let table: HTMLTableElement | HTMLTableRowElement[] | undefined;
                switch (matrixType) {
                case 'Header':
                    table = gridRef.current?.getHeaderTable?.();
                    break;
                case 'Aggregate':
                    table = gridRef.current?.getFooterTable?.();
                    break;
                case 'Content':
                default:
                    table = getAllContentRows(gridRef);
                    break;
                }
                const rows: HTMLCollectionOf<HTMLTableRowElement> | NodeListOf<HTMLTableRowElement> | HTMLTableRowElement[] =
                    ((gridRef.current?.isEdit && gridRef.current?.editModule?.isShowAddNewRowActive) || (matrixType === 'Content' && commandColumnModule?.commandEdit?.current))
                        ? table instanceof HTMLTableElement ? table.querySelectorAll('tr.sf-grid-content-row:not(.sf-grid-add-row)')
                            : (table).filter((row: HTMLTableRowElement) => row.matches('tr.sf-grid-content-row:not(.sf-grid-add-row)'))
                        : table instanceof HTMLTableElement ? table.rows : table;
                if (rows && rows.length > rowIndex) {
                    const rowForm: HTMLTableRowElement = rows[rowIndex as number].querySelector('form table tr');
                    const row: HTMLTableRowElement = rowForm ?? rows[rowIndex as number];
                    const isNavFullWidthRow: boolean = row?.classList.contains('sf-full-width-row') === true;
                    if (row && (isNavFullWidthRow ? row.cells.length > 0 : row.cells.length > colIndex)) {
                        // Get the cell element (a full-width row renders a single spanning cell)
                        const cellElement: HTMLElement = (isNavFullWidthRow ? row.cells[0] :
                            row.cells[colIndex as number]) as HTMLElement;

                        // Create focus info
                        const info: FocusedCellInfo = {
                            rowIndex: rowIndex,
                            virtualAriaRowIndex: parseUnit(row?.getAttribute('aria-rowindex')),
                            colIndex: colIndex,
                            virtualAriaColIndex: parseUnit(cellElement?.getAttribute('aria-colindex')),
                            isHeader: matrixType === 'Header',
                            isAggregate: matrixType === 'Aggregate',
                            element: cellElement,
                            elementToFocus: cellElement,
                            outline: !rowForm
                        };

                        const isInMaskVirtualLoadingCell: boolean | Element = info.element?.querySelector('.sf-cell .sf-skeleton');
                        if (!isInMaskVirtualLoadingCell) {
                            // Add focus to the cell
                            addFocus(info);
                        } else {
                            clearTimeout(virtualFocusDebounceTimer);
                            virtualFocusDebounceTimer = setTimeout(() => {
                                navigateToCell(info.rowIndex, info.colIndex);
                            }, 100);
                        }
                    }
                }
            }
        }, [setActiveMatrix, getActiveMatrix, gridRef, addFocus, callbacks]);

    /**
     * Navigate to first cell, specifically useful for no parent sibling available case.
     *
     * @returns {void}
     */
    const navigateToFirstCell: () => void = useCallback(() => {
        const startInHeader: boolean = headerRowCount > 0;
        setActiveMatrix(startInHeader ? 'Header' : 'Content');
        const matrix: IFocusMatrix = getActiveMatrix();
        // Find first valid cell using findCellIndex
        const firstCell: number[] = (matrix?.matrix?.[0]?.[0] === 1) ? [0, 0] : matrix?.findCellIndex?.([0, 0], true);

        matrix.select(firstCell[0], firstCell[1]);
        matrix.current = [...firstCell];
        debounceFirstVirtualRowCellFocusHelper(firstCell);
        // Use requestAnimationFrame to ensure the DOM is ready
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                focus();
            });
        });
    }, [headerRowCount, setActiveMatrix, getActiveMatrix, focus]);

    /**
     * Navigate to last cell (prioritizing aggregate if available, otherwise content)
     *
     * @returns {void}
     */
    const navigateToLastCell: () => void = useCallback(() => {
        // Use aggregate if available, otherwise use content
        if (aggregateRowCount > 0) {
            setActiveMatrix('Aggregate');
            const matrix: IFocusMatrix = getActiveMatrix();
            const [rowIndex, colIndex] = lastFocusableAggregateCellIndex;

            // Update the matrix selection
            matrix.select(rowIndex, colIndex);
            matrix.current = [rowIndex, colIndex];
        } else {
            // Fallback to content area for last cell
            setActiveMatrix('Content');
            const matrix: IFocusMatrix = getActiveMatrix();
            const [rowIndex, colIndex] = lastFocusableContentCellIndex;

            // Update the matrix selection
            matrix.select(rowIndex, colIndex);
            matrix.current = [rowIndex, colIndex];
        }
        debounceLastVirtualRowCellFocusHelper();

        // Set the tabIndex for the last cell
        setLastContentCellTabIndex();

        // Focus the cell
        focus();
        return;
    }, [contentRowCount, aggregateRowCount, setActiveMatrix, getActiveMatrix, focus,
        lastFocusableContentCellIndex,
        lastFocusableHeaderCellIndex,
        lastFocusableAggregateCellIndex,
        setLastContentCellTabIndex
    ]);

    /**
     * Navigate to next cell based on direction
     *
     * @param {'up'|'down'|'left'|'right'|'nextCell'|'prevCell'} direction - Navigation direction
     * @returns {void}
     */
    const navigateToNextCell: (direction: 'up' | 'down' | 'left' | 'right' | 'nextCell' | 'prevCell') => void =
        useCallback((direction: 'up' | 'down' | 'left' | 'right' | 'nextCell' | 'prevCell') => {
            const matrix: IFocusMatrix = getActiveMatrix();
            let action: string;
            switch (direction) {
            case 'up': action = 'upArrow'; break;
            case 'down': action = 'downArrow'; break;
            case 'left': action = 'leftArrow'; break;
            case 'right': action = 'rightArrow'; break;
            case 'nextCell': action = 'tab'; break;
            case 'prevCell': action = 'shiftTab'; break;
            }

            const navigators: [number, number] = keyActions.current[action as string];
            const current: number[] = getCurrentFromAction(action, navigators, true);

            if (current) {
                matrix.select(current[0], current[1]);
                // Create a new array to ensure the reference changes
                matrix.current = [...current];
                focus();
            }
        }, [getActiveMatrix, getCurrentFromAction, focus, activeMatrix.current]);

    /**
     * Focus the content area of the grid
     * Used by Alt+W shortcut
     *
     * @returns {void}
     */
    const focusContent: () => void = useCallback(() => {
        // Set active matrix to content
        setActiveMatrix('Content');

        // Reset focus to first cell in content
        const matrix: IFocusMatrix = getActiveMatrix();
        const firstCell: number[] = matrix.matrix?.[0]?.[0] === 1 ? [0, 0] : matrix.findCellIndex([0, 0], true);
        matrix.select(firstCell[0], firstCell[1]);
        matrix.current = [...firstCell];
        debounceFirstVirtualRowCellFocusHelper(firstCell); // prevent default non virtual content focus and help to apply focus on useEffect after render.
        setIsGridFocused(true);
        focus();
    }, [setActiveMatrix, getActiveMatrix, focus, debounceFirstVirtualRowCellFocusHelper]);

    return {
        // State
        getFocusedCell: () => focusedCell.current,
        getLastFocusedCell: () => lastFocusedCell.current,
        focusedCell,
        isGridFocused,
        focusByClick,
        setGridFocus,

        // IFocusMatrix access
        getContentMatrix: () => contentMatrix.current,
        getHeaderMatrix: () => headerMatrix.current,
        getAggregateMatrix,
        getActiveMatrix,
        setActiveMatrix,

        // Focus methods
        focus,
        removeFocus,
        removeFocusTabIndex,
        addFocus,
        getFocusInfo,
        setFirstFocusableTabIndex,
        focusContent,
        addOutline,
        clearIndicator,

        // Event handlers
        handleKeyDown,
        handleGridClick,

        // Navigation methods
        navigateToCell,
        navigateToNextCell,
        navigateToFirstCell,
        navigateToLastCell,
        debounceFirstVirtualRowCellFocusHelper,
        debounceLastVirtualRowCellFocusHelper,

        // Utility methods
        isNavigationKey,
        getNavigationDirection,
        isNextCommandItem,
        getCommandItems,
        editToRow,

        // Previous state tracking
        getPrevIndexes: () => prevIndexes.current,

        // Boundary indices
        firstFocusableContentCellIndex,
        firstFocusableHeaderCellIndex,
        lastFocusableContentCellIndex,
        lastFocusableHeaderCellIndex,
        firstFocusableAggregateCellIndex,
        lastFocusableAggregateCellIndex
    };
};

export default useFocusStrategy;
