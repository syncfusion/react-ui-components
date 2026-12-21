import { SanitizeHtmlHelper } from '@syncfusion/react-base';
import { BaseLegend, LegendOptions, TextOption } from '../../base/internal-interfaces';
import { PieChartLegendProps } from '../../base/interfaces';
import { PieChartSizeProps } from '../../base/interfaces';
import { measureHtmlSize } from '../PieChartAnnotationRenderer';
import { isHtmlElement, resolveLegendTemplateResult } from '../../../common/legend-helper';

type LegendTemplateCallback = (value: number, text: string) => string | boolean | HTMLElement;

/**
 * Builds the DOM id used for the template legend item overlay at the given index.
 *
 * @param {string} legendId The legend root id (e.g. `pieChart_chart_legend`).
 * @param {number} legendItemIndex The legend item index.
 * @returns {string} The overlay id used for highlight coordination.
 * @private
 */
export function getTemplateLegendOverlayId(legendId: string, legendItemIndex: number): string {
    return `${legendId}_template_${legendItemIndex}`;
}

/**
 * Applies legend label template / formatter output to a legend option.
 *
 * When the callback returns a string or HTMLElement, the SVG text label is hidden
 * and the HTML content is measured for layout and rendered in the secondary element.
 *
 * @param {PieChartLegendProps} chartLegend The configured legend properties.
 * @param {LegendOptions} legendOption The legend option to update.
 * @param {number} legendIndex The current legend index.
 * @returns {void}
 * @private
 */
export function applyLegendLabelTemplate(
    chartLegend: PieChartLegendProps,
    legendOption: LegendOptions,
    legendIndex: number
): void {
    const template: string | LegendTemplateCallback | undefined =
        (chartLegend.template as string | LegendTemplateCallback | undefined) ??
        (chartLegend.formatter as LegendTemplateCallback | undefined);
    if (!template) {
        return;
    }

    const value: number = typeof legendOption.seriesIndex === 'number'
        ? legendOption.seriesIndex
        : typeof legendOption.pointIndex === 'number'
            ? legendOption.pointIndex
            : legendIndex;
    const labelText: string = legendOption.originalText || legendOption.text || '';
    const templateResult: string | boolean | HTMLElement | undefined = resolveLegendTemplateResult(
        template,
        value,
        labelText,
        typeof chartLegend.template === 'string'
    );

    if (templateResult === true || templateResult === undefined || templateResult === null) {
        return;
    }

    if (templateResult === false) {
        legendOption.showText = false;
        legendOption.templateHtml = undefined;
        legendOption.templateSize = { width: 0, height: 0 };
        legendOption.textSize = { width: 0, height: 0 };
        return;
    }

    const html: string = isHtmlElement(templateResult)
        ? SanitizeHtmlHelper.sanitize(templateResult.outerHTML || '')
        : SanitizeHtmlHelper.sanitize(`${templateResult}`);

    if (!html) {
        return;
    }

    legendOption.showText = false;
    legendOption.templateHtml = html;
    legendOption.templateSize = measureHtmlSize(html);
    legendOption.textSize = legendOption.templateSize;
}

/**
 * Forwards template legend hover events to the underlying SVG legend item.
 *
 * Template legend items are rendered as HTML overlays, so hover interactions must be
 * redirected to the matching SVG legend node for highlight behavior to work the same
 * way as the default legend.
 *
 * @param {BaseLegend} legend The legend model containing the template item.
 * @param {number} legendItemIndex The legend item index.
 * @param {React.MouseEvent<HTMLDivElement>} [event] The mouse event from the template overlay.
 * @returns {void} This function does not return a value.
 * @private
 */
function dispatchTemplateLegendHover(
    legend: BaseLegend,
    legendItemIndex: number,
    event?: React.MouseEvent<HTMLDivElement>
): void {
    const legendId: string | undefined = legend.legendID;
    if (!legendId) {
        return;
    }

    const legendItem: HTMLElement | null = document.getElementById(`${legendId}_g_${legendItemIndex}`);
    if (legendItem) {
        legendItem.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: event?.clientX,
            clientY: event?.clientY
        }));
    }
}

/**
 * Clears template legend hover state when the pointer leaves the overlay.
 *
 * The underlying chart hover state should only be cleared when the pointer leaves the
 * entire legend area, not when moving between template items.
 *
 * @param {BaseLegend} legend The legend model containing the template item.
 * @param {React.MouseEvent<HTMLDivElement>} [event] The mouse event from the template overlay.
 * @returns {void} This function does not return a value.
 * @private
 */
