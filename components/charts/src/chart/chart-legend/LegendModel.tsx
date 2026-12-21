import { LegendLayoutState } from '../base/interfaces';
import { LegendLayout, ChartLegendAlignment } from '../../common';
import { ChartSizeProps } from '../chart-area/chart-interfaces';

/**
 * Internal representation of a legend item before layout calculation.
 */
export interface InternalLegendItem {
    id: string;
    index: number;
    text: string;
    seriesName?: string;
    seriesIndex?: number;
    visible: boolean;
    size?: ChartSizeProps;
}

/**
 * Configuration for legend layout calculation.
 */
export interface LegendLayoutConfig {
    // Layout mode
    layout?: LegendLayout;
    maximumColumns?: number;
    // Sizing
    fixedWidth?: boolean;
    itemPadding?: number;
    // Alignment
    legendAlignment?: ChartLegendAlignment;
    // Container dimensions
    availableWidth: number;
    availableHeight: number;
    // Font info for text measurement
    fontSize?: number;
    fontFamily?: string;
}

/**
 * Result of a layout calculation operation.
 */
export interface LayoutCalculationResult {
    success: boolean;
    layoutState?: LegendLayoutState;
    error?: string;
}

/**
 * Cache key for memoized layout calculations.
 */
export interface LayoutCacheKey {
    itemCount: number;
    availableWidth: number;
    availableHeight: number;
    layout?: string;
    maximumColumns?: number;
    fixedWidth: boolean;
    itemPadding: number;
    legendAlignment?: string;
}

/**
 * Cache entry for layout calculations.
 */
export interface LayoutCacheEntry {
    key: LayoutCacheKey;
    value: LegendLayoutState;
    timestamp: number;
}

/**
 * Configuration for legend template rendering.
 */
export interface LegendTemplateConfig {
    containerWidth?: number;
    containerHeight?: number;
    measureMode?: 'estimate' | 'measure';
}

/**
 * Result of resolving a legend item's template content.
 */
export interface TemplateResolveResult {
    text: string;
    content: string | HTMLElement | null;
    type: 'text' | 'html' | 'hidden';
    size: ChartSizeProps;
}

/**
 * Represents the state of legend animation/transition.
 */
export interface LegendAnimationState {
    isAnimating: boolean;
    fromLayout?: LegendLayoutState;
    toLayout?: LegendLayoutState;
    startTime?: number;
    duration?: number;
}

/**
 * Represents hit test information for a legend item.
 */
export interface LegendHitTest {
    itemIndex: number;
    x: number;
    y: number;
    inside: boolean;
}

/**
 * Configuration for legend keyboard navigation.
 */
export interface LegendKeyboardConfig {
    enabled: boolean;
    loopAround: boolean;
    focusOnHover: boolean;
}

/**
 * Represents a single keyboard navigation event.
 */
export interface LegendKeyboardEvent {
    key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Enter' | 'Escape';
    currentIndex: number;
    newIndex: number;
}


/**
 * Creates a cache key for a legend layout calculation.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {LegendLayoutConfig} config - Layout configuration.
 * @returns {LayoutCacheKey} Cache key used for memoized lookups.
 * @private
 */
export function createLayoutCacheKey(
    itemCount: number,
    config: LegendLayoutConfig
): LayoutCacheKey {
    return {
        itemCount,
        availableWidth: config.availableWidth,
        availableHeight: config.availableHeight,
        layout: config.layout,
        maximumColumns: config.maximumColumns,
        fixedWidth: config.fixedWidth || false,
        itemPadding: config.itemPadding || 0,
        legendAlignment: config.legendAlignment
    };
}


/**
 * Compares two layout cache keys for equality.
 *
 * @param {LayoutCacheKey} key1 - First cache key.
 * @param {LayoutCacheKey} key2 - Second cache key.
 * @returns {boolean} True when both keys represent the same layout state.
 * @private
 */
