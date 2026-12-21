/**
 * Data export of the Stock Chart: the price rows of the visible range as CSV or as an XLSX workbook. The workbook is
 * written by `@syncfusion/excel-export` (the package the Chart component uses for its XLSX export); the CSV writer is
 * RFC-4180 compliant and neutralizes cells that a spreadsheet could evaluate as formulas.
 *
 * @private
 */
import { Workbook } from '@syncfusion/excel-export';
import { DataManager, Query } from '@syncfusion/react-data';
import type { BlobSaveType, HAlignType, VAlignType } from '@syncfusion/excel-export';
import type { StockChartDataTableExportType } from '../base/enum';
import type { FinancialRow, NumericRange } from '../base/internal-interfaces';
import { valueAt, zonedParts } from './helper';
import { isHeadlessChrome, resolveFileName, triggerBrowserDownload } from './download';


/**
 * One price series to export.
 *
 * @private
 */
export interface DataExportSeries {
    name: string;
    rows: FinancialRow[];
}

/**
 * A table cell: text, number or a date (epoch ms, shown in the chart time zone).
 *
 * @private
 */
export type DataCell = string | number | { time: number };

/**
 * Rows of a table; the first row is the header.
 *
 * @private
 */
export interface DataTable {
    rows: DataCell[][];
}

const HEADER: string[] = ['Date', 'Open', 'High', 'Low', 'Close', 'Volume'];

/**
 * Selects the rows of one series that are inside a range, in chronological order. The selection is a `Query` run by a
 * `DataManager` of `@syncfusion/react-data` (the data layer the Chart component uses), so rows exactly on the range
 * boundaries are included and unsorted data is exported in date order.
 *
 * @param {FinancialRow[]} rows - Rows of the series.
 * @param {NumericRange | null} range - Visible range; every row when `null`.
 * @returns {FinancialRow[]} Selected rows.
 * @private
 */
export function selectRows(rows: FinancialRow[], range: NumericRange | null): FinancialRow[] {
    const query: Query = new Query();
    if (range) {
        query.where('x', 'greaterThanOrEqual', range.start).where('x', 'lessThanOrEqual', range.end);
    }
    return new DataManager(rows as object[]).executeLocal(query.sortBy('x')) as FinancialRow[];
}

/**
 * Builds the table of the visible rows. A `Series` column is added when more than one series is exported.
 *
 * @param {DataExportSeries[]} series - Price series.
 * @param {NumericRange | null} range - Visible range; the whole data when `null`.
 * @returns {DataTable} The table.
 * @private
 */
export function buildDataTable(series: DataExportSeries[], range: NumericRange | null): DataTable {
    const multiple: boolean = series.length > 1;
    const rows: DataCell[][] = [multiple ? ['Series', ...HEADER] : [...HEADER]];
    for (const item of series) {
        for (const row of selectRows(item.rows, range)) {
            const cells: DataCell[] = [{ time: row.x }, row.open, row.high, row.low, row.close, row.volume];
            rows.push(multiple ? [item.name, ...cells] : cells);
        }
    }
    return { rows };
}

/**
 * Pads a date or time component with leading zeroes.
 *
 * @param {number} value - Value to pad.
 * @param {number} length - Result length.
 * @returns {string} Padded value.
 * @private
 */
function pad(value: number, length: number = 2): string {
    return ('0000' + value).slice(-length);
}

/**
 * Formats an instant as `yyyy-MM-dd HH:mm:ss` in a time zone.
 *
 * @param {number} time - Epoch ms.
 * @param {string} timeZone - IANA zone or `'Local'`.
 * @returns {string} Text.
 * @private
 */
export function formatDateTime(time: number, timeZone: string): string {
    const p: ReturnType<typeof zonedParts> = zonedParts(time, timeZone);
    return p.year + '-' + pad(p.month) + '-' + pad(p.day) + ' ' + pad(p.hour) + ':' + pad(p.minute) + ':' + pad(p.second);
}

