import { useMemo, useRef, useEffect, useLayoutEffect, RefObject, ReactNode, HTMLAttributes, useState } from 'react';
import { Animation, type Effect } from '@syncfusion/react-base';
import { TabValue, TabsDirection } from '../types';
import { TABS_CLASSES } from '../../common/constants';
import { useTabsContext } from '../tabs-context';
import { RenderMode } from '../..';
import { resolveTabAnimation } from '../animation';

/**
 * Specifies the props for the `<TabPanel>` sub-component.
 *
 * ```tsx
 * import { Tabs, TabList, Tab, TabPanels, TabPanel } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *   return (
 *     <Tabs defaultValue="overview">
 *       <TabList>
 *         <Tab value="overview">Overview</Tab>
 *         <Tab value="specs">Specs</Tab>
 *       </TabList>
 *       <TabPanels>
 *         <TabPanel value="overview">Overview content</TabPanel>
 *         <TabPanel value="specs">Specs content</TabPanel>
 *       </TabPanels>
 *     </Tabs>
 *   );
 * }
 * ```
 *
 * @public
 */
export interface TabPanelProps {

    /**
     * Specifies the value that uniquely identifies the panel;
     * must match the parent `<Tab>`.
     */
    value: TabValue;

    /**
     * Specifies the class name appended to the panel element.
     *
     * @default -
     */
    className?: string;

    /**
     * Specifies the panel content.
     *
     * @default -
     */
    children: ReactNode;
}

type TabPanelComponentProps = TabPanelProps & Omit<HTMLAttributes<HTMLDivElement>, 'onClick' | 'onKeyDown' | 'onKeyPress' | 'onKeyUp' | 'onFocus' | 'onBlur'>;

interface TabPanelPrimitiveProps extends TabPanelComponentProps {
    value: TabValue;
}

/**
 * Specifies the keyframe name of the transition that plays when the panel enters
 * the viewport.
 *
 * @private
 * @param {string} effect Specifies the resolved transition effect.
 * @returns {Effect} Specifies the keyframe name of the entrance transition.
 */
const resolveEnterEffect: (effect: string) => Effect | undefined =
    (effect: string): Effect | undefined => {
        if (effect === 'SlideLeft') { return 'sf-tabpanel-slide-left-in' as Effect; }
        if (effect === 'SlideRight') { return 'sf-tabpanel-slide-right-in' as Effect; }
        return undefined;
    };

/**
 * Specifies the keyframe name of the transition that plays when the panel leaves
 * the viewport.
 *
 * @private
 * @param {string} effect Specifies the resolved transition effect.
 * @returns {Effect} Specifies the keyframe name of the exit transition.
 */
const resolveExitEffect: (effect: string) => Effect | undefined =
    (effect: string): Effect | undefined => {
        if (effect === 'SlideLeft') { return 'sf-tabpanel-slide-left-out' as Effect; }
        if (effect === 'SlideRight') { return 'sf-tabpanel-slide-right-out' as Effect; }
        return undefined;
    };

/**
 * Specifies whether a tab panel should be mounted based on its active state,
 * previous activation state, and the configured render mode.
 *
 * @private
 * @param {boolean} active Indicates whether the tab is currently active.
 * @param {boolean} wasActive Indicates whether the tab has previously been active.
 * @param {RenderMode} renderMode The rendering strategy for the tab panel.
 * @returns {'mounted' | 'unmounted'} The mount state of the tab panel.
 */
const computeMountState: (
    active: boolean,
    wasActive: boolean,
    renderMode: RenderMode
) => 'mounted' | 'unmounted' =
    (active: boolean, wasActive: boolean, renderMode: RenderMode): 'mounted' | 'unmounted' => {
        switch (renderMode) {
        case 'All':
            return 'mounted';
        case 'Active':
            return active ? 'mounted' : 'unmounted';
        case 'Retained':
        default:

            return active || wasActive ? 'mounted' : 'unmounted';
        }
    };

