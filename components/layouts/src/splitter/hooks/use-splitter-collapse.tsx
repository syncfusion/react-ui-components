import { useCallback, useMemo, type SyntheticEvent } from 'react';
import type { ButtonPosition, PanelConstraints, SplitterCore } from '../internal-types';
import type { SplitterCollapseEvent } from '../types';
import { collapsePair, expandPair } from '../utils/resize-utils';

/**
 * Specifies the collapse API returned by the collapse hook.
 *
 * @private
 */
export interface UseSplitterCollapseReturn {
    toggleCollapse: (gutterIndex: number, position: ButtonPosition, event?: SyntheticEvent) => SplitterCollapseEvent[];
    isPanelCollapsed: (panelIndex: number) => boolean;
    isGutterLocked: (gutterIndex: number) => boolean;
}

export const useSplitterCollapse: (core: SplitterCore) => UseSplitterCollapseReturn =
    (core: SplitterCore): UseSplitterCollapseReturn => {
        const { state, sizes, getConstraints, dispatch, emitCollapse, emitResize } = core;

        const toggleCollapse: (gutterIndex: number, position: ButtonPosition, event?: SyntheticEvent) => SplitterCollapseEvent[] =
            useCallback((gutterIndex: number, position: ButtonPosition, event?: SyntheticEvent): SplitterCollapseEvent[] => {
                const { order, collapsed: collapsedState, stored: storedState, collapsedBy: collapsedByState } = state;
                if (gutterIndex < 0 || gutterIndex + 1 >= order.length || sizes.length !== order.length) {
                    return [];
                }
                const target: number = position === 'first' ? gutterIndex : gutterIndex + 1;
                const other: number = position === 'first' ? gutterIndex + 1 : gutterIndex;
                const targetId: string = order[target as number];
                const otherId: string = order[other as number];
                const collapsed: Map<string, boolean> = new Map<string, boolean>(collapsedState);
                const stored: Map<string, number> = new Map<string, number>(storedState);
                const collapsedBy: Map<string, number> = new Map<string, number>(collapsedByState);
                const constraints: PanelConstraints[] = getConstraints();
                const events: SplitterCollapseEvent[] = [];
                let current: number[] = sizes;

                const apply: (index: number, panelId: string, neighbour: number, collapse: boolean) => void =
                    (index: number, panelId: string, neighbour: number, collapse: boolean): void => {
                        if (collapse) {
                            stored.set(panelId, current[index as number]);
                            current = collapsePair(current, constraints, index, neighbour);
                        } else {
                            current = expandPair(current, index, neighbour, stored.get(panelId) ?? current[index as number]);
                        }
                        collapsed.set(panelId, collapse);
                        if (collapse) {
                            collapsedBy.set(panelId, gutterIndex);
                        } else {
                            collapsedBy.delete(panelId);
                        }
                        events.push({ panelIndex: index, collapsed: collapse, sizes: current, event });
                    };

                if (!collapsed.get(targetId) && collapsed.get(otherId)) {
                    apply(other, otherId, target, false);
                } else {
                    apply(target, targetId, other, !collapsed.get(targetId));
                }

                dispatch({ type: 'APPLY', collapsed, stored, collapsedBy });
                emitResize(current, gutterIndex, event?.nativeEvent as PointerEvent | KeyboardEvent | undefined);
                events.forEach(emitCollapse);
                return events;
            }, [state, sizes, getConstraints, dispatch, emitCollapse, emitResize]);

        const isPanelCollapsed: (panelIndex: number) => boolean = useCallback((panelIndex: number): boolean =>
            Boolean(state.collapsed.get(state.order[panelIndex as number])), [state.collapsed, state.order]);

        const isGutterLocked: (gutterIndex: number) => boolean = useCallback((gutterIndex: number): boolean =>
            [gutterIndex, gutterIndex + 1].some((panelIndex: number): boolean => {
                const id: string = state.order[panelIndex as number];
                return Boolean(state.collapsed.get(id)) && state.collapsedBy.get(id) === gutterIndex;
            }), [state.order, state.collapsed, state.collapsedBy]);

        return useMemo((): UseSplitterCollapseReturn => ({ toggleCollapse, isPanelCollapsed, isGutterLocked }),
                       [toggleCollapse, isPanelCollapsed, isGutterLocked]);
    };
