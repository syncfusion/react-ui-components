import { memo, useMemo, type AnchorHTMLAttributes, type FC, type ReactNode } from 'react';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { useBreadcrumbItemContext } from '../context/breadcrumb-item-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue, BreadcrumbItemContextValue } from '../internal-types';

/**
 * `BreadcrumbLink` is a semantic container for a navigable crumb in `Breadcrumb`.
 * Provides consistent styling and structure for the anchor that moves the user to an ancestor of the trail.
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem>
 *                     <BreadcrumbLink href='/products'>Products</BreadcrumbLink>
 *                 </BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export interface BreadcrumbLinkProps {
    /**
     * Specifies whether the link is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the link.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbLinkProps = BreadcrumbLinkProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof BreadcrumbLinkProps>;

export const BreadcrumbLink: FC<IBreadcrumbLinkProps> = memo((props: IBreadcrumbLinkProps): ReactNode => {
    const {
        disabled = false,
        children,
        className,
        href,
        target,
        rel,
        tabIndex,
        onClick,
        ...restProps
    } = props;

    const ctx: BreadcrumbContextValue = useBreadcrumbContext();
    const itemCtx: BreadcrumbItemContextValue = useBreadcrumbItemContext();

    const effectiveDisabled: boolean =
        ctx.hook.disabled || itemCtx.disabled || disabled;

    const linkProps: AnchorHTMLAttributes<HTMLAnchorElement> =
        ctx.hook.getLinkProps({
            href,
            target,
            rel,
            disabled: effectiveDisabled,
            onClick
        });

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            BREADCRUMB_CLASSES.LINK,
            BREADCRUMB_CLASSES.DISPLAY_INLINE_FLEX,
            BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
            effectiveDisabled ? BREADCRUMB_CLASSES.DISABLED : '',
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, effectiveDisabled, className]);

    const mergedProps: AnchorHTMLAttributes<HTMLAnchorElement> = useMemo((): AnchorHTMLAttributes<HTMLAnchorElement> => {
        const combined: AnchorHTMLAttributes<HTMLAnchorElement> = {
            ...restProps,
            ...linkProps,
            className: mergedClassName
        };
        if (!effectiveDisabled && tabIndex !== undefined) {
            combined.tabIndex = tabIndex;
        }
        return combined;
    }, [restProps, linkProps, mergedClassName, effectiveDisabled, tabIndex]);

    return (
        <a {...mergedProps}>
            {children}
        </a>
    );
});

BreadcrumbLink.displayName = 'BreadcrumbLink';
