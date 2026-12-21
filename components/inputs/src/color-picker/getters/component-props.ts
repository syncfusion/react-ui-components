import type { ButtonHTMLAttributes, CSSProperties } from 'react';

type ChannelGroupProps = {
    role: 'group';
    'data-colorpicker-channel-inputs': true;
    'aria-label': string;
};

type ChannelInputProps = {
    'data-colorpicker-channel-cell': string;
    'aria-label': string;
    'data-colorpicker-channel-input': string;
};

type InputRowProps = {
    'data-colorpicker-channel-row': true;
};

type SwatchGroupLabelProps = {
    'aria-hidden': true;
};

type SwatchRowProps = {
    role: 'row';
};

type SliderRowProps = {
    'data-colorpicker-slider-row': true;
};

type PanelStateProps = {
    'data-unstyled': 'true' | undefined;
};

type SliderStackProps = {
    'data-colorpicker-slider-stack': true;
};

type TriggerWrapperProps = {
    'data-colorpicker-trigger-wrap': true;
};

type AriaLabelProps = {
    'aria-label': string;
};

type RootStateProps = {
    'data-unstyled': 'true' | undefined;
};

type StyleProps = {
    style: CSSProperties;
};

export const getChannelGroupProps: () => ChannelGroupProps = (): ChannelGroupProps => ({
    role: 'group' as const,
    'data-colorpicker-channel-inputs': true,
    'aria-label': 'Color channels'
});

export const getNumericChannelProps: (channel: string, ariaLabel: string) => ChannelInputProps =
    (channel: string, ariaLabel: string): ChannelInputProps => ({
        'data-colorpicker-channel-cell': channel,
        'aria-label': ariaLabel,
        'data-colorpicker-channel-input': channel
    });

export const getHexInputProps: () => ChannelInputProps = (): ChannelInputProps => ({
    'data-colorpicker-channel-cell': 'hex',
    'aria-label': 'Hex',
    'data-colorpicker-channel-input': 'hex'
});

export const getInputRowProps: () => InputRowProps = (): InputRowProps => ({
    'data-colorpicker-channel-row': true
});

export const getSwatchGroupLabelProps: () => SwatchGroupLabelProps = (): SwatchGroupLabelProps => ({
    'aria-hidden': true
});

export const getSwatchRowProps: () => SwatchRowProps = (): SwatchRowProps => ({
    role: 'row'
});

export const getSliderRowProps: () => SliderRowProps = (): SliderRowProps => ({
    'data-colorpicker-slider-row': true
});

export const getPanelStateProps: (unstyled: boolean) => PanelStateProps =
    (unstyled: boolean): PanelStateProps => ({
        'data-unstyled': unstyled ? 'true' : undefined
    });

export const getSliderStackProps: () => SliderStackProps = (): SliderStackProps => ({
    'data-colorpicker-slider-stack': true
});

export const getTriggerWrapperProps: () => TriggerWrapperProps = (): TriggerWrapperProps => ({
    'data-colorpicker-trigger-wrap': true
});

export const getColorPickerTriggerProps: () => AriaLabelProps = (): AriaLabelProps => ({
    'aria-label': 'Color picker'
});

export const getCaretButtonProps: () => AriaLabelProps = (): AriaLabelProps => ({
    'aria-label': 'Open color picker'
});

export const getFormatSelectComponentProps: () => ButtonHTMLAttributes<HTMLButtonElement> =
    (): ButtonHTMLAttributes<HTMLButtonElement> => ({
        'aria-label': 'Toggle format',
        type: 'button'
    });

export const getRootStateProps: (unstyled: boolean) => RootStateProps =
    (unstyled: boolean): RootStateProps => ({
        'data-unstyled': unstyled ? 'true' : undefined
    });

export const getAreaHueProps: (hue: number) => StyleProps = (hue: number): StyleProps => ({
    style: {
        '--sf-area-hue': String(hue)
    } as CSSProperties
});