function dispatchTemplateLegendLeave(
    legend: BaseLegend,
    event?: React.MouseEvent<HTMLDivElement>
): void {
    const legendId: string | undefined = legend.legendID;
    if (!legendId) {
        return;
    }

    const relatedTarget: HTMLElement | null = event?.relatedTarget as HTMLElement | null;
    const isStillInsideLegend: boolean = !!relatedTarget?.closest?.(`[id^="${legendId}"]`);
    if (isStillInsideLegend) {
        return;
    }

    const chartId: string | undefined = legend.chart?.element?.id ??
        (legendId.endsWith('_chart_legend') ? legendId.slice(0, -'_chart_legend'.length) : undefined);
    const chartRoot: HTMLElement | null = chartId ? document.getElementById(chartId) : null;
    chartRoot?.dispatchEvent(new MouseEvent('mouseleave', {
        bubbles: true,
        cancelable: true,
        view: window
    }));
}

/**
 * Renders legend label template HTML inside the chart secondary element.
 *
 * Positions custom legend HTML at absolute chart coordinates, matching the axis label template pattern.
 * Each template is rendered as a separate absolute-positioned div using the legend item's text position.
 *
 * @param {BaseLegend} legend The legend model containing resolved template items.
 * @returns {React.ReactNode} The rendered HTML overlay elements or null when no templates exist.
 * @private
 */
/**
 * Renders legend label template HTML inside the chart secondary element.
 *
 * @param {BaseLegend} legend - The legend model containing resolved template items.
 * @returns {React.ReactNode} The rendered HTML overlay elements or null when no templates exist.
 * @private
 */
export function renderLegendLabelTemplates(
    legend: BaseLegend
): React.ReactNode {

    const legendCollections: LegendOptions[] =
        legend.legendCollections || [];

    const templateItems: LegendOptions[] =
        legendCollections.filter(
            (legendOption: LegendOptions) => {
                return !!legendOption.templateHtml &&
                    !!legendOption.textOption &&
                    !!legendOption.templateSize;
            }
        );

    if (!templateItems.length) {
        return null;
    }

    return templateItems.map(
        (
            legendOption: LegendOptions,
            templateIndex: number
        ): React.ReactNode => {

            const textOption: TextOption | undefined =
                legendOption.textOption;

            if (!textOption) {
                return null;
            }

            const size: PieChartSizeProps =
                legendOption.templateSize as PieChartSizeProps;

            const legendItemIndex: number =
                typeof legendOption.pointIndex === 'number'
                    ? legendOption.pointIndex
                    : typeof legendOption.seriesIndex === 'number'
                        ? legendOption.seriesIndex
                        : templateIndex;

            const itemId: string =
                getTemplateLegendOverlayId(legend.legendID as string, legendItemIndex);

            const shapeWidth: number =
                (legend.shapeWidth || 10) as number;

            const shapePadding: number =
                legend.shapePadding as number;

            const legendX: number =
                legendOption.location?.x ||
                textOption.x ||
                0;

            let left: number;

            if (legend.isRtlEnable) {
                left =
                    legendX -
                    (shapeWidth / 2) -
                    shapePadding -
                    size.width;
            } else {
                left =
                    legendX +
                    (shapeWidth / 2) +
                    shapePadding;
            }

            /*
             * Use the native legend item's Y position as the anchor,
             * while centering the custom HTML template on that position.
             */
            const top: number =
                (textOption.y || 0) -
                (size.height / 2);

            const legendText: string =
                legendOption.originalText ||
                legendOption.text ||
                '';

            const isVisible: boolean =
                legendOption.visible !== false;

            return (
                <div
                    key={itemId}
                    ref={(node: HTMLDivElement | null) => {
                        if (node) {
                            // Cache the base opacity so highlight code can restore it
                            // after the user moves the pointer off the chart.
                            node.dataset.baseOpacity = isVisible ? '1' : '0.4';
                        }
                    }}
                    id={itemId}
                    data-legend-index={legendItemIndex}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={(event: React.MouseEvent<HTMLDivElement>) => {
                        dispatchTemplateLegendHover(legend, legendItemIndex, event);
                    }}
                    onMouseMove={(event: React.MouseEvent<HTMLDivElement>) => {
                        dispatchTemplateLegendHover(legend, legendItemIndex, event);
                    }}
                    onMouseLeave={(event: React.MouseEvent<HTMLDivElement>) => {
                        dispatchTemplateLegendLeave(legend, event);
                    }}
                    aria-label={
                        isVisible
                            ? `${legendText} series is showing, press enter to hide the series`
                            : `${legendText} series is hidden, press enter to show the series`
                    }
                    style={{
                        position: 'absolute',
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${size.width}px`,
                        height: `${size.height}px`,
                        pointerEvents: 'auto',
                        cursor: 'pointer',
                        display: 'inline-block',
                        opacity: isVisible ? 1 : 0.4,
                        transition: 'opacity 150ms ease'
                    }}
                    dangerouslySetInnerHTML={{
                        __html: legendOption.templateHtml as string
                    }}
                />
            );
        }
    );
}
