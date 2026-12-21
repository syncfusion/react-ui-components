import { memo, ReactNode, HTMLAttributes, CSSProperties, useMemo, useCallback } from 'react';
import { TabValue, TabReorderEvent } from '../types';
import { COMMON_CLASSES, TABS_CLASSES } from '../../common/constants';
import { useTabsContext } from '../tabs-context';
import { TabDragVisualState } from '../state/use-tabs-drag-drop';
import { CloseIcon } from '@syncfusion/react-icons';
import { Button } from '@syncfusion/react-buttons';
import { Color, Size, Variant } from '@syncfusion/react-base';

/**
 * Specifies the props for the `<Tab>` sub-component.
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
export interface TabProps {
    /**
     * Specifies the value that uniquely identifies the tab.
     *
     * @default -
     */
    value: TabValue;

    /**
     * Specifies whether the tab is disabled and non-interactive.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies the tab label content.
     *
     * @default -
     */
    children: ReactNode;
}

type TabComponentProps = TabProps & Omit<HTMLAttributes<HTMLDivElement>, 'onClick' | 'onKeyDown' | 'onKeyPress' | 'onKeyUp' | 'onFocus' | 'onBlur'>;

const TabInner: (props: TabComponentProps) => ReactNode =
    (props: TabComponentProps): ReactNode => {
        const { value, disabled, children } = props;
        const ctx: ReturnType<typeof useTabsContext> = useTabsContext();
        const isActive: boolean = ctx.isItemActive(value);
        const isFocused: boolean = ctx.isItemFocused(value);
        const effectiveDisabled: boolean = !!disabled;
        const hasClose: boolean = !effectiveDisabled && ctx.closable;
        const dragVisual: TabDragVisualState = ctx.getTabDragVisualState(value);
        const dragStyle: CSSProperties | undefined = dragVisual.shift
            ? { transform: `translate${dragVisual.vertical ? 'Y' : 'X'}(${dragVisual.shift}px)` }
            : undefined;

        const composedClassName: string = useMemo((): string => (
            ctx.unstyled ? ''
                : [TABS_CLASSES.TAB,
                    isActive && TABS_CLASSES.TAB_SELECTED,
                    isFocused && TABS_CLASSES.TAB_FOCUSED,
                    effectiveDisabled && TABS_CLASSES.TAB_DISABLED,
                    hasClose && TABS_CLASSES.TAB_HAS_CLOSE,
                    ctx.draggable ? TABS_CLASSES.PREVENT_SELECT : null,
                    dragVisual.isDragging && TABS_CLASSES.TAB_DRAGGING,
                    TABS_CLASSES.DISPLAY_INLINE_FLEX,
                    TABS_CLASSES.ALIGN_CENTER,
                    TABS_CLASSES.POS_RELATIVE,
                    TABS_CLASSES.PREVENT_SELECT,
                    TABS_CLASSES.NOWRAP,
                    COMMON_CLASSES.CONTROL,
                    effectiveDisabled ? TABS_CLASSES.CURSOR_NOT_ALLOWED : TABS_CLASSES.CURSOR_POINTER].filter(Boolean).join(' ')
        ), [ctx.unstyled, isActive, isFocused, effectiveDisabled, hasClose, ctx.draggable, dragVisual.isDragging]);

        const { ref: registerRef, ...tabDOMProps } = ctx.getTabProps(value, props) as { ref?: (el: HTMLDivElement | null) => void } & Omit<ReturnType<typeof ctx.getTabProps>, 'ref'>;

        const composedRef: (el: HTMLDivElement | null) => void = useCallback((el: HTMLDivElement | null): void => {
            registerRef?.(el);
        }, [registerRef]);

        const closeButton: ReactNode = hasClose ? (
            <Button
                size={Size.Small}
                color={Color.Primary}
                variant={Variant.Standard}
                icon={<CloseIcon height={16} width={16} />}
                className={ctx.unstyled ? '' : TABS_CLASSES.TAB_CLOSE}
                {...ctx.getTabCloseButtonProps(value)}
            />
        ) : null;

        return (
            <div
                ref={composedRef}
                className={composedClassName}
                style={dragStyle}
                data-value={String(value)}
                {...tabDOMProps}
            >
                <span className={TABS_CLASSES.TAB_LABEL}>
                    {children}
                </span>
                <span className={TABS_CLASSES.TAB_ACTIVE_INDICATOR} />
                {closeButton}
            </div>
        );
    };

export const Tab: (props: TabComponentProps) => ReactNode =
    memo(TabInner, (prev: TabComponentProps, next: TabComponentProps): boolean => {
        if (prev.value !== next.value) { return false; }
        if (prev.disabled !== next.disabled) { return false; }
        if (prev.children !== next.children) { return false; }
        return true;
    });

export type { TabReorderEvent };
