import type { SliderAction, SliderState } from '../internal-types';

export const sliderReducer: (state: SliderState, action: SliderAction) => SliderState =
    (state: SliderState, action: SliderAction): SliderState => {
        switch (action.type) {
        case 'COMMIT':
            return {
                ...state,
                committed: action.value,
                lastEmitted: action.value,
                previousValue: action.previousValue,
                dragIndex: state.dragging && action.index !== undefined ? action.index : state.dragIndex,
                interacted: state.interacted || action.source === 'keyboard'
            };
        case 'DRAG_START':
            return {
                ...state,
                dragging: true,
                interacted: true,
                dragIndex: action.index,
                committed: action.value ?? state.committed,
                lastEmitted: action.value ?? state.lastEmitted
            };
        case 'DRAG_END':
            return { ...state, dragging: false, dragIndex: null };
        case 'FOCUS':
            return {
                ...state,
                focusedIndex: action.index,
                lastFocusedIndex: action.index === null ? state.lastFocusedIndex : action.index,
                focusVisible: action.index === null ? false : !!action.visible
            };
        case 'HOVER':
            return { ...state, hoveredIndex: action.index };
        case 'INTERACT':
            return { ...state, interacted: true };
        case 'SET_DISABLED':
            return state;
        default:
            return state;
        }
    };
