import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { ChevronRightIcon } from '@syncfusion/react-icons';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue } from '../internal-types';

/**
 * `BreadcrumbSeparator` is a semantic container for the delimiter between two crumbs in `Breadcrumb`.
 * Provides consistent styling and structure for the separator. It is hidden from assistive technology, and a chevron icon is rendered when no content is given.
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbSeparator } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem>Home</BreadcrumbItem>
 *                 <BreadcrumbSeparator />
 *                 <BreadcrumbItem>Details</BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export interface BreadcrumbSeparatorProps {
    /**
     * Specifies custom separator content.
     *
     * When omitted, a chevron icon is rendered.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the separator.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbSeparatorProps = BreadcrumbSeparatorProps & HTMLAttributes<HTMLLIElement>;

export const BreadcrumbSeparator: FC<IBreadcrumbSeparatorProps> =
    memo((props: IBreadcrumbSeparatorProps): ReactNode => {
        const { children, className, ...restProps } = props;
        const ctx: BreadcrumbContextValue = useBreadcrumbContext();
        const separatorProps: HTMLAttributes<HTMLLIElement> =
            ctx.hook.getSeparatorProps();

        const mergedClassName: string = useMemo((): string => {
            if (ctx.unstyled) {
                return className ?? '';
            }
            return [
                BREADCRUMB_CLASSES.SEPARATOR,
                BREADCRUMB_CLASSES.DISPLAY_INLINE_FLEX,
                BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
                className
            ].filter(Boolean).join(' ');
        }, [ctx.unstyled, className]);

        const mergedProps: HTMLAttributes<HTMLLIElement> = useMemo((): HTMLAttributes<HTMLLIElement> => ({
            ...restProps,
            ...separatorProps,
            className: mergedClassName
        }), [restProps, separatorProps, mergedClassName]);

        return (
            <li {...mergedProps}>
                {children ?? <ChevronRightIcon />}
            </li>
        );
    });

BreadcrumbSeparator.displayName = 'BreadcrumbSeparator';
