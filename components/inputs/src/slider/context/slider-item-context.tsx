import { createContext, useContext } from 'react';
import type { Context, ReactNode } from 'react';
import type { SliderItemContextValue } from '../internal-types';

const SliderItemContext: Context<SliderItemContextValue | undefined> = createContext<SliderItemContextValue | undefined>(undefined);

export const SliderItemContextProvider: (props: { value: SliderItemContextValue; children?: ReactNode }) => ReactNode =
    (props: { value: SliderItemContextValue; children?: ReactNode }): ReactNode => (
        <SliderItemContext.Provider value={props.value}>{props.children}</SliderItemContext.Provider>
    );

export const useSliderItemContext: () => SliderItemContextValue = (): SliderItemContextValue => {
    const context: SliderItemContextValue | undefined = useContext(SliderItemContext);
    if (context === undefined) {
        throw new Error('useSliderItemContext must be used inside <SliderHandle>');
    }
    return context;
};
