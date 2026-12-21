import { useCallback, useEffect, useMemo, useReducer, useRef, type CSSProperties, type HTMLAttributes, type MouseEvent,
    type RefObject, type SyntheticEvent } from 'react';
import { L10n, Orientation, useProviderContext, type IL10n } from '@syncfusion/react-base';
import type { SplitterCollapseEvent, SplitterResizeEvent, UseReturnType, UseSplitterOptions } from './types';
import type { ButtonPosition, PanelConstraints, RegisteredPanel, SplitterCore } from './internal-types';
import { initialReducerState, splitterReducer } from './state/reducer';
import { SPLITTER_LOCALE } from './constants';
import { buildConstraints, resolveSizes } from './utils/resize-utils';
import { useSplitterDrag, type UseSplitterDragHandlers } from './hooks/use-splitter-drag';
import { useSplitterKeyboard, type UseSplitterKeyboardHandlers } from './hooks/use-splitter-keyboard';
import { useSplitterCollapse, type UseSplitterCollapseReturn } from './hooks/use-splitter-collapse';

type ButtonProps = Omit<HTMLAttributes<HTMLButtonElement>, 'color'>;

/**
 * Specifies the public headless hook backing the Splitter component.
 *
 * A Splitter divides its container into resizable, collapsible panes separated by gutters.
 *
 * @param {UseSplitterOptions} [options] - Optional configuration forwarded from the consumer.
 * @returns {UseReturnType} The splitter state and prop getters.
 */
