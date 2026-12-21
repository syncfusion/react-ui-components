import { Children, memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue } from '../internal-types';

/**
 * `BreadcrumbList` contains the items and separators of a breadcrumb.
 * It renders an ordered list (`<ol>`) with each item and separator as a list item (`<li>`).
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbSeparator, BreadcrumbCurrent } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem><BreadcrumbLink href='/'>Home</BreadcrumbLink></BreadcrumbItem>
 *                 <BreadcrumbSeparator />
 *                 <BreadcrumbItem><BreadcrumbCurrent>Details</BreadcrumbCurrent></BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export interface BreadcrumbListProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the list.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbListProps = BreadcrumbListProps & HTMLAttributes<HTMLOListElement>;

export const BreadcrumbList: FC<IBreadcrumbListProps> = memo((props: IBreadcrumbListProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const ctx: BreadcrumbContextValue = useBreadcrumbContext();
    const listProps: HTMLAttributes<HTMLOListElement> = ctx.hook.getListProps();

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            BREADCRUMB_CLASSES.LIST,
            BREADCRUMB_CLASSES.DISPLAY_FLEX,
            BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
            BREADCRUMB_CLASSES.FLEX_WRAP,
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, className]);

    const mergedProps: HTMLAttributes<HTMLOListElement> = useMemo((): HTMLAttributes<HTMLOListElement> => ({
        ...restProps,
        ...listProps,
        className: mergedClassName
    }), [restProps, listProps, mergedClassName]);

    return (
        <ol {...mergedProps}>
            {Children.toArray(children)}
        </ol>
    );
});

BreadcrumbList.displayName = 'BreadcrumbList';
