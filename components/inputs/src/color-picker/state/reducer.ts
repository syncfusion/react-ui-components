import type { ColorPickerState, ColorAction } from '../internal-types';
import { addRecent } from '../utils/palette';
import { hsvaToRgba, rgbaToHsva, rgbaToHex, parse, type Rgba, type Hsva } from '../color-core';

export const colorReducer: (state: ColorPickerState, action: ColorAction) => ColorPickerState =
    (state: ColorPickerState, action: ColorAction): ColorPickerState => {
        switch (action.type) {
        case 'SET_HSVA': {
            return { ...state, pending: action.hsva, pendingNoColor: false };
        }
        case 'SET_NO_COLOR': {
            return { ...state, pendingNoColor: true };
        }
        case 'SET_OPEN': {
            if (action.open === state.open) {
                return state;
            }
            if (action.open) {
                return { ...state, open: true, openedWith: state.committed };
            }
            return { ...state, open: false };
        }
        case 'SET_INPUT_FORMAT': {
            return { ...state, inputFormat: action.format };
        }
        case 'SET_MODE': {
            return { ...state, mode: action.mode };
        }
        case 'COMMIT_PENDING': {
            const next: string = state.pendingNoColor ? '' : rgbaToHex(hsvaToRgba(state.pending));
            const same: boolean = next === state.committed;
            return {
                ...state,
                committed: next,
                recent: action.recentLimit === undefined ? state.recent : addRecent(state.recent, next, action.recentLimit),
                lastEmitted: same ? state.lastEmitted : next
            };
        }
        case 'APPLY': {
            const next: string = state.pendingNoColor ? '' : rgbaToHex(hsvaToRgba(state.pending));
            const same: boolean = next === state.committed;
            return {
                ...state,
                committed: next,
                recent: action.recentLimit === undefined ? state.recent : addRecent(state.recent, next, action.recentLimit),
                open: false,
                lastEmitted: same ? state.lastEmitted : next
            };
        }
        case 'CANCEL': {
            const rgba: Rgba | null = parse(state.committed);
            const hsva: Hsva = rgba === null ? state.pending : rgbaToHsva(rgba);
            return {
                ...state,
                pending: hsva,
                pendingNoColor: state.committed === '',
                open: false
            };
        }
        case 'SET_HAS_APPLY_BUTTON': {
            return { ...state, hasApplyButton: action.present };
        }
        case 'SET_LAST_EMITTED': {
            return { ...state, lastEmitted: action.value };
        }
        default: {
            return state;
        }
        }
    };
