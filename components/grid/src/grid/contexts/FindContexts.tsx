import { Context, createContext, RefObject } from 'react';
import { FindAPI, FindMatch } from '../types/find.interfaces';
import { GridRef } from '../types/grid.interfaces';
import { PageSettings } from '../types/page.interfaces';

/**
 * Identifies the Find state and rendered grid currently being produced.
 *
 * @private
 */
export interface FindGridContextValue {
    findModule?: FindAPI;
    gridRef: RefObject<GridRef<unknown>>;
    gridId: string;
    pageSettings?: Pick<PageSettings, 'enabled' | 'pageSize'>;
    findState: {
        query: string;
        matches: FindMatch[];
        activeMatchIndex: number;
        caseSensitive: boolean;
        searchDetail: boolean;
    };
}

/**
 * Provides the current Find grid to its rendered content.
 *
 * @private
 */
export const FindGridContext: Context<FindGridContextValue | null> =
    createContext<FindGridContextValue | null>(null);

/**
 * Identifies an expanded detail template and its parent row.
 *
 * @private
 */
export interface FindDetailTemplateContextValue extends FindGridContextValue {
    templateId: string;
    parentRecord: unknown;
    rowIndex: number;
}

/**
 * Provides parent Find state to Grids rendered by a detail-row template.
 *
 * @private
 */
export const FindDetailTemplateContext: Context<FindDetailTemplateContextValue | null> =
    createContext<FindDetailTemplateContextValue | null>(null);