/**
 * Formats an instant as ISO 8601 with the UTC offset of the time zone (`yyyy-MM-ddTHH:mm:ss+hh:mm`), so the exported
 * wall-clock time is unambiguous when the file is opened on a machine in another zone.
 *
 * @param {number} time - Epoch ms.
 * @param {string} timeZone - IANA zone or `'Local'`.
 * @returns {string} Text.
 * @private
 */
export function formatIsoDateTime(time: number, timeZone: string): string {
    const p: ReturnType<typeof zonedParts> = zonedParts(time, timeZone);
    const wall: number = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const offset: number = Math.round((wall - Math.floor(time / 1000) * 1000) / 60000);
    const sign: string = offset < 0 ? '-' : '+';
    const abs: number = Math.abs(offset);
    return p.year + '-' + pad(p.month) + '-' + pad(p.day) + 'T' + pad(p.hour) + ':' + pad(p.minute) + ':' + pad(p.second) +
        (offset === 0 ? 'Z' : sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60));
}

/**
 * Excel serial date (days since 1899-12-30) of the wall-clock time of an instant in a time zone.
 *
 * @param {number} time - Epoch ms.
 * @param {string} timeZone - IANA zone or `'Local'`.
 * @returns {number} Serial.
 */
function excelSerial(time: number, timeZone: string): number {
    const p: ReturnType<typeof zonedParts> = zonedParts(time, timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 86400000 + 25569;
}

/**
 * A text that a spreadsheet could interpret as a formula is prefixed so it stays text.
 *
 * @param {string} text - Cell text.
 * @returns {string} Safe text.
 */
function safeText(text: string): string {
    return /^[=+\-@\t\r]/.test(text) ? '\'' + text : text;
}

/**
 * Serializes the table as CSV (UTF-8 with BOM, CRLF line breaks).
 *
 * @param {DataTable} table - Table.
 * @param {string} timeZone - Time zone of the date column.
 * @returns {Blob} The CSV file.
 * @private
 */
export function tableToCsv(table: DataTable, timeZone: string): Blob {
    const escape: (text: string) => string = (text: string): string =>
        (/[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text);
    const lines: string[] = table.rows.map((row: DataCell[]): string => row.map((cell: DataCell): string => {
        if (typeof cell === 'number') { return isFinite(cell) ? String(cell) : ''; }
        if (typeof cell === 'string') { return escape(safeText(cell)); }
        return formatIsoDateTime(cell.time, timeZone);
    }).join(','));
    return new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}

/* ---------------- XLSX ---------------- */

/** MIME type of an XLSX workbook. */
const XLSX_MIME: BlobSaveType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Number formats of the data columns. */
const DATE_FORMAT: string = 'yyyy-mm-dd hh:mm:ss';
const DATE_ONLY_FORMAT: string = 'yyyy-mm-dd';
const PRICE_FORMAT: string = '#,##0.00##';
const VOLUME_FORMAT: string = '#,##0';

/** Style of a workbook cell. */
interface WorkbookCellStyle {
    bold?: boolean;
    hAlign?: HAlignType;
    vAlign?: VAlignType;
    numberFormat?: string;
}

/** Cell of the workbook JSON payload. */
interface WorkbookCell {
    index: number;
    value: string | number;
    style?: WorkbookCellStyle;
}

interface WorkbookRow {
    index: number;
    cells: WorkbookCell[];
}

/** Result of `Workbook.saveAsBlob`. */
interface WorkbookBlobResult {
    blobData: Blob;
}

/**
 * Worksheet names may not contain `\ / ? * [ ] :` and are limited to 31 characters.
 *
 * @param {string} name - Requested name.
 * @returns {string} Valid worksheet name.
 * @private
 */
export function sanitizeSheetName(name: string): string {
    return name.replace(/[\\/?*[\]:]/g, ' ').trim().substring(0, 31) || 'Sheet1';
}

/**
 * Builds the JSON payload consumed by `Workbook`: a bold, centered, frozen header row, real Excel dates in the chart
 * time zone and numeric price / volume cells with number formats. Non-finite numbers are left empty.
 *
 * @param {DataTable} table - Table.
 * @param {string} timeZone - Time zone of the date column.
 * @param {string} sheetName - Worksheet name.
 * @returns {object} Workbook payload.
 * @private
 */
export function buildWorkbookPayload(table: DataTable, timeZone: string, sheetName: string = 'Stock Chart'): object {
    const header: DataCell[] = table.rows[0] ?? [];
    const hasSeries: boolean = header[0] === 'Series';
    const dateColumn: number = hasSeries ? 1 : 0;
    const hasTime: boolean = table.rows.slice(1).some((row: DataCell[]) => {
        const cell: DataCell | undefined = valueAt(row, dateColumn);
        if (!cell || typeof cell !== 'object') { return false; }
        const parts: ReturnType<typeof zonedParts> = zonedParts(cell.time, timeZone);
        return parts.hour !== 0 || parts.minute !== 0 || parts.second !== 0;
    });
    const volumeColumn: number = header.length - 1;
    const columns: { index: number; width: number }[] = header.map(
        (_: DataCell, c: number): { index: number; width: number } => ({
            index: c + 1, width: c === dateColumn ? 130 : hasSeries && c === 0 ? 120 : 90
        })
    );
    const rows: WorkbookRow[] = table.rows.map((row: DataCell[], r: number): WorkbookRow => {
        const cells: WorkbookCell[] = [];
        row.forEach((cell: DataCell, c: number) => {
            const index: number = c + 1;
            if (r === 0) {
                cells.push({
                    index,
                    value: String(cell),
                    style: { bold: true, hAlign: 'center' as HAlignType, vAlign: 'center' as VAlignType }
                });
            } else if (typeof cell === 'number') {
                if (isFinite(cell)) {
                    cells.push({
                        index,
                        value: cell,
                        style: { numberFormat: c === volumeColumn ? VOLUME_FORMAT : PRICE_FORMAT }
                    });
                }
            } else if (typeof cell === 'string') {
                cells.push({ index, value: cell });
            } else {
                cells.push({
                    index,
                    value: excelSerial(cell.time, timeZone),
                    style: { numberFormat: hasTime ? DATE_FORMAT : DATE_ONLY_FORMAT }
                });
            }
        });
        return { index: r + 1, cells };
    });
    return { worksheets: [{ name: sanitizeSheetName(sheetName), freeze: { row: 1, column: 0 }, columns, rows }] };
}

/**
 * Serializes the table as an XLSX workbook with one sheet.
 *
 * @param {DataTable} table - Table.
 * @param {string} timeZone - Time zone of the date column.
 * @param {string} sheetName - Worksheet name.
 * @returns {Promise<Blob>} The XLSX file.
 * @private
 */
export function createXlsxBlob(table: DataTable, timeZone: string, sheetName: string = 'Stock Chart'): Promise<Blob> {
    const workbook: Workbook = new Workbook(buildWorkbookPayload(table, timeZone, sheetName), 'xlsx');
    return workbook.saveAsBlob(XLSX_MIME).then((result: WorkbookBlobResult): Blob => result.blobData);
}

/**
 * Creates the file of a data export and starts its download.
 *
 * @param {DataTable} table - Table.
 * @param {StockChartDataTableExportType} type - Format.
 * @param {string} fileName - File name without extension (sanitized here).
 * @param {string} timeZone - Time zone of the date column.
 * @returns {Promise<string>} Resolves with the complete file name once the file was produced.
 * @private
 */
export function exportDataTable(table: DataTable, type: StockChartDataTableExportType, fileName: string, timeZone: string):
Promise<string> {
    const resolved: string = resolveFileName(fileName, type);
    const blob: Promise<Blob> = type === 'CSV' ? Promise.resolve(tableToCsv(table, timeZone)) : createXlsxBlob(table, timeZone);
    return blob.then((file: Blob): string => {
        triggerBrowserDownload(file, resolved, !isHeadlessChrome());
        return resolved;
    });
}
