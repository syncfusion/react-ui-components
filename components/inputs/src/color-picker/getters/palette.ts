import { useCallback, type HTMLAttributes, type KeyboardEvent, type MouseEvent } from 'react';
import { ColorPickerMode, type ColorPickerSwatchKind } from '../types';
import { hsvaToRgba, parse, rgbaToHex, rgbaToHsva, sameHex, type Rgba } from '../color-core';
import type { PropGetterFactoryArgs } from './types';

const TILE_SELECTOR: string = '[role="gridcell"]';

export const usePalettePropGetters: (args: PropGetterFactoryArgs) => {
    getPaletteViewProps: () => HTMLAttributes<HTMLDivElement>;
    getFooterControlsProps: () => HTMLAttributes<HTMLDivElement>;
    getModeSwitcherProps: () => HTMLAttributes<HTMLButtonElement>;
    getNoColorButtonProps: () => HTMLAttributes<HTMLButtonElement>;
    getSwatchGroupProps: (kind: ColorPickerSwatchKind, label?: string) => HTMLAttributes<HTMLDivElement>;
    getSwatchProps: (kind: ColorPickerSwatchKind, color: string, tabbable?: boolean) => HTMLAttributes<HTMLSpanElement>;
} = (args: PropGetterFactoryArgs) => {
    const { l10n, state, resolvedMode, options, applyHsva, setNoColor, setMode } = args;

    const getPaletteViewProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-palette-view': true,
            role: 'group' as const,
            'aria-label': l10n.colorPalette
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, [l10n.colorPalette]);

    const getFooterControlsProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-footer-controls': true
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, []);

    const handleModeClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            setMode(resolvedMode === ColorPickerMode.Picker ? ColorPickerMode.Palette : ColorPickerMode.Picker);
        },
        [resolvedMode, setMode]
    );

    const getModeSwitcherProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-mode-switcher': true,
            'data-mode-target': resolvedMode === ColorPickerMode.Picker ? ColorPickerMode.Palette : ColorPickerMode.Picker,
            'aria-label': l10n.modeSwitcher,
            disabled: Boolean(options.disabled),
            onClick: handleModeClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [handleModeClick, l10n.modeSwitcher, options.disabled, resolvedMode]);

    const handleNoColorClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            setNoColor('nocolor', event);
        },
        [setNoColor]
    );

    const getNoColorButtonProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-no-color': true,
            'aria-label': l10n.noColor,
            'aria-pressed': state.pendingNoColor,
            disabled: Boolean(options.disabled),
            onClick: handleNoColorClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [handleNoColorClick, l10n.noColor, options.disabled, state.pendingNoColor]);

    const selectColor: (kind: ColorPickerSwatchKind, color: string, event: MouseEvent | KeyboardEvent) => void = useCallback(
        (kind: ColorPickerSwatchKind, color: string, event: MouseEvent | KeyboardEvent): void => {
            if (options.disabled) {
                return;
            }
            if (color === '') {
                setNoColor(kind, event);
                return;
            }
            const rgba: Rgba | null = parse(color);
            if (rgba !== null) {
                applyHsva(rgbaToHsva(rgba), kind, event);
            }
        },
        [applyHsva, options.disabled, setNoColor]
    );

    const moveFocus: (event: KeyboardEvent<HTMLElement>) => void = (event: KeyboardEvent<HTMLElement>): void => {
        const current: HTMLElement = event.currentTarget;
        const grid: HTMLElement | null = current.closest('[role="grid"]');
        if (!grid) {
            return;
        }
        const tiles: HTMLElement[] = Array.from(grid.querySelectorAll<HTMLElement>(TILE_SELECTOR));
        const index: number = tiles.indexOf(current);
        const rtl: boolean = grid.closest('[dir="rtl"]') !== null;
        const columnOfFirst: number = Math.max(1, grid.querySelector('[role="row"]')?.querySelectorAll(TILE_SELECTOR).length ?? 1);
        const rowStart: number = Math.floor(index / columnOfFirst) * columnOfFirst;
        const column: number = index - rowStart;
        let target: number = index;
        switch (event.key) {
        case 'ArrowRight':
            target = index + (rtl ? -1 : 1);
            break;
        case 'ArrowLeft':
            target = index + (rtl ? 1 : -1);
            break;
        case 'ArrowDown':
            target = index + columnOfFirst;
            break;
        case 'ArrowUp':
            target = index - columnOfFirst;
            break;
        case 'Home':
            target = rowStart;
            break;
        case 'End':
            target = Math.min(rowStart + columnOfFirst - 1, tiles.length - 1);
            break;
        case 'PageUp':
            target = column;
            break;
        case 'PageDown':
            target = column + Math.floor((tiles.length - 1 - column) / columnOfFirst) * columnOfFirst;
            break;
        default:
            return;
        }
        event.preventDefault();
        if (target >= 0 && target < tiles.length && target !== index) {
            const targetTile: HTMLElement | undefined = tiles.find(
                (_tile: HTMLElement, tileIndex: number): boolean => tileIndex === target
            );
            if (!targetTile) {
                return;
            }
            targetTile.focus();
        }
    };

    const getSwatchGroupProps: (kind: ColorPickerSwatchKind, label?: string) => HTMLAttributes<HTMLDivElement> = useCallback(
        (kind: ColorPickerSwatchKind, label?: string) => {
            return {
                'data-colorpicker-swatch-group': kind,
                role: 'grid' as const,
                'aria-label': label ?? (kind === 'recent' ? l10n.recentColors : l10n.colorPalette)
            } as unknown as HTMLAttributes<HTMLDivElement>;
        },
        [l10n.colorPalette, l10n.recentColors]
    );

    const getSwatchProps: (kind: ColorPickerSwatchKind, color: string, tabbable?: boolean) => HTMLAttributes<HTMLSpanElement> = useCallback(
        (kind: ColorPickerSwatchKind, color: string, tabbable: boolean = false) => {
            const draft: string = state.pendingNoColor ? '' : rgbaToHex(hsvaToRgba(state.pending));
            const selected: boolean = color === '' ? state.pendingNoColor : sameHex(color, draft);
            return {
                'data-colorpicker-swatch': color,
                'data-selected': selected ? 'true' : undefined,
                role: 'gridcell' as const,
                'aria-selected': selected,
                'aria-label': color === '' ? l10n.noColor : color,
                'aria-disabled': options.disabled ? true : undefined,
                tabIndex: tabbable ? 0 : -1,
                style: { '--sf-tile-color': color === '' ? 'transparent' : color },
                onClick: (event: MouseEvent<HTMLSpanElement>): void => selectColor(kind, color, event),
                onKeyDown: (event: KeyboardEvent<HTMLSpanElement>): void => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        selectColor(kind, color, event);
                        return;
                    }
                    moveFocus(event);
                }
            } as unknown as HTMLAttributes<HTMLSpanElement>;
        },
        [l10n.noColor, options.disabled, selectColor, state.pending, state.pendingNoColor]
    );

    return {
        getPaletteViewProps,
        getFooterControlsProps,
        getModeSwitcherProps,
        getNoColorButtonProps,
        getSwatchGroupProps,
        getSwatchProps
    };
};
