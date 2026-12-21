/**
 * Lightweight internal data grid used by the Stock Chart Data Table.
 * This intentionally provides only native table rendering and single-row selection.
 */
import { useEffect, useRef, type JSX, type KeyboardEvent, type RefObject } from 'react';
import type { DataTableColumnDefinition, DataTableRecord } from './StockChartDataTableModel';

/**
 * Properties of the lightweight internal data grid.
 *
 * @private
 */
export interface InternalDataGridProps {
    id: string;
    records: DataTableRecord[];
    columns: DataTableColumnDefinition[];
    height: number | string;
    selectedIndex: number | null;
    allowSelection: boolean;
    syncSelection: boolean;
    enableRtl: boolean;
    formatDate: (time: number) => string;
    priceDecimals: number;
    onSelect: (index: number | null) => void;
}

/**
 * Formats a native table cell.
 *
 * @param {DataTableRecord} record - Cell row.
 * @param {DataTableColumnDefinition} column - Cell column.
 * @param {InternalDataGridProps} props - Grid properties.
 * @returns {string} Formatted cell text.
 */
function cellText(record: DataTableRecord, column: DataTableColumnDefinition, props: InternalDataGridProps): string {
    const value: unknown = record[column.field as keyof DataTableRecord];
    if (column.type === 'datetime') {
        return props.formatDate(Number(value));
    }
    if (column.field === 'volume') {
        return typeof value === 'number' ? value.toLocaleString() : String(value ?? '');
    }
    return typeof value === 'number' ? value.toFixed(props.priceDecimals) : String(value ?? '');
}

/**
 * Lightweight native table used inside the Stock Chart Data Table dialog.
 *
 * @param {InternalDataGridProps} props - Grid properties.
 * @returns {JSX.Element} The grid.
 * @private
 */
export function InternalDataGrid(props: InternalDataGridProps): JSX.Element {
    const selectedRow: RefObject<HTMLTableRowElement | null> = useRef<HTMLTableRowElement | null>(null);

    useEffect((): void => {
        if (props.syncSelection && props.selectedIndex !== null) {
            selectedRow.current?.scrollIntoView?.({ block: 'nearest' });
        }
    }, [props.records, props.selectedIndex, props.syncSelection]);

    const select: (record: DataTableRecord) => void = (record: DataTableRecord): void => {
        if (props.allowSelection && props.syncSelection) {
            props.onSelect(record.index);
        }
    };

    const keyDown: (event: KeyboardEvent<HTMLTableRowElement>, record: DataTableRecord) => void =
        (event: KeyboardEvent<HTMLTableRowElement>, record: DataTableRecord): void => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                select(record);
            }
        };

    if (props.records.length === 0) {
        return <div id={props.id} className="sf-stock-chart-datatable-empty" role="status">No data to display</div>;
    }

    return (
        <div className="sf-stock-chart-datatable-grid-wrap" style={{ maxHeight: props.height }} dir={props.enableRtl ? 'rtl' : undefined}>
            <table id={props.id} className="sf-stock-chart-datatable-grid" role="grid" aria-rowcount={props.records.length}>
                <thead>
                    <tr role="row">
                        {props.columns.map((column: DataTableColumnDefinition): JSX.Element => (
                            <th key={column.field} scope="col" role="columnheader"
                                className={column.textAlign === 'Right' ? 'sf-stock-chart-datatable-number' : undefined}
                                style={{ width: column.width }}>
                                {column.headerText}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {props.records.map((record: DataTableRecord): JSX.Element => {
                        const selected: boolean = props.selectedIndex === record.index;
                        return (
                            <tr key={record.index} ref={selected ? selectedRow : undefined} role="row"
                                tabIndex={props.allowSelection ? 0 : -1} aria-selected={props.allowSelection ? selected : undefined}
                                className={selected ? 'sf-stock-chart-datatable-row-selected' : undefined}
                                onClick={(): void => select(record)}
                                onKeyDown={(event: KeyboardEvent<HTMLTableRowElement>): void => keyDown(event, record)}>
                                {props.columns.map((column: DataTableColumnDefinition): JSX.Element => (
                                    <td key={column.field} role="gridcell"
                                        className={column.textAlign === 'Right' ? 'sf-stock-chart-datatable-number' : undefined}>
                                        {cellText(record, column, props)}
                                    </td>
                                ))}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