export function areLayoutCacheKeysEqual(key1: LayoutCacheKey, key2: LayoutCacheKey): boolean {
    return (
        key1.itemCount === key2.itemCount &&
        key1.availableWidth === key2.availableWidth &&
        key1.availableHeight === key2.availableHeight &&
        key1.layout === key2.layout &&
        key1.maximumColumns === key2.maximumColumns &&
        key1.fixedWidth === key2.fixedWidth &&
        key1.itemPadding === key2.itemPadding &&
        key1.legendAlignment === key2.legendAlignment
    );
}

/**
 * Simple LRU (Least Recently Used) cache for layout calculations.
 *
 * @private
 */
export class LayoutCache {
    private entries: LayoutCacheEntry[] = [];
    private maxSize: number = 10;

    constructor(maxSize: number = 10) {
        this.maxSize = Math.max(1, maxSize);
    }

    /**
     * Retrieves a cached layout state if the key exists.
     *
     * @param {LayoutCacheKey} key - Cache lookup key.
     * @returns {LegendLayoutState | null} Cached layout state or null when missing.
     */
    get(key: LayoutCacheKey): LegendLayoutState | null {
        const entry: LayoutCacheEntry | undefined = this.entries.find((e: LayoutCacheEntry) => areLayoutCacheKeysEqual(e.key, key));

        if (!entry) {
            return null;
        }

        // Move to end (most recently used)
        this.entries = this.entries.filter((e: LayoutCacheEntry) => e !== entry);
        this.entries.push(entry);

        return entry.value;
    }

    /**
     * Stores a layout state in the cache.
     *
     * @param {LayoutCacheKey} key - Cache key.
     * @param {LegendLayoutState} value - Layout state to cache.
     * @returns {void}
     */
    set(key: LayoutCacheKey, value: LegendLayoutState): void {
        // Remove existing entry if present
        this.entries = this.entries.filter((e: LayoutCacheEntry) => !areLayoutCacheKeysEqual(e.key, key));

        // Add new entry
        this.entries.push({
            key,
            value,
            timestamp: Date.now()
        });

        // Remove oldest entry if cache is full
        if (this.entries.length > this.maxSize) {
            this.entries.shift();
        }
    }

    clear(): void {
        this.entries = [];
    }

    size(): number {
        return this.entries.length;
    }
}

/**
 * Creates the default legend layout configuration.
 *
 * @returns {LegendLayoutConfig} Default configuration values.
 * @private
 */
export function createDefaultLegendConfig(): LegendLayoutConfig {
    return {
        layout: 'Auto',
        maximumColumns: undefined,
        fixedWidth: false,
        itemPadding: 8,
        legendAlignment: 'Center',
        availableWidth: 300,
        availableHeight: 200,
        fontSize: 12,
        fontFamily: 'sans-serif'
    };
}


/**
 * Creates a default internal legend item.
 *
 * @param {number} index - Item index.
 * @param {string} text - Item text.
 * @returns {InternalLegendItem} Newly created internal item.
 * @private
 */
export function createDefaultInternalItem(
    index: number,
    text: string
): InternalLegendItem {
    return {
        id: `legend-item-${index}`,
        index,
        text,
        seriesName: undefined,
        seriesIndex: undefined,
        visible: true,
        size: undefined
    };
}


/**
 * Validates a legend layout configuration.
 *
 * @param {LegendLayoutConfig} config - Layout configuration to validate.
 * @returns {string[]} Validation errors, if any.
 * @private
 */
export function validateLegendConfig(config: LegendLayoutConfig): string[] {
    const errors: string[] = [];

    if (config.availableWidth < 0) {
        errors.push('availableWidth must be non-negative');
    }

    if (config.availableHeight < 0) {
        errors.push('availableHeight must be non-negative');
    }

    if (config.itemPadding && config.itemPadding < 0) {
        errors.push('itemPadding must be non-negative');
    }

    if (config.maximumColumns && config.maximumColumns <= 0) {
        errors.push('maximumColumns must be positive');
    }

    return errors;
}
