import { useCallback, UIEvent } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';

export const useOnScroll: () => { onScroll: (e?: UIEvent<HTMLElement>) => void; } =
(): { onScroll: (e?: UIEvent<HTMLElement>) => void } => {
    const { schedulerRef, quickPopupRef } = useSchedulerPropsContext();
    const onScroll: (e?: UIEvent<HTMLElement>) => void = useCallback((e?: UIEvent<HTMLElement>): void => {
        // A drag-created popup ignores a scroll event that leaves the offsets it opened at unchanged.
        if (e?.currentTarget && quickPopupRef?.current?.isStaleScroll?.(e.currentTarget)) { return; }
        schedulerRef?.current?.closeQuickInfoPopup?.();
    }, [schedulerRef, quickPopupRef]);

    return { onScroll };
};
