import { forwardRef, type Ref } from 'react';
import { Provider, useProviderContext } from '@syncfusion/react-base';
import type { PdfPageOrientation } from '@syncfusion/pdf-export';
import type { StockChartExportType } from './base/enum';
import { StockChartProps } from './base/interfaces';
import type { IPdfTextArgs } from './base/internal-interfaces';
import { StockChartView } from './layout/StockChartView';
import { useStockChart, type StockChartModel } from './hooks/useStockChart';

/**
 * Ref contract for the Stock Chart component.
 *
 */
export interface IStockChart extends StockChartProps {
    /**
     * Root DOM element of the Stock Chart.
     *
     * @private
     */
    element?: HTMLDivElement | null;
    /**
     * Exports the Stock Chart in the specified format.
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
     * `XLSX` and `CSV` exports contain the price data for the visible range.
     *
     * @param {StockChartExportType} type - The desired export format.
     * @param {string} [fileName] - The name of the exported file without an extension. Defaults to `StockChart` when omitted,
     * empty, whitespace-only, or composed only of periods.
     * @param {PdfPageOrientation} [orientation] - Optional page orientation for the exported PDF document. Applicable only when
     * `type` is `PDF`. If not specified, the default PDF page orientation is used.
     * @param {IPdfTextArgs} [header] - Optional PDF header configuration: the header content, font size and position.
     * Applicable only when `type` is `PDF`.
     * @param {IPdfTextArgs} [footer] - Optional PDF footer configuration: the footer content, font size and position.
     * Applicable only when `type` is `PDF`.
     * @returns {void} Does not return a value. Triggers a download or performs the export depending on the execution environment.
     * @private
     */
    export(
        type: StockChartExportType,
        fileName?: string,
        orientation?: PdfPageOrientation,
        header?: IPdfTextArgs,
        footer?: IPdfTextArgs
    ): void;
    /**
     * Prints the Stock Chart, including the chart, drawing overlay, legends and Range Navigator.
     *
     * ### Key Features:
     * - Renders the Stock Chart content in a dedicated print window
     * - Applies the Stock Chart's current theme
     * - Triggers the browser print dialog without additional user interaction
     *
     * @returns {void} Does not return a value. Opens a new browser window and invokes the print dialog for the rendered content.
     * @private
     */
    print(): void;
}

/**
 * **The React Stock Chart component** enables developers to visualize financial data through interactive and customizable charts.
 * It combines the Cartesian Chart with specialized stock chart features like Range Navigator, technical indicators, trendlines,
 * drawing tools, and period selectors for comprehensive financial data analysis.
 * The text direction is inherited from the surrounding `@syncfusion/react-base` `Provider`.
 *
 * ```typescript
 * import { StockChart, StockChartSeries, StockChartSeriesCollection } from '@syncfusion/react-stockchart';
 * import { Provider } from '@syncfusion/react-base';
 *
 * <Provider dir="rtl">
 *   <StockChart>
 *     <StockChartSeriesCollection>
 *       <StockChartSeries name="Price" dataSource={stockData} xField="date"
 *         open="open" high="high" low="low" close="close" volume="volume" />
 *     </StockChartSeriesCollection>
 *   </StockChart>
 * </Provider>
 * ```
 *
 * @public
 */
export const StockChart: React.ForwardRefExoticComponent<StockChartProps & React.RefAttributes<IStockChart>> =
    forwardRef<IStockChart, StockChartProps>((props: StockChartProps, ref: Ref<IStockChart>) => {
        const { dir } = useProviderContext();
        const enableRtl: boolean = dir === 'rtl';
        const model: StockChartModel = useStockChart(props, ref, enableRtl);
        return (
            <Provider locale={model.config.locale} dir={dir}>
                <StockChartView props={props} model={model} />
            </Provider>
        );
    });

StockChart.displayName = 'StockChart';

export default StockChart;
