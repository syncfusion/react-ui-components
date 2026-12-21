import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderRange` highlights the selected portion of the track. Forwards to a `<div aria-hidden={true}>`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={[20, 80]}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle index={0} />
 *             <SliderHandle index={1} />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderRangeProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the range highlight.
     *
     * @default -
     */
    className?: string;
}

type ISliderRangeProps = SliderRangeProps & HTMLAttributes<HTMLDivElement>;

export const SliderRange: FC<ISliderRangeProps> = memo((props: ISliderRangeProps): ReactNode => {
    const { className, children, ...restProps } = props;
    const { api, unstyled } = useSliderContext();
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.RANGE, className].filter(Boolean).join(' ')), [unstyled, className]);
    const merged: SliderPartProps = mergeProps(api.getRangeProps() as SliderPartProps, restProps);
    return <div {...merged} className={mergedClassName}>{children}</div>;
});

SliderRange.displayName = 'SliderRange';
