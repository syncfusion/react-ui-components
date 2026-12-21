import {
    forwardRef,
    ForwardRefExoticComponent,
    RefAttributes,
    useImperativeHandle,
    useRef,
    useMemo,
    useCallback,
    useEffect,
    memo,
    RefObject,
    JSX,
    ReactElement
} from 'react';
import { FooterRowsRef, IFooterRowsBase, RowRef } from '../types/interfaces';
import { IRow, ICell, IValueFormatter, Group, SummaryData, ColumnsChildren, UseAggregateSelectionResult } from '../types/interfaces';
import { AggregateType, RenderType } from '../types/enum';
import { ColumnProps } from '../types/column.interfaces';
import { AggregateRowProps, AggregateColumnProps } from '../types/aggregate.interfaces';
import type { CustomSummaryType } from '../types/aggregate.interfaces';
import { useGridMutableProvider, useGridComputedProvider } from '../contexts/GridProviders';
import { RowBase } from '../components/Row';
import { getObject, getUid } from '../utils/utils';
import { DateFormatOptions, NumberFormatOptions } from '@syncfusion/react-base/src/internationalization';
import { extend, isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { DataUtil } from '@syncfusion/react-data';

// CSS class constants following enterprise naming convention
const CSS_SUMMARY_ROW: string = 'sf-grid-summary-row';
const CSS_ROW_HEIGHT: string = 'sf-grid-row-height';
const SUMMARY_ROW_ID_PREFIX: string = 'grid-summary-row';
const GRID_ROW_UID: string = 'grid-row';

/**
 * FooterRowsBase component renders the footer rows within the table footer section
 *
 * @component
 * @private
 * @param {Partial<IFooterRowsBase>} props - Component properties
 * @param {RefObject<FooterRowsRef>} ref - Forwarded ref to expose internal elements and methods
 * @returns {JSX.Element} The rendered tfoot element with footer rows
 */
const FooterRowsBase: (props: Partial<IFooterRowsBase> & RefAttributes<FooterRowsRef>) => ReactElement =
    memo(forwardRef<FooterRowsRef, Partial<IFooterRowsBase>>(
        <T extends object = {}>(props: Partial<IFooterRowsBase>, ref: RefObject<FooterRowsRef>) => {
            const { tableScrollerPadding, ...rest } = props;

            const { columnsDirective, responseData, aggregateSelection, changeHighlightModule, isInitialLoad } =
            useGridMutableProvider<T>();
            const { aggregates, rowHeight, serviceLocator, getColumns, getVisibleColumns } = useGridComputedProvider<T>();
            const getSelectedAggregate: UseAggregateSelectionResult['getAggregate'] | undefined = aggregateSelection?.getAggregate;

            // Refs for DOM elements and child components
            const footerSectionRef: RefObject<HTMLTableSectionElement> = useRef<HTMLTableSectionElement>(null);
            const rowsObjectRef: RefObject<IRow<ColumnProps<T>>[]> = useRef<IRow<ColumnProps<T>>[]>([]);
            const previousSummaryData: RefObject<T[] | null> = useRef<T[] | null>(null);
            const visibleColumnFields: (string | undefined)[] = getVisibleColumns().map((column: ColumnProps<T>) => column.field);
            const visibleColumnSignature: string = JSON.stringify(visibleColumnFields);
            const visibleColumnFieldsRef: RefObject<Set<string | undefined>> =
                useRef<Set<string | undefined>>(new Set<string | undefined>(visibleColumnFields));
            visibleColumnFieldsRef.current = new Set<string | undefined>(visibleColumnFields);

            /**
             * Returns the collection of footer row elements
             *
             * @returns {HTMLCollectionOf<HTMLTableRowElement> | undefined} Collection of footer row elements
             */
            const getFooterRows: () => HTMLCollectionOf<HTMLTableRowElement> | undefined = useCallback(() => {
                return footerSectionRef.current?.children as HTMLCollectionOf<HTMLTableRowElement>;
            }, [footerSectionRef.current?.children]);

            /**
             * Returns the row options objects with DOM element references
             *
             * @returns {IRow<ColumnProps>[]} Array of row options objects with element references
             */
            const getFooterRowsObject: () => IRow<ColumnProps<T>>[] = useCallback(() => rowsObjectRef.current, [rowsObjectRef.current]);

            /**
             * Expose internal elements and methods through the forwarded ref
             */
            useImperativeHandle(ref, () => ({
                footerSectionRef: footerSectionRef.current,
                getFooterRows,
                getFooterRowsObject
            }), [getFooterRows, getFooterRowsObject]);

            /**
             * Callback to store row element references directly in the row object
             *
             * @param {number} index - Row index
             * @param {HTMLTableRowElement} element - Row DOM element
             */
            const storeRowRef: (index: number, element: HTMLTableRowElement, cellRef: ICell<ColumnProps<T>>[]) => void =
                useCallback((index: number, element: HTMLTableRowElement, cellRef: ICell<ColumnProps<T>>[]) => {
                    rowsObjectRef.current[index as number].element = element;
                    rowsObjectRef.current[index as number].cells = cellRef;
                }, []);

            const isColumnsVisible: (columns: AggregateColumnProps[]) => boolean = useCallback(
                (columns: AggregateColumnProps[]): boolean => {
                    for (let i: number = 0; i < columns.length; i++) {
                        if (visibleColumnFieldsRef.current.has(columns[parseInt(i.toString(), 10)].columnName)) {
                            return true;
                        }
                    }
                    return false;
                },
                [visibleColumnSignature]
            );

            const getData: () => AggregateRowProps[] = useCallback(
                (): AggregateRowProps[] => {
                    const rows: AggregateRowProps[] = [];
                    const row: AggregateRowProps[] = aggregates?.slice();
                    for (let i: number = 0; i < row.length; i++) {
                        const columns: AggregateColumnProps<T>[] = row[parseInt(i.toString(), 10)].columns;
                        if (columns && columns.length && isColumnsVisible(columns)) {
                            rows.push({ columns: columns });
                        }
                    }
                    return rows;
                },
                [aggregates, isColumnsVisible]
            );

            const getFormatter: (column: AggregateColumnProps<T>) => Function = useCallback(
                (column: AggregateColumnProps<T>): Function => {
                    const valueFormatter: IValueFormatter = serviceLocator?.getService<IValueFormatter>('valueFormatter');
                    if (typeof (column.format) === 'object') {
                        return valueFormatter.getFormatFunction(extend({}, column.format as DateFormatOptions));
                    } else if (typeof (column.format) === 'string') {
                        return valueFormatter.getFormatFunction({ format: column.format } as NumberFormatOptions);
                    }
                    return (a: Object) => a;
                },
                [serviceLocator]
            );

            const calculateAggregate: (type: AggregateType | string, data: Object, column?: AggregateColumnProps<T>) => Object =
                useCallback(
                    (type: AggregateType | string, data: Object, column?: AggregateColumnProps<T>): Object => {
                        if (type === 'Custom') {
                            const temp: CustomSummaryType<T> = column?.customAggregate as CustomSummaryType<T>;
                            if (typeof temp === 'string') {
                                return temp;
                            }
                            return temp ? temp(data, column) : '';
                        }
                        return 'result' in data ? DataUtil.aggregates[type.toLowerCase()](data.result, column?.field) : null;
                    },
                    []
                );

            const setTemplate: (column: AggregateColumnProps<T>, data: SummaryData, single: T, rowIndex: number) => T =
                useCallback(
                    (column: AggregateColumnProps<T>, data: SummaryData, single: T, rowIndex: number): T => {
                        let types: AggregateType[] = column.type as AggregateType[];
                        const formatFn: Function = getFormatter(column);
                        const group: Group = data;
                        const userSelectedAggregate: AggregateType = getSelectedAggregate?.(rowIndex, column.field);
                        if (userSelectedAggregate) {
                            types = [userSelectedAggregate];
                        } else if (!(types instanceof Array)) {
                            types = [column.type as AggregateType];
                        }
                        for (let i: number = 0; i < types.length; i++) {
                            const key: string = column.field + ' - ' + types[parseInt(i.toString(), 10)].toLowerCase();
                            const disp: string = column.columnName;
                            const val: Object = types[parseInt(i.toString(), 10)] !== 'Custom' && group.aggregates
                                && key in group.aggregates ? group.aggregates[`${key}`] :
                                calculateAggregate(types[parseInt(i.toString(), 10)], group, column);
                            single[`${disp}`] = single[`${disp}`] || {};
                            single[`${disp}`][`${key}`] = val;
                            single[`${disp}`][types[parseInt(i.toString(), 10)]] = !isNullOrUndefined(val) ? formatFn(val) : '';
                        }
                        return single;
                    },
                    [getFormatter, getSelectedAggregate, calculateAggregate]
                );

            const buildSummaryData: (args: SummaryData) => T[] = useCallback(
                (args: SummaryData): T[] => {
                    const dummy: T[] = [];
                    const summaryRows: AggregateRowProps[] = getData();
                    for (let i: number = 0; i < summaryRows.length; i++) {
                        let single: T = {} as T;
                        const column: AggregateColumnProps<T>[] = summaryRows[parseInt(i.toString(), 10)].columns;
                        for (let j: number = 0; j < column.length; j++) {
                            single = setTemplate(column[parseInt(j.toString(), 10)], args, single, i);
                        }
                        dummy.push(single);
                    }
                    return dummy;
                },
                [getData, setTemplate]
            );
            const summaries: AggregateRowProps[] = useMemo(() => getData(), [getData]);
            const summaryData: T[] = useMemo(() => buildSummaryData(responseData), [buildSummaryData, responseData]);

            useEffect(() => {
                const columnsByField: Map<string, ColumnProps<T>> = new Map();
                getColumns().forEach((column: ColumnProps<T>) => {
                    if (column.field) {
                        columnsByField.set(column.field, column);
                    }
                });
                summaries.forEach((summary: AggregateRowProps, rowIndex: number) => {
                    // eslint-disable-next-line security/detect-object-injection
                    const rowElement: HTMLTableRowElement | undefined = footerSectionRef.current?.rows[rowIndex];
                    if (!rowElement) {
                        return;
                    }
                    summary.columns?.forEach((aggregateColumn: AggregateColumnProps<T>) => {
                        const sourceField: string | undefined = aggregateColumn.field;
                        const displayField: string | undefined = aggregateColumn.columnName ?? sourceField;
                        const sourceColumn: ColumnProps<T> | undefined = sourceField ? columnsByField.get(sourceField) : undefined;
                        const displayColumn: ColumnProps<T> | undefined = displayField ? columnsByField.get(displayField) : undefined;
                        if (!sourceField || !sourceColumn?.enableCellChangeHighlight || !displayColumn?.uid) {
                            return;
                        }
                        const targetCell: HTMLElement | undefined = Array.from(
                            rowElement.querySelectorAll<HTMLElement>('.sf-cell[data-mappinguid]')
                        ).find((cell: HTMLElement) => cell.getAttribute('data-mappinguid') === displayColumn.uid);
                        if (targetCell) {
                            changeHighlightModule?.applyPendingHighlightToCell(rowIndex, sourceField, targetCell);
                        }
                    });
                });
            });

            useEffect((): (() => void) | void => {
                const previousData: T[] | null = previousSummaryData.current;
                previousSummaryData.current = summaryData;
                const changedAggregateCells: {
                    rowIndex: number;
                    field: string;
                    previousValue: unknown;
                    currentValue: unknown;
                    rowData: T;
                    columnUid: string;
                }[] = [];
                const columnsByField: Map<string, ColumnProps<T>> = new Map();
                getColumns().forEach((column: ColumnProps<T>) => {
                    if (column.field) {
                        columnsByField.set(column.field, column);
                    }
                });
                summaries.forEach((summary: AggregateRowProps, rowIndex: number) => {
                    summary.columns?.forEach((aggregateColumn: AggregateColumnProps<T>) => {
                        const sourceField: string | undefined = aggregateColumn.field;
                        const displayField: string | undefined = aggregateColumn.columnName ?? sourceField;
                        const sourceColumn: ColumnProps<T> | undefined = sourceField ? columnsByField.get(sourceField) : undefined;
                        const displayColumn: ColumnProps<T> | undefined = displayField ? columnsByField.get(displayField) : undefined;
                        if (!sourceField || !displayField || !sourceColumn?.enableCellChangeHighlight || !displayColumn?.uid) {
                            return;
                        }
                        if (!previousData || isInitialLoad) {
                            return;
                        }
                        // eslint-disable-next-line security/detect-object-injection
                        const previousCellData: Object | undefined = getObject(displayField, previousData[rowIndex]) as Object;
                        // eslint-disable-next-line security/detect-object-injection
                        const currentCellData: Object | undefined = getObject(displayField, summaryData[rowIndex]) as Object;
                        if (!previousCellData || !currentCellData) {
                            return;
                        }
                        const types: string[] = Array.isArray(aggregateColumn.type)
                            ? aggregateColumn.type
                            : [aggregateColumn.type as string];
                        const changedType: string | undefined = types.find((type: string) =>
                            getObject(type, previousCellData) !== getObject(type, currentCellData));
                        if (changedType) {
                            changedAggregateCells.push({
                                rowIndex,
                                field: sourceField,
                                previousValue: getObject(changedType, previousCellData),
                                currentValue: getObject(changedType, currentCellData),
                                // eslint-disable-next-line security/detect-object-injection
                                rowData: summaryData[rowIndex],
                                columnUid: displayColumn.uid
                            });
                        }
                    });
                });

                if (!changedAggregateCells.length) {
                    return;
                }
                const footerRows: HTMLCollectionOf<HTMLTableRowElement> | undefined = footerSectionRef.current?.rows;
                changedAggregateCells.forEach((changedCell: typeof changedAggregateCells[number]) => {
                    const rowElement: HTMLTableRowElement | undefined = footerRows?.[changedCell.rowIndex];
                    if (!rowElement) {
                        return;
                    }
                    const targetCell: HTMLElement | undefined = Array.from(
                        rowElement.querySelectorAll<HTMLElement>('.sf-cell[data-mappinguid]')
                    ).find((cell: HTMLElement) => cell.getAttribute('data-mappinguid') === changedCell.columnUid);
                    if (targetCell) {
                        changeHighlightModule?.highlightAggregateCell(
                            changedCell.rowIndex,
                            changedCell.field,
                            changedCell.previousValue,
                            changedCell.currentValue,
                            changedCell.rowData,
                            targetCell
                        );
                    }
                });
            }, [summaryData, summaries, getColumns, changeHighlightModule, isInitialLoad]);

            /**
             * Creates a memoized ref callback for storing row references
             */
            const createRowRefCallback: (rowIndex: number) => ((element: RowRef<T>) => void) = useCallback(
                (rowIndex: number) => (element: RowRef<T>) => {
                    if (element?.rowRef?.current) {
                        storeRowRef(rowIndex, element.rowRef.current, element.getCells());
                    }
                },
                [storeRowRef]
            );

            /**
             * Memoized footer row content to prevent unnecessary re-renders
             */
            const footerRowContent: JSX.Element[] | null = useMemo(() => {
                const rows: JSX.Element[] = [];
                const rowOptions: IRow<ColumnProps<T>>[] = [];
                // Generate footer rows based on aggregates
                for (let rowIndex: number = 0; rowIndex < summaries.length; rowIndex++) {
                    const options: IRow<ColumnProps<T>> = {};
                    options.uid = getUid(GRID_ROW_UID);
                    options.data = summaryData[parseInt(rowIndex.toString(), 10)] as T;
                    // eslint-disable-next-line security/detect-object-injection
                    options.previousSummaryData = isInitialLoad ? undefined : previousSummaryData.current?.[rowIndex];
                    options.rowIndex = rowIndex;
                    options.isAggregateRow = true;

                    const rowId: string = `${SUMMARY_ROW_ID_PREFIX}-${rowIndex}-${Math.random().toString(36).substr(2, 5)}`;
                    // Store the options object for getRowsObject
                    rowOptions.push({ ...options });
                    rows.push(
                        <RowBase<T>
                            ref={createRowRefCallback(rowIndex)}
                            role='row'
                            row={options}
                            key={rowId}
                            rowType={RenderType.Summary}
                            className={`${CSS_SUMMARY_ROW + (rowHeight ? (' ' + CSS_ROW_HEIGHT) : '')}`.trim()}
                            data-uid={options.uid}
                            style={{ height: `${rowHeight}px` }}
                            tableScrollerPadding={tableScrollerPadding}
                            aggregateRow={summaries[parseInt(rowIndex.toString(), 10)]}
                        >
                            {(columnsDirective.props as ColumnsChildren).children}
                        </RowBase>
                    );
                }

                // Store the row options in the ref for access via getRowsObject
                rowsObjectRef.current = rowOptions;
                return rows;
            }, [columnsDirective, rowHeight, summaries, summaryData, previousSummaryData, isInitialLoad,
                tableScrollerPadding, createRowRefCallback]);

            return (
                <tfoot
                    {...rest}
                    ref={footerSectionRef}
                >
                    {footerRowContent}
                </tfoot>
            );
        }
    )) as (props: Partial<IFooterRowsBase> & RefAttributes<FooterRowsRef>) => ReactElement;

/**
 * Set display name for debugging purposes
 */
(FooterRowsBase as ForwardRefExoticComponent<Partial<IFooterRowsBase> & RefAttributes<FooterRowsRef>>).displayName = 'FooterRowsBase';

/**
 * Export the FooterRowsBase component for use in other components
 *
 * @private
 */
export { FooterRowsBase };
