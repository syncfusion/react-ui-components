import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
    KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent, RefObject, SyntheticEvent
} from 'react';
import { useProviderContext } from '@syncfusion/react-base';
import type { Position } from '@syncfusion/react-popups';
import type {
    RegisteredHandle, SliderButtonProps, SliderCommitSource, SliderInternalApi, SliderPartProps, SliderTooltipPopupOptions,
    SliderTooltipPopupProps
} from './internal-types';
import type { SliderTickPlacement, UseSliderProps, UseSliderResult } from './types';
import { DEFAULT_HANDLE_SIZE } from './constants';
import { getSliderLocale } from './locale';
import type { SliderLocale } from './locale';
import { useSliderState } from './hooks/use-slider-state';
import type { SliderSnapshot } from './hooks/use-slider-state';
import { useSliderKeyboard } from './hooks/use-slider-keyboard';
import { attachSliderInternals } from './slider-internals';
import { getNearestHandleIndex, registerHandle, unregisterHandle } from './utils/array-utils';
import {
    getHandlePosition, handleStyle, heightFromValue, percentageFromValue, rangeStyle, tickStyle, valueFromPointer, valueFromPointerY
} from './utils/calculation';
import { constrainHandleValue, EMPTY_LIMITS, resolveLimitWindow, sameWindow } from './utils/limits';
import type { LimitWindow, SliderLimitsState } from './utils/limits';
import { buildTicks } from './utils/ticks';
import type { TickDescriptor } from './utils/ticks';

type Ref<T> = (element: T | null) => void;
type PartProps = SliderPartProps;
type LimitKind = 'min' | 'max';
interface CachedHandleRef {
    locked: boolean;
    ref: Ref<HTMLElement>;
}
interface CachedLimitRef {
    key: string;
    ref: Ref<HTMLDivElement>;
}

interface DragSession {
    pointerId: number;
    index: number;
    rect: { left: number; width: number; top: number; height: number };
    vertical: boolean;
    handleSize: number;
    pendingX: number | null;
    pendingY: number;
    pendingEvent: SyntheticEvent | null;
    scheduled: boolean;
    frameId: number | null;
    element: HTMLElement | null;
}

interface HandleHandlers {
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    onFocus: (event: SyntheticEvent<HTMLDivElement>) => void;
    onBlur: () => void;
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onMouseDown: (event: SyntheticEvent) => void;
}

const readHandleSize: (element: HTMLElement | null) => number = (element: HTMLElement | null): number => {
    const width: number = element ? element.getBoundingClientRect().width : 0;
    return Number.isFinite(width) && width > 0 ? width : DEFAULT_HANDLE_SIZE;
};

const isDomException: (error: unknown, names: string[]) => boolean = (error: unknown, names: string[]): boolean =>
    error instanceof DOMException && names.includes(error.name);

const isFocusVisible: (element: HTMLElement) => boolean = (element: HTMLElement): boolean => {
    try {
        return element.matches(':focus-visible');
    } catch (error) {
        if (isDomException(error, ['SyntaxError'])) {
            return true;
        }
        throw error;
    }
};

/**
 * `useSlider` is the headless hook behind the Slider.
 *
 * ```tsx
 * const slider = useSlider({ defaultValue: 30 });
 * return (
 *     <div {...slider.getRootProps()}>
 *         <div {...slider.getTrackProps()}><div {...slider.getRangeProps()} /></div>
 *         <div {...slider.getHandleProps()} />
 *     </div>
 * );
 * ```
 *
 * @param {UseSliderProps} [props] - Optional configuration.
 * @returns {UseSliderResult} The slider state and prop getters.
 */
