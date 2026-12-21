import { memo, ReactNode, useMemo, type FC, type HTMLAttributes, type ReactElement } from 'react';
import { useColorPickerApi, useIsUnstyled, useRootOptions } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { ColorInputFormat } from '../types';
import { applyNumericChannel, buildNumericChannels } from '../utils/channel-input';
import type { NumericChannelDescriptor } from '../utils/channel-input';
import { NumericTextBox } from '../../numeric-textbox/numeric-textbox';
import { COLORPICKER_CLASSES } from '../constants';
import { getChannelGroupProps, getNumericChannelProps } from '../getters/component-props';

/**
 * `ColorPickerInput` is a semantic control for editing numeric color channels in `ColorPicker`.
 * Provides consistent styling and structure for adjusting RGB or HSV channel values within the picker.
 *
 * ```tsx
 * import { ColorPicker, ColorPickerTrigger, ColorPickerTriggerSwatch, ColorPickerPanel, ColorPickerPickerView, ColorPickerArea, ColorPickerEditRow, ColorPickerSliders, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerPreview, ColorPickerPreviewCurrent, ColorPickerPreviewPrevious, ColorPickerInputRow, ColorPickerFormatSelect, ColorPickerInput, ColorPickerChannelHexInput, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton, ColorPickerAreaThumb } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker>
 *             <ColorPickerTrigger>
 *                 <ColorPickerTriggerSwatch />
 *             </ColorPickerTrigger>
 *             <ColorPickerPanel>
 *                 <ColorPickerPickerView>
 *                     <ColorPickerArea>
 *                         <ColorPickerAreaThumb />
 *                     </ColorPickerArea>
 *                     <ColorPickerEditRow>
 *                         <ColorPickerSliders>
 *                             <ColorPickerHueSlider />
 *                             <ColorPickerAlphaSlider />
 *                         </ColorPickerSliders>
 *                         <ColorPickerPreview>
 *                             <ColorPickerPreviewCurrent />
 *                             <ColorPickerPreviewPrevious />
 *                         </ColorPickerPreview>
 *                     </ColorPickerEditRow>
 *                     <ColorPickerInputRow>
 *                         <ColorPickerChannelHexInput />
 *                         <ColorPickerInput />
 *                         <ColorPickerFormatSelect />
 *                     </ColorPickerInputRow>
 *                     <ColorPickerFooter>
 *                         <ColorPickerCancelButton />
 *                         <ColorPickerApplyButton />
 *                     </ColorPickerFooter>
 *                 </ColorPickerPickerView>
 *             </ColorPickerPanel>
 *         </ColorPicker>
 *     );
 * }
 * ```
 */
export interface ColorPickerInputProps {
    /**
     * Specifies the display format of the channel inputs.
     *
     * @default -
     */
    format?: ColorInputFormat;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerInputProps = ColorPickerInputProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerInput: FC<IColorPickerInputProps> =
    memo((props: IColorPickerInputProps): ReactElement => {
        const { children, className, ...restProps } = props;
        const api: ReturnType<typeof useColorPickerApi> = useColorPickerApi();
        const unstyled: boolean = useIsUnstyled();
        const { hasAlphaSlider } = useRootOptions();
        const format: ColorInputFormat = props.format ?? api.inputFormat;

        const mergedClassName: string = useMemo((): string => {
            return composeClass(
                `${COLORPICKER_CLASSES.CHANNEL_INPUTS} ${COLORPICKER_CLASSES.CONTENT_CENTER}`,
                className,
                unstyled
            );
        }, [className, unstyled]);

        const numericChannels: NumericChannelDescriptor[] = useMemo((): NumericChannelDescriptor[] => {
            return buildNumericChannels(api.hsva, format).filter((channel: NumericChannelDescriptor) =>
                hasAlphaSlider !== false || channel.key !== 'opacity'
            );
        }, [api.hsva, format, hasAlphaSlider]);

        const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
            return mergePropsWithClass(
                { ...(restProps as object) } as object,
                getChannelGroupProps(),
                mergedClassName
            );
        }, [restProps, mergedClassName]);

        return (
            <div {...merged}>
                {numericChannels.map((channel: NumericChannelDescriptor) => (
                    <NumericTextBox
                        key={channel.key}
                        value={channel.value}
                        min={0}
                        max={channel.max}
                        step={1}
                        decimals={0}
                        spinButton={false}
                        strictMode={true}
                        validateOnType={true}
                        labelMode='Always'
                        placeholder={channel.label}
                        onChange={(payload: { value?: number | null; event?: unknown }): void => {
                            const next: number = payload?.value ?? 0;
                            api.setColor(applyNumericChannel(channel, next, api.hsva), 'channel');
                        }}
                        {...getNumericChannelProps(channel.key, channel.ariaLabel)}
                        className={composeClass(
                            `${COLORPICKER_CLASSES.CHANNEL_CELL} ${COLORPICKER_CLASSES.CHANNEL_INPUT} ${COLORPICKER_CLASSES.CHANNEL_INPUT}-numeric`,
                            undefined,
                            unstyled
                        )}
                    />
                ))}
                {children}
            </div>
        );
    });

ColorPickerInput.displayName = 'ColorPickerInput';
