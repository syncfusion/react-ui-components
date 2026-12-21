import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useBreadcrumbContext } from '../context/breadcrumb-context';
import { BREADCRUMB_CLASSES } from '../constants';
import type { BreadcrumbContextValue } from '../internal-types';

/**
 * `BreadcrumbCurrent` is a semantic container for the current page in `Breadcrumb`.
 * Provides consistent styling and structure for marking the active location of the trail. It is not interactive and is announced as the current page.
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbCurrent } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem>
 *                     <BreadcrumbCurrent>Details</BreadcrumbCurrent>
 *                 </BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export interface BreadcrumbCurrentProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the current page element.
     *
     * @default -
     */
    className?: string;
}

type IBreadcrumbCurrentProps = BreadcrumbCurrentProps & HTMLAttributes<HTMLSpanElement>;

export const BreadcrumbCurrent: FC<IBreadcrumbCurrentProps> = memo((props: IBreadcrumbCurrentProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const ctx: BreadcrumbContextValue = useBreadcrumbContext();
    const currentProps: HTMLAttributes<HTMLSpanElement> = ctx.hook.getCurrentProps();

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            BREADCRUMB_CLASSES.CURRENT,
            BREADCRUMB_CLASSES.DISPLAY_INLINE_FLEX,
            BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, className]);

    const mergedProps: HTMLAttributes<HTMLSpanElement> = useMemo((): HTMLAttributes<HTMLSpanElement> => ({
        ...restProps,
        ...currentProps,
        className: mergedClassName
    }), [restProps, currentProps, mergedClassName]);

    return (
        <span {...mergedProps}>
            {children}
        </span>
    );
});

BreadcrumbCurrent.displayName = 'BreadcrumbCurrent';
