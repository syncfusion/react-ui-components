import { Context, createContext } from 'react';
import type { ColumnProps } from '../types/column.interfaces';

/**
 * Coordinates the adaptive column-menu trigger with its stable header-table host.
 */
export interface AdaptiveColumnMenuContextValue {
    isAdaptive: boolean;
    activeColumnUid: string | null;
    openMenu: (
        column: ColumnProps,
        columnUid: string,
        target: HTMLElement,
        position: { top: number; left: number }
    ) => void;
    closeMenu: () => void;
    refreshTarget: (columnUid: string, target: HTMLElement | null) => void;
}

/**
 * Shares adaptive column-menu state between the header-table host and column cells.
 */
export const AdaptiveColumnMenuContext: Context<AdaptiveColumnMenuContextValue | null> =
    createContext<AdaptiveColumnMenuContextValue | null>(null);
