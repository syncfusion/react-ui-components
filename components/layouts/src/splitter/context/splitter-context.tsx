import { createContext, useContext, type Context, type ReactNode, type FC } from 'react';
import type { SplitterContextValue } from '../internal-types';

/**
 * Specifies the React context shared between `<Splitter>` and its parts.
 *
 * @private
 */
const SplitterContext: Context<SplitterContextValue | undefined> =
    createContext<SplitterContextValue | undefined>(undefined);

/**
 * Specifies the `SplitterContextProvider` component.
 *
 * @private
 */
export interface SplitterContextProviderProps {
    value: SplitterContextValue;
    children: ReactNode;
}

export const SplitterContextProvider: FC<SplitterContextProviderProps> =
    (props: SplitterContextProviderProps): ReactNode => (
        <SplitterContext.Provider value={props.value}>
            {props.children}
        </SplitterContext.Provider>
    );

SplitterContextProvider.displayName = 'SplitterContextProvider';

export const useSplitterContext: () => SplitterContextValue = (): SplitterContextValue => {
    const ctx: SplitterContextValue | undefined = useContext(SplitterContext);
    if (ctx === undefined) {
        throw new Error('useSplitterContext must be used within a Splitter component.');
    }
    return ctx;
};
