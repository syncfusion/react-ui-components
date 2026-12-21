import { CSSProperties, FC, JSX, useLayoutEffect, useRef } from 'react';
import { CSS_CLASSES } from '../common/constants';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { getHorizontalScrollOffset } from '../virtualization/horizontal-scroll';

/**
 * Loading stripe of a lazy-loading vertical view, drawn at the bottom of the header while a resource block loads.
 * It is mounted only when lazy loading is active, so it is the only reader of the events context in the header.
 * The virtual state is committed per window step, not per scroll event, so the offset follows the scroll container directly
 * and the stripe always starts at the left edge of the work-cell area.
 *
 * @private
 * @returns {JSX.Element | null} The stripe, or nothing when no request is in flight.
 */
export const VerticalLoadingStripe: FC = (): JSX.Element | null => {
    const { isDataLoading } = useSchedulerEventsContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const stripeRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const stripe: HTMLDivElement | null = stripeRef.current;
        const scroller: HTMLElement | null = stripe?.closest<HTMLElement>(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`) ?? null;
        if (!stripe || !scroller) { return undefined; }
        const sync: () => void = (): void => {
            stripe.style.setProperty('--sf-loading-stripe-offset', `${getHorizontalScrollOffset(scroller)}px`);
        };
        sync();
        scroller.addEventListener('scroll', sync, { passive: true });
        return (): void => scroller.removeEventListener('scroll', sync);
    }, [isDataLoading]);
    if (!isDataLoading) { return null; }
    const style: CSSProperties = {
        '--sf-loading-stripe-width': virtualizer.viewportWidth > 0 ? `${virtualizer.viewportWidth}px` : '100%'
    } as CSSProperties;
    return <div ref={stripeRef} className={CSS_CLASSES.EVENT_LOADING_STRIPE} style={style} />;
};
