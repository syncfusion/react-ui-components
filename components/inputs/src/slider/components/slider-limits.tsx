import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderLimits` groups the limit zones of a slider. Forwards to a `<div aria-hidden={true}>`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderLimits, SliderStartHandleLimit, SliderEndHandleLimit } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={[30, 70]}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle index={0} />
 *             <SliderHandle index={1} />
 *             <SliderLimits>
 *                 <SliderStartHandleLimit start={20} end={40} />
 *                 <SliderEndHandleLimit start={60} end={80} />
 *             </SliderLimits>
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderLimitsProps {
    /**
     * Specifies the limit zones: `SliderStartHandleLimit` and `SliderEndHandleLimit`.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the limits container.
     *
     * @default -
     */
    className?: string;
}

type ISliderLimitsProps = SliderLimitsProps & HTMLAttributes<HTMLDivElement>;

export const SliderLimits: FC<ISliderLimitsProps> = memo((props: ISliderLimitsProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const { api, unstyled } = useSliderContext();
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.LIMITS_CONTAINER, SLIDER_CLASSES.GRID_ITEM, className].filter(Boolean).join(' ')), [unstyled, className]);
    const merged: SliderPartProps = mergeProps(api.getLimitsProps(), restProps);
    return <div {...merged} className={mergedClassName}>{children}</div>;
});

SliderLimits.displayName = 'SliderLimits';
