import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { SankeySize } from '../base/interfaces';
import { isAbsoluteSize, isDevelopment, resolveAbsoluteSize, sankeyWarn } from './helper';

/**
 * Input options for size resolution.
 *
 * @private
 */
export interface SankeySizeOptions {
    /** Raw `width` prop value, as supplied by the caller (may be undefined). */
    width: string | number | undefined;
    /** Raw `height` prop value, as supplied by the caller (may be undefined). */
    height: string | number | undefined;
    /** Package-level defaults applied when the prop is undefined. */
    defaults: { width: string | number; height: string | number };
    /** Pixel fallbacks substituted only when the default relative size cannot resolve. */
    fallbackPx: { width: number; height: number };
    /** Ref to the host element. The host's `parentElement` is observed too. */
    hostRef: RefObject<HTMLDivElement | null>;
}

/**
 * Result of size resolution, including final sizes and styling information.
 *
 * @private
 */
export interface SankeySizeResult {
    /** Final rendered size in pixels, after resolution, defaults, and fallbacks. */
    size: SankeySize;
    /** CSS value to apply to the host element (user's prop, default, or fallback px). */
    styleWidth: string;
    /** CSS value to apply to the host element (user's prop, default, or fallback px). */
    styleHeight: string;
    /** True only when a package default fallback was substituted because the default could not resolve. */
    fallback: { width: boolean; height: boolean };
    /**
     * Forces a synchronous re-measurement of the host and its parent. Use this when the
     * ResizeObserver may miss a change (e.g. an internal React state update that doesn't
     * change layout on its own). Returns the freshly-measured sizes for callers that want
     * to chain a layout re-render immediately.
     */
    remeasure: () => SankeySize;
}

/**
 * Pure single-axis size resolution logic (testable without React).
 *
 * Resolution precedence:
 *
 * 1. **Absolute value** (number, "500", "500px"):
 *    Use directly. Measurement is ignored — the caller was explicit.
 *
 * 2. **Relative value** ("100%", "50vh") AND host measured > 0:
 *    Use measurement. The "CSS resolved correctly" case.
 *
 * 3. **Host measured 0 AND parent measured > 0**:
 *    Use parent size. Handles rare cases where CSS percentage hasn't resolved
 *    yet (font swap, async parent layout) but parent has a definite size.
 *
 * 4. **Caller supplied nothing** (default takes effect) AND nothing resolved:
 *    Use `fallbackPx` and signal `usedFallback = true`. Only case with visible
 *    pixel substitution, because caller expressed no preference.
 *
 * 5. **Explicit relative value** AND nothing resolved:
 *    Return 0. Component stays at 0, dev-only warning fires. Explicit relative
 *    sizes are never silently coerced into fixed pixels.
 *
 * @param {string|number|undefined} userValue - User-supplied size (prop), or undefined for default.
 * @param {string|number} defaultValue - Package default when user supplies nothing.
 * @param {number} measured - Host element measured size (0 if unmeasured).
 * @param {number} parentMeasured - Parent element measured size (0 if unmeasured).
 * @param {number} fallbackPx - Pixel fallback (used only when all else fails and no explicit user value).
 * @returns {{ size: number, usedFallback: boolean }} Object with resolved size and fallback flag.
 * @private
 */
export function resolveAxisSize(
    userValue: string | number | undefined,
    defaultValue: string | number,
    measured: number,
    parentMeasured: number,
    fallbackPx: number
): { size: number; usedFallback: boolean } {
    // 1. Absolute value (number or pixel string)
    if (isAbsoluteSize(userValue ?? defaultValue)) {
        return { size: resolveAbsoluteSize(userValue ?? defaultValue) as number, usedFallback: false };
    }

    // 2. Relative value and host measured
    if (measured > 0) {
        return { size: measured, usedFallback: false };
    }

    // 3. Host measured 0 but parent measured
    if (parentMeasured > 0) {
        return { size: parentMeasured, usedFallback: false };
    }

    // 4. Caller supplied nothing (default takes effect)
    if (userValue === undefined) {
        return { size: fallbackPx, usedFallback: true };
    }

    // 5. Explicit relative value but nothing resolved
    return { size: 0, usedFallback: false };
}