export const TabPanel: (props: TabPanelComponentProps) => ReactNode =
    (props: TabPanelPrimitiveProps): ReactNode => {
        const { value, className, style, children } = props;
        const ctx: ReturnType<typeof useTabsContext> = useTabsContext();
        const wasActiveRef: RefObject<boolean> = useRef<boolean>(false);
        const isActive: boolean = ctx.isItemActive(value);
        const panelRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);

        useEffect(() => {
            if (isActive) {
                wasActiveRef.current = true;
            }
        }, [isActive]);

        const wasActive: boolean = wasActiveRef.current;
        const renderMode: RenderMode = ctx.renderMode;
        const mountState: 'mounted' | 'unmounted' = computeMountState(isActive, wasActive, renderMode);
        const panelRenderProps: ReturnType<typeof ctx.getPanelProps> = ctx.getPanelProps(value, props);

        const direction: TabsDirection | null = ctx.getDirection();
        const resolved: ReturnType<typeof resolveTabAnimation> = resolveTabAnimation(ctx.animation, direction);
        const enterEffect: Effect | undefined = resolveEnterEffect(resolved.next.effect);
        const exitEffect: Effect | undefined = resolveExitEffect(resolved.previous.effect);

        const exitStartedRef: RefObject<boolean> = useRef<boolean>(false);
        const exitFinishedRef: RefObject<boolean> = useRef<boolean>(false);
        const exitTimerRef: RefObject<number | null> = useRef<number | null>(null);
        const [isExiting, setIsExiting] = useState<boolean>(false);

        const isLosingActivation: boolean = !isActive && wasActive;
        const shouldRunExit: boolean = isLosingActivation && Boolean(exitEffect)
            && !exitStartedRef.current && !exitFinishedRef.current;
        const isAnimatingOut: boolean = shouldRunExit || isExiting;
        const isAnimatingIn: boolean = Boolean(enterEffect) && isActive;
        const mounted: boolean = mountState === 'mounted' || isAnimatingOut || isAnimatingIn;

        useEffect((): (() => void) => {
            const node: HTMLDivElement | null = panelRef.current;
            if (node) {
                node.style.display = '';
            }
            return (): void => undefined;
        }, []);

        useLayoutEffect((): void => {
            const el: HTMLDivElement | null = panelRef.current;
            if (!el) {
                return;
            }

            if (isActive) {
                if (exitTimerRef.current !== null) {
                    window.clearTimeout(exitTimerRef.current);
                    exitTimerRef.current = null;
                }
                exitStartedRef.current = false;
                exitFinishedRef.current = false;
                el.style.display = '';
                setIsExiting(false);
                if (enterEffect) {
                    Animation.stop(el);
                    Animation({
                        name: enterEffect,
                        duration: resolved.next.duration,
                        timingFunction: resolved.next.easing
                    }).animate(el);
                }
                return;
            }

            if (!shouldRunExit || !exitEffect) {
                return;
            }

            if (exitTimerRef.current !== null) {
                window.clearTimeout(exitTimerRef.current);
                exitTimerRef.current = null;
            }

            const cycle: number = Date.now() + Math.random();
            (el as unknown as { __exitCycle: number }).__exitCycle = cycle;
            exitStartedRef.current = true;
            setIsExiting(true);
            const container: HTMLElement | null = el.parentElement;
            if (container) {
                const containerStyle: CSSStyleDeclaration = window.getComputedStyle(container);
                el.style.top = containerStyle.paddingTop;
                el.style.bottom = containerStyle.paddingBottom;
                el.style.left = containerStyle.paddingLeft;
                el.style.right = containerStyle.paddingRight;
            }
            const finish: () => void = (): void => {
                if ((el as unknown as { __exitCycle: number }).__exitCycle !== cycle) {
                    return;
                }
                if (exitTimerRef.current !== null) {
                    window.clearTimeout(exitTimerRef.current);
                    exitTimerRef.current = null;
                }
                if (exitFinishedRef.current) { return; }
                exitFinishedRef.current = true;
                el.style.top = '';
                el.style.bottom = '';
                el.style.left = '';
                el.style.right = '';
                el.style.display = 'none';
                setIsExiting(false);
            };
            Animation.stop(el);
            Animation({
                name: exitEffect,
                duration: resolved.previous.duration,
                timingFunction: resolved.previous.easing,
                end: finish
            }).animate(el);
            exitTimerRef.current = window.setTimeout(finish, resolved.previous.duration + 120);
        }, [isActive, shouldRunExit, enterEffect, exitEffect, resolved.next.duration, resolved.next.easing,
            resolved.previous.duration, resolved.previous.easing]);

        const hideInactive: boolean = !isActive && !isAnimatingOut && (exitFinishedRef.current || !wasActive);

        const composedClassName: string = useMemo((): string => {
            return ctx.unstyled
                ? (className || '')
                : [
                    TABS_CLASSES.PANEL,
                    isActive && TABS_CLASSES.PANEL_ACTIVE,
                    hideInactive ? TABS_CLASSES.DISPLAY_NONE : '',
                    className
                ]
                    .filter(Boolean)
                    .join(' ');
        }, [ctx.unstyled, isActive, hideInactive, className]);

        const composedStyle: HTMLAttributes<HTMLDivElement>['style'] = hideInactive
            ? { ...style, display: 'none' }
            : (isAnimatingOut
                ? { ...style, position: 'absolute' }
                : (isActive ? { ...style, display: '' } : style));

        if (!mounted) { return null; }
        const resolvedPanelProps: HTMLAttributes<HTMLDivElement> = isAnimatingOut
            ? Object.assign({}, panelRenderProps, { hidden: false })
            : panelRenderProps;
        return (
            <div
                ref={panelRef}
                className={composedClassName}
                style={composedStyle}
                {...resolvedPanelProps}
            >
                {children}
            </div>
        );
    };
