import { createContext, useContext, type Context, type ReactNode, type FC } from 'react';
import type { SplitterGutterContextValue } from '../internal-types';

/**
 * Specifies the React context shared between `<SplitterGutter>` and its handle and buttons.
 *
 * @private
 */
const SplitterGutterContext: Context<SplitterGutterContextValue | undefined> =
    createContext<SplitterGutterContextValue | undefined>(undefined);

/**
 * Specifies the `SplitterGutterContextProvider` component.
 *
 * @private
 */
export interface SplitterGutterContextProviderProps {
    value: SplitterGutterContextValue;
    children: ReactNode;
}

export const SplitterGutterContextProvider: FC<SplitterGutterContextProviderProps> =
    (props: SplitterGutterContextProviderProps): ReactNode => (
        <SplitterGutterContext.Provider value={props.value}>
            {props.children}
        </SplitterGutterContext.Provider>
    );

SplitterGutterContextProvider.displayName = 'SplitterGutterContextProvider';

export const useSplitterGutterContext: () => SplitterGutterContextValue = (): SplitterGutterContextValue => {
    const ctx: SplitterGutterContextValue | undefined = useContext(SplitterGutterContext);
    if (ctx === undefined) {
        throw new Error('useSplitterGutterContext must be used within a SplitterGutter component.');
    }
    return ctx;
};
