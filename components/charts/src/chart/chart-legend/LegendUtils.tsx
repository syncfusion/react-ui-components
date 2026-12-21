
import { LegendPosition } from '../../common';
import { LegendLayout } from '../base/interfaces';

/**
 * Rectangle-like dimensions used for overlap checks.
 *
 * @private
 */
export interface LegendRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Font information extracted from an element.
 *
 * @private
 */
export interface LegendFontInfo {
    fontSize: number;
    fontFamily: string;
}

/**
 * Generic object type used by safe property lookup.
 *
 * @private
 */
export type LegendUnknownObject = Record<string, unknown>;

/**
 * Parses a CSS-like dimension value into a non-negative number.
 *
 * @param {string | number | undefined} value - Dimension value to parse.
 * @param {number} [defaultValue=0] - Fallback value when parsing fails.
 * @returns {number} Parsed non-negative numeric value.
 * @private
 */
export function parseDimensionValue(
    value: string | number | undefined,
    defaultValue: number = 0
): number {
    if (value === undefined || value === null) {
        return defaultValue;
    }

    if (typeof value === 'number') {
        return Math.max(0, value);
    }

    if (typeof value === 'string') {
        const trimmed: string = value.replace(/px$/i, '').trim();
        const parsed: number = parseFloat(trimmed);
        return !isNaN(parsed) ? Math.max(0, parsed) : defaultValue;
    }

    return defaultValue;
}

/**
 * Determines whether the legend position is horizontal.
 *
 * @param {LegendPosition | undefined} position - Legend position.
 * @returns {boolean} True when the position is horizontal.
 * @private
 */
export function isHorizontalPosition(position: LegendPosition | undefined): boolean {
    return position === 'Top' || position === 'Bottom' || position === 'Auto';
}

/**
 * Determines whether the legend position is vertical.
 *
 * @param {LegendPosition | undefined} position - Legend position.
 * @returns {boolean} True when the position is vertical.
 * @private
 */
export function isVerticalPosition(position: LegendPosition | undefined): boolean {
    return position === 'Left' || position === 'Right';
}

/**
 * Suggests a layout mode for the given legend position.
 *
 * @param {LegendPosition | undefined} position - Legend position.
 * @returns {ChartLegendLayout} Suggested legend layout.
 * @private
 */
export function suggestLayoutForPosition(position: LegendPosition | undefined): LegendLayout {
    if (isHorizontalPosition(position)) {
        return 'Horizontal';
    }

    if (isVerticalPosition(position)) {
        return 'Vertical';
    }

    return 'Auto';
}

/**
 * Clamps a number between a minimum and maximum value.
 *
 * @param {number} value - Input value.
 * @param {number} min - Minimum allowed value.
 * @param {number} max - Maximum allowed value.
 * @returns {number} Clamped value.
 * @private
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * Calculates the available size after margins and padding are removed.
 *
 * @param {number} totalSize - Total size before margins and padding.
 * @param {number} [marginStart=0] - Leading margin.
 * @param {number} [marginEnd=0] - Trailing margin.
 * @param {number} [padding=0] - Padding applied on both sides.
 * @returns {number} Remaining available space.
 * @private
 */
export function calculateAvailableSpace(
    totalSize: number,
    marginStart: number = 0,
    marginEnd: number = 0,
    padding: number = 0
): number {
    const available: number = totalSize - marginStart - marginEnd - (padding * 2);
    return Math.max(0, available);
}

/**
 * Normalizes an arbitrary value into a string.
 *
 * @param {*} text - Value to normalize.
 * @returns {string} String representation or an empty string.
 * @private
 */
export function normalizeText(text: unknown): string {
    if (text === null || text === undefined) {
        return '';
    }

    if (typeof text === 'string') {
        return text;
    }

    if (typeof text === 'number' || typeof text === 'boolean') {
        return String(text);
    }

    if (typeof text === 'object' && text.toString) {
        return text.toString();
    }

    return '';
}

/**
 * Indicates whether the current layout supports multiple rows or columns.
 *
 * @param {ChartLegendLayout} layout - Legend layout.
 * @returns {boolean} True when the layout can span multiple rows or columns.
 * @private
 */
export function supportsMultipleRowsColumns(layout: LegendLayout): boolean {
    return layout === 'Auto';
}

/**
 * Generates a unique id for legend measurement containers.
 *
 * @returns {string} Generated measurement container id.
 * @private
 */
