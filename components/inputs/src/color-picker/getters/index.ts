import { useMemo } from 'react';
import { useAreaPropGetters } from './area';
import { useChannelInputPropGetters } from './channel-input';
import { useFooterPropGetters } from './footer';
import { usePalettePropGetters } from './palette';
import { usePreviewPropGetters } from './preview';
import { useShellPropGetters } from './shell';
import { useSliderPropGetters } from './sliders';
import type { PropGetterFactoryArgs } from './types';
import { ColorPickerPropGetters } from '../internal-types';

export type { PropGetterFactoryArgs };

export const useColorPickerPropGetters: (args: PropGetterFactoryArgs) => ColorPickerPropGetters =
    (args: PropGetterFactoryArgs): ColorPickerPropGetters => {
        const shell: ReturnType<typeof useShellPropGetters> = useShellPropGetters(args);
        const area: ReturnType<typeof useAreaPropGetters> = useAreaPropGetters(args);
        const sliders: ReturnType<typeof useSliderPropGetters> = useSliderPropGetters(args);
        const preview: ReturnType<typeof usePreviewPropGetters> = usePreviewPropGetters(args);
        const channelInput: ReturnType<typeof useChannelInputPropGetters> = useChannelInputPropGetters(args);
        const footer: ReturnType<typeof useFooterPropGetters> = useFooterPropGetters(args);
        const palette: ReturnType<typeof usePalettePropGetters> = usePalettePropGetters(args);

        return useMemo((): ColorPickerPropGetters => ({
            getRootProps: shell.getRootProps,
            getTriggerProps: shell.getTriggerProps,
            getCaretProps: shell.getCaretProps,
            getTriggerSwatchProps: shell.getTriggerSwatchProps,
            getPanelProps: shell.getPanelProps,
            getPickerViewProps: shell.getPickerViewProps,
            getPaletteViewProps: palette.getPaletteViewProps,
            getFooterControlsProps: palette.getFooterControlsProps,
            getModeSwitcherProps: palette.getModeSwitcherProps,
            getNoColorButtonProps: palette.getNoColorButtonProps,
            getSwatchGroupProps: palette.getSwatchGroupProps,
            getSwatchProps: palette.getSwatchProps,
            getAreaProps: area.getAreaProps,
            getAreaThumbProps: area.getAreaThumbProps,
            getAreaTooltipProps: area.getAreaTooltipProps,
            getHueSliderTrackProps: sliders.getHueSliderTrackProps,
            getAlphaSliderTrackProps: sliders.getAlphaSliderTrackProps,
            getSliderThumbProps: sliders.getSliderThumbProps,
            getPreviewProps: preview.getPreviewProps,
            getPreviewPreviousProps: preview.getPreviewPreviousProps,
            getPreviewCurrentProps: preview.getPreviewCurrentProps,
            getFormatSelectProps: preview.getFormatSelectProps,
            getChannelInputProps: channelInput.getChannelInputProps,
            getFooterProps: footer.getFooterProps,
            getApplyButtonProps: footer.getApplyButtonProps,
            getCancelButtonProps: footer.getCancelButtonProps
        }), [
            shell.getRootProps, shell.getTriggerProps, shell.getCaretProps,
            shell.getTriggerSwatchProps, shell.getPanelProps, shell.getPickerViewProps,
            palette.getPaletteViewProps, palette.getFooterControlsProps, palette.getModeSwitcherProps,
            palette.getNoColorButtonProps, palette.getSwatchGroupProps, palette.getSwatchProps,
            area.getAreaProps, area.getAreaThumbProps, area.getAreaTooltipProps,
            sliders.getHueSliderTrackProps, sliders.getAlphaSliderTrackProps,
            sliders.getSliderThumbProps, preview.getPreviewProps,
            preview.getPreviewPreviousProps, preview.getPreviewCurrentProps,
            preview.getFormatSelectProps, channelInput.getChannelInputProps,
            footer.getFooterProps, footer.getApplyButtonProps, footer.getCancelButtonProps
        ]);
    };
