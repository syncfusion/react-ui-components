import { ReactNode, HTMLAttributes, useMemo } from 'react';
import { COMMON_CLASSES, TABS_CLASSES } from '../../common/constants';
import { useTabsContext } from '../tabs-context';
import { hasSlideAnimation, resolveTabAnimation } from '../animation';

/**
 * Specifies the props for the `<TabPanels>` sub-component.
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
export interface TabPanelsProps {

    /**
     * Specifies the class name appended to the panels container.
     *
     * @default -
     */
    className?: string;

    /**
     * Specifies the panel children composed of `<TabPanel>` elements.
     *
     * @default -
     */
    children: ReactNode;
}

type TabPanelsComponentProps = TabPanelsProps & Omit<HTMLAttributes<HTMLDivElement>, 'onClick' | 'onKeyDown' | 'onKeyPress' | 'onKeyUp' | 'onFocus' | 'onBlur'>;

export const TabPanels: (props: TabPanelsComponentProps) => ReactNode =
    (props: TabPanelsComponentProps): ReactNode => {
        const { className, style, id, children } = props;
        const ctx: ReturnType<typeof useTabsContext> = useTabsContext();
        const composedClassName: string = useMemo((): string => {
            return ctx.unstyled
                ? (className || '')
                : [
                    TABS_CLASSES.PANELS,
                    TABS_CLASSES.POS_RELATIVE,
                    COMMON_CLASSES.CONTROL,
                    className
                ].filter(Boolean).join(' ');
        }, [ctx.unstyled, className]);

        const panelsDOMProps: ReturnType<typeof ctx.getTabPanelsProps> = ctx.getTabPanelsProps({ id });

        const resolved: ReturnType<typeof resolveTabAnimation> = resolveTabAnimation(ctx.animation, ctx.getDirection());
        const composedStyle: React.CSSProperties = hasSlideAnimation(resolved)
            ? { ...(style || {}), ...(panelsDOMProps.style || {}), overflow: 'hidden' }
            : { ...(style || {}), ...(panelsDOMProps.style || {}) };

        return (
            <div
                className={composedClassName}
                style={composedStyle}
                {...panelsDOMProps}
            >
                {children}
            </div>
        );
    };
