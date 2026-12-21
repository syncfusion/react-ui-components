import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue } from '../internal-types';

/**
 * `BreadcrumbIcon` is a semantic container for the decorative icon of a crumb in `Breadcrumb`.
 * Provides consistent styling and structure for placing an icon before the label of a crumb. It is hidden from assistive technology.
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbIcon } from '@syncfusion/react-navigations';
 * import { HomeIcon } from '@syncfusion/react-icons';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem>
 *                     <BreadcrumbLink href='/'>
 *                         <BreadcrumbIcon><HomeIcon /></BreadcrumbIcon>
 *                         Home
 *                     </BreadcrumbLink>
 *                 </BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export interface BreadcrumbIconProps {
    /**
     * Specifies the icon content.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the icon.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbIconProps = BreadcrumbIconProps & HTMLAttributes<HTMLSpanElement>;

export const BreadcrumbIcon: FC<IBreadcrumbIconProps> = memo((props: IBreadcrumbIconProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const ctx: BreadcrumbContextValue = useBreadcrumbContext();
    const iconProps: HTMLAttributes<HTMLSpanElement> = ctx.hook.getIconProps();

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            BREADCRUMB_CLASSES.ICON,
            BREADCRUMB_CLASSES.DISPLAY_INLINE_FLEX,
            BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, className]);

    const mergedProps: HTMLAttributes<HTMLSpanElement> = useMemo((): HTMLAttributes<HTMLSpanElement> => ({
        ...restProps,
        ...iconProps,
        className: mergedClassName
    }), [restProps, iconProps, mergedClassName]);

    return (
        <span {...mergedProps}>
            {children}
        </span>
    );
});

BreadcrumbIcon.displayName = 'BreadcrumbIcon';
