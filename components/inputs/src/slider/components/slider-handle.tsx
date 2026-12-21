import { memo, useMemo } from 'react';
import type { FC, HTMLAttributes, ReactNode } from 'react';
import { useSliderContext } from '../context/slider-context';
import { SliderItemContextProvider } from '../context/slider-item-context';
import { MAX_HANDLES, SLIDER_CLASSES } from '../constants';
import type { SliderContextValue, SliderItemContextValue, SliderPartProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';

/**
 * `SliderHandle` is the draggable thumb. Forwards to a `<div role='slider'>`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={[20, 80]}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle index={0} />
 *             <SliderHandle index={1} locked />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderHandleProps {
    /**
     * Specifies the logical handle index.
     *
     * @default 0
     */
    index?: number;

    /**
     * Specifies whether this handle is immovable.
     *
     * @default false
     */
    locked?: boolean;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the handle.
     *
     * @default -
     */
    className?: string;
}

type ISliderHandleProps = SliderHandleProps & HTMLAttributes<HTMLDivElement>;

export const SliderHandle: FC<ISliderHandleProps> = memo((props: ISliderHandleProps): ReactNode => {
    const { index = 0, locked = false, className, children, ...restProps } = props;
    const { api, unstyled, isRtl }: SliderContextValue = useSliderContext();
    const generated: SliderPartProps = api.getHandleProps(Math.min(index, MAX_HANDLES - 1), locked);
    const isFocused: boolean = generated['data-focused'] === 'true';
    const isDragging: boolean = generated['data-dragging'] === 'true';
    const isDisabled: boolean = api.disabled;
    const handleValue: number = generated['aria-valuenow'] as number;

    const mergedClassName: string | undefined = useMemo((): string | undefined => {
        if (unstyled) {
            return className === '' ? undefined : className;
        }
        return [
            SLIDER_CLASSES.HANDLE,
            SLIDER_CLASSES.GRID_ITEM,
            isFocused && SLIDER_CLASSES.FOCUSED,
            isDragging && SLIDER_CLASSES.DRAGGING,
            isDisabled && SLIDER_CLASSES.DISABLED,
            isRtl && SLIDER_CLASSES.RTL,
            className
        ].filter(Boolean).join(' ');
    }, [unstyled, isFocused, isDragging, isDisabled, isRtl, className]);

    const itemValue: SliderItemContextValue = useMemo((): SliderItemContextValue => ({
        index,
        locked,
        value: handleValue
    }), [index, locked, handleValue]);

    if (index >= MAX_HANDLES) {
        return null;
    }

    const merged: SliderPartProps = mergeProps(generated, restProps);

    return (
        <SliderItemContextProvider value={itemValue}>
            <div {...merged} className={mergedClassName}>{children}</div>
        </SliderItemContextProvider>
    );
});

SliderHandle.displayName = 'SliderHandle';
