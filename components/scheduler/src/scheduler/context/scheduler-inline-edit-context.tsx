import {
    Context, createContext, useCallback, useContext, useEffect, useMemo, useRef,
    FC, ReactNode, ReactElement, RefObject
} from 'react';
import { useSchedulerPropsContext } from './scheduler-context';
import { useInlineEdit } from '../hooks/useInlineEdit';
import type { UseInlineEditControllerResult } from '../hooks/useInlineEdit';
import { useInlineEditSelection } from '../hooks/useInlineEditSelection';

/**
 * Inline-edit target. Only one inline edit is active at a time.
 *
 * @private
 */
export type InlineEditTarget =
    | {
        kind: 'cell';
        /** Stable key for the cell, built with `buildInlineCellKey`. */
        key: string;
        /** Resource group index of the cell, if grouped. */
        groupIndex?: number;
        /** Cell start time used to create the new appointment. */
        startTime: Date;
        /** Cell end time used to create the new appointment. */
        endTime: Date;
        /** Whether the cell is an all-day slot. */
        isAllDay: boolean;
    }
    | {
        kind: 'event';
        /** Stable guid of the existing event. */
        guid: string;
        /** Resource group index of the clicked appointment. */
        groupIndex?: number;
        /** Identity of the clicked visual segment. */
        eventKey?: string;
        /** True when the edit was started from the More popup. */
        inPopup?: boolean;
    }
    | null;

/**
 * Grid surface that hosts an inline cell editor.
 *
 * @private
 */
export type InlineCellSurface = 'work' | 'allDay';

/**
 * Builds the identity key of an inline-edit cell. The click handler and the cell renderers must
 * both use this helper with the cell's own date.
 *
 * @param {InlineCellSurface} surface - Grid surface hosting the cell.
 * @param {Date} cellDate - The date the cell is rendered with.
 * @param {number} [groupIndex] - Resource group index of the cell, if grouped.
 * @returns {string} Stable key for the cell.
 * @private
 */
export const buildInlineCellKey: (surface: InlineCellSurface, cellDate: Date, groupIndex?: number) => string =
    (surface: InlineCellSurface, cellDate: Date, groupIndex?: number): string =>
        `${surface}-${cellDate.getTime()}-${groupIndex ?? 'g'}`;

/**
 * Stable session actions exposed by `SchedulerInlineEditProvider`.
 *
 * @private
 */
export interface SchedulerInlineEditActions {
    /** Returns the current target synchronously. */
    getActive: () => InlineEditTarget;
    /** Record the latest text typed in the active session's input. */
    setDraft: (value: string) => void;
    /** Latest text typed in the active session, or `null` when the input was never edited. */
    getDraft: () => string | null;
    /** Set or replace the active inline edit target. */
    start: (target: InlineEditTarget) => void;
    /** Clear the active inline edit without saving. */
    cancel: () => void;
}

/**
 * Read-only external store holding the active inline-edit target.
 *
 * @private
 */
interface InlineEditStore {
    /** Returns the current target synchronously. */
    getActive: () => InlineEditTarget;
    /** Registers a change listener and returns the function that removes it. */
    subscribe: (listener: () => void) => () => void;
}

/**
 * Value shared by the single inline-edit context: the external store, the stable session
 * actions and the shared controller actions. The active target is not part of it.
 *
 * @private
 */
interface SchedulerInlineEditContextValue {
    /** External store holding the active inline-edit target. */
    store: InlineEditStore;
    /** Stable session actions (start, cancel, draft handling). */
    session: SchedulerInlineEditActions;
    /** Shared controller actions (start, commit, cancel, commitSession). */
    controller: UseInlineEditControllerResult;
}

const SchedulerInlineEditContext: Context<SchedulerInlineEditContextValue | undefined> =
    createContext<SchedulerInlineEditContextValue | undefined>(undefined);

const NOOP_SUBSCRIBE: (listener: () => void) => () => void = (): (() => void) => (): void => undefined;

/**
 * Provider that tracks the active inline edit target and shares the session and controller
 * actions across the Scheduler tree.
 *
 * The active target lives in a ref and is published through the external store, so starting or
 * ending an edit never re-renders the provider or its children. It also cancels the active edit
 * when the view or the selected date changes, so a navigation discards the draft.
 *
 * @param {object} props - Component props.
 * @param {ReactNode} props.children - Child components.
 * @returns {ReactElement} The provider wrapping the given children.
 * @private
 */
