import type { ChangeEvent, InputHTMLAttributes, RefObject } from 'react';
import type { TextBoxProps } from '../../textbox/textbox';

/**
 * Specifies a single position in a parsed mask.
 * @private
 */
export interface MaskToken {
    /**
     * Specifies the type of token: 'slot' for an editable position, 'literal' for a fixed character.
     */
    type: 'slot' | 'literal';

    /**
     * Specifies the fixed character displayed by a literal token.
     */
    value?: string;

    /**
     * Specifies the RegExp that a typed character must match in a slot token.
     */
    matcher?: RegExp;

    /**
     * Specifies whether a slot token must be filled for the mask to be complete.
     */
    required?: boolean;

    /**
     * Specifies the case transformation applied to characters typed in a slot token.
     */
    caseTransform?: 'upper' | 'lower' | 'none';
}

/**
 * Specifies the result of an engine edit: the new masked value and the caret index to restore.
 * @private
 */
export interface MaskEditResult {
    /**
     * Specifies the new masked value.
     */
    value: string;

    /**
     * Specifies the caret index after the edit.
     */
    caret: number;
}

/**
 * Specifies the kind of deletion applied by `applyDeletion`.
 * @private
 */
export type MaskDeletionKind = 'backspace' | 'delete' | 'wordBackspace' | 'wordDelete';

/**
 * Specifies the options of the `useMask` hook.
 */
export interface UseMaskOptions extends Pick<TextBoxProps, 'mask' | 'value' | 'defaultValue' | 'promptChar' | 'customCharacters' |
'autoClear'>,
    Pick<InputHTMLAttributes<HTMLInputElement>, 'disabled' | 'readOnly' | 'required'> {
    /**
     * Specifies the locale used for the validation message.
     *
     * @default -
     */
    locale?: string;

    /**
     * Specifies the callback fired when the masked value changes.
     *
     * @event onChange
     */
    onChange?: (event: UseMaskChangeEvent) => void;
}

/**
 * Specifies the extended change event payload in mask mode.
 */
export interface UseMaskChangeEvent {
    /**
     * Specifies the initial event object received from the input element.
     * Undefined when the change originates from `clear()`, `autoClear`, or a runtime `mask` change.
     */
    event?: ChangeEvent<HTMLInputElement>;

    /**
     * Specifies the current masked value (literals included, unfilled slots as the prompt character).
     */
    value: string;

    /**
     * Specifies the raw value with literals and prompt characters stripped.
     */
    unmaskedValue: string;

    /**
     * Specifies whether every required mask slot is filled.
     */
    completed: boolean;
}

/**
 * Specifies the return value of the `useMask` hook.
 */
export interface UseMaskResult {
    /**
     * Specifies a getter that returns props to spread onto the masked input element.
     */
    getInputProps: () => Required<Pick<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onKeyDown' | 'onPaste' |
    'onMouseDown' | 'onMouseUp' | 'onCompositionStart' | 'onCompositionEnd' | 'onFocus' | 'onBlur'>>;

    /**
     * Specifies the current masked value (literals included, prompts for unfilled slots).
     */
    maskedValue: string;

    /**
     * Specifies whether at least one editable slot is filled.
     */
    hasValue: boolean;

    /**
     * Specifies the current raw value (literals and prompts stripped).
     */
    unmaskedValue: string;

    /**
     * Specifies whether every required mask slot is filled.
     */
    completed: boolean;

    /**
     * Specifies whether the input has lost focus at least once.
     */
    touched: boolean;

    /**
     * Specifies a method to reset the value to the empty template.
     */
    clear: () => void;

    /**
     * Specifies a ref object to attach to the input element for caret restoration.
     */
    inputRef: RefObject<HTMLInputElement | null>;
}
