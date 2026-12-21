import { memo, useMemo } from 'react';
import type { ButtonHTMLAttributes, FC, ReactNode } from 'react';
import { Button, Variant, Size } from '@syncfusion/react-buttons';
import { ChevronUpIcon, ChevronRightIcon, ChevronLeftIcon } from '@syncfusion/react-icons';
import { useSliderContext } from '../context/slider-context';
import type { SliderButtonProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';
import { SLIDER_CLASSES } from '../constants';

/**
 * `SliderIncrementButton` increments the focused handle by the slider `step`. Wraps the Button of `@syncfusion/react-buttons`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderIncrementButton } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={50}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle />
 *             <SliderIncrementButton />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderIncrementButtonProps {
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

type ISliderIncrementButtonProps = SliderIncrementButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'>;

export const SliderIncrementButton: FC<ISliderIncrementButtonProps> = memo((props: ISliderIncrementButtonProps): ReactNode => {
    const { children, className, disabled, ...restProps } = props;
    const { api, unstyled, isRtl } = useSliderContext();
    const buttonProps: SliderButtonProps = api.getIncrementButtonProps();
    const merged: SliderButtonProps = mergeProps(buttonProps, restProps);
    const mergedClassName: string | undefined = useMemo((): string | undefined => (unstyled ? className :
        [SLIDER_CLASSES.INCREMENT_BUTTON, className].filter(Boolean).join(' ')), [unstyled, className]);
    const icon: ReactNode = useMemo((): ReactNode => {
        if (api.orientation === 'Vertical') {
            return <ChevronUpIcon />;
        }
        return isRtl ? <ChevronLeftIcon /> : <ChevronRightIcon />;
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

SliderIncrementButton.displayName = 'SliderIncrementButton';
