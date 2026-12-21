import type { PointerEvent, RefObject, SyntheticEvent } from 'react';
import type { ColorPickerProps } from '../types';
import type { Hsva } from '../color-core';
import type { ColorChangeSource, ColorPickerApi, ColorPickerState } from '../internal-types';
import type { ColorPickerLocalized } from '../hooks/use-color-picker-locale';

/**
 * The state, callbacks and refs the prop getters are built from.
 *
 * @private
 */
export interface PropGetterFactoryArgs extends
    Pick<ColorPickerApi, 'setNoColor' | 'setMode' | 'setOpen' | 'setInputFormat' | 'cancel' | 'inline'> {
    /**
     * The localized strings of the Color Picker.
     */
    l10n: ColorPickerLocalized;
    /**
     * The current state of the Color Picker.
     */
    state: ColorPickerState;
    /**
     * Whether the Color Picker is open.
     */
    effectiveOpen: ColorPickerApi['open'];
    /**
     * The resolved options of the Color Picker.
     */
    options: Pick<ColorPickerProps, 'disabled' | 'unstyled'>;
    /**
     * The resolved color mode of the Color Picker.
     */
    resolvedMode: ColorPickerApi['mode'];
    /**
     * Applies a color to the pending state.
     */
    applyHsva: (next: Hsva, source: ColorChangeSource, event?: SyntheticEvent) => void;
    /**
     * Commits the pending color.
     */
    apply: (event?: SyntheticEvent) => void;
    /**
     * The animation frame that holds a pending area update.
     */
    areaFrameRef: RefObject<number | null>;
    /**
     * The bounding rectangle of the saturation and value area.
     */
    areaRectRef: RefObject<DOMRect | null>;
    /**
     * The last pointer position on the saturation and value area.
     */
    areaPointRef: RefObject<{ x: number; y: number } | null>;
    /**
     * The last pointer event on the saturation and value area.
     */
    areaEventRef: RefObject<PointerEvent<HTMLDivElement> | null>;
    /**
     * The generated id of the root element.
     */
    rootId: string;
}