export function generateMeasureContainerId(): string {
    return `legend-measure-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Safely reads a computed style property from an element.
 *
 * @param {HTMLElement} element - Target element.
 * @param {string} property - CSS property name.
 * @param {string} [defaultValue=''] - Fallback value.
 * @returns {string} Computed property value or the fallback.
 * @private
 */
export function getSafeComputedStyle(
    element: HTMLElement,
    property: string,
    defaultValue: string = ''
): string {
    try {
        const styles: CSSStyleDeclaration = window.getComputedStyle(element);
        return styles.getPropertyValue(property) || defaultValue;
    } catch {
        return defaultValue;
    }
}

/**
 * Extracts font details from an element.
 *
 * @param {HTMLElement} element - Target element.
 * @returns {LegendFontInfo} Extracted font information.
 * @private
 */
export function extractFontInfo(element: HTMLElement): LegendFontInfo {
    const fontSizeStr: string = getSafeComputedStyle(element, 'font-size', '12px');
    const fontFamilyStr: string = getSafeComputedStyle(element, 'font-family', 'sans-serif');

    const fontSizeNum: number = parseFloat(fontSizeStr);
    const fontSize: number = !isNaN(fontSizeNum) ? fontSizeNum : 12;

    return {
        fontSize,
        fontFamily: fontFamilyStr
    };
}

/**
 * Creates a debounced version of a function.
 *
 * @template T
 * @param {T} func - Function to debounce.
 * @param {number} delay - Delay in milliseconds.
 * @returns {Function} Debounced wrapper.
 * @private
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
    func: T,
    delay: number
): (...args: Parameters<T>) => void {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    return function debounced(...args: Parameters<T>): void {
        if (timeoutId) {
            clearTimeout(timeoutId);
        }

        timeoutId = setTimeout(() => {
            func(...args);
            timeoutId = null;
        }, delay);
    };
}

/**
 * Truncates text to a maximum length.
 *
 * @param {string} text - Text to truncate.
 * @param {number} maxLength - Maximum allowed length.
 * @param {string} [ellipsis='…'] - Suffix appended when text is truncated.
 * @returns {string} Truncated text.
 * @private
 */
export function truncateText(
    text: string,
    maxLength: number,
    ellipsis: string = '…'
): string {
    if (text.length <= maxLength) {
        return text;
    }

    return text.substring(0, Math.max(0, maxLength - ellipsis.length)) + ellipsis;
}

/**
 * Determines whether two rectangles overlap.
 *
 * @param {LegendRect} rect1 - First rectangle.
 * @param {LegendRect} rect2 - Second rectangle.
 * @returns {boolean} True if the rectangles overlap.
 * @private
 */
export function rectsOverlap(
    rect1: LegendRect,
    rect2: LegendRect
): boolean {
    return (
        rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y
    );
}

/**
 * Creates a shallow clone of an object.
 *
 * @template T
 * @param {T} obj - Object to clone.
 * @returns {T} Cloned object.
 * @private
 */
export function cloneObject<T extends object>(obj: T): T {
    return { ...obj } as T;
}

/**
 * Checks whether a value is a positive finite number.
 *
 * @param {*} value - Value to validate.
 * @returns {boolean} True if the value is a positive number.
 * @private
 */
export function isValidPositiveNumber(value: unknown): boolean {
    return typeof value === 'number' && !isNaN(value) && value > 0;
}

/**
 * Safely reads a nested property from an object.
 *
 * @template T
 * @param {LegendUnknownObject | null | undefined} obj - Source object.
 * @param {string} path - Dot-delimited property path.
 * @param {T | undefined} [defaultValue=undefined] - Fallback value.
 * @returns {T | undefined} Resolved property value or fallback.
 * @private
 */
export function getSafeProperty<T = unknown>(
    obj: LegendUnknownObject | null | undefined,
    path: string,
    defaultValue: T | undefined = undefined
): T | undefined {
    try {
        const value: unknown = path.split('.').reduce<unknown>((current: unknown, prop: string) => {
            if (current && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, prop)) {
                return Object.getOwnPropertyDescriptor(current, prop)?.value;
            }

            return undefined;
        }, obj ?? undefined);

        return value !== undefined && value !== null ? (value as T) : defaultValue;
    } catch {
        return defaultValue;
    }
}
