import type { ReducerAction, ReducerState } from '../internal-types';
import { resolveSizes } from '../utils/resize-utils';

export const initialReducerState: () => ReducerState = (): ReducerState => ({
    sizes: [],
    area: 0,
    order: [],
    gutters: [],
    collapsed: new Map<string, boolean>(),
    stored: new Map<string, number>(),
    collapsedBy: new Map<string, number>(),
    dragging: null
});

const sameList: (a: string[], b: string[]) => boolean =
    (a: string[], b: string[]): boolean => a.length === b.length && a.every((v: string, i: number): boolean => v === b[i as number]);

const refit: (state: ReducerState, order: string[], area: number) => number[] =
    (state: ReducerState, order: string[], area: number): number[] => {
        const known: Map<string, number> = new Map<string, number>();
        state.sizes.forEach((size: number, i: number): void => { known.set(state.order[i as number], size); });
        const kept: number[] = order.filter((id: string): boolean => known.has(id)).map((id: string): number => known.get(id) as number);
        const added: number = order.length - kept.length;
        const addedSize: number = area / order.length;
        const keptArea: number = area - addedSize * added;
        const keptTotal: number = kept.reduce((sum: number, size: number): number => sum + size, 0);
        return order.map((id: string): number => {
            if (!known.has(id)) {
                return addedSize;
            }
            return keptTotal > 0 ? ((known.get(id) as number) / keptTotal) * keptArea : keptArea / kept.length;
        });
    };

const syncSizes: (state: ReducerState, order: string[], area: number, defaultSizes?: (string | number)[]) => number[] =
    (state: ReducerState, order: string[], area: number, defaultSizes?: (string | number)[]): number[] => {
        const count: number = order.length;
        if (area <= 0 || count === 0) {
            return state.sizes;
        }
        if (state.sizes.length === 0) {
            return resolveSizes(defaultSizes, count, area);
        }
        if (state.sizes.length !== count) {
            return refit(state, order, area);
        }
        if (state.area > 0 && state.area !== area) {
            const ratio: number = area / state.area;
            return state.sizes.map((size: number): number => size * ratio);
        }
        return state.sizes;
    };

export const splitterReducer: (state: ReducerState, action: ReducerAction) => ReducerState =
    (state: ReducerState, action: ReducerAction): ReducerState => {
        switch (action.type) {
        case 'SYNC':
            if (state.area === action.area && sameList(state.order, action.order) && sameList(state.gutters, action.gutters)) {
                return state;
            }
            return {
                ...state,
                order: action.order,
                gutters: action.gutters,
                sizes: syncSizes(state, action.order, action.area, action.defaultSizes),
                area: action.area
            };
        case 'APPLY':
            return {
                ...state,
                sizes: action.sizes ?? state.sizes,
                collapsed: action.collapsed ?? state.collapsed,
                stored: action.stored ?? state.stored,
                collapsedBy: action.collapsedBy ?? state.collapsedBy
            };
        case 'SET_DRAGGING':
            return state.dragging === action.gutter ? state : { ...state, dragging: action.gutter };
        default:
            return state;
        }
    };

