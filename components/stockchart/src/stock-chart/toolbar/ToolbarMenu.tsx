/**
 * Accessible menu button used by the Stock Chart toolbars (WAI-ARIA menu button pattern). The popup is positioned
 * with fixed coordinates so it is never clipped by the toolbar overflow.
 */
import {
    useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type JSX, type KeyboardEvent, type ReactNode, type RefObject
} from 'react';
import type { StockChartMenuFocusTarget, StockChartMenuItemRole, StockChartMenuItemType } from '../base/enum';

/**
 * A menu item.
 *
 * @private
 */
export interface ToolbarMenuItem {
    id: string;
    text: string;
    /** `radio` and `checkbox` items show their checked state. */
    type?: StockChartMenuItemType;
    checked?: boolean;
    disabled?: boolean;
    /** Optional group heading shown before the item. */
    group?: string;
}

/**
 * Properties of the menu button.
 *
 * @private
 */
export interface ToolbarMenuProps {
    id: string;
    /** Button content. */
    label: ReactNode;
    /** Accessible name of the button. */
    ariaLabel: string;
    items: ToolbarMenuItem[];
    disabled?: boolean;
    /** Keeps the menu open after selecting a checkbox item. */
    keepOpenOnCheck?: boolean;
    enableRtl?: boolean;
    /** Highlights the button (e.g. a non-default value is active). */
    active?: boolean;
    title?: string;
    onSelect: (item: ToolbarMenuItem) => void;
}

/** Popup position in viewport pixels. */
interface MenuPosition {
    left: number;
    top: number;
}

/**
 * Enabled items of a menu.
 *
 * @param {HTMLDivElement | null} menu - Menu element.
 * @returns {HTMLElement[]} The items.
 */
function enabledItems(menu: HTMLDivElement | null): HTMLElement[] {
    return Array.from(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? []);
}

/**
 * Detects pointer events on the browser's page scrollbar, which should not dismiss an anchored popup.
 *
 * @param {PointerEvent} event - Pointer event.
 * @returns {boolean} Whether the event targets a page scrollbar.
 */
function isPageScrollbarPointer(event: PointerEvent): boolean {
    const root: HTMLElement = document.documentElement;
    if (event.target !== root && event.target !== document.body) { return false; }
    return (root.clientWidth > 0 && window.innerWidth > root.clientWidth && event.clientX >= root.clientWidth) ||
        (root.clientHeight > 0 && window.innerHeight > root.clientHeight && event.clientY >= root.clientHeight);
}

/**
 * Positions the open popup below the button (flipped / shifted to stay inside the viewport) and moves the focus into it
 * once it is positioned (hidden elements cannot receive focus).
 *
 * @param {boolean} open - The popup is open.
 * @param {boolean} rtl - Right-to-left layout.
 * @param {RefObject<HTMLButtonElement | null>} buttonRef - Menu button.
 * @param {RefObject<HTMLDivElement | null>} menuRef - Popup.
 * @param {RefObject<number>} focusIndex - Item to focus (-1 = last).
 * @returns {MenuPosition | null} The position.
 */
