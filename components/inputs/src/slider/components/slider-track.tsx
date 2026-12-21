import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SLIDER_CLASSES } from '../constants';
import type { SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderTrack` is the visual container for the slider rail. Forwards to a `<div role='presentation'>`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderTrackProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the track.
     *
     * @default -
     */
    className?: string;
}

type ISliderTrackProps = SliderTrackProps & HTMLAttributes<HTMLDivElement>;

export const SliderTrack: FC<ISliderTrackProps> = memo((props: ISliderTrackProps): ReactNode => {
    const { className, children, ...restProps } = props;
    const { api, unstyled } = useSliderContext();
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? (className === '' ? undefined : className) :
        [SLIDER_CLASSES.TRACK, SLIDER_CLASSES.GRID_ITEM, className].filter(Boolean).join(' ')), [unstyled, className]);
    const merged: SliderPartProps = mergeProps(api.getTrackProps() as SliderPartProps, restProps);
    return <div {...merged} className={mergedClassName}>{children}</div>;
});

SliderTrack.displayName = 'SliderTrack';
