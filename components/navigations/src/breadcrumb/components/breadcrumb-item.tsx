import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { BreadcrumbItemContextProvider } from '../context/breadcrumb-item-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue, BreadcrumbItemContextValue } from '../internal-types';

/**
 * `BreadcrumbItem` represents a single item in a `Breadcrumb`.
 * It provides consistent styling and applies the disabled state to its content.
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
export interface BreadcrumbItemProps {
    /**
     * Specifies whether the item is disabled.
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
     * Specifies additional class names merged onto the item.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbItemProps = BreadcrumbItemProps & HTMLAttributes<HTMLLIElement>;

export const BreadcrumbItem: FC<IBreadcrumbItemProps> = memo((props: IBreadcrumbItemProps): ReactNode => {
    const {
        disabled = false,
        children,
        className,
        ...restProps
    } = props;

    const ctx: BreadcrumbContextValue = useBreadcrumbContext();
    const effectiveDisabled: boolean = ctx.hook.disabled || disabled;

    const itemProps: HTMLAttributes<HTMLLIElement> =
        ctx.hook.getItemProps({ disabled: effectiveDisabled });

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            BREADCRUMB_CLASSES.ITEM,
            BREADCRUMB_CLASSES.DISPLAY_FLEX,
            BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
            effectiveDisabled ? BREADCRUMB_CLASSES.DISABLED : '',
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, effectiveDisabled, className]);

    const mergedProps: HTMLAttributes<HTMLLIElement> = useMemo((): HTMLAttributes<HTMLLIElement> => ({
        ...restProps,
        ...itemProps,
        className: mergedClassName
    }), [restProps, itemProps, mergedClassName]);

    const providerValue: BreadcrumbItemContextValue = useMemo((): BreadcrumbItemContextValue => ({
        disabled: effectiveDisabled
    }), [effectiveDisabled]);

    return (
        <BreadcrumbItemContextProvider value={providerValue}>
            <li {...mergedProps}>
                {children}
            </li>
        </BreadcrumbItemContextProvider>
    );
});

BreadcrumbItem.displayName = 'BreadcrumbItem';
