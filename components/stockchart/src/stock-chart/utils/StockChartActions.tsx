import type { PdfPageOrientation } from '@syncfusion/pdf-export';
import type { StockChartExportType } from '../base/enum';
import type { ExportPrint } from '../hooks/useExportPrint';
import type { IPdfTextArgs } from '../base/internal-interfaces';

interface StockChartActionElement extends HTMLDivElement {
    stockChartActions?: ExportPrint;
}

/**
 * Opens the provided Stock Chart in a new browser window and triggers the browser's print dialog.
 *
 * This method prepares the Stock Chart's HTML content, including the chart, drawing overlay, legends and Range Navigator,
 * and renders it in a dedicated print window. The browser's native print dialog is then triggered, allowing the user
 * to print the Stock Chart.
 *
 * ### Key Features:
 * - Renders the Stock Chart content in a dedicated print window
 * - Automatically adjusts window size for better print layout
 * - Applies the Stock Chart's current theme
 * - Triggers the browser print dialog without additional user interaction
 *
 * @param {HTMLDivElement | null | undefined} element - The Stock Chart root element.
 * This must be a fully initialized Stock Chart containing a valid root `HTMLDivElement` that represents the Stock Chart's
 * root DOM node. If the element is `null` or `undefined`, the call is skipped.
 * @returns {void} This method does not return a value. It opens a new browser window and invokes the print dialog for the
 * rendered Stock Chart content.
 * @public
 */
export function print(element: HTMLDivElement | null | undefined): void {
    if (!element) { return; }
    (element as StockChartActionElement).stockChartActions?.printComposition();
}

/**
 * Exports the specified Stock Chart in the given format.
 *
 * ### Supported formats:
 * - `SVG` – Scalable vector format for high-quality rendering
 * - `PNG` – Lossless raster image format
 * - `JPEG` / `JPG` – Compressed raster image format
 * - `PDF` – Portable document format
 * - `XLSX` – Microsoft Excel workbook containing the chart data
 * - `CSV` – Comma-separated text containing the chart data
 *
 * Image and document exports include the chart, drawing overlay, legends and Range Navigator.
 *
 * @param {HTMLDivElement | null | undefined} element - The Stock Chart root element.
 * @param {StockChartExportType} type - The export format.
 * @param {string} fileName - The name of the exported file without an extension. Defaults to `StockChart` when omitted, empty,
 * whitespace-only, or composed only of periods.
 * @param {PdfPageOrientation} orientation - Optional page orientation for the exported PDF document. Applicable only when
 * `type` is `PDF`. If not specified, the default PDF page orientation is used.
 * @param {IPdfTextArgs} header - Optional PDF header configuration. Specifies the header content, font size, and
 * drawing position. Applicable only when `type` is `PDF`.
 * @param {IPdfTextArgs} footer - Optional PDF footer configuration. Specifies the footer content, font size, and
 * drawing position. Applicable only when `type` is `PDF`.
 * @returns {void} No value is returned.
 * @public
 */
export function exportStockChart(element: HTMLDivElement | null | undefined, type: StockChartExportType, fileName: string = 'StockChart',
                                 orientation?: PdfPageOrientation, header?: IPdfTextArgs, footer?: IPdfTextArgs): void {
    if (!element) { return; }
    (element as StockChartActionElement).stockChartActions?.exportComposition(type, fileName, orientation, header, footer);
}
