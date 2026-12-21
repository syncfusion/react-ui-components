import { useEffect, useState } from 'react';
import type { IL10n } from '@syncfusion/react-base';
import { L10n, useProviderContext } from '@syncfusion/react-base';
import { DEFAULT_LOCALE_STRINGS, LOCALE_CONTROL_NAME } from '../locale';
import { setProp } from '../utils/props';

export interface ColorPickerLocalized {
    apply: string;
    cancel: string;
    colorPicker: string;
    colorPickerSwatch: string;
    colorPalette: string;
    noColor: string;
    recentColors: string;
    colorArea: string;
    modeSwitcher: string;
    formatSwitcher: string;
    hue: string;
    opacity: string;
    hex: string;
    red: string;
    green: string;
    blue: string;
    saturation: string;
    value: string;
    colorPreview: string;
    currentColor: string;
    previousColor: string;
}

const KEYS: (keyof ColorPickerLocalized)[] = [
    'apply', 'cancel', 'colorPicker', 'colorPickerSwatch', 'colorPalette', 'noColor', 'recentColors', 'colorArea',
    'modeSwitcher', 'formatSwitcher', 'hue', 'opacity',
    'hex', 'red', 'green', 'blue', 'saturation', 'value',
    'colorPreview', 'currentColor', 'previousColor'
];

/**
 * Resolves the Color Picker strings for the current provider locale.
 *
 * @returns {ColorPickerLocalized} The localized Color Picker strings.
 *
 * @private
 */
export const useColorPickerLocale: () => ColorPickerLocalized = (): ColorPickerLocalized => {
    const { locale } = useProviderContext();
    const [instance, setInstance] = useState<IL10n>(
        () => L10n(LOCALE_CONTROL_NAME, DEFAULT_LOCALE_STRINGS, locale)
    );

    useEffect(() => {
        setInstance(L10n(LOCALE_CONTROL_NAME, DEFAULT_LOCALE_STRINGS, locale));
    }, [locale]);

    const out: ColorPickerLocalized = {} as ColorPickerLocalized;
    for (const key of KEYS) {
        setProp(out as unknown as Record<string, unknown>, key as string, instance.getConstant(key as string));
    }
    return out;
};
