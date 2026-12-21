import { ChartSizeProps } from '../chart-area/chart-interfaces';

/**
 * Input data used to resolve and measure a legend item.
 */
export interface LegendMeasureItem {
    text: string;
    seriesName?: string;
    seriesIndex?: number;
}

/**
 * Formatter function for legend labels.
 *
 * @param {string} text - Default legend item text.
 * @param {string} [seriesName] - Associated series name.
 * @param {number} [seriesIndex] - Associated series index.
 * @returns {string | boolean | HTMLElement} Resolved content for the legend item.
 * @private
 *
 */
export type LegendLabelFormatter = (
    text: string,
    seriesName?: string,
    seriesIndex?: number
) => string | boolean | HTMLElement;

/**
 * Represents a resolved legend item with content and type.
 */
export interface ResolvedLegendItem {
    text: string;
    content: string | HTMLElement | null;
    contentType: 'text' | 'html' | 'hidden';
}

/**
 * Resolves a formatter callback or template to generate legend item content.
 *
 * @param {string} text - The default legend item text.
 * @param {LegendLabelFormatter | undefined} formatter - The formatter function.
 * @param {string} [seriesName] - The name of the associated series.
 * @param {number} [seriesIndex] - The index of the associated series.
 * @returns {ResolvedLegendItem} Resolved legend item with content and type.
 * @private
 *
 */
export function resolveLegendItemContent(
    text: string,
    formatter: LegendLabelFormatter | undefined,
    seriesName?: string,
    seriesIndex?: number
): ResolvedLegendItem {
    if (!formatter) {
        return {
            text,
            content: text,
            contentType: 'text'
        };
    }

    const result: string | boolean | HTMLElement = formatter(text, seriesName, seriesIndex);

    if (result === false) {
        return {
            text,
            content: null,
            contentType: 'hidden'
        };
    }

    if (result === true) {
        return {
            text,
            content: text,
            contentType: 'text'
        };
    }

    if (typeof result === 'string') {
        return {
            text: result,
            content: result,
            contentType: 'text'
        };
    }

    if (result instanceof HTMLElement) {
        return {
            text,
            content: result,
            contentType: 'html'
        };
    }

    // Fallback to text if result is unexpected type
    return {
        text,
        content: text,
        contentType: 'text'
    };
}

/**
 * Measures a text-based legend item by estimating dimensions.
 * This provides a reasonable estimate without needing to render to DOM.
 *
 * @param {string} text - The legend item text.
 * @param {number} [fontSize=12] - Font size in pixels.
 * @param {number} [iconWidth=10] - Width of the legend icon.
 * @param {number} [iconHeight=10] - Height of the legend icon.
 * @param {number} [shapePadding=8] - Space between icon and text.
 * @param {number} [itemPadding=8] - Padding around the item.
 * @returns {ChartSizeProps} Estimated item dimensions.
 * @private
 */
export function measureTextLegendItem(
    text: string,
    fontSize: number = 12,
    iconWidth: number = 10,
    iconHeight: number = 10,
    shapePadding: number = 8,
    itemPadding: number = 8
): ChartSizeProps {
    // Rough estimate: average character width is about 0.6x font size
    const charWidth: number = fontSize * 0.6;
    const textWidth: number = text.length * charWidth;
    const width: number = iconWidth + shapePadding + textWidth + itemPadding * 2;
    const height: number = Math.max(iconHeight, fontSize) + itemPadding * 2;

    return {
        width: Math.ceil(width),
        height: Math.ceil(height)
    };
}

/**
 * Measures an HTMLElement-based legend item by temporarily rendering it to the DOM.
 * This is more accurate than estimation but requires DOM access.
 *
 * @param {HTMLElement} element - The HTMLElement to measure.
 * @param {HTMLElement} [containerElement] - Optional container element for measurement context.
 * @returns {ChartSizeProps} Measured item dimensions.
 * @private
 *
 */
