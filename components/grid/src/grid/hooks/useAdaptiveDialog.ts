import { useEffect, useState } from 'react';
import { useGridComputedProvider } from '../contexts/GridProviders';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';


// Keep in sync with $grid-adaptive-breakpoint in react-themes/styles/grid/grid/_*-definition.scss.
const ADAPTIVE_MAX_WIDTH_FALLBACK: number = 769;

export interface AdaptiveDialogConfig {
    isAdaptive: boolean;
    dialogStyle: { [key: string]: string | number } | undefined;
    dialogTarget: HTMLElement | null | undefined;
}

/**
 * Resolves the adaptive dialog configuration for the current grid.
 *
 * Adaptive full-screen dialogs are applied only when BOTH the grid runs with
 * `adaptiveSettings.enabled` AND the grid's rendered width is at or below the
 * adaptive breakpoint (mirroring the adaptive pager behavior), so wide-screen
 * adaptive grids keep their normal positioned dialogs.
 *
 * When `adaptiveSettings.dialogTarget` is provided, full-screen dialogs render
 * inside that container instead of the document body.
 *
 * @private
 * @returns {AdaptiveDialogConfig} Adaptive dialog state for dialog rendering.
 */
const useAdaptiveDialog: () => AdaptiveDialogConfig = (): AdaptiveDialogConfig => {
    const { adaptiveSettings, element } = useGridComputedProvider();
    const isAdaptiveEnabled: boolean = !!adaptiveSettings?.enabled;
    const measure: () => boolean = (): boolean => {
        const gridElement: HTMLElement | null | undefined =
            element?.closest?.('.sf-grid') ?? element ?? null;
        if (!isAdaptiveEnabled || isNullOrUndefined(gridElement)) {
            return false;
        }
        const parsedBreakpoint: number = parseInt(getComputedStyle(gridElement).getPropertyValue('--sf-adaptive-max-width'), 10);
        return gridElement.getBoundingClientRect().width <= (isNaN(parsedBreakpoint) ? ADAPTIVE_MAX_WIDTH_FALLBACK : parsedBreakpoint);
    };
    // Lazy initial measure: dialogs open after the grid is mounted, so the very first
    // render is already adaptive (no desktop-dialog flash before switching layouts).
    const [isNarrow, setIsNarrow] = useState<boolean>(measure);

    useEffect((): void => {
        const gridElement: HTMLElement | null | undefined =
            element?.closest?.('.sf-grid') ?? element ?? null;
        if (!isAdaptiveEnabled || isNullOrUndefined(gridElement) || typeof ResizeObserver === 'undefined') {
            return;
        }
        setIsNarrow(measure());
        const observer: ResizeObserver = new ResizeObserver((): void => {
            setIsNarrow(measure());
        });
        observer.observe(gridElement);
        return observer.disconnect.bind(observer);
    }, [isAdaptiveEnabled, element]);

    const isAdaptive: boolean = isAdaptiveEnabled && isNarrow;

    // Resolve the configured dialog target: an element instance or a selector string
    // (e.g. '.sf-mobile-content') matched against the document once mounted.
    const configuredTarget: HTMLElement | string | null | undefined = adaptiveSettings?.dialogTarget;
    const resolveTarget: (configured: HTMLElement | string | null | undefined) => HTMLElement | null =
        (configured: HTMLElement | string | null | undefined): HTMLElement | null => {
            if (typeof configured === 'string') {
                return (document.querySelector(configured) as HTMLElement | null);
            }
            return configured ?? null;
        };
    const resolvedTarget: HTMLElement | null | undefined = isAdaptive ?
        (resolveTarget(configuredTarget) ?? document.body) : undefined;

    // When a custom container is provided, position the dialog absolutely within it
    // (fixed positioning escapes any containing block); body targets keep fixed.
    const customTarget: boolean = isAdaptive && !!resolvedTarget && resolvedTarget !== document.body;
    const dialogStyle: { [key: string]: string | number } | undefined = isAdaptive ?
        (customTarget ?
            { width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%',
                zIndex: 10000, position: 'absolute', top: 0, left: 0, bottom: 0, right: 0 } :
            { width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%',
                zIndex: 10000, position: 'fixed', top: 0, left: 0 }) : undefined;

    return { isAdaptive, dialogStyle, dialogTarget: resolvedTarget };
};

export { useAdaptiveDialog };
