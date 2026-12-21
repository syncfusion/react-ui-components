/**
 * Records and column definitions used by the lightweight Stock Chart Data Table.
 */
import type {
    StockChartDataTableColumn, StockChartDataTableTextAlign, StockChartDataTableValueType, StockChartSortDirection
} from '../base/enum';
import type { FinancialRow, NumericRange } from '../base/internal-interfaces';
import { valueAt, visibleIndexes } from '../utils/helper';

/**
 * A Data Table record.
 *
 * @private
 */
export interface DataTableRecord {
    /** Index of the bar in the primary series. */
    index: number;
    date: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    /** Close minus the previous close, or minus the open for the first bar. */
    change: number;
    /** Change relative to the previous close, expressed as a percentage. */
    changePercent: number;
}

/**
 * Column definition independent of any external Grid component.
 *
 * @private
 */
export interface DataTableColumnDefinition {
    column: StockChartDataTableColumn;
    field: keyof DataTableRecord;
    headerText: string;
    type: StockChartDataTableValueType;
    textAlign: StockChartDataTableTextAlign;
    width: number;
}

/** Definitions of every supported Data Table column. */
const DEFINITIONS: ReadonlyArray<DataTableColumnDefinition> = [
    { column: 'Date', field: 'date', headerText: 'Date', type: 'datetime', textAlign: 'Left', width: 170 },
    { column: 'Open', field: 'open', headerText: 'Open', type: 'number', textAlign: 'Right', width: 110 },
    { column: 'High', field: 'high', headerText: 'High', type: 'number', textAlign: 'Right', width: 110 },
    { column: 'Low', field: 'low', headerText: 'Low', type: 'number', textAlign: 'Right', width: 110 },
    { column: 'Close', field: 'close', headerText: 'Close', type: 'number', textAlign: 'Right', width: 110 },
    { column: 'Volume', field: 'volume', headerText: 'Volume', type: 'number', textAlign: 'Right', width: 130 },
    { column: 'Change', field: 'change', headerText: 'Change', type: 'number', textAlign: 'Right', width: 110 },
    {
        column: 'ChangePercent', field: 'changePercent', headerText: 'Change %',
        type: 'number', textAlign: 'Right', width: 110
    }
];

/**
 * Returns column definitions in the configured order.
 * Unknown and duplicate column names are ignored.
 *
 * @param {StockChartDataTableColumn[]} columns - Configured columns.
 * @returns {DataTableColumnDefinition[]} Column definitions.
 * @private
 */
export function columnDefinitions(columns: StockChartDataTableColumn[]): DataTableColumnDefinition[] {
    const seen: Set<StockChartDataTableColumn> = new Set<StockChartDataTableColumn>();
    const output: DataTableColumnDefinition[] = [];

    for (const name of columns) {
        const definition: DataTableColumnDefinition | undefined = DEFINITIONS.find(
            (item: DataTableColumnDefinition): boolean => item.column === name
        );
        if (definition && !seen.has(name)) {
            seen.add(name);
            output.push({ ...definition });
        }
    }

    return output.length ? output : DEFINITIONS.map(
        (definition: DataTableColumnDefinition): DataTableColumnDefinition => ({ ...definition })
    );
}

/**
 * Creates Data Table records for bars inside the visible range.
 *
 * @param {FinancialRow[]} rows - Primary series bars.
 * @param {NumericRange | null} range - Visible range.
 * @returns {DataTableRecord[]} Visible records in source data order.
 * @private
 */
export function dataTableRecords(rows: FinancialRow[], range: NumericRange | null): DataTableRecord[] {
    if (!range || rows.length === 0) {
        return [];
    }

    const [first, last]: [number, number] = visibleIndexes(rows, range);
    const output: DataTableRecord[] = [];

    for (let index: number = first; index <= last; index++) {
        const row: FinancialRow | undefined = valueAt(rows, index);
        if (!row || row.x < range.start || row.x > range.end) {
            continue;
        }

        const previousRow: FinancialRow | undefined = index > 0 ? valueAt(rows, index - 1) : undefined;
        const previousClose: number = previousRow ? previousRow.close : row.open;
        const change: number = row.close - previousClose;

        output.push({
            index,
            date: new Date(row.x),
            open: row.open,
            high: row.high,
            low: row.low,
            close: row.close,
            volume: row.volume,
            change,
            changePercent: previousClose !== 0 ? change / Math.abs(previousClose) * 100 : 0
        });
    }

    return output;
}

/**
 * Formats a record value for clipboard and CSV output.
 *
 * @param {DataTableRecord} record - Data Table record.
 * @param {DataTableColumnDefinition} definition - Column definition.
 * @param {function(number): string} formatDate - Date formatter.
 * @returns {string} Formatted cell text.
 * @private
 */
export function cellText(record: DataTableRecord, definition: DataTableColumnDefinition,
                         formatDate: (time: number) => string): string {
    switch (definition.field) {
    case 'date':
        return formatDate(record.date.getTime());
    case 'open':
        return record.open.toFixed(2);
    case 'high':
        return record.high.toFixed(2);
    case 'low':
        return record.low.toFixed(2);
    case 'close':
        return record.close.toFixed(2);
    case 'volume':
        return String(Math.round(record.volume));
    case 'change':
        return record.change.toFixed(2);
    case 'changePercent':
        return record.changePercent.toFixed(2);
    default:
        return String(record.index);
    }
}

/**
 * Builds tab-separated clipboard text or comma-separated CSV text.
 *
 * @param {DataTableRecord[]} records - Records in display order.
 * @param {DataTableColumnDefinition[]} columns - Visible columns.
 * @param {string} separator - Field separator.
 * @param {function(number): string} formatDate - Date formatter.
 * @returns {string} Delimited text including a header row.
 * @private
 */
export function delimitedText(records: DataTableRecord[], columns: DataTableColumnDefinition[], separator: string,
                              formatDate: (time: number) => string): string {
    const quote: (value: string) => string = (value: string): string =>
        separator === ',' && /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
    const header: string = columns.map(
        (column: DataTableColumnDefinition): string => quote(column.headerText)
    ).join(separator);
    const lines: string[] = records.map(
        (record: DataTableRecord): string => columns.map(
            (column: DataTableColumnDefinition): string => quote(cellText(record, column, formatDate))
        ).join(separator)
    );

    return [header, ...lines].join('\n');
}

/**
 * Sorts records by date without mutating the source collection.
 *
 * @param {DataTableRecord[]} records - Records.
 * @param {StockChartSortDirection} direction - Sort direction.
 * @returns {DataTableRecord[]} Sorted copy.
 * @private
 */
export function sortByDate(records: DataTableRecord[], direction: StockChartSortDirection): DataTableRecord[] {
    const sign: number = direction === 'Descending' ? -1 : 1;
    return [...records].sort(
        (first: DataTableRecord, second: DataTableRecord): number =>
            (first.date.getTime() - second.date.getTime()) * sign
    );
}