function useMenuPosition(open: boolean, rtl: boolean, buttonRef: RefObject<HTMLButtonElement | null>,
                         menuRef: RefObject<HTMLDivElement | null>, focusIndex: RefObject<number>): MenuPosition | null {
    const [position, setPosition] = useState<MenuPosition | null>(null);
    useLayoutEffect((): (() => void) | void => {
        if (!open) { setPosition(null); return; }
        const button: HTMLButtonElement | null = buttonRef.current;
        const menu: HTMLDivElement | null = menuRef.current;
        if (!button || !menu) { return; }
        const update: () => void = (): void => {
            const buttonElement: HTMLButtonElement | null = buttonRef.current;
            const menuElement: HTMLDivElement | null = menuRef.current;
            if (!buttonElement || !menuElement) { return; }
            const b: DOMRect = buttonElement.getBoundingClientRect();
            const m: DOMRect = menuElement.getBoundingClientRect();
            let left: number = rtl ? b.right - m.width : b.left;
            let top: number = b.bottom + 4;
            left = Math.max(4, Math.min(left, window.innerWidth - m.width - 4));
            if (top + m.height > window.innerHeight - 4 && b.top - m.height - 4 > 0) { top = b.top - m.height - 4; }
            setPosition({ left, top });
        };
        const scrollAncestors: HTMLElement[] = [];
        let ancestor: HTMLElement | null = button.parentElement;
        while (ancestor) {
            ancestor.addEventListener('scroll', update);
            scrollAncestors.push(ancestor);
            ancestor = ancestor.parentElement;
        }
        update();
        document.addEventListener('scroll', update, true);
        window.addEventListener('scroll', update, true);
        return (): void => {
            document.removeEventListener('scroll', update, true);
            window.removeEventListener('scroll', update, true);
            scrollAncestors.forEach((element: HTMLElement): void => element.removeEventListener('scroll', update));
        };
    }, [open, rtl, buttonRef, menuRef]);
    const positioned: boolean = position !== null;
    useLayoutEffect((): void => {
        if (!open || !positioned) { return; }
        const items: HTMLElement[] = enabledItems(menuRef.current);
        const index: number = focusIndex.current < 0 ? items.length - 1 : Math.min(focusIndex.current, items.length - 1);
        items[Math.max(index, 0)]?.focus();
    }, [open, positioned, menuRef, focusIndex]);
    return position;
}

/**
 * Closes the popup on an outside pointer down and on window resize.
 *
 * @param {*} open - The popup is open.
 * @param {*} close - Closes the popup.
 * @param {*} buttonRef - Menu button.
 * @param {*} menuRef - Popup.
 * @returns {void} No value is returned.
 */
function useDismiss(open: boolean, close: (restoreFocus: boolean) => void, buttonRef: RefObject<HTMLButtonElement | null>,
                    menuRef: RefObject<HTMLDivElement | null>): void {
    useEffect((): (() => void) | undefined => {
        if (!open) { return undefined; }
        const onDown: (e: PointerEvent) => void = (e: PointerEvent): void => {
            if (isPageScrollbarPointer(e)) { return; }
            const target: Node | null = e.target instanceof Node ? e.target : null;
            if (target && (menuRef.current?.contains(target) || buttonRef.current?.contains(target))) { return; }
            close(false);
        };
        const onResize: () => void = (): void => close(false);
        document.addEventListener('pointerdown', onDown, true);
        window.addEventListener('resize', onResize);
        return (): void => {
            document.removeEventListener('pointerdown', onDown, true);
            window.removeEventListener('resize', onResize);
        };
    }, [open, close, buttonRef, menuRef]);
}

/**
 * Keyboard navigation inside the popup.
 *
 * @param {*} e - Event.
 * @param {*} menu - Popup.
 * @param {*} close - Closes the popup.
 * @returns {void} No value is returned.
 */
function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>, menu: HTMLDivElement | null, close: (restoreFocus: boolean) => void): void {
    const items: HTMLElement[] = enabledItems(menu);
    const index: number = items.indexOf(document.activeElement as HTMLElement);
    const targets: Map<string, number> = new Map<string, number>([['ArrowDown', (index + 1) % items.length],
        ['ArrowUp', (index - 1 + items.length) % items.length], ['Home', 0], ['End', items.length - 1]]);
    const target: number | undefined = targets.get(e.key);
    if (target !== undefined) {
        e.preventDefault();
        items.slice(target, target + 1)[0]?.focus();
    } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
    } else if (e.key === 'Tab') {
        close(false);
    }
}

/**
 * Items of the popup with their group headings.
 *
 * @param {MenuItemsProps} props - Properties.
 * @returns {JSX.Element} The items.
 */
