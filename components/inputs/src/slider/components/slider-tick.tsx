import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { useSliderTickContext } from '../context/slider-tick-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderContextValue, SliderPartProps, SliderTickContextValue } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderTick` is one tick mark and its label. Forwards to a `<span>` positioned along the track.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderTicks, SliderTick } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle />
 *             <SliderTicks largeStep={25}>{(value: number) => <SliderTick>{value}%</SliderTick>}</SliderTicks>
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderTickProps {
    /**
     * Specifies the numeric position of the tick. It is supplied by `SliderTicks` when the tick is rendered inside it.
     *
     * @default -
     */
    value?: number;

    /**
     * Specifies the label content of the tick.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the tick.
     *
     * @default -
     */
    className?: string;
}

type ISliderTickProps = SliderTickProps & HTMLAttributes<HTMLSpanElement>;

interface TickViewProps {
    own: ISliderTickProps;
    value: number | undefined;
    major: boolean;
    label: string | undefined;
}

const TickView: FC<TickViewProps> = (props: TickViewProps): ReactNode => {
    const { api, unstyled }: SliderContextValue = useSliderContext();
    const { own, value, major, label } = props;
    const { className, children, ...restProps } = own;
    const mergedClassName: string | undefined = useMemo((): string | undefined => {
        if (unstyled) {
            return className === '' ? undefined : className;
        }
        return [SLIDER_CLASSES.TICK, major ? SLIDER_CLASSES.TICK_MAJOR : SLIDER_CLASSES.TICK_SMALL, className]
            .filter(Boolean).join(' ');
    }, [unstyled, major, className]);
    const merged: SliderPartProps<HTMLSpanElement> = mergeProps(api.getTickProps(value || 0), restProps);
    return (
        <span {...merged} className={mergedClassName}>
            {major ? <span className={unstyled ? undefined : SLIDER_CLASSES.TICK_LABEL}>{children ?? label ?? String(value)}</span> : null}
        </span>
    );
};

const StandaloneTick: FC<ISliderTickProps> = (props: ISliderTickProps): ReactNode => {
    return <TickView own={props} value={props.value} major label={undefined} />;
};

export const SliderTick: FC<ISliderTickProps> = memo((props: ISliderTickProps): ReactNode => {
    const tick: SliderTickContextValue | undefined = useSliderTickContext();
    if (!tick) {
        return <StandaloneTick {...props} />;
    }
    return (
        <TickView own={props} value={props.value ?? tick.value} major={tick.major} label={tick.label} />
    );
});

SliderTick.displayName = 'SliderTick';
