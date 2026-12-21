import { memo, useEffect, useMemo, useRef, useState, type FC, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { Animation, type AnimationOptions, type Effect } from '@syncfusion/react-base';
import { useAccordionContext } from '../context/accordion-context';
import { useAccordionItemContext } from '../context/accordion-item-context';
import { ACCORDION_CLASSES } from '../constants';
import { AccordionContextValue } from '../internal-types';
import { AccordionExpandTransitionProps, AccordionCollapseTransitionProps } from '../types';

/**
 * `AccordionContent` is a semantic container for the collapsible content region in `Accordion`.
 * Provides consistent styling and structure for displaying a panel's body when it is expanded.
 *
 * ```tsx
 * import { Accordion, AccordionPanel, AccordionHeader, AccordionTrigger, AccordionIndicator, AccordionContent } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Accordion defaultValue={['service']}>
 *             <AccordionPanel value='service'>
 *                 <AccordionHeader>
 *                     <AccordionTrigger>What is this service about? <AccordionIndicator /></AccordionTrigger>
 *                 </AccordionHeader>
 *                 <AccordionContent>
 *                     Service details…
 *                 </AccordionContent>
 *             </AccordionPanel>
 *         </Accordion>
 *     );
 * }
 * ```
 */
export interface AccordionContentProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the content.
     *
     * @default -
     */
    className?: string;
}

type IAccordionContentProps = AccordionContentProps & HTMLAttributes<HTMLDivElement>;

const SLIDE_EFFECT_MAP: Record<string, Effect> = {
    SlideDown: 'sf-accordion-slide-down' as Effect,
    SlideUp: 'sf-accordion-slide-up' as Effect
};

export const AccordionContent: FC<IAccordionContentProps> = memo((props: IAccordionContentProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const { value } = useAccordionItemContext();
    const ctx: AccordionContextValue = useAccordionContext();
    const mountedBase: boolean = ctx.shouldMount(value);
    const contentProps: HTMLAttributes<HTMLDivElement> = ctx.hook.getContentProps(value);
    const isOpen: boolean = ctx.hook.isOpen(value);
    const hasAnimation: boolean = Boolean(
        (ctx.animation?.expand && ctx.animation?.expand.effect && ctx.animation?.expand.effect !== 'None') ||
        (ctx.animation?.collapse && ctx.animation?.collapse.effect && ctx.animation?.collapse.effect !== 'None')
    );

    const [isExiting, setIsExiting] = useState<boolean>(false);
    const contentRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const prevOpenRef: RefObject<boolean> = useRef<boolean>(isOpen);
    const isTransitioningToClose: boolean = prevOpenRef.current && !isOpen && hasAnimation;
    const mounted: boolean = mountedBase || isExiting || isTransitioningToClose;

    useEffect((): void => {
        const wasOpen: boolean = prevOpenRef.current;
        prevOpenRef.current = isOpen;

        if (wasOpen === isOpen) {
            return;
        }

        const settings: AccordionExpandTransitionProps | AccordionCollapseTransitionProps | undefined = isOpen ? ctx.animation?.expand :
            ctx.animation?.collapse;
        const effect: string | undefined = settings?.effect;

        if (!hasAnimation || !contentRef.current || !settings || !effect || effect === 'None') {
            setIsExiting(false);
            return;
        }

        Animation.stop(contentRef.current);
        if (isOpen) {
            setIsExiting(false);
            const name: Effect = SLIDE_EFFECT_MAP[effect as string];
            Animation({
                name,
                duration: settings.duration,
                timingFunction: settings.easing,
                begin: (args?: AnimationOptions): void => {
                    if (args?.element) {
                        args.element.style.display = 'block';
                        const height: number = args.element.scrollHeight;
                        args.element.style.setProperty('--sf-accordion-content-slide-height', `${height}px`);
                        args.element.style.overflow = 'hidden';
                    }
                },
                end: (args?: AnimationOptions): void => {
                    if (args?.element) {
                        args.element.style.display = 'block';
                        args.element.style.overflow = '';
                        args.element.style.removeProperty('--sf-accordion-content-slide-height');

                    }
                }
            }).animate(contentRef.current);
        } else {
            setIsExiting(true);
            const name: Effect = SLIDE_EFFECT_MAP[effect as string];
            Animation({
                name,
                duration: settings.duration,
                timingFunction: settings.easing,
                begin: (args?: AnimationOptions): void => {
                    if (args?.element) {
                        const height: number = args.element.scrollHeight;
                        args.element.style.setProperty('--sf-accordion-content-slide-height', `${height}px`);
                        args.element.style.overflow = 'hidden';
                    }
                },
                end: (args?: AnimationOptions): void => {
                    if (args?.element) {
                        args.element.style.overflow = '';
                        args.element.style.removeProperty('--sf-accordion-content-slide-height');
                        args.element.style.display = 'none';
                    }
                    setIsExiting(false);
                }
            }).animate(contentRef.current);
        }
    }, [isOpen, hasAnimation]);

    const showDisplayNone: boolean = mounted && !isOpen && !isExiting && !isTransitioningToClose;

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            ACCORDION_CLASSES.CONTENT,
            showDisplayNone ? ACCORDION_CLASSES.DISPLAY_NONE : '',
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, showDisplayNone, className]);

    const contentClassName: string = useMemo((): string => {
        return ctx.unstyled ? '' : ACCORDION_CLASSES.CONTENT_OUTER;
    }, [ctx.unstyled]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        const result: HTMLAttributes<HTMLDivElement> = {
            ...restProps,
            ...contentProps,
            className: mergedClassName
        };
        return result;
    }, [restProps, contentProps, mergedClassName]);

    if (!mounted) {
        return null;
    }

    return (
        <div ref={contentRef} className={contentClassName}>
            <div {...merged}>
                {children}
            </div>
        </div>
    );
});

AccordionContent.displayName = 'AccordionContent';
