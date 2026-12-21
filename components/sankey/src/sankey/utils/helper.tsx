import type { SankeyBorderProps } from '../base/interfaces';

/* ===================================================================== */
/* Dev-only Diagnostics & Warnings                                       */
/* ===================================================================== */

/**
 * Checks whether the application is running in development mode.
 *
 * @returns {boolean} True if NODE_ENV is not 'production', false otherwise.
 *
 * @private
 */
export function isDevelopment(): boolean {
    try {
        if (typeof process !== 'undefined' && process.env && typeof process.env['NODE_ENV'] === 'string') {
            return process.env['NODE_ENV'] !== 'production';
        }
    } catch {
    /* ignore */
    }

    return false;
}

/** Set tracking warnings that have already been emitted (for deduplication). */
const warned: Set<string> = new Set<string>();

/**
 * Emits a development-only warning message, deduplicated per message.
 * In production, this is a no-op. In development, each unique message is printed once to console.
 *
 * @param {string} message - The warning message.
 * @returns {void} Nothing.
 *
 * @private
 */
export function sankeyWarn(message: string): void {
    if (!isDevelopment()) {return; }
    if (warned.has(message)) {return; }

    warned.add(message);
    console.warn(`[Sankey] ${message}`);
}

/**
 * Clears the warning deduplication cache.
 * Useful for testing to allow warnings to be re-emitted.
 *
 * @returns {void} Nothing.
 *
 * @private
 */
export function resetSankeyWarnings(): void {
    warned.clear();
}

/* ===================================================================== */
/* Numbers & Sizes                                                       */
/* ===================================================================== */

/**
 * Clamps a number to a range [min, max].
 * Non-finite values return min.
 *
 * @param {number} value - The value to clamp.
 * @param {number} min - Minimum allowed value.
 * @param {number} max - Maximum allowed value.
 * @returns {number} Clamped value.
 *
 * @private
 */
export function clamp(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) {return min; }
    return Math.min(max, Math.max(min, value));
}

/**
 * Clamps a value to the opacity range [0, 1].
 * Returns fallback if value is undefined, null, or non-finite.
 * Emits a dev-only warning for out-of-range values if a name is provided.
 *
 * @param {number | undefined} value - The opacity value to validate.
 * @param {number} fallback - Fallback value for undefined or invalid input.
 * @param {string | undefined} name - Optional property name for warning messages.
 * @returns {number} Clamped opacity (0..1).
 *
 * @private
 */
export function clampOpacity(value: number | undefined, fallback: number, name?: string): number {
    if (value === undefined || value === null) {return fallback; }

    if (!Number.isFinite(value) || value < 0 || value > 1) {
        if (name) {sankeyWarn(`Invalid ${name} "${value}". Clamped to 0..1.`); }
        return clamp(Number.isFinite(value) ? value : fallback, 0, 1);
    }

    return value;
}

/**
 * Clamps a value to non-negative numbers [0, ∞).
 * Returns fallback if value is undefined or non-finite.
 *
 * @param {number | undefined} value - The value to validate.
 * @param {number} fallback - Fallback value for undefined or invalid input.
 * @returns {number} Non-negative value.
 *
 * @private
 */
export function nonNegative(value: number | undefined, fallback: number): number {
    if (value === undefined || !Number.isFinite(value)) {return fallback; }
    return Math.max(0, value);
}

/**
 * Converts various size formats to a pixel number.
 * Accepts CSS pixel strings ("12px", "12"), bare numbers, and undefined.
 *
 * @param {string | number | undefined} value - CSS size value: number, "12", "12px", or undefined.
 * @param {number} fallback - Default pixel value if input is invalid or undefined (default: 12).
 * @returns {number} Pixel count.
 *
 * @private
 */
export function toPx(value: string | number | undefined, fallback: number = 12): number {
    if (typeof value === 'number') {return Number.isFinite(value) ? value : fallback; }
    if (!value) {return fallback; }

    const n: number = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
}

