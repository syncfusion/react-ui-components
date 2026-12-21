import type { AnchorHTMLAttributes, HTMLAttributes, MouseEvent, MouseEventHandler, RefObject } from 'react';
import type { Size } from '@syncfusion/react-base';

/**
 * Specifies the item click event detail.
 *
 */
export interface BreadcrumbClickEvent {
    /**
     * Specifies the originating click event.
     */
    event: MouseEvent<HTMLAnchorElement>;

    /**
     * Specifies the `<li>` element that contains the activated link.
     */
    item: HTMLElement;

    /**
     * Specifies the link href, when present.
     *
     * @default -
     */
    href?: string;
}

/**
 * Specifies the options accepted by `useBreadcrumb`.
 *
 * Declared once here and inherited by `BreadcrumbProps` and `UseBreadcrumbReturn`.
 *
 * @private
 */
export interface UseBreadcrumbOptions {
    /**
     * Specifies the size of the breadcrumb.
     *
     * @default Size.Medium
     */
    size?: Size;

    /**
     * Specifies whether the entire breadcrumb is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies the callback fired when an enabled link is activated.
     *
     * Runs after the link's own `onClick`.
     *
     * @event onItemClick
     */
    onItemClick?: (args: BreadcrumbClickEvent) => void;
}

/**
 * Specifies the interface of the Breadcrumb component.
 *
 */
export interface BreadcrumbProps extends UseBreadcrumbOptions {
    /**
     * Specifies whether built-in theme classes are suppressed.
     *
     * @private
     * @default false
     */
    unstyled?: boolean;
}

/**
 * Specifies the options for `getItemProps`.
 *
 * @private
 */
export interface BreadcrumbItemOptions {
    /**
     * Specifies whether the item is disabled.
     *
     * @default false
     */
    disabled?: boolean;
}

/**
 * Specifies the options for `getLinkProps`.
 *
 * @private
 */
export interface BreadcrumbLinkOptions {
    /**
     * Specifies the link destination.
     *
     * @default -
     */
    href?: string;

    /**
     * Specifies the target.
     *
     * @default -
     */
    target?: string;

    /**
     * Specifies the rel.
     *
     * @default -
     */
    rel?: string;

    /**
     * Specifies whether the link is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies the link's own click handler.
     *
     * @event onClick
     */
    onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/**
 * Specifies the interface of useBreadcrumb return.
 *
 * @private
 */
export interface UseBreadcrumbReturn extends UseBreadcrumbOptions {
    /**
     * Specifies the resolved size.
     */
    size: Size;

    /**
     * Specifies whether the breadcrumb is disabled.
     */
    disabled: boolean;

    /**
     * Specifies the ref for the root element.
     */
    rootRef: RefObject<HTMLElement | null>;

    /**
     * Specifies the spreadable attributes of the root `<nav>` (data-slot, data-size, data-disabled). It does not include `aria-label`.
     */
    rootProps: HTMLAttributes<HTMLElement>;

    /**
     * Specifies a getter for the spreadable attributes of the list container.
     *
     */
    getListProps: <T extends HTMLElement = HTMLDivElement>() => HTMLAttributes<T>;

    /**
     * Specifies a getter for the spreadable attributes of an `<li>` item.
     */
    getItemProps: (options?: BreadcrumbItemOptions) => HTMLAttributes<HTMLLIElement>;

    /**
     * Specifies a getter for the spreadable attributes of a link.
     */
    getLinkProps: (options?: BreadcrumbLinkOptions) => AnchorHTMLAttributes<HTMLAnchorElement>;

    /**
     * Specifies a getter for the spreadable attributes of the current page element.
     */
    getCurrentProps: () => HTMLAttributes<HTMLSpanElement>;

    /**
     * Specifies a getter for the spreadable attributes of a separator `<li>`.
     */
    getSeparatorProps: () => HTMLAttributes<HTMLLIElement>;

    /**
     * Specifies a getter for the spreadable attributes of an icon.
     */
    getIconProps: () => HTMLAttributes<HTMLSpanElement>;
}
