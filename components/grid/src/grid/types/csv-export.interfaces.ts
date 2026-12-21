import { ExcelExportSettings, UseGridExcelExportOptions } from './excel-export.interfaces';

/**
 * Settings for configuring CSV export behavior.
 * Reuses the common data, range, column, and callback configurations from ExcelExportSettings.
 *
 * @interface CsvExportSettings
 * @template T - Generic type for the data row object
 */
export interface CsvExportSettings<T = Record<string, unknown>> extends ExcelExportSettings<T> {
    /**
     * Field separator character used in CSV formatting.
     *
     * @type {string}
     * @default ','
     */
    separator?: string;

    /**
     * Line break character sequence for CSV export.
     *
     * @type {'\r\n' | '\n'}
     * @default '\r\n'
     */
    newline?: '\r\n' | '\n';

    /**
     * Text encoding standard for CSV export.
     *
     * @type {string}
     * @default 'utf-8'
     */
    encoding?: string;

    /**
     * Controls whether a UTF-8 Byte Order Mark (BOM) is prepended to the exported CSV output.
     *
     * @type {boolean}
     * @default true
     */
    bom?: boolean;

    /**
     * Strips or prefixes leading formula characters (=, +, -, @, \t, \r) to mitigate CSV injection risks.
     *
     * @type {boolean}
     * @default true
     */
    sanitizeFormulas?: boolean;
}

/**
 * Options for configuring grid CSV export hook.
 *
 * @interface UseGridCsvExportOptions
 * @template T - Generic type for the data row object
 */
export type UseGridCsvExportOptions<T = Record<string, unknown>> = UseGridExcelExportOptions<T>;

/**
 * Return type for the `useGridCsvExport` hook.
 *
 * @interface UseCsvExportReturn
 * @template T - Data row type
 */
export interface UseCsvExportReturn<T = Record<string, unknown>> {
    /** Export the grid data to CSV and return a Blob. */
    csvExport: (settings?: CsvExportSettings<T>) => Promise<Blob>;
    /** Progress as a percentage from 0 to 100. */
    progress: number;
    /** True while the export operation is active. */
    isExporting: boolean;
    /** Last error message, or null if no error occurred. */
    error: string | null;
}
