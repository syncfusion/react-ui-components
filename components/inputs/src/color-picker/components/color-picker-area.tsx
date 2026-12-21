import { memo, useCallback, useMemo, useRef, type FC, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { useColorPickerApi, useIsUnstyled, useRootOptions } from '../context/color-picker-context';
import type { ColorPickerRootOptions, ColorPickerApi, ColorPickerAreaTooltipProps } from '../internal-types';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getAreaHueProps } from '../getters/component-props';

/**
 * `ColorPickerArea` is a semantic surface for selecting saturation and brightness in `ColorPicker`.
 * Provides consistent styling and structure for the interactive color selection area.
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
export interface ColorPickerAreaProps {

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerAreaProps = ColorPickerAreaProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerArea: FC<IColorPickerAreaProps> = memo((props: IColorPickerAreaProps): ReactNode => {
    const { className, children, ...rest } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const rootOptions: ColorPickerRootOptions = useRootOptions();
    const areaRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);

    const setAreaRef: (node: HTMLDivElement | null) => void = useCallback(
        (node: HTMLDivElement | null): void => {
            areaRef.current = node;
            rootOptions.areaRef.current = node;
        },
        [rootOptions.areaRef]
    );

    const { open }: ColorPickerAreaTooltipProps = api.getAreaTooltipProps();
    const mergedClassName: string = useMemo((): string => {
        const themeClass: string = open
            ? `${COLORPICKER_CLASSES.AREA} ${COLORPICKER_CLASSES.CURSOR_POINTER}`
            : COLORPICKER_CLASSES.AREA;
        return composeClass(themeClass, className, unstyled);
    }, [className, unstyled, open]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        return mergePropsWithClass(
            api.getAreaProps() as object,
            {
                ...(rest as object),
                ref: setAreaRef,
                ...getAreaHueProps(api.hsva.h)
            } as Record<string, unknown>,
            mergedClassName
        ) as HTMLAttributes<HTMLDivElement>;
    }, [api, rest, setAreaRef, mergedClassName]);

    return (
        <div {...merged}>
            {children}
        </div>
    );
});

ColorPickerArea.displayName = 'ColorPickerArea';
