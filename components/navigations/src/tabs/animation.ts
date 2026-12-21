import { TabAnimationProps, TabTransitionEffect, TabTransitionProps, TabsDirection } from './types';

/**
 * Specifies the transition settings resolved for a tab panel.
 *
 * @private
 */
export interface TabTransition {

    /**
     * Specifies the resolved transform effect applied during the transition.
     */
    effect: TabTransitionEffect;

    /**
     * Specifies the resolved time duration in milliseconds for the transition.
     */
    duration: number;

    /**
     * Specifies the resolved easing effect applied during the transition.
     */
    easing: string;
}

/**
 * Specifies the transitions resolved for the outgoing and the incoming tab panel.
 *
 * @private
 */
export interface TabAnimation {

    /**
     * Specifies the transition resolved for the panel that is losing activation.
     */
    previous: TabTransition;

    /**
     * Specifies the transition resolved for the panel that is becoming active.
     */
    next: TabTransition;
}

const DEFAULT_DURATION: number = 400;
const DEFAULT_EASING: string = 'ease';

const invertEffect: (effect: TabTransitionEffect) => TabTransitionEffect =
    (effect: TabTransitionEffect): TabTransitionEffect => {
        if (effect === 'SlideLeft') { return 'SlideRight'; }
        if (effect === 'SlideRight') { return 'SlideLeft'; }
        return effect;
    };

const resolveTransition: (
    transition: TabTransitionProps | undefined,
    fallbackEffect: TabTransitionEffect,
    isBackward: boolean
) => TabTransition = (
    transition: TabTransitionProps | undefined,
    fallbackEffect: TabTransitionEffect,
    isBackward: boolean
): TabTransition => {
    const rawEffect: TabTransitionEffect = transition?.effect ?? fallbackEffect;
    const finalEffect: TabTransitionEffect = isBackward ? invertEffect(rawEffect) : rawEffect;

    return {
        effect: finalEffect,
        duration: transition?.duration ?? DEFAULT_DURATION,
        easing: transition?.easing ?? DEFAULT_EASING
    };
};


export const resolveTabAnimation: (
    animation: TabAnimationProps | undefined,
    direction: TabsDirection | null
) => TabAnimation = (
    animation: TabAnimationProps | undefined,
    direction: TabsDirection | null
): TabAnimation => {
    if (direction === null) {
        return {
            previous: { effect: 'None', duration: DEFAULT_DURATION, easing: DEFAULT_EASING },
            next: { effect: 'None', duration: DEFAULT_DURATION, easing: DEFAULT_EASING }
        };
    }
    const isBackward: boolean = direction === 'Backward';
    return {
        previous: resolveTransition(animation?.previous, 'SlideLeft', isBackward),
        next: resolveTransition(animation?.next, 'SlideRight', isBackward)
    };
};

export const hasSlideAnimation: (animation: TabAnimation) => boolean = (animation: TabAnimation): boolean => {
    return animation.previous.effect !== 'None' || animation.next.effect !== 'None';
};
