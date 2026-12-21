import type { ColorPickerApi } from '../internal-types';
import { memo, useMemo, type CSSProperties, type FC, type HTMLAttributes, ReactNode } from 'react';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * Specifies the props for the ColorPickerChannelSlider component.
 *
 * @private
 */
export interface ColorPickerChannelSliderProps {
    /**
     * Specifies the channel the slider drives.
     */
    kind: 'hue' | 'opacity';

    /**
     * Specifies additional class names.
     */
    className?: string;
}

type IColorPickerChannelSliderProps = ColorPickerChannelSliderProps &
Omit<HTMLAttributes<HTMLDivElement>, keyof ColorPickerChannelSliderProps>;

/**
 * @private
 */
export const ColorPickerChannelSlider: FC<IColorPickerChannelSliderProps> = memo(
    (props: IColorPickerChannelSliderProps): ReactNode => {
        const { kind, className, ...rest } = props;
        const api: ColorPickerApi = useColorPickerApi();
        const unstyled: boolean = useIsUnstyled();

        const trackProps: HTMLAttributes<HTMLDivElement> = kind === 'hue'
            ? api.getHueSliderTrackProps() as HTMLAttributes<HTMLDivElement>
            : api.getAlphaSliderTrackProps() as HTMLAttributes<HTMLDivElement>;

        const themeClass: string = useMemo((): string => kind === 'hue'
            ? `${COLORPICKER_CLASSES.HUE_SLIDER} ${COLORPICKER_CLASSES.CURSOR_POINTER}`
            : `${COLORPICKER_CLASSES.ALPHA_SLIDER} ${COLORPICKER_CLASSES.CURSOR_POINTER}`, [kind]);

        const mergedClassName: string = useMemo((): string => {
            return composeClass(themeClass, className, unstyled);
        }, [themeClass, className, unstyled]);

        const thumbClassName: string = useMemo((): string => {
            return composeClass(COLORPICKER_CLASSES.SLIDER_THUMB, undefined, unstyled);
        }, [unstyled]);

        const mergedProps: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
            return mergePropsWithClass(
                trackProps as object,
                rest as object,
                mergedClassName
            ) as HTMLAttributes<HTMLDivElement>;
        }, [trackProps, rest, mergedClassName]);

        const sliderPercent: string = (trackProps.style as Record<string, string>)['--sf-slider-percent'];

        const thumbProps: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => ({
            ...(api.getSliderThumbProps(kind) as HTMLAttributes<HTMLDivElement>),
            style: {
                '--sf-slider-percent': sliderPercent,
                left: sliderPercent,
                right: 'auto'
            } as CSSProperties,
            className: thumbClassName
        }), [api, kind, sliderPercent, thumbClassName]);

        return (
            <div {...mergedProps}>
                <div {...thumbProps} />
            </div>
        );
    }
);

ColorPickerChannelSlider.displayName = 'ColorPickerChannelSlider';
