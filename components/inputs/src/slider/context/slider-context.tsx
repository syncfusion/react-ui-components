import { createContext, useContext } from 'react';
import type { Context, ReactNode } from 'react';
import type { SliderContextValue } from '../internal-types';

const SliderContext: Context<SliderContextValue | undefined> = createContext<SliderContextValue | undefined>(undefined);

export const SliderContextProvider: (props: { value: SliderContextValue; children?: ReactNode }) => ReactNode =
    (props: { value: SliderContextValue; children?: ReactNode }): ReactNode => (
        <SliderContext.Provider value={props.value}>{props.children}</SliderContext.Provider>
    );

export const useSliderContext: () => SliderContextValue = (): SliderContextValue => {
    const context: SliderContextValue | undefined = useContext(SliderContext);
    if (context === undefined) {
        throw new Error('useSliderContext must be used inside <Slider>');
    }
    return context;
};
