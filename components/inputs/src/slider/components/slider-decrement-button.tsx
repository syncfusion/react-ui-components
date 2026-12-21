import { memo, useMemo } from 'react';
import type { ButtonHTMLAttributes, FC, ReactNode } from 'react';
import { Button, Variant, Size } from '@syncfusion/react-buttons';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@syncfusion/react-icons';
import { useSliderContext } from '../context/slider-context';
import type { SliderButtonProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';
import { SLIDER_CLASSES } from '../constants';

/**
 * `SliderDecrementButton` decrements the focused handle by the slider `step`. Wraps the Button of `@syncfusion/react-buttons`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderDecrementButton } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderDecrementButton />
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderDecrementButtonProps {
    /**
     * Specifies the child content for the component. It replaces the default icon.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the button.
     *
     * @default -
     */
    className?: string;
}

type ISliderDecrementButtonProps = SliderDecrementButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'>;

export const SliderDecrementButton: FC<ISliderDecrementButtonProps> = memo((props: ISliderDecrementButtonProps): ReactNode => {
    const { children, className, disabled, ...restProps } = props;
    const { api, unstyled, isRtl } = useSliderContext();
    const buttonProps: SliderButtonProps = api.getDecrementButtonProps();
    const merged: SliderButtonProps = mergeProps(buttonProps, restProps);
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? className :
        [SLIDER_CLASSES.DECREMENT_BUTTON, className].filter(Boolean).join(' ')), [unstyled, className]);
    const icon: ReactNode = useMemo((): ReactNode => {
        if (api.orientation === 'Vertical') {
            return <ChevronDownIcon />;
        }
        return isRtl ? <ChevronRightIcon /> : <ChevronLeftIcon />;
    }, [api.orientation, isRtl]);

    return (
        <Button
            {...merged}
            variant={Variant.Standard}
            size={Size.Small}
            className={mergedClassName}
            icon={children ? undefined : icon}
            disabled={disabled || buttonProps.disabled}
        >
            {children}
        </Button>
    );
});

SliderDecrementButton.displayName = 'SliderDecrementButton';
