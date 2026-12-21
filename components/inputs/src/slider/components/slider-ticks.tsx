import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SliderTickContextProvider } from '../context/slider-tick-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderTickPlacement } from '../types';
import type { SliderContextValue, SliderPartProps, SliderTickContextValue } from '../internal-types';
import { mergeProps } from '../utils/merge-props';
import { substituteFormat } from '../utils/format';
import type { TickDescriptor } from '../utils/ticks';
import { SliderTick } from './slider-tick';

/**
 * `SliderTicks` renders the tick marks and labels along the track. Forwards to a `<div aria-hidden={true}>`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderTicks } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle />
 *             <SliderTicks largeStep={20} smallStep={5} smallTicks placement="After" format="{value}°" />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderTicksProps {
    /**
     * Specifies the interval of the major ticks. Defaults to a tenth of the range.
     *
     * @default -
     */
    largeStep?: number;

    /**
     * Specifies the interval of the minor ticks. Defaults to the slider `step`.
     *
     * @default -
     */
    smallStep?: number;

    /**
     * Specifies whether minor ticks are drawn as smaller marks.
     *
     * @default false
     */
    smallTicks?: boolean;

    /**
     * Specifies the side of the track the ticks are drawn on.
     *
     * @default 'After'
     */
    placement?: SliderTickPlacement;

    /**
     * Specifies the label template. `{value}` is replaced with the tick value; `{{` and `}}` give literal braces.
     *
     * @default {value}
     */
    format?: string;

    /**
     * Specifies a render function that receives the tick value and returns a `SliderTick`.
     *
     * @default -
     */
    children?: (value: number) => ReactNode;

    /**
     * Specifies additional class names merged onto the ticks container.
     *
     * @default -
     */
    className?: string;
}

type ISliderTicksProps = SliderTicksProps & Omit<HTMLAttributes<HTMLDivElement>, 'children'>;

const SIDES: Record<SliderTickPlacement, ('Before' | 'After')[]> = {
    Before: ['Before'],
    After: ['After'],
    Both: ['Before', 'After']
};

export const SliderTicks: FC<ISliderTicksProps> = memo((props: ISliderTicksProps): ReactNode => {
    const { largeStep, smallStep, smallTicks = false, placement = 'After', format, children, className, ...restProps } = props;
    const { api, unstyled }: SliderContextValue = useSliderContext();
    const { getTicks, getTickSideProps, getTickProps } = api;

    const sides: ReactNode = useMemo((): ReactNode => {
        const ticks: TickDescriptor[] = getTicks(largeStep, smallStep, smallTicks);
        return SIDES[placement as SliderTickPlacement].map((side: 'Before' | 'After'): ReactNode => (
            <div key={side} {...getTickSideProps(side)}
                className={unstyled ? undefined : (side === 'Before' ? SLIDER_CLASSES.TICKS_BEFORE : SLIDER_CLASSES.TICKS_AFTER)}>
                {ticks.map((tick: TickDescriptor): ReactNode => {
                    const context: SliderTickContextValue = {
                        value: tick.value, major: tick.major, label: substituteFormat(format ?? '{value}', tick.value), unstyled, getTickProps
                    };
                    return (
                        <SliderTickContextProvider key={`${tick.major ? 'M' : 's'}${tick.value}`} value={context}>
                            {children ? children(tick.value) : <SliderTick />}
                        </SliderTickContextProvider>
                    );
                })}
            </div>
        ));
    }, [getTicks, getTickSideProps, getTickProps, largeStep, smallStep, smallTicks, placement, format, children, unstyled]);

    const containerClass: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.TICKS_CONTAINER, SLIDER_CLASSES.GRID_ITEM, className].filter(Boolean).join(' ')), [unstyled, className]);
    const merged: SliderPartProps = mergeProps(api.getTicksProps(placement), restProps as SliderPartProps);

    return <div {...merged} className={containerClass}>{sides}</div>;
});

SliderTicks.displayName = 'SliderTicks';