export const useSlider: (props?: UseSliderProps) => UseSliderResult = (props: UseSliderProps = {}): UseSliderResult => {
    const { dir, locale: localeName } = useProviderContext();
    const isRtl: boolean = dir === 'rtl';
    const locale: SliderLocale = useMemo(() => getSliderLocale(localeName), [localeName]);
    const generatedId: string = `sf-slider_${useId()}`;

    const { state, dispatch, snapshot, commitValue } = useSliderState(props);

    const registry: Map<number, RegisteredHandle> = useRef<Map<number, RegisteredHandle>>(new Map()).current;
    const rootElement: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const trackElement: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const drag: RefObject<DragSession | null> = useRef<DragSession | null>(null);
    const lastPointerDown: RefObject<Event | null> = useRef<Event | null>(null);
    const handleRefs: RefObject<Map<number, CachedHandleRef>> = useRef<Map<number, CachedHandleRef>>(new Map());
    const limitRefs: RefObject<Record<LimitKind, CachedLimitRef | undefined>> =
        useRef<Record<LimitKind, CachedLimitRef | undefined>>({ min: undefined, max: undefined });
    const resizeObserver: RefObject<ResizeObserver | null> = useRef<ResizeObserver | null>(null);
    const limitsRef: RefObject<SliderLimitsState> = useRef<SliderLimitsState>(EMPTY_LIMITS);
    const [limits, setLimits] = useState<SliderLimitsState>(EMPTY_LIMITS);

    const rootRef: Ref<HTMLDivElement> = useCallback((element: HTMLDivElement | null): void => {
        rootElement.current = element;
    }, []);

    const moveHandle: (index: number, raw: number, event: SyntheticEvent, source: SliderCommitSource) => void =
        useCallback((index: number, raw: number, event: SyntheticEvent, source: SliderCommitSource): void => {
            if (registry.get(index)?.locked) {
                return;
            }
            const snap: SliderSnapshot = snapshot.current;
            const constrained: number = constrainHandleValue(raw, index, snap.value, snap.min, snap.max, snap.step, limitsRef.current);
            if (!Array.isArray(snap.value)) {
                commitValue(constrained, source, event, 0);
                return;
            }
            const next: number[] = [...snap.value];
            next[index as number] = constrained;
            commitValue(next, source, event, index);
        }, [commitValue, registry, snapshot]);

    const commit: (value: number | number[], source: 'programmatic', event?: SyntheticEvent)
    => void = useCallback((value: number | number[], source: 'programmatic', event?: SyntheticEvent): void => {
        const snap: SliderSnapshot = snapshot.current;
        const current: number | number[] = snap.value;
        if (snap.disabled || Array.isArray(current) !== Array.isArray(value)) {
            return;
        }
        const constrain: (raw: number, index: number, against: number | number[]) => number =
            (raw: number, index: number, against: number | number[]): number =>
                constrainHandleValue(raw, index, against, snap.min, snap.max, snap.step, limitsRef.current);
        if (!Array.isArray(current) || !Array.isArray(value)) {
            commitValue(constrain(value as number, 0, current), source, event);
            return;
        }
        const next: number[] = [...current];
        [0, 1].forEach((index: number): void => {
            if (value[index as number] !== current[index as number]) {
                next[index as number] = constrain(value[index as number], index, next);
            }
        });
        commitValue(next, source, event);
    }, [commitValue, snapshot]);

    const setLimit: (kind: 'min' | 'max', window: LimitWindow | null) => void =
        useCallback((kind: 'min' | 'max', window: LimitWindow | null): void => {
            const current: SliderLimitsState = limitsRef.current;
            if (sameWindow(kind === 'min' ? current.min : current.max, window)) {
                return;
            }
            limitsRef.current = kind === 'min' ? { ...current, min: window } : { ...current, max: window };
            setLimits(limitsRef.current);
        }, []);

    const onKeyDown: (event: KeyboardEvent<HTMLElement>, index: number) => void = useSliderKeyboard({
        isRtl,
        getSnapshot: () => snapshot.current,
        moveHandle: (index: number, raw: number, event: KeyboardEvent<HTMLElement>): void =>
            moveHandle(index, raw, event, 'keyboard')
    });

    const applyMove: (clientX: number, clientY: number, event: SyntheticEvent) => void =
        useCallback((clientX: number, clientY: number, event: SyntheticEvent): void => {
            const session: DragSession | null = drag.current;
            if (!session) {
                return;
            }
            const snap: SliderSnapshot = snapshot.current;
            const raw: number = session.vertical ?
                valueFromPointerY(clientY, session.rect, session.handleSize, snap.min, snap.max) :
                valueFromPointer(clientX, session.rect, session.handleSize, isRtl, snap.min, snap.max);
            moveHandle(session.index, raw, event, 'drag');
        }, [isRtl, moveHandle, snapshot]);

    const flushPending: () => void = useCallback((): void => {
        const session: DragSession | null = drag.current;
        if (!session) {
            return;
        }
        if (session.frameId !== null && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(session.frameId);
        }
        session.frameId = null;
        session.scheduled = false;
        if (session.pendingX !== null && session.pendingEvent) {
            const x: number = session.pendingX;
            const event: SyntheticEvent = session.pendingEvent;
            session.pendingX = null;
            session.pendingEvent = null;
            applyMove(x, session.pendingY, event);
        }
    }, [applyMove]);

    const endDrag: (event?: ReactPointerEvent<HTMLElement>) => void = useCallback((event?: ReactPointerEvent<HTMLElement>): void => {
        const session: DragSession | null = drag.current;
        if (!session) {
            return;
        }
        if (event && event.pointerId !== session.pointerId) {
            return;
        }
        flushPending();
        drag.current = null;
        if (session.element?.hasPointerCapture?.(session.pointerId)) {
            session.element.releasePointerCapture(session.pointerId);
        }
        dispatch({ type: 'DRAG_END' });
    }, [dispatch, flushPending]);

    const startDrag: (index: number, event: ReactPointerEvent<HTMLElement>, moveToPointer: boolean) => void =
        useCallback((index: number, event: ReactPointerEvent<HTMLElement>, moveToPointer: boolean): void => {
            const snap: SliderSnapshot = snapshot.current;
            if (snap.disabled || drag.current || (event.button !== undefined && event.button > 0)) {
                return;
            }
            const measureRoot: HTMLElement | null = trackElement.current ?? rootElement.current;
            const handle: RegisteredHandle | undefined = registry.get(index);
            if (snap.readOnly) {
                handle?.ref.focus({ preventScroll: true });
                return;
            }
            if (handle?.locked) {
                if (!moveToPointer) {
                    handle.ref.focus({ preventScroll: true });
                }
                return;
            }
            if (!measureRoot) {
                return;
            }
            const box: DOMRect = measureRoot.getBoundingClientRect();
            drag.current = {
                pointerId: event.pointerId,
                index,
                rect: { left: box.left, width: box.width, top: box.top, height: box.height },
                vertical: snap.orientation === 'Vertical',
                handleSize: readHandleSize(handle?.ref ?? null),
                pendingX: null,
                pendingY: 0,
                pendingEvent: null,
                scheduled: false,
                frameId: null,
                element: handle?.ref ?? null
            };
            dispatch({ type: 'DRAG_START', index, value: snap.value });
            try {
                handle?.ref.setPointerCapture?.(event.pointerId);
            } catch (error) {
                if (!isDomException(error, ['NotFoundError', 'InvalidStateError'])) {
                    throw error;
                }
            }
            handle?.ref.focus({ preventScroll: true });
            if (moveToPointer) {
                applyMove(event.clientX, event.clientY, event);
            }
        }, [applyMove, dispatch, registry, snapshot]);

    const onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void = useCallback((event: ReactPointerEvent<HTMLElement>): void => {
        const session: DragSession | null = drag.current;
        if (!session || event.pointerId !== session.pointerId) {
            return;
        }
        if (snapshot.current.disabled) {
            endDrag();
            return;
        }
        session.pendingX = event.clientX;
        session.pendingY = event.clientY;
        session.pendingEvent = event;
        if (session.scheduled) {
            return;
        }
        session.scheduled = true;
        const frameId: number = requestAnimationFrame((): void => {
            session.scheduled = false;
            session.frameId = null;
            if (drag.current === session && session.pendingX !== null && session.pendingEvent) {
                const x: number = session.pendingX;
                const pending: SyntheticEvent = session.pendingEvent;
                session.pendingX = null;
                session.pendingEvent = null;
                applyMove(x, session.pendingY, pending);
            }
        });
        if (session.scheduled) {
            session.frameId = frameId;
        }
    }, [applyMove, endDrag, snapshot]);

    useEffect(() => {
        const track: HTMLDivElement | null = trackElement.current;
        if (!track || typeof ResizeObserver === 'undefined') {
            return undefined;
        }
        const observer: ResizeObserver = new ResizeObserver((): void => {
            const session: DragSession | null = drag.current;
            if (session) {
                const box: DOMRect = track.getBoundingClientRect();
                session.rect = { left: box.left, width: box.width, top: box.top, height: box.height };
            }
        });
        observer.observe(track);
        resizeObserver.current = observer;
        return (): void => {
            observer.disconnect();
            resizeObserver.current = null;
        };
    }, []);

    useEffect(() => (): void => {
        const session: DragSession | null = drag.current;
        if (session && session.frameId !== null && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(session.frameId);
        }
        drag.current = null;
    }, []);

    const overlapTarget: (index: number) => number = useCallback((index: number): number => {
        const current: number | number[] = snapshot.current.value;
        return Array.isArray(current) && current[0] === current[1] ? 0 : index;
    }, [snapshot]);

    const getHandleRef: (index: number, locked: boolean) => Ref<HTMLElement> =
        useCallback((index: number, locked: boolean): Ref<HTMLElement> => {
            const cached: CachedHandleRef | undefined = handleRefs.current.get(index);
            if (cached && cached.locked === locked) {
                return cached.ref;
            }
            let mounted: HTMLElement | null = null;
            const callback: Ref<HTMLElement> = (element: HTMLElement | null): void => {
                if (element) {
                    mounted = element;
                    registerHandle(registry, index, element, locked);
                } else if (mounted) {
                    unregisterHandle(registry, index, mounted);
                    mounted = null;
                }
            };
            handleRefs.current.set(index, { locked, ref: callback });
            return callback;
        }, [registry]);

    const getLimitRef: (kind: LimitKind, window: LimitWindow, min: number, max: number) => Ref<HTMLDivElement> =
        useCallback((kind: LimitKind, window: LimitWindow, min: number, max: number): Ref<HTMLDivElement> => {
            const key: string = `${window.start}:${window.end}:${min}:${max}`;
            const cached: CachedLimitRef | undefined = limitRefs.current[kind as LimitKind];
            if (cached && cached.key === key) {
                return cached.ref;
            }
            let mounted: boolean = false;
            const callback: Ref<HTMLDivElement> = (element: HTMLDivElement | null): void => {
                if (element) {
                    mounted = true;
                    setLimit(kind, window);
                } else if (mounted) {
                    mounted = false;
                    setLimit(kind, null);
                }
            };
            limitRefs.current[kind as LimitKind] = { key, ref: callback };
            return callback;
        }, [setLimit]);

    const trackRef: Ref<HTMLDivElement> = useCallback((element: HTMLDivElement | null): void => {
        trackElement.current = element;
    }, []);

    const onTrackPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void =
        useCallback((event: ReactPointerEvent<HTMLDivElement>): void => {
            if (lastPointerDown.current === event.nativeEvent) {
                return;
            }
            const snap: SliderSnapshot = snapshot.current;
            const box: DOMRect = (trackElement.current ?? event.currentTarget).getBoundingClientRect();
            const vertical: boolean = snap.orientation === 'Vertical';
            let index: number = 0;
            if (Array.isArray(snap.value) && snap.value[0] !== snap.value[1]) {
                const handleSize: number = readHandleSize(registry.get(0)?.ref ?? null);
                const centers: number[] = snap.value.map((v: number): number => {
                    if (vertical) {
                        return box.top + box.height - heightFromValue(v, snap.min, snap.max, box.height, handleSize);
                    }
                    const position: number = getHandlePosition(v, snap.min, snap.max, box.width, handleSize);
                    return isRtl ? box.left + box.width - position : box.left + position;
                });
                index = getNearestHandleIndex(centers, vertical ? event.clientY : event.clientX);
            }
            startDrag(index, event, true);
        }, [isRtl, registry, snapshot, startDrag]);

    const { min, max, step, orientation } = state;
    const getTicks: (largeStep: number | undefined, smallStep: number | undefined, smallTicks: boolean) => TickDescriptor[] =
        useCallback((largeStep: number | undefined, smallStep: number | undefined, smallTicks: boolean): TickDescriptor[] =>
            buildTicks(min, max, largeStep, smallStep, smallTicks, step), [min, max, step]);

    const getTickProps: (value: number) => SliderPartProps<HTMLSpanElement> =
        useCallback((value: number): SliderPartProps<HTMLSpanElement> => ({
            style: tickStyle(percentageFromValue(value, min, max), isRtl, orientation === 'Vertical'),
            'data-value': value
        }), [min, max, isRtl, orientation]);

    const getTickSideProps: (side: 'Before' | 'After') => PartProps =
        useCallback((side: 'Before' | 'After'): PartProps => ({ 'data-side': side } as PartProps), []);

    const handleHandlers: [HandleHandlers, HandleHandlers] = useMemo((): [HandleHandlers, HandleHandlers] => {
        const bind: (index: number) => HandleHandlers = (index: number): HandleHandlers => ({
            onKeyDown: (event: KeyboardEvent<HTMLDivElement>): void => onKeyDown(event, index),
            onFocus: (event: SyntheticEvent<HTMLDivElement>): void => {
                dispatch({ type: 'FOCUS', index, visible: isFocusVisible(event.currentTarget) });
            },
            onBlur: (): void => dispatch({ type: 'FOCUS', index: null }),
            onPointerEnter: (): void => dispatch({ type: 'HOVER', index }),
            onPointerLeave: (): void => dispatch({ type: 'HOVER', index: null }),
            onPointerDown: (event: ReactPointerEvent<HTMLDivElement>): void => {
                lastPointerDown.current = event.nativeEvent;
                startDrag(overlapTarget(index), event, false);
            },
            onMouseDown: (event: SyntheticEvent): void => {
                if (overlapTarget(index) !== index) {
                    event.preventDefault();
                }
            }
        });
        return [bind(0), bind(1)];
    }, [dispatch, onKeyDown, overlapTarget, startDrag]);

    return useMemo((): UseSliderResult => {
        const value: number | number[] = state.committed;
        const isRange: boolean = Array.isArray(value);
        const vertical: boolean = state.orientation === 'Vertical';
        const valueAt: (index: number) => number = (index: number): number => (Array.isArray(value) ? value[index as number] : value);

        const resolveIndex: (index: number | undefined, fallbackFocused: boolean) =>
        number = (index: number | undefined, fallbackFocused: boolean): number => {
            if (!isRange) {
                return 0;
            }
            if (index === undefined) {
                return fallbackFocused ? (state.focusedIndex ?? 1) : (state.focusedIndex ?? 0);
            }
            if (index !== 0 && index !== 1) {
                return 0;
            }
            return index;
        };

        const stepButtonProps: (direction: 1 | -1) => SliderButtonProps =
            (direction: 1 | -1): SliderButtonProps => {
                const target: number = isRange ? (state.focusedIndex ?? state.lastFocusedIndex ?? 1) : 0;
                const current: number = valueAt(target);
                const reachable: number = constrainHandleValue(
                    current + direction * state.step, target, value, state.min, state.max, state.step, limits);
                return {
                    'aria-label': direction === 1 ? locale.increment : locale.decrement,
                    disabled: state.disabled || reachable === current,
                    onClick: (event: MouseEvent<HTMLButtonElement>): void => {
                        if (!state.readOnly) {
                            dispatch({ type: 'INTERACT' });
                        }
                        if (Array.isArray(value)) {
                            const next: number[] = [...value];
                            next[target as number] = current + direction * state.step;
                            commit(next, 'programmatic', event);
                        } else {
                            commit(current + direction * state.step, 'programmatic', event);
                        }
                    }
                };
            };

        const limitProps: (kind: LimitKind, start?: number, end?: number) => PartProps =
            (kind: LimitKind, start?: number, end?: number): PartProps => {
                const window: LimitWindow = resolveLimitWindow(start, end, state.min, state.max);
                return {
                    'aria-hidden': true,
                    'data-start': window.start,
                    'data-end': window.end,
                    style: rangeStyle(percentageFromValue(window.start, state.min, state.max),
                                      percentageFromValue(window.end, state.min, state.max), isRtl, vertical),
                    ref: getLimitRef(kind, window, state.min, state.max) as unknown
                } as PartProps;
            };

        const api: SliderInternalApi = {
            value,
            min: state.min,
            max: state.max,
            step: state.step,
            orientation: state.orientation,
            disabled: state.disabled,
            readOnly: state.readOnly,
            dragging: state.dragging,
            focusedIndex: state.focusedIndex,

            getRootProps: (): PartProps => ({
                id: generatedId,
                dir: isRtl ? 'rtl' : undefined,
                role: 'group',
                ...(isRange ? { 'aria-label': locale.slider } : {})
            }),

            getTrackProps: (): PartProps => ({
                role: 'presentation',
                style: { touchAction: 'none' },
                'data-orientation': state.orientation,
                'data-disabled': state.disabled ? 'true' : undefined,
                'data-readonly': state.readOnly ? 'true' : undefined,
                'data-rtl': isRtl ? 'true' : undefined,
                'data-type': state.type,
                ref: trackRef as unknown,
                onPointerDown: onTrackPointerDown,
                onPointerMove,
                onPointerUp: endDrag,
                onPointerCancel: endDrag
            } as PartProps),

            getRangeProps: (): PartProps => {
                const from: number = Array.isArray(value) ? percentageFromValue(value[0], state.min, state.max) : 0;
                const to: number = percentageFromValue(Array.isArray(value) ? value[1] : value, state.min, state.max);
                return {
                    'aria-hidden': true,
                    style: rangeStyle(from, to, isRtl, vertical),
                    'data-orientation': state.orientation
                } as PartProps;
            },

            getHandleProps: (index?: number, locked?: boolean): PartProps => {
                const i: number = resolveIndex(index, false);
                const current: number = valueAt(i);
                const label: string = !isRange ? locale.slider : (i === 0 ? locale.minimum : locale.maximum);
                const text: string = !isRange ? locale.value : (i === 0 ? locale.minimum : locale.maximum);
                return {
                    role: 'slider',
                    tabIndex: state.disabled ? -1 : 0,
                    'aria-label': label,
                    'aria-valuemin': state.min,
                    'aria-valuemax': state.max,
                    'aria-valuenow': current,
                    'aria-valuetext': `${text}: ${String(current)}`,
                    ...(vertical ? { 'aria-orientation': 'vertical' } : {}),
                    'aria-disabled': state.disabled ? true : undefined,
                    'aria-readonly': state.readOnly ? true : undefined,
                    style: { touchAction: 'none', ...handleStyle(percentageFromValue(current, state.min, state.max), isRtl, vertical) },
                    'data-index': i,
                    'data-focused': state.focusedIndex === i ? 'true' : undefined,
                    'data-dragging': state.dragging && state.dragIndex === i ? 'true' : undefined,
                    'data-locked': locked ? 'true' : undefined,
                    ref: getHandleRef(i, locked === true) as unknown,
                    ...(i === 0 ? handleHandlers[0] : handleHandlers[1]),
                    onPointerMove,
                    onPointerUp: endDrag,
                    onPointerCancel: endDrag,
                    onLostPointerCapture: endDrag
                } as PartProps;
            },

            getTooltipProps: (index?: number): PartProps => ({
                'aria-hidden': true,
                'data-index': resolveIndex(index, true)
            } as PartProps),

            getTooltipPopupProps: (options: SliderTooltipPopupOptions): SliderTooltipPopupProps => {
                const { opensOn, placement } = options;
                const { dragging, dragIndex, focusedIndex, hoveredIndex, lastFocusedIndex, focusVisible, interacted } = state;
                let activeIndex: number = isRange ? 1 : 0;
                if (dragging && dragIndex !== null) {
                    activeIndex = dragIndex;
                } else if (focusedIndex !== null) {
                    activeIndex = focusedIndex;
                } else if (hoveredIndex !== null) {
                    activeIndex = hoveredIndex;
                } else if (lastFocusedIndex !== null) {
                    activeIndex = lastFocusedIndex;
                }
                let open: boolean = opensOn === 'Hover' && hoveredIndex !== null;
                if (dragging || (opensOn === 'Always' && interacted)) {
                    open = true;
                } else if (opensOn === 'Auto') {
                    open = focusedIndex !== null && focusVisible;
                } else if (opensOn === 'Focus') {
                    open = focusedIndex !== null;
                }
                let position: Position = placement === 'After' ? 'BottomCenter' : 'TopCenter';
                if (vertical) {
                    const startSide: Position = isRtl ? 'RightCenter' : 'LeftCenter';
                    const endSide: Position = isRtl ? 'LeftCenter' : 'RightCenter';
                    position = placement === 'After' ? endSide : startSide;
                }
                return {
                    open,
                    dragging,
                    position,
                    activeIndex,
                    valueKey: Array.isArray(value) ? value.join(',') : String(value),
                    getTarget: (): HTMLElement | null => registry.get(activeIndex)?.ref ?? null
                };
            },

            getIncrementButtonProps: (): SliderButtonProps => stepButtonProps(1),

            getDecrementButtonProps: (): SliderButtonProps => stepButtonProps(-1),

            getTicks,

            getTicksProps: (placement: SliderTickPlacement): PartProps => ({
                'aria-hidden': true,
                'data-placement': placement,
                'data-orientation': state.orientation
            } as PartProps),

            getTickSideProps,

            getTickProps,

            getLimitsProps: (): PartProps => ({
                'aria-hidden': true,
                'data-orientation': state.orientation
            } as PartProps),

            getStartHandleLimitProps: (start?: number, end?: number): PartProps => limitProps('min', start, end),

            getEndHandleLimitProps: (start?: number, end?: number): PartProps | null => (isRange ? limitProps('max', start, end) : null)
        };

        attachSliderInternals(api, { api, state, dispatch, registry, isRtl, rootRef, commit, limits, setLimit });
        return api;
    }, [state, isRtl, locale, generatedId, dispatch, registry, rootRef, trackRef, getHandleRef, getLimitRef, onPointerMove,
        endDrag, onTrackPointerDown, handleHandlers, commit, limits, setLimit, getTicks, getTickSideProps, getTickProps]);
};
