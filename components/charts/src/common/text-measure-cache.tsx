/**
 * Text measurement cache shared by the Chart and the Pie Chart components.
 *
 * Measuring text adds an element to the document and reads its size, which forces the browser to lay out the whole
 * page. The series animations recompute the data labels on every frame with the same label texts, so measuring them
 * again on every frame forced several page layouts per frame and chart. With many charts on a page the cost of a
 * frame grew with the number of charts and the size of the page, and the animation became slow.
 *
 * The animation frames therefore measure within a cache (see `runWithTextMeasureCache`): each distinct text and font
 * is measured once and the size is reused by the later frames. Outside such a call no cache is used, and the final
 * frame of an animation is measured without the cache, so the settled layout always uses fresh measurements.
 *
 * @private
 */

/**
 * A measured text size.
 *
 * @private
 */
export interface MeasuredTextSize {
    /** The width of the text. */
    width: number;
    /** The height of the text. */
    height: number;
}

/**
 * A text measurement cache, keyed by the text and its resolved font.
 *
 * @private
 */
export type TextMeasureCache = Map<string, MeasuredTextSize>;

/**
 * The text measurement cache in use, or `null` when text is measured without a cache (the default).
 */
let activeTextMeasureCache: TextMeasureCache | null = null;

/**
 * Runs a callback with a text measurement cache. Within the callback, the chart `measureText` functions measure
 * each distinct text and font once and reuse the size afterwards.
 *
 * @param {TextMeasureCache} cache - The cache to use. The caller owns it, and clears it when the sizes may be stale.
 * @param {Function} callback - The work to run.
 * @returns {*} The value returned by the callback.
 * @private
 */
export function runWithTextMeasureCache<T>(cache: TextMeasureCache, callback: () => T): T {
    const previousCache: TextMeasureCache | null = activeTextMeasureCache;
    activeTextMeasureCache = cache;
    try {
        return callback();
    } finally {
        activeTextMeasureCache = previousCache;
    }
}

/**
 * Returns a measured size from the active cache when there is one, otherwise by measuring it.
 *
 * @param {Array} keyParts - Every input the measurement depends on. Two measurements share a cache entry only when all
 * their key parts are equal.
 * @param {Function} measure - Measures in the document.
 * @returns {MeasuredTextSize} The measured size.
 * @private
 */
export function measureWithCache(keyParts: (string | number | undefined)[], measure: () => MeasuredTextSize): MeasuredTextSize {
    const cache: TextMeasureCache | null = activeTextMeasureCache;
    if (!cache) {
        return measure();
    }
    const key: string = keyParts.map((part: string | number | undefined) => String(part)).join('\u0000');
    let size: MeasuredTextSize | undefined = cache.get(key);
    if (!size) {
        size = measure();
        cache.set(key, { width: size.width, height: size.height });
    }
    return { width: size.width, height: size.height };
}

/**
 * Returns the size of a text, from the active cache when there is one, otherwise by measuring it.
 *
 * @param {string} text - The text.
 * @param {string} fontStyle - The resolved font style.
 * @param {string} fontWeight - The resolved font weight.
 * @param {string} fontSize - The resolved font size.
 * @param {string} fontFamily - The resolved font family.
 * @param {Function} measure - Measures the text in the document.
 * @returns {MeasuredTextSize} The size of the text.
 * @private
 */
export function measureTextWithCache(text: string, fontStyle: string, fontWeight: string, fontSize: string, fontFamily: string,
                                     measure: () => MeasuredTextSize): MeasuredTextSize {
    return measureWithCache(['text', text, fontStyle, fontWeight, fontSize, fontFamily], measure);
}