/**
 * Hook to resolve size props and measurements into final rendered dimensions.
 *
 * Manages the complete measurement lifecycle:
 * - Host and parent element `ResizeObserver`
 * - `requestAnimationFrame` debounce to avoid thrashing
 * - Reset measurements when props change
 * - Apply size resolution logic (see `resolveAxisSize`)
 *
 * The hook handles all the complexity so consumers only pass options and get back
 * final sizes, CSS values, and a `remeasure` function for manual sync re-measurement.
 *
 * **Important**: Explicit user-supplied relative values (e.g., `height="100%"`) are
 * **never** silently coerced to pixels. If the value resolves to 0 (parent has no
 * definite size), the component stays at 0 and a single dev-mode warning is emitted.
 * Only fallback pixel substitution (when caller supplied nothing) is automatic.
 *
 * @param {SankeySizeOptions} options - Size resolution options.
 * @returns {SankeySizeResult} Size result including final sizes, CSS values, and remeasure function.
 *
 * @private
 */
export function useSankeySize(options: SankeySizeOptions): SankeySizeResult {
    const { width, height, defaults, fallbackPx, hostRef } = options;

    const [measured, setMeasured] = useState<SankeySize>({ width: 0, height: 0 });
    const [parentSize, setParentSize] = useState<SankeySize>({ width: 0, height: 0 });

    /**
     * Synchronously measures the host element and its parent.
     * Updates internal state only if measurements actually changed.
     *
     * @returns {{ host: SankeySize, parent: SankeySize }} Object with measured host and parent dimensions.
     */
    const measure: () => { host: SankeySize; parent: SankeySize } = useCallback((): { host: SankeySize; parent: SankeySize } => {
        const el: HTMLDivElement | null = hostRef.current;
        const host: SankeySize = { width: 0, height: 0 };
        const parent: SankeySize = { width: 0, height: 0 };

        if (!el) {return { host, parent }; }

        const rect: DOMRect = el.getBoundingClientRect();
        host.width = Math.floor(rect.width);
        host.height = Math.floor(rect.height);

        const parentEl: HTMLDivElement | null = el.parentElement as HTMLDivElement | null;
        if (parentEl) {
            const parentRect: DOMRect = parentEl.getBoundingClientRect();
            parent.width = Math.floor(parentRect.width);
            parent.height = Math.floor(parentRect.height);
        }

        // Update state only if measurements changed (avoid unnecessary renders)
        setMeasured((prev: SankeySize): SankeySize => (prev.width === host.width && prev.height === host.height ? prev : host));
        setParentSize((prev: SankeySize): SankeySize => (prev.width === parent.width && prev.height === parent.height ? prev : parent));

        return { host, parent };
    }, [hostRef]);

    // Reset measurements when the requested size changes so the next ResizeObserver
    // tick (or the initial measurement) is what feeds the resolver, not a stale
    // value from the previous prop. We also reset the warned-keys cache so the
    // dev-only warning fires again for the new value.
    const requestedKey: string = `${String(width ?? defaults.width)}|${String(height ?? defaults.height)}`;
    const lastKeyRef: { current: string } = useRef<string>(requestedKey);

    useEffect(() => {
        if (lastKeyRef.current === requestedKey) {return; }
        lastKeyRef.current = requestedKey;
        setMeasured({ width: 0, height: 0 });
        setParentSize({ width: 0, height: 0 });
    }, [requestedKey]);

    // Set up ResizeObserver for continuous measurement
    useLayoutEffect((): (() => void) | undefined => {
        measure();
        const el: HTMLDivElement | null = hostRef.current;

        if (!el || typeof ResizeObserver === 'undefined') {return undefined; }

        let frame: number = 0;
        const observer: ResizeObserver = new ResizeObserver((): void => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(measure);
        });

        observer.observe(el);
        const parentEl: HTMLElement | null = el.parentElement;
        if (parentEl) {observer.observe(parentEl); }

        return (): void => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [measure, hostRef]);

    // Resolve both axes
    const widthResult: { size: number; usedFallback: boolean } = resolveAxisSize(
        width,
        defaults.width,
        measured.width,
        parentSize.width,
        fallbackPx.width
    );
    const heightResult: { size: number; usedFallback: boolean } = resolveAxisSize(
        height,
        defaults.height,
        measured.height,
        parentSize.height,
        fallbackPx.height
    );

    // Dev-only warnings for unresolved relative sizes
    if (isDevelopment()) {
    // `sankeyWarn` deduplicates per message, so this fires at most once per
    // (axis, value) combination until `resetSankeyWarnings` is called.
        if (isRelativeUserValue(width) && measured.width === 0 && parentSize.width === 0) {
            const requested: string = String(width);
            sankeyWarn(
                `Sankey width prop "${requested}" resolved to 0; the parent element has no definite width. ` +
          'Set an explicit width on the parent, or pass a numeric / pixel value to the `width` prop.'
            );
        }

        if (isRelativeUserValue(height) && measured.height === 0 && parentSize.height === 0) {
            const requested: string = String(height);
            sankeyWarn(
                `Sankey height prop "${requested}" resolved to 0; the parent element has no definite height. ` +
          'Set an explicit height on the parent, or pass a numeric / pixel value to the `height` prop.'
            );
        }
    }

    // Determine CSS values for the host element
    const styleWidth: string = widthResult.usedFallback
        ? `${fallbackPx.width}px`
        : toCssValue(width, defaults.width);
    const styleHeight: string = heightResult.usedFallback
        ? `${fallbackPx.height}px`
        : toCssValue(height, defaults.height);

    /**
     * Forces a synchronous re-measurement and returns the newly-resolved sizes.
     * Useful when ResizeObserver might miss a change (e.g., internal state update).
     */
    const remeasure: () => SankeySize = useCallback((): SankeySize => {
        const { host, parent }: { host: SankeySize; parent: SankeySize } = measure();

        // Apply freshly-measured sizes synchronously to state so next render uses them
        setMeasured(host);
        setParentSize(parent);

        // Re-apply resolution on fresh measurements
        const w: { size: number; usedFallback: boolean } = resolveAxisSize(
            width,
            defaults.width,
            host.width,
            parent.width,
            fallbackPx.width
        );
        const h: { size: number; usedFallback: boolean } = resolveAxisSize(
            height,
            defaults.height,
            host.height,
            parent.height,
            fallbackPx.height
        );

        return { width: w.size, height: h.size };
    }, [measure, width, height, defaults, fallbackPx]);

    return {
        size: { width: widthResult.size, height: heightResult.size },
        styleWidth,
        styleHeight,
        fallback: { width: widthResult.usedFallback, height: heightResult.usedFallback },
        remeasure
    };
}

/**
 * Checks if a value is a user-supplied relative size that should trigger a dev warning if unresolved.
 *
 * @param {string|number|undefined} value - The value to check.
 * @returns {boolean} True if value is relative (not undefined, not absolute).
 * @private
 */
function isRelativeUserValue(value: string | number | undefined): boolean {
    // We warn only when the caller supplied a value (not undefined — that's the
    // default-fallback case, which has its own signal). And only when the value
    // depends on layout context to resolve — i.e. is not absolute.
    return value !== undefined && !isAbsoluteSize(value);
}

/**
 * Converts a size value to a CSS string for application to the host element.
 *
 * @param {string|number|undefined} value - The size value (number, string, or undefined).
 * @param {string|number} defaultValue - Default when value is undefined.
 * @returns {string} CSS string ("12px" or "100%").
 * @private
 */
function toCssValue(value: string | number | undefined, defaultValue: string | number): string {
    const v: string | number = value ?? defaultValue;
    return typeof v === 'number' ? `${v}px` : v;
}
