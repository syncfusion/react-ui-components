import { useRef, useCallback, useEffect } from 'react';
import { PendingHighlight } from '../types/change-highlight.interfaces';
import { CellChangeHighlightStartEventArgs, CellChangeHighlightCompleteEventArgs, ChangeHighlightSettings } from '../types/change-highlight.interfaces';
import { ChangeHighlightService } from '../services/change-highlight.service';

/**
 * Hook for managing cell change highlighting.
 * Provides service instance and utilities for tracking value changes and firing events.
 *
 * @returns {Object} - The change highlight service and related utilities.
 */
export function useChangeHighlight<TData>(): {
    service: ChangeHighlightService;
    scheduleHighlight: (rowKey: string | number, field: string, previousValue: unknown, currentValue: unknown, rowData: TData,
        settings: ChangeHighlightSettings, onCellChangeHighlightStart?: (args: CellChangeHighlightStartEventArgs<TData>) => void,
        onCellChangeHighlightComplete?: (args: CellChangeHighlightCompleteEventArgs<TData>) => void, cellElement?: HTMLElement) => void;
    hasPendingHighlight: (rowKey: string | number, field: string) => boolean;
    getPendingHighlight: (rowKey: string | number, field: string) => PendingHighlight<TData> | undefined;
    detectValueChange: (previousValue: unknown, currentValue: unknown) => boolean;
    clear: () => void;
} {
    const serviceRef: React.RefObject<ChangeHighlightService> = useRef(new ChangeHighlightService());

    // Clean up on unmount
    useEffect(() => {
        return () => {
            serviceRef.current.clear();
        };
    }, []);

    const scheduleHighlight: (rowKey: string | number, field: string, previousValue: unknown, currentValue: unknown, rowData: TData,
        settings: ChangeHighlightSettings, onCellChangeHighlightStart?: (args: CellChangeHighlightStartEventArgs<TData>) => void,
        onCellChangeHighlightComplete?: (args: CellChangeHighlightCompleteEventArgs<TData>) => void, cellElement?: HTMLElement) => void =
      useCallback((rowKey: string | number, field: string, previousValue: unknown, currentValue: unknown, rowData: TData,
                   settings: ChangeHighlightSettings | undefined,
                   onCellChangeHighlightStart?: (args: CellChangeHighlightStartEventArgs<TData>) => void,
                   onCellChangeHighlightComplete?: (args: CellChangeHighlightCompleteEventArgs<TData>) => void, cellElement?: HTMLElement
      ) => {
          serviceRef.current.scheduleHighlight(rowKey, field, previousValue, currentValue, rowData, settings, onCellChangeHighlightStart,
                                               onCellChangeHighlightComplete, cellElement
          );
      }, []);

    const hasPendingHighlight: (rowKey: string | number, field: string) => boolean =
    useCallback((rowKey: string | number, field: string): boolean => {
        return serviceRef.current.hasPendingHighlight(rowKey, field);
    }, []);

    const getPendingHighlight: (rowKey: string | number, field: string) => PendingHighlight<TData> | undefined =
    useCallback((rowKey: string | number, field: string): PendingHighlight<TData> | undefined => {
        return serviceRef.current.getPendingHighlight<TData>(rowKey, field);
    }, []);

    const detectValueChange: (previousValue: unknown, currentValue: unknown) => boolean =
    useCallback((previousValue: unknown, currentValue: unknown): boolean => {
        return serviceRef.current.detectValueChange(previousValue, currentValue);
    }, []);

    const clear: () => void = useCallback(() => {
        serviceRef.current.clear();
    }, []);

    return { service: serviceRef.current, scheduleHighlight, hasPendingHighlight, getPendingHighlight, detectValueChange, clear };
}