export const useSplitter: (options?: UseSplitterOptions) => UseReturnType =
    (options?: UseSplitterOptions): UseReturnType => {
        const publicOptions: UseSplitterOptions = options ?? {};
        const { orientation = Orientation.Horizontal, sizes: controlledSizes, defaultSizes, onResize, onCollapse } = publicOptions;
        const { dir, locale } = useProviderContext();
        const l10n: IL10n = useMemo((): IL10n => L10n('splitter', SPLITTER_LOCALE, locale), [locale]);
        const Rtl: boolean = dir === 'rtl';
        const controlled: boolean = controlledSizes !== undefined;

        const rootRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const registryRef: RefObject<Map<string, RegisteredPanel>> =
            useRef<Map<string, RegisteredPanel>>(new Map<string, RegisteredPanel>());
        const [state, dispatch] = useReducer(splitterReducer, undefined, initialReducerState);

        const sizes: number[] = useMemo((): number[] => (controlled && state.area > 0
            ? resolveSizes(controlledSizes, state.order.length, state.area) : state.sizes),
                                        [controlled, controlledSizes, state.area, state.order.length, state.sizes]);

        const measure: () => void = useCallback((): void => {
            const root: HTMLDivElement | null = rootRef.current;
            if (!root) {
                return;
            }
            const order: string[] = [];
            const gutters: string[] = [];
            let gutterSpace: number = 0;
            Array.from(root.children).forEach((child: Element): void => {
                if (child.hasAttribute('data-splitter-panel')) {
                    order.push(child.id);
                } else if (child.hasAttribute('data-splitter-gutter')) {
                    gutters.push(child.id);
                    const rect: DOMRect = child.getBoundingClientRect();
                    gutterSpace += orientation === Orientation.Horizontal ? rect.width : rect.height;
                }
            });
            const total: number = orientation === Orientation.Horizontal ? root.clientWidth : root.clientHeight;
            dispatch({ type: 'SYNC', order, gutters, area: Math.max(total - gutterSpace, 0), defaultSizes });
        }, [orientation, defaultSizes]);

        useEffect((): (() => void) | void => {
            measure();
            const root: HTMLDivElement | null = rootRef.current;
            if (!root || typeof ResizeObserver === 'undefined') {
                return;
            }
            const observer: ResizeObserver = new ResizeObserver(measure);
            observer.observe(root);
            return (): void => observer.disconnect();
        });

        const getConstraints: () => PanelConstraints[] = useCallback((): PanelConstraints[] =>
            state.order.map((id: string): PanelConstraints => {
                const entry: RegisteredPanel | undefined = registryRef.current.get(id);
                return buildConstraints(entry?.minSize, entry?.maxSize, entry?.collapsedSize ?? 0, state.area);
            }), [state.order, state.area]);

        const emitResize: SplitterCore['emitResize'] = useCallback(
            (next: number[], gutterIndex: number, event?: PointerEvent | KeyboardEvent): void => {
                if (!controlled) {
                    dispatch({ type: 'APPLY', sizes: next });
                }
                const payload: SplitterResizeEvent = { sizes: next, gutterIndex, event };
                onResize?.(payload);
            }, [controlled, onResize]);

        const emitCollapse: SplitterCore['emitCollapse'] = useCallback((event: SplitterCollapseEvent): void => {
            onCollapse?.(event);
        }, [onCollapse]);

        const core: SplitterCore = useMemo((): SplitterCore => ({
            rootRef, state, sizes, orientation, Rtl, getConstraints, dispatch, emitResize, emitCollapse
        }), [state, sizes, orientation, Rtl, getConstraints, emitResize, emitCollapse]);
        const drag: UseSplitterDragHandlers = useSplitterDrag(core);
        const collapse: UseSplitterCollapseReturn = useSplitterCollapse(core);
        const keyboard: UseSplitterKeyboardHandlers = useSplitterKeyboard(core, collapse.toggleCollapse);

        const getPanelProps: UseReturnType['getPanelProps'] = useCallback((panelId: string, minSize?: string | number, maxSize?: string | number,
                                                                           collapsedSize: number = 0): HTMLAttributes<HTMLDivElement> => {
            registryRef.current.set(panelId, { panelId, minSize, maxSize, collapsedSize });
            const index: number = state.order.indexOf(panelId);
            const size: number | undefined = index >= 0 && sizes.length === state.order.length ? sizes[index as number] : undefined;
            const style: CSSProperties = { flex: size === undefined ? '1 1 0%' : `0 0 ${size}px` };
            return {
                'id': panelId,
                'data-splitter-panel': 'true',
                'data-collapsed': state.collapsed.get(panelId) ? 'true' : 'false',
                style
            } as HTMLAttributes<HTMLDivElement>;
        }, [state.order, state.collapsed, sizes]);

        const getGutterProps: UseReturnType['getGutterProps'] = useCallback((gutterId: string): HTMLAttributes<HTMLDivElement> => ({
            id: gutterId,
            ['data-splitter-gutter' as string]: 'true'
        } as HTMLAttributes<HTMLDivElement>), []);

        const getGutterIndex: UseReturnType['getGutterIndex'] = useCallback((gutterId: string): number =>
            state.gutters.indexOf(gutterId), [state.gutters]);

        const onHandleDoubleClick: (gutterIndex: number) => (e: SyntheticEvent) => void = useCallback(
            (gutterIndex: number) => (e: SyntheticEvent): void => {
                collapse.toggleCollapse(gutterIndex, 'first', e);
            }, [collapse.toggleCollapse]);

        const getHandleProps: UseReturnType['getHandleProps'] = useCallback((gutterIndex: number,
                                                                             resizable: boolean = true): HTMLAttributes<HTMLDivElement> => {
            const before: string | undefined = state.order[gutterIndex as number];
            const after: string | undefined = state.order[(gutterIndex + 1) as number];
            const range: number = sizes.length > gutterIndex + 1
                ? sizes[gutterIndex as number] + sizes[(gutterIndex + 1) as number] : 0;
            const valueNow: number = range > 0 ? Math.round((sizes[gutterIndex as number] / range) * 100) : 0;
            const locked: boolean = collapse.isGutterLocked(gutterIndex);
            const props: Record<string, unknown> = {
                'data-splitter-handle': 'true',
                'data-state': state.dragging === gutterIndex ? 'active' : 'default',
                'role': 'separator',
                'tabIndex': resizable && gutterIndex >= 0 ? 0 : -1,
                'aria-orientation': orientation.toLowerCase(),
                'aria-valuenow': valueNow,
                'aria-valuemin': 0,
                'aria-valuemax': 100,
                'aria-controls': before && after ? `${before} ${after}` : undefined,
                'aria-disabled': resizable && !locked ? undefined : 'true',
                'onPointerDown': drag.onPointerDown(gutterIndex, resizable && !locked),
                'onPointerMove': drag.onPointerMove(gutterIndex),
                'onPointerUp': drag.onPointerUp,
                'onPointerCancel': drag.onPointerUp,
                'onKeyDown': keyboard.onKeyDown(gutterIndex, resizable, locked),
                'onDoubleClick': onHandleDoubleClick(gutterIndex)
            };
            return props as HTMLAttributes<HTMLDivElement>;
        }, [state.order, state.dragging, sizes, orientation, collapse, drag, keyboard, onHandleDoubleClick]);

        const onButtonClick: (gutterIndex: number, position: ButtonPosition) => (e: MouseEvent<HTMLButtonElement>) => void = useCallback(
            (gutterIndex: number, position: ButtonPosition) => (e: MouseEvent<HTMLButtonElement>): void => {
                collapse.toggleCollapse(gutterIndex, position, e);
            }, [collapse.toggleCollapse]);

        const getButtonProps: UseReturnType['getButtonProps'] = useCallback((gutterIndex: number, position: ButtonPosition): ButtonProps => {
            const panelIndex: number = position === 'first' ? gutterIndex : gutterIndex + 1;
            const collapsed: boolean = collapse.isPanelCollapsed(panelIndex);
            const props: Record<string, unknown> = {
                'data-splitter-button': 'true',
                'data-collapsed': collapsed ? 'true' : 'false',
                'type': 'button',
                'aria-label': l10n.getConstant(collapsed ? 'expand' : 'collapse'),
                'aria-expanded': collapsed ? 'false' : 'true',
                'aria-controls': state.order[panelIndex as number],
                'onClick': onButtonClick(gutterIndex, position)
            };
            return props as ButtonProps;
        }, [collapse, l10n, state.order, onButtonClick]);

        const rootProps: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => ({
            ['data-splitter' as string]: 'true',
            ref: rootRef
        } as HTMLAttributes<HTMLDivElement>), []);

        return useMemo((): UseReturnType => ({
            state,
            sizes,
            rootProps,
            rootRef,
            getPanelProps,
            getGutterProps,
            getHandleProps,
            getButtonProps,
            getGutterIndex,
            isPanelCollapsed: collapse.isPanelCollapsed,
            isGutterLocked: collapse.isGutterLocked,
            toggleCollapse: collapse.toggleCollapse
        }), [state, sizes, rootProps, getPanelProps, getGutterProps, getHandleProps, getButtonProps, getGutterIndex, collapse]);
    };
