import { Orientation } from '@syncfusion/react-base';
import { useCallback, useMemo, type KeyboardEvent, type SyntheticEvent } from 'react';
import type { SplitterCore, ButtonPosition } from '../internal-types';
import type { SplitterCollapseEvent } from '../types';
import { KEYBOARD_SHIFT_STEP, KEYBOARD_STEP } from '../constants';
import { applyDelta, moveToEnd, moveToStart, sameSizes } from '../utils/resize-utils';

type ToggleCollapse = (gutterIndex: number, position: ButtonPosition, event?: SyntheticEvent) => SplitterCollapseEvent[];

/**
 * Specifies the handlers returned by the keyboard hook.
 *
 * @private
 */
export interface UseSplitterKeyboardHandlers {
    onKeyDown: (gutterIndex: number, resizable: boolean, locked?: boolean) => (e: KeyboardEvent<HTMLDivElement>) => void;
}

export const useSplitterKeyboard: (core: SplitterCore, toggle: ToggleCollapse) => UseSplitterKeyboardHandlers =
    (core: SplitterCore, toggle: ToggleCollapse): UseSplitterKeyboardHandlers => {
        const { orientation, Rtl, sizes, getConstraints, emitResize } = core;

        const onKeyDown: UseSplitterKeyboardHandlers['onKeyDown'] = useCallback(
            (gutterIndex: number, resizable: boolean, locked: boolean = false) => (e: KeyboardEvent<HTMLDivElement>): void => {
                if (!resizable) {
                    return;
                }
                if (locked) {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        toggle(gutterIndex, 'first', e);
                    }
                    return;
                }
                const horizontal: boolean = orientation === Orientation.Horizontal;
                const forward: string = horizontal ? (Rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
                const backward: string = horizontal ? (Rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
                const step: number = e.shiftKey ? KEYBOARD_SHIFT_STEP : KEYBOARD_STEP;
                const current: number[] = sizes;
                let next: number[] | undefined;
                switch (e.key) {
                case forward:
                    next = applyDelta(current, getConstraints(), gutterIndex, step);
                    break;
                case backward:
                    next = applyDelta(current, getConstraints(), gutterIndex, -step);
                    break;
                case 'Home':
                    next = moveToStart(current, getConstraints(), gutterIndex);
                    break;
                case 'End':
                    next = moveToEnd(current, getConstraints(), gutterIndex);
                    break;
                case 'Enter':
                    e.preventDefault();
                    toggle(gutterIndex, 'first', e);
                    return;
                default:
                    return;
                }
                e.preventDefault();
                if (!sameSizes(next, current)) {
                    emitResize(next, gutterIndex, e.nativeEvent);
                }
            }, [orientation, Rtl, sizes, getConstraints, emitResize, toggle]);

        return useMemo((): UseSplitterKeyboardHandlers => ({ onKeyDown }), [onKeyDown]);
    };
