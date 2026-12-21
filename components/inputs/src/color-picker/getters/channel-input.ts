import { useCallback, useMemo, type FocusEvent, type HTMLAttributes, type KeyboardEvent } from 'react';
import { hsvaToRgba, type Rgba, type ColorChannel, type Hsva } from '../color-core';
import { applyChannelValue, channelSource, readChannelValue } from '../utils/channel-input';
import type { ChannelInputChangeEvent } from '../utils/channel-input';
import { getProp, setProp } from '../utils/props';
import type { PropGetterFactoryArgs } from './types';

interface ChannelInputHandlers {
    onChange: (payload: ChannelInputChangeEvent) => void;
    onBlur: (
        event: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>
    ) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

const useChannelInputHandlers: (
    channel: ColorChannel,
    state: PropGetterFactoryArgs['state'],
    applyHsva: PropGetterFactoryArgs['applyHsva']
) => ChannelInputHandlers = (
    channel: ColorChannel,
    state: PropGetterFactoryArgs['state'],
    applyHsva: PropGetterFactoryArgs['applyHsva']
): ChannelInputHandlers => {
    const hsvaCopy: Hsva = state.pending;
    const onBlur: ChannelInputHandlers['onBlur'] = useCallback((
        event: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>
    ): void => {
        const target: HTMLInputElement = event.target as HTMLInputElement;
        const next: Hsva | null = applyChannelValue(channel, String(target.value), hsvaCopy);
        if (next !== null) {
            applyHsva(next, 'channel', event);
        }
    }, [applyHsva, channel, hsvaCopy]);

    const onChange: ChannelInputHandlers['onChange'] = useCallback((payload: ChannelInputChangeEvent): void => {
        const next: Hsva | null = applyChannelValue(channel, readChannelValue(payload), hsvaCopy);
        if (next !== null) {
            applyHsva(next, channelSource(channel), payload?.event);
        }
    }, [applyHsva, channel, hsvaCopy]);

    const onKeyDown: ChannelInputHandlers['onKeyDown'] = useCallback((
        event: KeyboardEvent<HTMLInputElement>
    ): void => {
        if (event.key === 'Enter') {
            onBlur(event);
        }
    }, [onBlur]);

    return useMemo(() => ({ onChange, onBlur, onKeyDown }), [onChange, onBlur, onKeyDown]);
};

export const useChannelInputPropGetters: (args: PropGetterFactoryArgs) => {
    getChannelInputProps: (channel: ColorChannel) => HTMLAttributes<HTMLInputElement>;
} = (args: PropGetterFactoryArgs) => {
    const { l10n, state, applyHsva } = args;
    const hexHandlers: ChannelInputHandlers = useChannelInputHandlers('hex', state, applyHsva);
    const redHandlers: ChannelInputHandlers = useChannelInputHandlers('red', state, applyHsva);
    const greenHandlers: ChannelInputHandlers = useChannelInputHandlers('green', state, applyHsva);
    const blueHandlers: ChannelInputHandlers = useChannelInputHandlers('blue', state, applyHsva);
    const hueHandlers: ChannelInputHandlers = useChannelInputHandlers('hue', state, applyHsva);
    const saturationHandlers: ChannelInputHandlers = useChannelInputHandlers('saturation', state, applyHsva);
    const valueHandlers: ChannelInputHandlers = useChannelInputHandlers('value', state, applyHsva);
    const opacityHandlers: ChannelInputHandlers = useChannelInputHandlers('opacity', state, applyHsva);
    const handlers: Record<ColorChannel, ChannelInputHandlers> = useMemo(() => ({
        hex: hexHandlers,
        red: redHandlers,
        green: greenHandlers,
        blue: blueHandlers,
        hue: hueHandlers,
        saturation: saturationHandlers,
        value: valueHandlers,
        opacity: opacityHandlers
    }), [
        hexHandlers, redHandlers, greenHandlers, blueHandlers,
        hueHandlers, saturationHandlers, valueHandlers, opacityHandlers
    ]);

    const getChannelInputProps: (channel: ColorChannel) => HTMLAttributes<HTMLInputElement> = useCallback((channel: ColorChannel) => {
        const hsvaCopy: Hsva = state.pending;
        const rgbaCopy: Rgba = hsvaToRgba(hsvaCopy);
        const labelByChannel: Record<ColorChannel, string> = {
            hex: l10n.hex, red: l10n.red, green: l10n.green, blue: l10n.blue,
            hue: l10n.hue, saturation: l10n.saturation, value: l10n.value, opacity: l10n.opacity
        };
        const valueByChannel: Record<ColorChannel, number | string> = {
            hex: state.committed.toUpperCase(),
            red: rgbaCopy.r,
            green: rgbaCopy.g,
            blue: rgbaCopy.b,
            hue: Math.round(hsvaCopy.h),
            saturation: Math.round(hsvaCopy.s),
            value: Math.round(hsvaCopy.v),
            opacity: Math.round(hsvaCopy.a * 100)
        };
        const minByChannel: Record<ColorChannel, number> = {
            hex: 0, red: 0, green: 0, blue: 0,
            hue: 0, saturation: 0, value: 0, opacity: 0
        };
        const maxByChannel: Record<ColorChannel, number> = {
            hex: 0, red: 255, green: 255, blue: 255,
            hue: 360, saturation: 100, value: 100, opacity: 100
        };
        const label: string = getProp(labelByChannel as unknown as Record<string, unknown>, channel) as string;
        const channelHandlers: ChannelInputHandlers = getProp(
            handlers as unknown as Record<string, unknown>,
            channel
        ) as ChannelInputHandlers;
        const result: Record<string, unknown> = {
            'data-colorpicker-channel-input': channel,
            'aria-label': label,
            onChange: channelHandlers.onChange,
            onBlur: channelHandlers.onBlur,
            onKeyDown: channelHandlers.onKeyDown
        };
        if (channel === 'hex') {
            setProp(result, 'maxLength', 9);
            setProp(result, 'placeholder', '#rrggbbaa');
            setProp(result, 'value', getProp(valueByChannel as unknown as Record<string, unknown>, channel));
        } else {
            const numericValue: number = getProp(valueByChannel as unknown as Record<string, unknown>, channel) as number;
            const min: number = getProp(minByChannel as unknown as Record<string, unknown>, channel) as number;
            const max: number = getProp(maxByChannel as unknown as Record<string, unknown>, channel) as number;
            setProp(result, 'type', 'number');
            setProp(result, 'role', 'spinbutton');
            setProp(result, 'step', 1);
            setProp(result, 'min', min);
            setProp(result, 'max', max);
            setProp(result, 'value', numericValue);
            setProp(result, 'aria-valuemin', min);
            setProp(result, 'aria-valuemax', max);
            setProp(result, 'aria-valuenow', numericValue);
            setProp(result, 'aria-valuetext', String(numericValue));
        }
        return result as unknown as HTMLAttributes<HTMLInputElement>;
    }, [
        handlers,
        l10n.hex, l10n.red, l10n.green, l10n.blue,
        l10n.hue, l10n.saturation, l10n.value, l10n.opacity,
        state.committed, state.pending
    ]);

    return {
        getChannelInputProps
    };
};
