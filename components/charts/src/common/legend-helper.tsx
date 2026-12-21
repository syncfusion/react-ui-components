type LegendTemplateCallback = (value: number, text: string) => string | boolean | HTMLElement;
/**
 * Determines whether the specified value is an HTMLElement.
 *
 * @param {unknown} value - The value to check.
 * @returns {boolean} `true` if the value is an HTMLElement; otherwise, `false`.
 * @private
 */
export function isHtmlElement(value: unknown): value is HTMLElement {
    return typeof HTMLElement !== 'undefined' && value instanceof HTMLElement;
}

/**
 * Resolves a legend template string by replacing supported placeholders.
 *
 * @param {string} template - The legend template string containing placeholders.
 * @param {number} value - The numeric value associated with the legend item.
 * @param {string} text - The text associated with the legend item.
 * @returns {string} The resolved template string with `{value}` and `{text}` replaced.
 * @private
 */
export function resolveLegendTemplateString(
    template: string,
    value: number,
    text: string
): string {
    return template.replace(/\{(value|text)\}/g, (_match: string, key: string): string => {
        return key === 'value' ? `${value}` : text;
    });
}

/**
 * Resolves the legend template result based on the configured template type.
 *
 * @param {string | LegendTemplateCallback | undefined} template - The legend template string or callback function.
 * @param {number} value - The numeric value associated with the legend item.
 * @param {string} text - The text associated with the legend item.
 * @param {boolean} isTemplateString - Indicates whether the template string should be processed for placeholders.
 * @returns {string | boolean | HTMLElement | undefined} The resolved template result.
 * @private
 */
export function resolveLegendTemplateResult(
    template: string | LegendTemplateCallback | undefined,
    value: number,
    text: string,
    isTemplateString: boolean
): string | boolean | HTMLElement | undefined {
    if (!template) {
        return undefined;
    }

    if (typeof template === 'function') {
        try {
            return template(value, text);
        } catch (error) {
            return undefined;
        }
    }

    return isTemplateString ? resolveLegendTemplateString(template, value, text) : template;
}
