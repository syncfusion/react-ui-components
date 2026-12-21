import { useCallback, useMemo, useRef, type AnchorHTMLAttributes, type HTMLAttributes, type MouseEvent, type MouseEventHandler, type RefObject } from 'react';
import { Size } from '@syncfusion/react-base';
import type { BreadcrumbItemOptions, BreadcrumbLinkOptions, UseBreadcrumbOptions, UseBreadcrumbReturn } from './types';
import { BREADCRUMB_SLOTS } from './constants';
import { sanitizeNavigateUrl } from '../common/utils/url-utils';

/**
 * Specifies the public headless hook backing the Breadcrumb component.
 *
 * @param {UseBreadcrumbOptions} [options] - Optional configuration.
 * @returns {UseBreadcrumbReturn} The breadcrumb state and prop getters.
 */
export const useBreadcrumb: (options?: UseBreadcrumbOptions) => UseBreadcrumbReturn =
    (options?: UseBreadcrumbOptions): UseBreadcrumbReturn => {
        const {
            size = Size.Medium,
            disabled = false,
            onItemClick
        } = options ?? {};

        const rootRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);

        const rootProps: HTMLAttributes<HTMLElement> = useMemo((): HTMLAttributes<HTMLElement> => {
            const props: Record<string, unknown> = {
                'data-slot': BREADCRUMB_SLOTS.ROOT,
                'data-size': size,
                'data-disabled': disabled ? 'true' : undefined
            };
            return props as HTMLAttributes<HTMLElement>;
        }, [size, disabled]);

        const getListProps: <T extends HTMLElement = HTMLOListElement>() => HTMLAttributes<T> = useCallback(
            <T extends HTMLElement = HTMLOListElement>(): HTMLAttributes<T> => {
                const props: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.LIST
                };
                return props as HTMLAttributes<T>;
            },
            []
        );

        const getItemProps: (itemOptions?: BreadcrumbItemOptions) => HTMLAttributes<HTMLLIElement> = useCallback(
            (itemOptions?: BreadcrumbItemOptions): HTMLAttributes<HTMLLIElement> => {
                const effectiveDisabled: boolean = disabled || Boolean(itemOptions?.disabled);
                const props: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.ITEM,
                    'aria-disabled': effectiveDisabled ? 'true' : undefined,
                    'data-disabled': effectiveDisabled ? 'true' : undefined
                };
                return props as HTMLAttributes<HTMLLIElement>;
            },
            [disabled]
        );

        const getLinkProps: (linkOptions?: BreadcrumbLinkOptions) => AnchorHTMLAttributes<HTMLAnchorElement> = useCallback(
            (linkOptions?: BreadcrumbLinkOptions): AnchorHTMLAttributes<HTMLAnchorElement> => {
                const {
                    href,
                    target,
                    rel,
                    disabled: linkDisabled = false,
                    onClick: ownOnClick
                } = linkOptions ?? {};

                const effectiveDisabled: boolean = disabled || Boolean(linkDisabled);
                const sanitizedHref: string | undefined = sanitizeNavigateUrl(href);

                if (effectiveDisabled) {
                    const disabledClickHandler: MouseEventHandler<HTMLAnchorElement> =
                        (event: MouseEvent<HTMLAnchorElement>): void => {
                            event.preventDefault();
                        };

                    const disabledProps: Record<string, unknown> = {
                        'data-slot': BREADCRUMB_SLOTS.LINK,
                        'aria-disabled': 'true',
                        'data-disabled': 'true',
                        onClick: disabledClickHandler
                    };
                    return disabledProps as AnchorHTMLAttributes<HTMLAnchorElement>;
                }

                const computedRel: string | undefined =
                    target === '_blank' && !rel ? 'noopener noreferrer' : rel;

                const handleClick: MouseEventHandler<HTMLAnchorElement> =
                    (event: MouseEvent<HTMLAnchorElement>): void => {
                        if (ownOnClick) {
                            ownOnClick(event);
                        }
                        if (onItemClick) {
                            const closestLi: HTMLElement | null =
                                event.currentTarget.closest('li');
                            const itemElement: HTMLElement =
                                closestLi ?? event.currentTarget;
                            onItemClick({
                                event,
                                item: itemElement,
                                href: sanitizedHref
                            });
                        }
                    };

                const enabledProps: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.LINK,
                    href: sanitizedHref,
                    target,
                    rel: computedRel,
                    onClick: handleClick
                };
                return enabledProps as AnchorHTMLAttributes<HTMLAnchorElement>;
            },
            [disabled, onItemClick]
        );

        const getCurrentProps: () => HTMLAttributes<HTMLSpanElement> = useCallback(
            (): HTMLAttributes<HTMLSpanElement> => {
                const props: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.CURRENT,
                    'aria-current': 'page',
                    'data-current': 'true'
                };
                return props as HTMLAttributes<HTMLSpanElement>;
            },
            []
        );

        const getSeparatorProps: () => HTMLAttributes<HTMLLIElement> = useCallback(
            (): HTMLAttributes<HTMLLIElement> => {
                const props: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.SEPARATOR,
                    role: 'presentation',
                    'aria-hidden': 'true'
                };
                return props as HTMLAttributes<HTMLLIElement>;
            },
            []
        );

        const getIconProps: () => HTMLAttributes<HTMLSpanElement> = useCallback(
            (): HTMLAttributes<HTMLSpanElement> => {
                const props: Record<string, unknown> = {
                    'data-slot': BREADCRUMB_SLOTS.ICON,
                    'aria-hidden': 'true'
                };
                return props as HTMLAttributes<HTMLSpanElement>;
            },
            []
        );

        return useMemo((): UseBreadcrumbReturn => ({
            size,
            disabled,
            onItemClick,
            rootRef,
            rootProps,
            getListProps,
            getItemProps,
            getLinkProps,
            getCurrentProps,
            getSeparatorProps,
            getIconProps
        }), [
            size,
            disabled,
            onItemClick,
            rootProps,
            getListProps,
            getItemProps,
            getLinkProps,
            getCurrentProps,
            getSeparatorProps,
            getIconProps
        ]);
    };
