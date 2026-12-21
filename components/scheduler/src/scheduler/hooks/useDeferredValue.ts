import * as React from 'react';

/**
 * Version-safe `useDeferredValue`: uses React's own hook when available (React 18+)
 * and falls back to an identity pass-through on React 17 and below.
 * Resolved once at module load — the React version never changes at runtime.
 * On React 19 the optional `initialValue` is returned for the first render and the real value follows in a deferred pass;
 * React 18 and below ignore it and return `value` immediately.
 *
 * @private
 * @template T Type of the deferred value.
 * @param {T} value Value to defer.
 * @returns {T} Deferred value on React 18+, the original value on older versions.
 */
export const useDeferredValue: <T>(value: T, initialValue?: T) => T =
    typeof React.useDeferredValue === 'function'
        ? React.useDeferredValue
        : function <T>(value: T): T {
            return value;
        };
