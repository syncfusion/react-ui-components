import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderStartHandleLimit` confines handle 0, the lower handle, to a window of values. Forwards to a `<div aria-hidden={true}>` that shades the zone.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderHandle, SliderLimits, SliderStartHandleLimit } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderTrack />
 *             <SliderHandle />
 *             <SliderLimits><SliderStartHandleLimit start={20} end={60} /></SliderLimits>
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderStartHandleLimitProps {
    /**
     * Specifies the start of the window. Defaults to the slider `min`.
     *
     * @default -
     */
    start?: number;

    /**
     * Specifies the end of the window. Defaults to the slider `max`.
     *
     * @default -
     */
    end?: number;

    /**
     * Specifies additional class names merged onto the limit zone.
     *
     * @default -
     */
    className?: string;
}

type ISliderStartHandleLimitProps = SliderStartHandleLimitProps & HTMLAttributes<HTMLDivElement>;

export const SliderStartHandleLimit: FC<ISliderStartHandleLimitProps> = memo((props: ISliderStartHandleLimitProps): ReactNode => {
    const { start, end, className, ...restProps } = props;
    const { api, unstyled } = useSliderContext();
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.LIMIT, SLIDER_CLASSES.LIMIT_MIN, className].filter(Boolean).join(' ')), [unstyled, className]);
    const merged: SliderPartProps = mergeProps(api.getStartHandleLimitProps(start, end), restProps);
    return <div {...merged} className={mergedClassName} />;
});

SliderStartHandleLimit.displayName = 'SliderStartHandleLimit';