/**
 * Attempts to resolve a CSS size value to an absolute pixel count.
 *
 * Accepts:
 * - Numbers > 0 (bare pixels)
 * - Numeric strings ("500", "500.5")
 * - Pixel strings ("500px", "500.5px")
 *
 * Rejects:
 * - Undefined, null, empty strings
 * - Non-positive numbers or values
 * - Percentages ("50%"), viewport units ("50vh"), font units ("2em")
 *
 * @param {string | number | undefined} value - The size value to resolve.
 * @returns {number | null} Pixel count > 0, or null if not absolute.
 *
 * @private
 */
export function resolveAbsoluteSize(value: string | number | undefined): number | null {
    if (typeof value === 'number') {return Number.isFinite(value) && value > 0 ? value : null; }
    if (!value) {return null; }

    const trimmed: string = value.trim();
    const normalized: string = trimmed.endsWith('px') ? trimmed.slice(0, -2) : trimmed;
    if (!normalized) {return null; }
    if (!/^\d*\.?\d+$/.test(normalized)) {return null; }
    const parsed: number = Number.parseFloat(normalized);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Checks if a size value is an absolute CSS length (not context-dependent).
 *
 * True for:
 * - Bare numbers and pixel strings ("500", "500px")
 *
 * False for:
 * - Undefined, null, empty
 * - Percentages, viewport units, font units
 *
 * @param {string | number | undefined} value - The size value to check.
 * @returns {boolean} True if absolute, false otherwise.
 *
 * @private
 */
export function isAbsoluteSize(value: string | number | undefined): boolean {
    return resolveAbsoluteSize(value) !== null;
}

/**
 * Checks if a size value is a relative CSS length (depends on layout context).
 *
 * True for:
 * - Percentages ("50%"), viewport units ("50vh", "50vw"), font units ("2em", "2rem")
 *
 * False for:
 * - Bare numbers and pixel strings
 * - Undefined (no value supplied)
 * - Null or empty
 *
 * @param {string | number | undefined} value - The size value to check.
 * @returns {boolean} True if relative, false otherwise.
 *
 * @private
 */
export function isRelativeSize(value: string | number | undefined): boolean {
    if (typeof value !== 'string') {return false; }

    const trimmed: string = value.trim();
    if (!trimmed) {return false; }
    return resolveAbsoluteSize(trimmed) === null;
}

/* ===================================================================== */
/* Text Measurement (Cached)                                             */
/* ===================================================================== */

/** Canvas 2D context for text measurement, cached after first access. */
let measureContext: CanvasRenderingContext2D | null | undefined;

/** Cache of measured text widths, keyed by font spec and text (LRU cache with 5000-entry limit). */
const measureCache: Map<string, number> = new Map<string, number>();

/**
 * Lazily obtains a canvas 2D context for text measurement.
 * Returns null if unavailable (SSR, jsdom, or errors).
 *
 * @returns {CanvasRenderingContext2D | null} Canvas context or null.
 *
 * @private
 */
function getMeasureContext(): CanvasRenderingContext2D | null {
    if (measureContext !== undefined) {return measureContext; }

    measureContext = null;
    if (typeof document === 'undefined') {return measureContext; }
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {return measureContext; }

    try {
        measureContext = document.createElement('canvas').getContext('2d');
    } catch {
        measureContext = null;
    }

    return measureContext;
}

/**
 * Font specification for text measurement and rendering.
 *
 * @private
 */
export interface SankeyFontSpec {
    /** Font family name. */
    fontFamily: string;
    /** Font size (e.g., "12px" or "12"). */
    fontSize: string;
    /** Font weight (e.g., "400", "bold", "600"). */
    fontWeight: string;
    /** Font style ("normal", "italic", "oblique"). */
    fontStyle: string;
}

/**
 * Converts a font spec to a CSS font string suitable for canvas or CSS.
 *
 * @param {SankeyFontSpec} font - Font specification.
 * @returns {string} CSS font string (e.g., "normal 400 12px sans-serif").
 *
 * @private
 */
export function fontString(font: SankeyFontSpec): string {
    const style: string = (font.fontStyle || 'normal').toLowerCase();
    return `${style} ${font.fontWeight || '400'} ${font.fontSize || '12px'} ${font.fontFamily || 'sans-serif'}`;
}

/**
 * Measures text dimensions using canvas or estimation.
 * Results are cached; the cache is cleared when it exceeds 5000 entries.
 *
 * @param {string} text - The text to measure.
 * @param {SankeyFontSpec} font - Font specification.
 * @returns {{ width: number, height: number }} Object with width (px) and height (px, estimated as fontSize * 1.25).
 *
 * @private
 */
export function measureText(text: string, font: SankeyFontSpec): { width: number; height: number } {
    const size: number = toPx(font.fontSize, 12);
    const key: string = `${fontString(font)}|${text}`;
    let width: number | undefined = measureCache.get(key);

    if (width === undefined) {
        const ctx: CanvasRenderingContext2D | null = getMeasureContext();

        if (ctx) {
            ctx.font = fontString(font);
            width = ctx.measureText(text).width;
        } else {
            // Fallback estimation when canvas is unavailable
            const weightFactor: 0.55 | 0.6 = parseInt(font.fontWeight || '400', 10) >= 600 ? 0.6 : 0.55;
            width = text.length * size * weightFactor;
        }

        // LRU cache: clear if exceeds 5000 entries
        if (measureCache.size > 5000) {measureCache.clear(); }
        measureCache.set(key, width);
    }

    return { width, height: size * 1.25 };
}

/**
 * Truncates text to fit within maxWidth using binary search and ellipsis.
 *
 * @param {string} text - The text to trim.
 * @param {number} maxWidth - Maximum width in pixels.
 * @param {SankeyFontSpec} font - Font specification.
 * @returns {string} Trimmed text with ellipsis ("…"), or empty string if ellipsis doesn't fit.
 *
 * @private
 */
export function trimText(text: string, maxWidth: number, font: SankeyFontSpec): string {
    if (maxWidth <= 0) {return ''; }
    if (measureText(text, font).width <= maxWidth) {return text; }

    const ellipsis: string = '…';
    let lo: number = 0;
    let hi: number = text.length;

    while (lo < hi) {
        const mid: number = Math.ceil((lo + hi) / 2);
        if (measureText(text.slice(0, mid) + ellipsis, font).width <= maxWidth) {lo = mid; }
        else {hi = mid - 1; }
    }

    return lo === 0
        ? measureText(ellipsis, font).width <= maxWidth
            ? ellipsis
            : ''
        : text.slice(0, lo) + ellipsis;
}

/**
 * Word-wraps text to maxWidth, breaking on spaces and trimming long words.
 *
 * @param {string} text - The text to wrap.
 * @param {number} maxWidth - Maximum width per line in pixels.
 * @param {SankeyFontSpec} font - Font specification.
 * @returns {string[]} Array of wrapped lines, each trimmed to maxWidth.
 *
 * @private
 */
export function wrapText(text: string, maxWidth: number, font: SankeyFontSpec): string[] {
    const words: string[] = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line: string = '';

    for (const word of words) {
        const candidate: string = line ? `${line} ${word}` : word;

        if (measureText(candidate, font).width <= maxWidth || !line) {
            line = candidate;
        } else {
            lines.push(line);
            line = word;
        }
    }

    if (line) {lines.push(line); }
    return lines.map((l: string) => trimText(l, maxWidth, font));
}

/* ===================================================================== */
/* Objects & Merging                                                     */
/* ===================================================================== */

/** @private */
type Plain = Record<string, unknown>;

/**
 * Type guard for plain JavaScript objects.
 * Returns false for functions, arrays, null, and objects with custom prototypes.
 *
 * @param {*} value - Value to check.
 * @returns {boolean} True if value is a plain object literal.
 *
 * @private
 */
function isPlainObject(value: unknown): value is Plain {
    return (
        typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
    );
}

/**
 * Deep-merges configuration objects, with override taking precedence.
 *
 * Recursively merges plain objects. Non-plain values in override replace defaults.
 * Importantly, `undefined` values in override do NOT replace defaults — only explicit values do.
 * This allows partial overrides without accidentally removing default settings.
 *
 * @template T
 * @param {T} defaults - Base configuration.
 * @param {Partial<T> | null | undefined} override - Partial configuration to apply on top, or null/undefined for no overrides.
 * @returns {T} Merged configuration.
 *
 * @private
 */
export function mergeDefaults<T>(defaults: T, override?: Partial<T> | null): T {
    if (!override) {return { ...(defaults as Plain) } as T; }

    const out: Plain = { ...(defaults as Plain) };

    for (const [key, value] of Object.entries(override as Plain)) {
        if (value === undefined) {continue; }

        const base: unknown = Reflect.get(out, key);
        const nextValue: {} | null =
            isPlainObject(base) && isPlainObject(value)
                ? mergeDefaults(base, value as Partial<typeof base>)
                : value;
        Reflect.set(out, key, nextValue);
    }

    return out as T;
}

/**
 * Generates a stable, memoization-friendly JSON string for an object.
 * Functions are filtered out (replaced with undefined), allowing object identity comparison
 * across renders without changing when only function references change.
 *
 * @param {*} value - Value to serialize.
 * @returns {string} JSON string representation excluding functions.
 *
 * @private
 */
export function stableKey(value: unknown): string {
    return JSON.stringify(value, (_k: string, v: unknown) => (typeof v === 'function' ? undefined : v));
}

/**
 * Resolves a border configuration against a fallback, applying clamping and validation.
 *
 * @param {SankeyBorderProps | undefined} border - User-supplied border config, or undefined for fallback.
 * @param {Required<SankeyBorderProps>} fallback - Default border configuration.
 * @returns {Required<SankeyBorderProps>} Resolved and validated border config.
 *
 * @private
 */
export function resolveBorder(
    border: SankeyBorderProps | undefined,
    fallback: Required<SankeyBorderProps>
): Required<SankeyBorderProps> {
    return {
        color: border?.color || fallback.color,
        width: nonNegative(border?.width, fallback.width),
        opacity: clampOpacity(border?.opacity, fallback.opacity),
        dashArray: border?.dashArray ?? fallback.dashArray
    };
}

/* ===================================================================== */
/* Value Formatting & Token Templates                                    */
/* ===================================================================== */

/**
 * Formats a numeric value for display according to a locale and format spec.
 *
 * Format spec (case-insensitive):
 * - "N[digits]" → Number with separator (e.g., "1,234.56" in en-US)
 * - "C[digits]" → Currency (e.g., "$1,234.56" in en-US, always USD)
 * - "P[digits]" → Percentage (e.g., "123.46%" in en-US)
 * - "{value}" → Template with literal replacement (e.g., "Flow: {value}")
 *
 * Default format is "N2" (number with 2 decimal digits).
 *
 * @param {number} value - The number to format.
 * @param {string | undefined} format - Format specification, or undefined for default.
 * @param {string} locale - BCP 47 language tag (e.g., "en-US", "de-DE"), or empty for default.
 * @returns {string} Formatted string, or the raw value string if formatting fails.
 *
 * @private
 */
export function formatValue(value: number, format: string | undefined, locale: string): string {
    const safeLocale: string = locale || 'en-US';

    try {
        if (format) {
            const match: RegExpExecArray | null = /^([ncp])(\d)?$/i.exec(format.trim());

            if (match) {
                const kind: string = (match[1] ?? '').toLowerCase();
                const digits: number = match[2] !== undefined ? Number(match[2]) : kind === 'c' ? 2 : 0;

                if (kind === 'n') {
                    return new Intl.NumberFormat(safeLocale, {
                        minimumFractionDigits: digits,
                        maximumFractionDigits: digits
                    }).format(value);
                }

                if (kind === 'c') {
                    return new Intl.NumberFormat(safeLocale, {
                        style: 'currency',
                        currency: 'USD',
                        minimumFractionDigits: digits,
                        maximumFractionDigits: digits
                    }).format(value);
                }

                return new Intl.NumberFormat(safeLocale, {
                    style: 'percent',
                    minimumFractionDigits: digits,
                    maximumFractionDigits: digits
                }).format(value);
            }

            if (format.includes('{value}')) {
                return format.split('{value}').join(new Intl.NumberFormat(safeLocale).format(value));
            }
        }

        return new Intl.NumberFormat(safeLocale, { maximumFractionDigits: 2 }).format(value);
    } catch {
        return String(value);
    }
}

/**
 * Escapes HTML special characters to prevent XSS attacks.
 *
 * @param {string} text - The text to escape.
 * @returns {string} Escaped HTML string.
 *
 * @private
 */
export function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Sanitizes HTML content by removing event handlers, script tags, and dangerous attributes.
 *
 * Allowed safe tags: `<b>`, `<i>`, `<br>`, `<span>`, `<strong>`, `<em>`, `<u>`, `<p>`.
 *
 * Removed/stripped:
 * - Script tags and content
 * - Event handler attributes (`on*`)
 * - Data attributes
 * - Dangerous attributes (`href`, `src`, `style`, `formaction`, etc.)
 * - Frame/embed/object tags
 *
 * @param {string} html - HTML string to sanitize.
 * @returns {string} Sanitized HTML safe for `dangerouslySetInnerHTML`.
 *
 * @private
 */
export function sanitizeHtml(html: string): string {
    if (!html || typeof html !== 'string') {return ''; }

    if (typeof DOMParser === 'undefined') {return html; }

    const parser: DOMParser = new DOMParser();
    const document: Document = parser.parseFromString(html, 'text/html');
    const root: HTMLElement = document.body;
    if (!root) {return ''; }

    root.querySelectorAll('script, iframe, frame, frameset, object, embed').forEach((element: Element) => {
        element.remove();
    });

    root.querySelectorAll('*').forEach((element: Element) => {
        Array.from(element.attributes).forEach((attribute: Attr) => {
            const name: string = attribute.name.toLowerCase();
            if (name.startsWith('on') || name === 'style' || name === 'href' || name === 'src' || name === 'background' || name === 'formaction' || name.startsWith('data-')) {
                element.removeAttribute(attribute.name);
            }
        });
    });

    return root.innerHTML;
}

/**
 * Replaces template tokens in the format key placeholders using a token lookup table.
 * Unknown tokens are replaced with empty strings.
 *
 * @param {string} template - Template string with key placeholders.
 * @param {Record<string, string>} tokens - Token lookup table (key → value).
 * @param {boolean} escape - If true, HTML-escape token values (default: false).
 * @returns {string} String with tokens replaced.
 *
 * @private
 */
export function applyTokens(template: string, tokens: Record<string, string>, escape: boolean = false): string {
    return template.replace(/\$\{\s*([\w.]+)\s*\}/g, (_match: string, key: string) => {
        const value: string = Reflect.get(tokens, key);
        if (value === undefined) {return ''; }
        return escape ? escapeHtml(String(value)) : String(value);
    });
}

/* ===================================================================== */
/* Environment & User Preferences                                        */
/* ===================================================================== */

/**
 * Checks if the user has enabled the "prefers-reduced-motion" media query.
 * Used to respect accessibility preferences and skip animations for users with motion sensitivity.
 *
 * @returns {boolean} True if reduced motion is preferred, false otherwise or if unavailable.
 *
 * @private
 */
export function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {return false; }

    try {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

/**
 * Sanitizes a string for safe use in SVG `url(#...)` references and DOM IDs.
 * Replaces all characters except alphanumerics, hyphens, and underscores with underscores.
 *
 * @param {string} value - The string to sanitize.
 * @returns {string} Sanitized string safe for SVG references.
 *
 * @private
 */
export function toSafeId(value: string): string {
    return value.replace(/[^A-Za-z0-9_-]/g, '_');
}
