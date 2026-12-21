import { Orientation } from '@syncfusion/react-base';
import { useCallback, useMemo, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { SplitterCore } from '../internal-types';
import { applyDelta, sameSizes } from '../utils/resize-utils';

type PointerHandler = (e: ReactPointerEvent<HTMLDivElement>) => void;

/**
 * Specifies the handlers returned by the drag hook.
 *
 * @private
 */
export interface UseSplitterDragHandlers {
    onPointerDown: (gutterIndex: number, resizable: boolean) => PointerHandler;
    onPointerMove: (gutterIndex: number) => PointerHandler;
    onPointerUp: PointerHandler;
}

interface DragSession {
    gutterIndex: number;
    last: number;
}

export const useSplitterDrag: (core: SplitterCore) => UseSplitterDragHandlers =
    (core: SplitterCore): UseSplitterDragHandlers => {
        const { orientation, Rtl, sizes, getConstraints, dispatch, emitResize } = core;
        const session: RefObject<DragSession | null> = useRef<DragSession | null>(null);

        const axis: (e: ReactPointerEvent<HTMLDivElement>) => number = (e: ReactPointerEvent<HTMLDivElement>): number =>
            (orientation === Orientation.Horizontal ? e.clientX : e.clientY);

        const finish: () => void = useCallback((): void => {
            session.current = null;
            dispatch({ type: 'SET_DRAGGING', gutter: null });
        }, [dispatch]);

        const onPointerDown: UseSplitterDragHandlers['onPointerDown'] = useCallback(
            (gutterIndex: number, resizable: boolean) => (e: ReactPointerEvent<HTMLDivElement>): void => {
                if (!resizable || (e.pointerType === 'mouse' && e.button !== 0)) {
                    return;
                }
                e.currentTarget.setPointerCapture?.(e.pointerId);
                session.current = { gutterIndex, last: axis(e) };
                dispatch({ type: 'SET_DRAGGING', gutter: gutterIndex });
            }, [orientation, dispatch]);

        const onPointerMove: UseSplitterDragHandlers['onPointerMove'] = useCallback(
            (gutterIndex: number) => (e: ReactPointerEvent<HTMLDivElement>): void => {
                const active: DragSession | null = session.current;
                if (!active || active.gutterIndex !== gutterIndex) {
                    return;
                }
                const position: number = axis(e);
                const delta: number = (position - active.last) * (orientation === Orientation.Horizontal && Rtl ? -1 : 1);
                active.last = position;
                const next: number[] = applyDelta(sizes, getConstraints(), gutterIndex, delta);
                if (!sameSizes(next, sizes)) {
                    emitResize(next, gutterIndex, e.nativeEvent);
                }
            }, [orientation, Rtl, sizes, getConstraints, emitResize]);

        const onPointerUp: PointerHandler = useCallback((e: ReactPointerEvent<HTMLDivElement>): void => {
            if (session.current && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                e.currentTarget.releasePointerCapture?.(e.pointerId);
            }
            finish();
        }, [finish]);

        return useMemo((): UseSplitterDragHandlers => ({ onPointerDown, onPointerMove, onPointerUp }),
                       [onPointerDown, onPointerMove, onPointerUp]);
    };
