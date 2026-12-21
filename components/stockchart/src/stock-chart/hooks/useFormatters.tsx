/**
 * Stable label, crosshair and tooltip formatters that read the latest display state.
 */
import { useCallback, type JSX, type RefObject } from 'react';
import type { ChartTooltipTemplateProps } from '@syncfusion/react-charts';
import type { StockChartScaleMode } from '../base/enum';
import type { FinancialRow } from '../base/internal-interfaces';
import { formatAxisLabel, formatInZone, labelFormatForSpan, pointFormat, type PriceTransform, type XMapping } from '../utils/helper';
import { useLatest } from './state';
import type { ResolvedSeries } from './useStockChartConfig';

/**
 * Inputs of the formatters.
 *
 * @private
 */
export interface FormatInputs {
    timeZone: string;
    locale: string;
    xMapping: XMapping | null;
    spacing: number;
    span: number;
    series: ResolvedSeries[];
    transform: PriceTransform;
    scaleMode: StockChartScaleMode;
}

/**
 * Formatters of the chart.
 *
 * @private
 */
export interface ChartFormatters {
    /** X-axis labels; `false` hides a label that falls between two bars on the index-based axis. */
    xLabelFormatter: (value: number, text: string) => string | boolean;
    /** Price-axis labels in the chart locale (the packaged axis formats numbers in en-US). */
    yLabelFormatter: (value: number, text: string) => string;
    crosshairFormatter: (value: number, text: string) => string;
    tooltipTemplate: (data: ChartTooltipTemplateProps) => JSX.Element | null;
}

/**
 * Price axis label format.
 *
 * @param {StockChartScaleMode} mode - Scale mode.
 * @returns {string} The format.
 * @private
 */
export function yLabelFormat(mode: StockChartScaleMode): string {
    if (mode === 'Percentage') {
        return '{value}%';
    }
    return 'n2';
}

/**
 * Tooltip of a bar.
 *
 * @param {ChartTooltipTemplateProps} data - Tooltip data.
 * @param {FormatInputs} f - Format inputs.
 * @returns {JSX.Element} The tooltip.
 */
function renderTooltip(data: ChartTooltipTemplateProps, f: FormatInputs): JSX.Element {
    const series: ResolvedSeries | undefined = f.series[data.seriesIndex];
    const row: FinancialRow | undefined = series ? series.rows[data.pointIndex] : undefined;
    if (!series || !row) {
        return <div className="sf-stock-chart-tooltip">{String(data.tooltip ?? '').replace(/<[^>]*>/g, ' ')}</div>;
    }
    const num: (v: number) => string = (v: number): string => v.toLocaleString(f.locale, { maximumFractionDigits: 4 });
    const change: number = row.close - row.open;
    return (
        <div className="sf-stock-chart-tooltip">
            <div className="sf-stock-chart-tooltip-header">{series.name} · {formatInZone(row.x, f.timeZone, f.locale, pointFormat(f.spacing))}</div>
            <table>
                <tbody>
                    <tr><td>Open</td><td>{num(row.open)}</td></tr>
                    <tr><td>High</td><td>{num(row.high)}</td></tr>
                    <tr><td>Low</td><td>{num(row.low)}</td></tr>
                    <tr><td>Close</td><td className={change >= 0 ? 'sf-stock-chart-up' : 'sf-stock-chart-down'}>{num(row.close)}</td></tr>
                    {row.volume ? <tr><td>Volume</td><td>{row.volume.toLocaleString(f.locale)}</td></tr> : null}
                    {f.scaleMode === 'Percentage' ? <tr><td>Change</td><td>{f.transform.toAxis(row.close).toFixed(2)}%</td></tr> : null}
                </tbody>
            </table>
        </div>
    );
}

/**
 * Creates the chart formatters (stable functions).
 *
 * @param {FormatInputs} inputs - Latest format inputs.
 * @returns {ChartFormatters} The formatters.
 * @private
 */
export function useFormatters(inputs: FormatInputs): ChartFormatters {
    const latest: RefObject<FormatInputs> = useLatest(inputs);
    const xLabelFormatter: (value: number, text: string) => string | boolean = useCallback((value: number, text: string): string |
    boolean => {
        const f: FormatInputs = latest.current;
        if (!f.xMapping) { return text; }
        if (f.xMapping.mode === 'index') {
            // An empty string would make the packaged axis fall back to the raw index text; `false` hides the label.
            if (Math.abs(value - Math.round(value)) > 1e-6) { return false; }
            return formatInZone(f.xMapping.toTime(value), f.timeZone, f.locale, labelFormatForSpan(f.span, f.spacing));
        }
        // Labels are always formatted here so they follow the display time zone and locale.
        return formatAxisLabel(value, f.timeZone, f.locale, f.span, f.spacing);
    }, [latest]);
    const yLabelFormatter: (value: number, text: string) => string = useCallback((value: number, text: string): string => {
        const f: FormatInputs = latest.current;
        // Logarithmic axes report the exponent; their packaged text is kept.
        if (!isFinite(value) || f.scaleMode === 'Logarithmic') { return text; }
        const digits: number = 2;
        const label: string = value.toLocaleString(f.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
        return f.scaleMode === 'Percentage' ? label + '%' : label;
    }, [latest]);
    const crosshairFormatter: (value: number, text: string) => string = useCallback((value: number, text: string): string => {
        const f: FormatInputs = latest.current;
        if (!f.xMapping || !isFinite(value)) { return text; }
        return formatInZone(f.xMapping.toTime(value), f.timeZone, f.locale, pointFormat(f.spacing));
    }, [latest]);
    const tooltipTemplate: (data: ChartTooltipTemplateProps) => JSX.Element | null = useCallback((data: ChartTooltipTemplateProps):
    JSX.Element | null => renderTooltip(data, latest.current), [latest]);
    return { xLabelFormatter, yLabelFormatter, crosshairFormatter, tooltipTemplate };
}
