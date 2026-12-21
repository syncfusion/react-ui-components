import type { SyntheticEvent } from 'react';
import type { ColorChannel, Hsva, Rgba } from '../color-core';
import { parse, rgbaToHsva, hsvaToRgba } from '../color-core';
import { ColorInputFormat } from '../types';

export interface NumericChannelDescriptor {
    key: Exclude<ColorChannel, 'hex'>;
    label: string;
    ariaLabel: string;
    max: number;
    value: number;
}

export const buildNumericChannels: (
    current: Hsva,
    format: ColorInputFormat
) => NumericChannelDescriptor[] = (
    current: Hsva,
    format: ColorInputFormat
): NumericChannelDescriptor[] => {
    const rgba: Rgba = hsvaToRgba(current);
    const alphaRgb: number = Math.round(rgba.a * 255);
    const alphaPercent: number = Math.round(rgba.a * 100);

    return format === ColorInputFormat.Hsv
        ? [
            { key: 'hue', label: 'H', ariaLabel: 'Hue', max: 360, value: Math.round(current.h) },
            { key: 'saturation', label: 'S', ariaLabel: 'Saturation', max: 100, value: Math.round(current.s) },
            { key: 'value', label: 'V', ariaLabel: 'Value', max: 100, value: Math.round(current.v) },
            { key: 'opacity', label: 'A', ariaLabel: 'Alpha', max: 100, value: alphaPercent }
        ]
        : [
            { key: 'red', label: 'R', ariaLabel: 'Red', max: 255, value: rgba.r },
            { key: 'green', label: 'G', ariaLabel: 'Green', max: 255, value: rgba.g },
            { key: 'blue', label: 'B', ariaLabel: 'Blue', max: 255, value: rgba.b },
            { key: 'opacity', label: 'A', ariaLabel: 'Alpha', max: 255, value: alphaRgb }
        ];
};

export const applyNumericChannel: (
    channel: NumericChannelDescriptor,
    value: number,
    current: Hsva
) => Hsva = (
    channel: NumericChannelDescriptor,
    value: number,
    current: Hsva
): Hsva => {
    if (channel.key === 'opacity') {
        return { ...current, a: value / channel.max };
    }

    const next: Hsva | null = applyChannelValue(channel.key, value, current);
    if (next === null) {
        throw new Error(`Unsupported numeric color channel: ${channel.key}`);
    }
    return next;
};

export interface ChannelInputChangeEvent {
    event?: SyntheticEvent;
    value?: string | number | null;
    target?: { value?: string; valueAsNumber?: number };
}

export const readChannelValue: (payload: ChannelInputChangeEvent) => string | number =
    (payload: ChannelInputChangeEvent): string | number => {
        const value: string | number | null | undefined = payload?.value;
        if (typeof value === 'number' && !Number.isNaN(value)) {
            return value;
        }
        if (typeof value === 'string' && value !== '') {
            return value;
        }
        const target: { value: string; valueAsNumber?: number } | undefined =
            (payload?.event?.target ?? payload?.target) as { value: string; valueAsNumber?: number } | undefined;
        if (!target) {
            return '';
        }
        if (target.valueAsNumber !== undefined && !Number.isNaN(target.valueAsNumber)) {
            return target.valueAsNumber;
        }
        return target.value;
    };

export const applyChannelValue: (
    channel: ColorChannel,
    rawValue: string | number,
    current: Hsva
) => Hsva | null = (
    channel: ColorChannel,
    rawValue: string | number,
    current: Hsva
): Hsva | null => {
    if (channel === 'hex') {
        const rgba: Rgba | null = parse(String(rawValue));
        return rgba === null ? null : rgbaToHsva(rgba);
    }

    const rgba: Rgba = hsvaToRgba(current);
    const numeric: number = typeof rawValue === 'number'
        ? rawValue
        : Number(rawValue);
    const clamped: number = Math.max(0, Math.min(255, numeric));

    switch (channel) {
    case 'red':
        return rgbaToHsva({ r: clamped, g: rgba.g, b: rgba.b, a: rgba.a });
    case 'green':
        return rgbaToHsva({ r: rgba.r, g: clamped, b: rgba.b, a: rgba.a });
    case 'blue':
        return rgbaToHsva({ r: rgba.r, g: rgba.g, b: clamped, a: rgba.a });
    case 'hue':
        return { ...current, h: ((numeric % 360) + 360) % 360 };
    case 'saturation':
        return { ...current, s: Math.max(0, Math.min(100, numeric)) };
    case 'value':
        return { ...current, v: Math.max(0, Math.min(100, numeric)) };
    case 'opacity':
        return { ...current, a: Math.max(0, Math.min(1, numeric / 100)) };
    default:
        return null;
    }
};

export const channelSource: (channel: ColorChannel) => 'hex' | 'channel' =
    (channel: ColorChannel): 'hex' | 'channel' => channel === 'hex' ? 'hex' : 'channel';
