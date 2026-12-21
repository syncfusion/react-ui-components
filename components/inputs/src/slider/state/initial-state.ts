import type { SliderState } from '../internal-types';
import { Orientation } from '@syncfusion/react-base';

export interface InitialSliderStateInput {
    value: number | number[];
    min: number;
    max: number;
    step: number;
    orientation?: Orientation;
    disabled?: boolean;
    readOnly?: boolean;
    controlled?: boolean;
}

export const initialSliderState: (input: InitialSliderStateInput) => SliderState =
    (input: InitialSliderStateInput): SliderState => ({
        committed: input.value,
        dragging: false,
        dragIndex: null,
        focusedIndex: null,
        lastFocusedIndex: null,
        focusVisible: false,
        hoveredIndex: null,
        interacted: false,
        min: input.min,
        max: input.max,
        step: input.step,
        orientation: input.orientation ?? Orientation.Horizontal,
        type: Array.isArray(input.value) ? 'range' : 'single',
        lastEmitted: input.value,
        previousValue: input.value,
        disabled: input.disabled ?? false,
        readOnly: input.readOnly ?? false,
        controlled: input.controlled ?? false
    });
