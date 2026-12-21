import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderEndHandleLimit` confines handle 1, the higher handle, to a window of values. Forwards to a `<div aria-hidden={true}>` that shades the zone.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderHandle, SliderLimits, SliderEndHandleLimit } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={[20, 80]}>
 *             <SliderTrack />
 *             <SliderHandle index={0} /><SliderHandle index={1} />
 *             <SliderLimits><SliderEndHandleLimit start={60} end={90} /></SliderLimits>
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderEndHandleLimitProps {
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

type ISliderEndHandleLimitProps = SliderEndHandleLimitProps & HTMLAttributes<HTMLDivElement>;

export const SliderEndHandleLimit: FC<ISliderEndHandleLimitProps> = memo((props: ISliderEndHandleLimitProps): ReactNode => {
    const { start, end, className, ...restProps } = props;
    const { api, unstyled } = useSliderContext();
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.LIMIT, SLIDER_CLASSES.LIMIT_MAX, className].filter(Boolean).join(' ')), [unstyled, className]);
    const generated: SliderPartProps | null = api.getEndHandleLimitProps(start, end);
    if (!generated) {
        return null;
    }
    const merged: SliderPartProps = mergeProps(generated, restProps);
    return <div {...merged} className={mergedClassName} />;
});

SliderEndHandleLimit.displayName = 'SliderEndHandleLimit';
