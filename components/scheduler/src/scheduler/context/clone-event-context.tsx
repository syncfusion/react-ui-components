import { Context, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, FC, ReactNode } from 'react';
import { ProcessedEventsData } from '../types/internal-interface';
import { EventModel } from '../types/scheduler-types';

interface CloneEventData {
    guid?: string;
    segments?: ProcessedEventsData[];
    isDayEvent?: boolean;
    draggedEvent?: EventModel;
    sourceTopPx?: number;
}

interface CloneEventState extends CloneEventData {
    visible: boolean;
}

/** @private */
export interface CloneEventContextValue extends CloneEventState {
    show: (payload: CloneEventData) => void;
    hide: () => void;
    /**
     * Registers cleanup for a gesture that keeps running after its source element unmounted (resource-column
     * virtualization). It runs once when the Scheduler that owns this provider is disposed; if that already happened it runs at once.
     */
    registerDisposer: (dispose: () => void) => void;
}

const CloneEventContext: Context<CloneEventContextValue | undefined> = createContext<CloneEventContextValue | undefined>(undefined);

/**
 * Stable commands only. Per-event drag and resize hooks use these so a clone update (one per pointer move)
 * does not re-render every mounted event; only `CloneEvent` subscribes to the changing state.
 *
 * @private
 */
export type CloneEventActions = Pick<CloneEventContextValue, 'show' | 'hide' | 'registerDisposer'>;

const CloneEventActionsContext: Context<CloneEventActions | undefined> = createContext<CloneEventActions | undefined>(undefined);

export const CloneEventProvider: FC<{ children: ReactNode }> = ({ children }: { children: ReactNode }) => {
    const [state, setState] = useState<CloneEventState>({
        visible: false,
        guid: null,
        segments: [],
        isDayEvent: false,
        draggedEvent: null,
        sourceTopPx: 0
    });

    const show: (payload: CloneEventData) => void = useCallback((payload: CloneEventData) => {
        setState({
            visible: true,
            guid: payload?.guid,
            segments: payload?.segments ?? [],
            isDayEvent: !!payload?.isDayEvent,
            draggedEvent: payload?.draggedEvent ?? null,
            sourceTopPx: payload?.sourceTopPx ?? 0
        });
    }, []);

    const hide: () => void = useCallback(() => {
        setState({
            visible: false,
            guid: null,
            segments: [],
            isDayEvent: false,
            draggedEvent: null,
            sourceTopPx: 0
        });
    }, []);

    const disposersRef: React.MutableRefObject<Set<() => void>> = useRef<Set<() => void>>(new Set());
    const isDisposedRef: React.MutableRefObject<boolean> = useRef<boolean>(false);

    useEffect(() => {
        isDisposedRef.current = false;
        const disposers: Set<() => void> = disposersRef.current;
        return () => {
            isDisposedRef.current = true;
            disposers.forEach((dispose: () => void) => dispose());
            disposers.clear();
        };
    }, []);

    const registerDisposer: (dispose: () => void) => void = useCallback((dispose: () => void) => {
        if (isDisposedRef.current) {
            dispose();
            return;
        }
        disposersRef.current.add(dispose);
    }, []);

    const value: CloneEventContextValue = useMemo(() => ({
        ...state,
        show,
        hide,
        registerDisposer
    }), [state, show, hide, registerDisposer]);

    const actions: CloneEventActions = useMemo(() => ({ show, hide, registerDisposer }), [show, hide, registerDisposer]);

    return (
        <CloneEventActionsContext.Provider value={actions}>
            <CloneEventContext.Provider value={value}>{children}</CloneEventContext.Provider>
        </CloneEventActionsContext.Provider>
    );
};

export const useCloneEventContext: () => CloneEventContextValue = (): CloneEventContextValue => {
    const context: CloneEventContextValue | undefined = useContext(CloneEventContext);
    if (!context) {
        throw new Error('useCloneEventContext must be used within CloneEventProvider');
    }
    return context;
};

export const useCloneEventActions: () => CloneEventActions = (): CloneEventActions => {
    const context: CloneEventActions | undefined = useContext(CloneEventActionsContext);
    if (!context) {
        throw new Error('useCloneEventActions must be used within CloneEventProvider');
    }
    return context;
};
