import { useCallback, type ButtonHTMLAttributes, type HTMLAttributes, type MouseEvent } from 'react';
import { ColorInputFormat } from '../types';
import { rgbaToHex, hsvaToRgba, parse, rgbaToHsva, type Rgba } from '../color-core';
import type { PropGetterFactoryArgs } from './types';

export const usePreviewPropGetters: (args: PropGetterFactoryArgs) => {
    getPreviewProps: () => HTMLAttributes<HTMLDivElement>;
    getPreviewPreviousProps: () => ButtonHTMLAttributes<HTMLButtonElement>;
    getPreviewCurrentProps: () => HTMLAttributes<HTMLSpanElement>;
    getFormatSelectProps: () => HTMLAttributes<HTMLButtonElement>;
} = (args: PropGetterFactoryArgs) => {
    const { l10n, state, applyHsva, setNoColor, setInputFormat } = args;

    const handlePreviousClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            if (state.openedWith === '') {
                setNoColor('previous', event);
                return;
            }
            const rgba: Rgba | null = parse(state.openedWith);
            if (rgba === null) {
                return;
            }
            applyHsva(rgbaToHsva(rgba), 'previous', event);
        },
        [applyHsva, setNoColor, state.openedWith]
    );

    const handleFormatSelectClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            const next: ColorInputFormat = state.inputFormat === ColorInputFormat.Rgb
                ? ColorInputFormat.Hsv
                : ColorInputFormat.Rgb;
            setInputFormat(next);
        },
        [setInputFormat, state.inputFormat]
    );

    const getPreviewProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-preview': true,
            role: 'group' as const,
            'aria-label': l10n.colorPreview
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [l10n.colorPreview]);

    const getPreviewPreviousProps: () => ButtonHTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button',
            'data-colorpicker-preview-previous': true,
            'aria-label': l10n.previousColor,
            title: l10n.previousColor,
            style: { '--sf-preview-previous': state.openedWith === '' ? 'transparent' : state.openedWith },
            onClick: handlePreviousClick
        } as unknown as ButtonHTMLAttributes<HTMLButtonElement>;
    }, [handlePreviousClick, l10n.previousColor, state.openedWith]);

    const getPreviewCurrentProps: () => HTMLAttributes<HTMLSpanElement> = useCallback(() => {
        const liveHex: string = state.pendingNoColor ? 'transparent' : rgbaToHex(hsvaToRgba(state.pending));
        return {
            'data-colorpicker-preview-current': true,
            role: 'img' as const,
            'aria-label': l10n.currentColor,
            title: l10n.currentColor,
            style: { '--sf-preview-current': liveHex }
        } as unknown as HTMLAttributes<HTMLSpanElement>;
    }, [l10n.currentColor, state.pending, state.pendingNoColor]);

    const getFormatSelectProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-format-select': true,
            'aria-label': l10n.formatSwitcher,
            onClick: handleFormatSelectClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [handleFormatSelectClick, l10n.formatSwitcher]);

    return {
        getPreviewProps,
        getPreviewPreviousProps,
        getPreviewCurrentProps,
        getFormatSelectProps
    };
};
