import { createContext, useContext } from 'react';
import type { Context, ReactNode } from 'react';
import type { SliderTickContextValue } from '../internal-types';

const SliderTickContext: Context<SliderTickContextValue | undefined> = createContext<SliderTickContextValue | undefined>(undefined);

export const SliderTickContextProvider: (props: { value: SliderTickContextValue; children?: ReactNode }) => ReactNode =
    (props: { value: SliderTickContextValue; children?: ReactNode }): ReactNode => (
        <SliderTickContext.Provider value={props.value}>{props.children}</SliderTickContext.Provider>
    );

export const useSliderTickContext: () => SliderTickContextValue | undefined = (): SliderTickContextValue | undefined =>
    useContext(SliderTickContext);
