/**
 * Pie-Chart Legend Data Models and Cache
 * Provides interfaces for legend configuration, cache management, and validation.
 *
 * @private
 */

import { PieLegendLayoutState } from './PieLegendLayout';

/**
 * Configuration for pie-chart legend layout calculation.
 *
 * @private
 */
export interface PieLegendLayoutConfig {
    layout?: 'Horizontal' | 'Vertical' | 'Auto';
    maximumColumns?: number;
    fixedWidth?: boolean;
    itemPadding?: number;
    legendAlignment?: 'Near' | 'Center' | 'Far';
    availableWidth?: number;
    availableHeight?: number;
}

/**
 * Cache key for memoized legend layout calculations.
 *
 * @private
 */
export interface PieLegendCacheKey {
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
 * Cache entry for a legend layout calculation.
 *
 * @private
 */
export interface PieLegendCacheEntry {
    key: PieLegendCacheKey;
    value: PieLegendLayoutState;
    timestamp: number;
}

/**
 * Result of a legend layout calculation operation.
 *
 * @private
 */
export interface PieLegendCalculationResult {
    success: boolean;
    layoutState?: PieLegendLayoutState;
    error?: string;
}

/**
 * Creates a cache key for a pie-chart legend layout calculation.
 *
 * @param {number} itemCount - Total number of legend items.
 * @param {PieLegendLayoutConfig} config - Layout configuration.
 * @returns {PieLegendCacheKey} Cache key used for memoized lookups.
 * @private
 */
export function createPieLegendCacheKey(
    itemCount: number,
    config: PieLegendLayoutConfig
): PieLegendCacheKey {
    return {
        itemCount,
        availableWidth: config.availableWidth || 0,
        availableHeight: config.availableHeight || 0,
        layout: config.layout,
        maximumColumns: config.maximumColumns,
        fixedWidth: config.fixedWidth || false,
        itemPadding: config.itemPadding || 0,
        legendAlignment: config.legendAlignment
    };
}

/**
 * Compares two pie-chart legend cache keys for equality.
 *
 * @param {PieLegendCacheKey} key1 - First cache key.
 * @param {PieLegendCacheKey} key2 - Second cache key.
 * @returns {boolean} True when both keys represent the same layout state.
 * @private
 */
export function arePieLegendCacheKeysEqual(
    key1: PieLegendCacheKey,
    key2: PieLegendCacheKey
): boolean {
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
 * Simple LRU (Least Recently Used) cache for pie-chart legend layout calculations.
 *
 * @private
 */
export class PieLegendLayoutCache {
    private entries: PieLegendCacheEntry[] = [];
    private maxSize: number = 10;

    /**
     * Creates a new pie-chart legend layout cache.
     *
     * @param {number} [maxSize=10] - Maximum cache size.
     */
    constructor(maxSize: number = 10) {
        this.maxSize = Math.max(1, maxSize);
    }

    /**
     * Retrieves a cached layout state if the key exists.
     *
     * @param {PieLegendCacheKey} key - Cache lookup key.
     * @returns {PieLegendLayoutState | null} Cached layout state or null when missing.
     */
    get(key: PieLegendCacheKey): PieLegendLayoutState | null {
        const entry: PieLegendCacheEntry | undefined = this.entries.find(
            (e: PieLegendCacheEntry) => arePieLegendCacheKeysEqual(e.key, key)
        );

        if (!entry) {
            return null;
        }

        // Move to end (most recently used)
        this.entries = this.entries.filter((e: PieLegendCacheEntry) => e !== entry);
        this.entries.push(entry);

        return entry.value;
    }

    /**
     * Stores a layout state in the cache.
     *
     * @param {PieLegendCacheKey} key - Cache key.
     * @param {PieLegendLayoutState} value - Layout state to cache.
     * @returns {void}
     */
    set(key: PieLegendCacheKey, value: PieLegendLayoutState): void {
        // Remove existing entry if present
        this.entries = this.entries.filter(
            (e: PieLegendCacheEntry) => !arePieLegendCacheKeysEqual(e.key, key)
        );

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

    /**
     * Clears all cached entries.
     *
     * @returns {void}
     */
    clear(): void {
        this.entries = [];
    }

    /**
     * Gets the current number of cached entries.
     *
     * @returns {number} Number of entries.
     */
    size(): number {
        return this.entries.length;
    }
}

/**
 * Creates the default pie-chart legend layout configuration.
 *
 * @returns {PieLegendLayoutConfig} Default configuration values.
 * @private
 */
export function createDefaultPieLegendConfig(): PieLegendLayoutConfig {
    return {
        layout: 'Auto',
        maximumColumns: undefined,
        fixedWidth: false,
        itemPadding: 8,
        legendAlignment: 'Center',
        availableWidth: 300,
        availableHeight: 200
    };
}

/**
 * Validates a pie-chart legend layout configuration.
 *
 * @param {PieLegendLayoutConfig} config - Layout configuration to validate.
 * @returns {string[]} Validation errors, if any.
 * @private
 */
export function validatePieLegendConfig(config: PieLegendLayoutConfig): string[] {
    const errors: string[] = [];

    if (config.availableWidth && config.availableWidth < 0) {
        errors.push('availableWidth must be non-negative');
    }

    if (config.availableHeight && config.availableHeight < 0) {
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