function MenuItems(props: MenuItemsProps): JSX.Element {
    let lastGroup: string | undefined;
    return (
        <>
            {props.items.map((item: ToolbarMenuItem): JSX.Element => {
                const heading: string | null = item.group && item.group !== lastGroup ? item.group : null;
                lastGroup = item.group;
                const role: StockChartMenuItemRole = item.type === 'radio' ? 'menuitemradio' :
                    item.type === 'checkbox' ? 'menuitemcheckbox' : 'menuitem';
                return (
                    <div key={item.id} role="none">
                        {heading && <div className="sf-stock-chart-menu-heading" role="presentation">{heading}</div>}
                        <div role={role} tabIndex={-1} data-item-id={item.id}
                            aria-checked={item.type === 'radio' || item.type === 'checkbox' ? !!item.checked : undefined}
                            aria-disabled={item.disabled || undefined}
                            className={'sf-stock-chart-menu-item' + (item.checked ? ' sf-stock-chart-checked' : '') + (item.disabled ? ' sf-stock-chart-disabled' : '')}
                            onClick={(): void => props.activate(item)}
                            onKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => {
                                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); props.activate(item); }
                            }}>
                            <span className="sf-stock-chart-menu-check" aria-hidden="true">
                                {item.checked ? (item.type === 'checkbox' ? '✓' : '●') : ''}
                            </span>
                            {item.text}
                        </div>
                    </div>
                );
            })}
        </>
    );
}

/** Properties of the menu items. */
interface MenuItemsProps {
    items: ToolbarMenuItem[];
    activate: (item: ToolbarMenuItem) => void;
}

/**
 * Menu button.
 *
 * @param {ToolbarMenuProps} props - Properties.
 * @returns {JSX.Element} The menu button and its popup.
 * @private
 */
export function ToolbarMenu(props: ToolbarMenuProps): JSX.Element {
    const [open, setOpen] = useState<boolean>(false);
    const buttonRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement | null>(null);
    const menuRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const focusIndex: RefObject<number> = useRef<number>(0);
    const menuId: string = props.id + '_menu' + useId().replace(/[^a-zA-Z0-9]/g, '');
    const close: (restoreFocus: boolean) => void = useCallback((restoreFocus: boolean): void => {
        setOpen(false);
        if (restoreFocus) { buttonRef.current?.focus(); }
    }, []);
    const position: MenuPosition | null = useMenuPosition(open, !!props.enableRtl, buttonRef, menuRef, focusIndex);
    useDismiss(open, close, buttonRef, menuRef);
    const openMenu: (focus: StockChartMenuFocusTarget) => void = (focus: StockChartMenuFocusTarget): void => {
        if (props.disabled) { return; }
        const checkedIndex: number = props.items.filter((i: ToolbarMenuItem): boolean => !i.disabled)
            .findIndex((i: ToolbarMenuItem): boolean => !!i.checked);
        focusIndex.current = focus === 'last' ? -1 : focus === 'checked' && checkedIndex >= 0 ? checkedIndex : 0;
        setOpen(true);
    };
    const activate: (item: ToolbarMenuItem) => void = (item: ToolbarMenuItem): void => {
        if (item.disabled) { return; }
        props.onSelect(item);
        if (!(props.keepOpenOnCheck && item.type === 'checkbox')) {
            close(true);
        }
    };
    return (
        <>
            <button ref={buttonRef} id={props.id} type="button"
                className={'sf-stock-chart-tool-button' + (props.active ? ' sf-stock-chart-active' : '') + (open ? ' sf-stock-chart-open' : '')} aria-haspopup="menu"
                aria-expanded={open} aria-controls={open ? menuId : undefined} aria-label={props.ariaLabel}
                title={props.title || props.ariaLabel} disabled={props.disabled}
                onClick={(): void => (open ? close(false) : openMenu('checked'))}
                onKeyDown={(e: KeyboardEvent<HTMLButtonElement>): void => {
                    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openMenu(e.key === 'ArrowDown' ? 'first' : 'checked');
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        openMenu('last');
                    }
                }}>
                {props.label}
                <svg className="sf-stock-chart-caret" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M1.5 3 H8.5 L5 7.5 Z" fill="currentColor" />
                </svg>
            </button>
            {open && (
                <div ref={menuRef} id={menuId} role="menu" aria-labelledby={props.id} className="sf-stock-chart-menu"
                    dir={props.enableRtl ? 'rtl' : undefined}
                    style={{ position: 'fixed', left: position?.left ?? -9999, top: position?.top ?? -9999,
                        visibility: position ? 'visible' : 'hidden' }}
                    onKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => onMenuKeyDown(e, menuRef.current, close)}>
                    <MenuItems items={props.items} activate={activate} />
                </div>
            )}
        </>
    );
}
