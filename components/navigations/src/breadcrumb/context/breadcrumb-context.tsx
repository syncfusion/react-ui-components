import { createContext, useContext, type Context, type ReactNode, type FC } from 'react';
import type { BreadcrumbContextValue } from '../internal-types';

/**
 * Specifies the React context shared between `<Breadcrumb>` parts.
 *
 * @private
 */
export const BreadcrumbContext: Context<BreadcrumbContextValue | undefined> =
    createContext<BreadcrumbContextValue | undefined>(undefined);

/**
 * Specifies the `BreadcrumbContextProvider` component props.
 *
 * @private
 */
export interface BreadcrumbContextProviderProps {
    value: BreadcrumbContextValue;
    children: ReactNode;
}

export const BreadcrumbContextProvider: FC<BreadcrumbContextProviderProps> =
    (props: BreadcrumbContextProviderProps): ReactNode => (
        <BreadcrumbContext.Provider value={props.value}>
            {props.children}
        </BreadcrumbContext.Provider>
    );

BreadcrumbContextProvider.displayName = 'BreadcrumbContextProvider';

export const useBreadcrumbContext: () => BreadcrumbContextValue = (): BreadcrumbContextValue => {
    const ctx: BreadcrumbContextValue | undefined = useContext(BreadcrumbContext);
    if (ctx === undefined) {
        throw new Error('useBreadcrumbContext must be used within a Breadcrumb component.');
    }
    return ctx;
};