export function measureHTMLElementLegendItem(
    element: HTMLElement,
    containerElement?: HTMLElement
): ChartSizeProps {
    // Create a temporary container for measurement if not provided
    const tempContainer: HTMLElement = containerElement || document.createElement('div');
    if (!containerElement) {
        tempContainer.style.position = 'absolute';
        tempContainer.style.visibility = 'hidden';
        tempContainer.style.pointerEvents = 'none';
        tempContainer.style.left = '-9999px';
        tempContainer.style.top = '-9999px';
        document.body.appendChild(tempContainer);
    }

    // Clone the element for measurement to avoid affecting the original
    const clone: HTMLElement = element.cloneNode(true) as HTMLElement;
    tempContainer.appendChild(clone);

    // Get bounding dimensions
    const rect: DOMRect = clone.getBoundingClientRect();
    const width: number = Math.ceil(rect.width) || 100; // Fallback width
    const height: number = Math.ceil(rect.height) || 20; // Fallback height

    // Clean up temporary elements if we created them
    tempContainer.removeChild(clone);
    if (!containerElement) {
        document.body.removeChild(tempContainer);
    }

    return { width, height };
}

export interface ResolvedMeasuredItem extends ResolvedLegendItem {
    size: ChartSizeProps;
}

/**
 * Resolves and measures a legend item, handling both text and HTMLElement content.
 *
 * @param {string} text - The default legend item text.
 * @param {LegendLabelFormatter | undefined} formatter - Optional formatter function.
 * @param {number} [fontSizePixels=12] - Font size in pixels for text measurement.
 * @param {string} [seriesName] - Series name for formatter context.
 * @param {number} [seriesIndex] - Series index for formatter context.
 * @returns {ResolvedMeasuredItem} Object with resolved content and measured dimensions.
 * @private
 *
 */
export function resolveMeasureLegendItem(
    text: string,
    formatter: LegendLabelFormatter | undefined,
    fontSizePixels: number = 12,
    seriesName?: string,
    seriesIndex?: number
): ResolvedMeasuredItem {
    const resolved: ResolvedLegendItem = resolveLegendItemContent(text, formatter, seriesName, seriesIndex);

    let size: ChartSizeProps;

    if (resolved.contentType === 'text' && typeof resolved.content === 'string') {
        size = measureTextLegendItem(resolved.content, fontSizePixels);
    } else if (resolved.contentType === 'html' && resolved.content instanceof HTMLElement) {
        size = measureHTMLElementLegendItem(resolved.content);
    } else if (resolved.contentType === 'hidden') {
        size = { width: 0, height: 0 };
    } else {
        size = { width: 0, height: 0 };
    }

    return {
        ...resolved,
        size
    };
}

/**
 * Batch measure multiple legend items.
 * More efficient than measuring items individually.
 *
 * @param {LegendMeasureItem[]} items - Array of items to measure.
 * @param {LegendLabelFormatter | undefined} formatter - Optional formatter function.
 * @param {number} [fontSizePixels=12] - Font size for text measurement.
 * @param {string} [_fontFamily='sans-serif'] - Font family for text measurement.
 * @returns {ResolvedMeasuredItem[]} Array of measured items.
 * @private
 *
 */
export function measureLegendItems(
    items: LegendMeasureItem[],
    formatter: LegendLabelFormatter | undefined,
    fontSizePixels: number = 12,
    _fontFamily: string = 'sans-serif'
): ResolvedMeasuredItem[] {
    void _fontFamily;

    return items.map((item: LegendMeasureItem) =>
        resolveMeasureLegendItem(
            item.text,
            formatter,
            fontSizePixels,
            item.seriesName,
            item.seriesIndex
        )
    );
}

/**
 * Creates a safe clone of an HTMLElement for measurement without affecting the original.
 *
 * @param {HTMLElement} element - The element to clone.
 * @returns {HTMLElement} A clone of the element.
 * @private
 *
 */
export function cloneLegendTemplate(element: HTMLElement): HTMLElement {
    return element.cloneNode(true) as HTMLElement;
}

/**
 * Validates a legend template/formatter result.
 *
 * @param {*} result - The result from a formatter.
 * @returns {boolean} True if the result is valid, false otherwise.
 * @private
 *
 */
export function isValidLegendFormatterResult(
    result: unknown
): result is string | boolean | HTMLElement {
    if (typeof result === 'string' || typeof result === 'boolean') {
        return true;
    }

    if (result instanceof HTMLElement) {
        return true;
    }

    return false;
}
