import { useCallback, type CSSProperties, type HTMLAttributes, type MouseEvent } from 'react';
import type { PropGetterFactoryArgs } from './types';

export const useShellPropGetters: (args: PropGetterFactoryArgs) => {
    getRootProps: () => HTMLAttributes<HTMLDivElement>;
    getTriggerProps: () => HTMLAttributes<HTMLButtonElement>;
    getCaretProps: () => HTMLAttributes<HTMLButtonElement>;
    getTriggerSwatchProps: () => HTMLAttributes<HTMLSpanElement>;
    getPanelProps: () => HTMLAttributes<HTMLDivElement>;
    getPickerViewProps: () => HTMLAttributes<HTMLDivElement>;
} = (args: PropGetterFactoryArgs) => {
    const {
        l10n, state, effectiveOpen, options, resolvedMode, inline, setOpen, rootId
    } = args;

    const getRootProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            id: rootId,
            'data-colorpicker-root': true,
            'data-mode': resolvedMode,
            'data-open': effectiveOpen ? 'true' : 'false',
            'data-inline': inline ? 'true' : undefined,
            'data-disabled': options.disabled ? 'true' : undefined,
            'data-action-buttons': state.hasApplyButton ? 'true' : 'false',
            'data-unstyled': options.unstyled ? 'true' : undefined
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [effectiveOpen, inline, options.disabled, options.unstyled, resolvedMode, rootId, state.hasApplyButton]);

    const handleTriggerClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            setOpen(!effectiveOpen, 'trigger', event);
        },
        [effectiveOpen, setOpen]
    );

    const getTriggerProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-trigger': true,
            'data-open': effectiveOpen ? 'true' : 'false',
            'aria-label': l10n.colorPicker,
            disabled: Boolean(options.disabled)
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [effectiveOpen, options.disabled, state.committed, l10n.colorPicker, l10n.noColor]);

    const getCaretProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-caret': true,
            'aria-label': l10n.colorPicker,
            'aria-haspopup': 'dialog' as const,
            'aria-expanded': effectiveOpen,
            disabled: Boolean(options.disabled),
            onClick: handleTriggerClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [effectiveOpen, handleTriggerClick, l10n.colorPicker, options.disabled]);

    const getTriggerSwatchProps: () => HTMLAttributes<HTMLSpanElement> = useCallback(() => {
        return {
            'data-colorpicker-trigger-swatch': true,
            style: {
                '--sf-swatch-color': state.committed === '' ? 'transparent' : state.committed,
                backgroundColor: state.committed === '' ? 'transparent' : state.committed
            } as unknown as CSSProperties,
            'aria-label': l10n.colorPickerSwatch
        } as unknown as HTMLAttributes<HTMLSpanElement>;
    }, [l10n.colorPickerSwatch, state.committed]);

    const getPanelProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-panel': true,
            'data-open': effectiveOpen ? 'true' : 'false',
            'data-action-buttons': state.hasApplyButton ? 'true' : 'false',
            'data-inline': inline ? 'true' : undefined,
            'data-unstyled': options.unstyled ? 'true' : undefined,
            'data-disabled': options.disabled ? 'true' : undefined,
            role: inline ? 'group' as const : 'dialog' as const,
            'aria-label': l10n.colorPicker,
            hidden: !effectiveOpen
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [effectiveOpen, inline, l10n.colorPicker, options.unstyled, options.disabled, state.hasApplyButton]);

    const getPickerViewProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-picker-view': true
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, []);

    return {
        getRootProps,
        getTriggerProps,
        getCaretProps,
        getTriggerSwatchProps,
        getPanelProps,
        getPickerViewProps
    };
};
