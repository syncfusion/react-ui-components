
import { useCallback, useRef, useEffect, useState, RefObject } from 'react';
import { DebounceState, SearchSettings } from '../types/search.interfaces';
import { UseImmediateSearchResult } from '../types/search.interfaces';

/**
 * Hook for managing immediate-mode toolbar search.
 *
 * Features:
 * - Coalesces rapid input changes
 * - Submits after configured delay without further input
 * - Allows explicit submission (Enter, Tab, button, clear)
 * - Cancels pending debounce on unmount
 *
 * @param {SearchSettings | undefined} searchSettings - Grid search settings
 * @param {Function} onSearch - Callback to invoke when search should be submitted
 * @returns {UseImmediateSearchResult} Utilities for toolbar input management
 */
export function useImmediateSearch(
    searchSettings: SearchSettings | undefined,
    onSearch: (value: string) => void
): UseImmediateSearchResult {
    const [pendingValue, setPendingValue] = useState<string>('');
    const debounceRef:  RefObject<DebounceState> = useRef<DebounceState>({
        timerId: null,
        lastValue: '',
        isPending: false
    });

    const isImmediateMode: boolean = searchSettings?.mode === 'Immediate';
    const delay: number = searchSettings?.immediateModeDelay ?? 1500;

    /**
     * Schedule a debounced search submission.
     * Cancels previous pending timer and schedules a new one.
     */
    const scheduleSearch: (value: string) => void = useCallback((value: string) => {
        const state: DebounceState = debounceRef.current;

        // Cancel previous timer
        if (state.timerId) {
            clearTimeout(state.timerId);
            state.timerId = null;
        }

        // Store value for later submission
        state.lastValue = value;
        state.isPending = true;
        setPendingValue(value);

        // Schedule submission after delay
        state.timerId = setTimeout(() => {
            state.timerId = null;
            state.isPending = false;
            setPendingValue('');
            onSearch(value);
        }, delay);
    }, [delay, onSearch]);

    /**
     * Submit immediately without waiting for debounce.
     * Cancels pending timer and submits now.
     */
    const submitImmediate: (value: string) => void = useCallback((value: string) => {
        const state: DebounceState = debounceRef.current;

        // Cancel pending timer
        if (state.timerId) {
            clearTimeout(state.timerId);
            state.timerId = null;
        }

        state.isPending = false;
        setPendingValue('');
        onSearch(value);
    }, [onSearch]);

    /**
     * Clear search and cancel pending debounce.
     */
    const clearSearch: () => void = useCallback(() => {
        const state: DebounceState = debounceRef.current;

        // Cancel pending timer
        if (state.timerId) {
            clearTimeout(state.timerId);
            state.timerId = null;
        }

        state.isPending = false;
        setPendingValue('');
        state.lastValue = '';
        onSearch('');
    }, [onSearch]);

    /**
     * Handle input change in immediate mode.
     * Schedules debounced submission or passes through for OnEnter mode.
     */
    const handleInputChange: (value: string) => void = useCallback((value: string) => {
        if (!isImmediateMode) {
            // OnEnter mode: just track value, don't search
            return;
        }

        if (value === '') {
            // Clear input immediately
            clearSearch();
        } else {
            // Schedule debounced search
            scheduleSearch(value);
        }
    }, [isImmediateMode, scheduleSearch, clearSearch]);

    /**
     * Handle explicit submission (Enter, Tab, button).
     */
    const handleExplicitSubmit: (value: string) => void = useCallback((value: string) => {
        if (isImmediateMode && debounceRef.current.isPending) {
            // Cancel pending debounce and submit now
            submitImmediate(value);
        } else {
            // OnEnter mode or no pending search
            onSearch(value);
        }
    }, [isImmediateMode, submitImmediate, onSearch]);

    /**
     * Handle Escape key (cancel and clear).
     */
    const handleEscape: () => void = useCallback(() => {
        clearSearch();
    }, [clearSearch]);

    /**
     * Check if a search is pending (for UI feedback).
     */
    const isPending: () => boolean = useCallback((): boolean => {
        return debounceRef.current.isPending;
    }, []);

    /**
     * Get pending value (for UI display).
     */
    const getPendingValue: () => string = useCallback((): string => {
        return pendingValue;
    }, [pendingValue]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            const state: DebounceState = debounceRef.current;
            if (state.timerId) {
                clearTimeout(state.timerId);
                state.timerId = null;
            }
        };
    }, []);

    return {
        handleInputChange, handleExplicitSubmit, handleEscape, clearSearch, submitImmediate, isPending,
        getPendingValue, isImmediateMode
    };
}