export const SchedulerInlineEditProvider: FC<{ children: ReactNode }> =
    ({ children }: { children: ReactNode }): ReactElement => {
        const { view, selectedDate } = useSchedulerPropsContext();
        const activeRef: RefObject<InlineEditTarget> = useRef<InlineEditTarget>(null);
        const draftRef: RefObject<string | null> = useRef<string | null>(null);
        const listenersRef: RefObject<Set<() => void>> = useRef<Set<() => void>>(new Set<() => void>());

        const getActive: () => InlineEditTarget = useCallback((): InlineEditTarget => activeRef.current, []);

        const subscribe: (listener: () => void) => () => void = useCallback((listener: () => void): () => void => {
            listenersRef.current.add(listener);
            return (): void => { listenersRef.current.delete(listener); };
        }, []);

        const publish: (target: InlineEditTarget) => void = useCallback((target: InlineEditTarget): void => {
            activeRef.current = target;
            listenersRef.current.forEach((listener: () => void): void => listener());
        }, []);

        const store: InlineEditStore = useMemo((): InlineEditStore => ({ getActive, subscribe }), [getActive, subscribe]);

        const setDraft: (value: string) => void = useCallback((value: string): void => {
            if (activeRef.current) { draftRef.current = value; }
        }, []);

        const getDraft: () => string | null = useCallback((): string | null => draftRef.current, []);

        const start: (target: InlineEditTarget) => void = useCallback((target: InlineEditTarget): void => {
            draftRef.current = null;
            publish(target);
        }, [publish]);

        const cancel: () => void = useCallback((): void => {
            draftRef.current = null;
            publish(null);
        }, [publish]);

        const session: SchedulerInlineEditActions = useMemo(() => ({
            getActive,
            setDraft,
            getDraft,
            start,
            cancel
        }), [getActive, setDraft, getDraft, start, cancel]);

        const controller: UseInlineEditControllerResult = useInlineEdit(session);

        const contextValue: SchedulerInlineEditContextValue =
            useMemo((): SchedulerInlineEditContextValue => ({ store, session, controller }), [store, session, controller]);

        const previousNavigationRef: RefObject<{ view: string; date?: number }> =
            useRef<{ view: string; date?: number }>({ view, date: selectedDate?.getTime() });
        useEffect(() => {
            const previous: { view: string; date?: number } = previousNavigationRef.current;
            const nextDate: number | undefined = selectedDate?.getTime();
            if (previous.view === view && previous.date === nextDate) {
                return;
            }
            previousNavigationRef.current = { view, date: nextDate };
            cancel();
        }, [view, selectedDate, cancel]);

        return (
            <SchedulerInlineEditContext.Provider value={contextValue}>{children}</SchedulerInlineEditContext.Provider>
        );
    };

const INERT_SESSION_ACTIONS: SchedulerInlineEditActions = {
    getActive: (): InlineEditTarget => null,
    setDraft: (): void => undefined,
    getDraft: (): string | null => null,
    start: (): void => undefined,
    cancel: (): void => undefined
};

const INERT_CONTROLLER: UseInlineEditControllerResult = {
    start: (): void => undefined,
    commit: (): void => undefined,
    cancel: (): void => undefined,
    commitSession: (): void => undefined
};

/**
 * Hook to access the stable inline-edit session actions.
 *
 * The actions are inert when the provider is not mounted, so a component that renders outside
 * `SchedulerInlineEditProvider` does not throw. Inside the provider the real session actions
 * are returned.
 *
 * @returns {SchedulerInlineEditActions} The start/commit/cancel style callbacks.
 * @private
 */
export const useSchedulerInlineEditActions: () => SchedulerInlineEditActions = (): SchedulerInlineEditActions =>
    useContext(SchedulerInlineEditContext)?.session ?? INERT_SESSION_ACTIONS;

/**
 * Hook to access the shared inline-edit controller built by `SchedulerInlineEditProvider`.
 *
 * The controller is inert when the provider is not mounted, so a component that renders outside
 * `SchedulerInlineEditProvider` does not throw. Inside the provider the real controller is
 * returned.
 *
 * @returns {UseInlineEditControllerResult} The start/commit/cancel/commitSession handlers.
 * @private
 */
export const useSchedulerInlineEditController: () => UseInlineEditControllerResult =
    (): UseInlineEditControllerResult => useContext(SchedulerInlineEditContext)?.controller ?? INERT_CONTROLLER;

/**
 * Subscribes to a value derived from the active inline-edit target. The component re-renders only
 * when the selected value changes, not on every start or end of an edit.
 *
 * The hook is always called, so the hook order stays stable across renders. When it is disabled,
 * it selects from a null target through a stable no-op subscription and does not require the
 * provider. When it is enabled, the provider is required.
 *
 * @param {Function} selector - Derives the value from the active target.
 * @param {boolean} [enabled] - Set to false to skip subscribing, for example when `inlineEditing` is off.
 * Defaults to false, matching the `inlineEditing` prop default.
 * @returns {*} The selected value.
 * @private
 */
export function useSchedulerInlineEditSelector<T>(selector: (active: InlineEditTarget) => T, enabled: boolean = false): T {
    const context: SchedulerInlineEditContextValue | undefined = useContext(SchedulerInlineEditContext);
    if (enabled && !context) {
        throw new Error('useSchedulerInlineEditSelector must be used within SchedulerInlineEditProvider');
    }
    // The subscription and the snapshot are chosen without branching the hook call, so the hook
    // order stays stable when `enabled` changes between renders.
    const subscribe: (listener: () => void) => () => void = enabled && context
        ? context.store.subscribe
        : NOOP_SUBSCRIBE;
    const getSnapshot: () => T = (): T => selector(enabled && context ? context.store.getActive() : null);
    return useInlineEditSelection<T>(subscribe, getSnapshot, enabled);
}

SchedulerInlineEditContext.displayName = 'SchedulerInlineEditContext';
SchedulerInlineEditProvider.displayName = 'SchedulerInlineEditProvider';
