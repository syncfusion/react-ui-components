import { createContext, useContext, type Context, type ReactNode, type FC } from 'react';
import type { BreadcrumbItemContextValue } from '../internal-types';

/**
 * Specifies the React context shared by a `<BreadcrumbItem>` with its children.
 *
 * @private
 */
export const BreadcrumbItemContext: Context<BreadcrumbItemContextValue | undefined> =
    createContext<BreadcrumbItemContextValue | undefined>(undefined);

/**
 * Specifies the `BreadcrumbItemContextProvider` component props.
 *
 * @private
 */
export interface BreadcrumbItemContextProviderProps {
    value: BreadcrumbItemContextValue;
    children: ReactNode;
}

export const BreadcrumbItemContextProvider: FC<BreadcrumbItemContextProviderProps> =
    (props: BreadcrumbItemContextProviderProps): ReactNode => (
        <BreadcrumbItemContext.Provider value={props.value}>
            {props.children}
        </BreadcrumbItemContext.Provider>
    );

BreadcrumbItemContextProvider.displayName = 'BreadcrumbItemContextProvider';

export const useBreadcrumbItemContext: () => BreadcrumbItemContextValue = (): BreadcrumbItemContextValue => {
    const ctx: BreadcrumbItemContextValue | undefined = useContext(BreadcrumbItemContext);
    if (ctx === undefined) {
        throw new Error('useBreadcrumbItemContext must be used within a BreadcrumbItem component.');
    }
    return ctx;
};
