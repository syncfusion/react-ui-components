import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, type ForwardRefExoticComponent, type HTMLAttributes, type Ref, type RefAttributes, type RefObject } from 'react';
import { Size, preRender, useProviderContext } from '@syncfusion/react-base';
import { BreadcrumbProps, UseBreadcrumbReturn } from './types';
import { useBreadcrumb } from './use-breadcrumb';
import { BreadcrumbContextProvider } from './context/breadcrumb-context';
import { COMMON_CLASSES } from '../common/constants';
import { BREADCRUMB_CLASSES } from './constants';
import type { BreadcrumbContextValue } from './internal-types';

/**
 * Interface for Breadcrumb component instance.
 */
export interface IBreadcrumb extends BreadcrumbProps {

    /**
     * Specifies the DOM element of the Breadcrumb root.
     *
     * @private
     * @default null
     */
    element: HTMLElement | null;
}

type BreadcrumbComponentProps = BreadcrumbProps & Omit<HTMLAttributes<HTMLElement>, 'onClick' | keyof BreadcrumbProps>;

/**
 * `Breadcrumb` is the navigation landmark that describes a hierarchical trail for the current page.
 * Composes `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbCurrent`, `BreadcrumbSeparator` and `BreadcrumbIcon`.
 *
 * ```tsx
 * import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbSeparator, BreadcrumbCurrent } from '@syncfusion/react-navigations';
 *
 * export default function App() {
 *     return (
 *         <Breadcrumb aria-label='Breadcrumb'>
 *             <BreadcrumbList>
 *                 <BreadcrumbItem><BreadcrumbLink href='/'>Home</BreadcrumbLink></BreadcrumbItem>
 *                 <BreadcrumbSeparator />
 *                 <BreadcrumbItem><BreadcrumbLink href='/products'>Products</BreadcrumbLink></BreadcrumbItem>
 *                 <BreadcrumbSeparator />
 *                 <BreadcrumbItem><BreadcrumbCurrent>Details</BreadcrumbCurrent></BreadcrumbItem>
 *             </BreadcrumbList>
 *         </Breadcrumb>
 *     );
 * }
 * ```
 */
export const Breadcrumb: ForwardRefExoticComponent<BreadcrumbComponentProps & RefAttributes<IBreadcrumb>> =
    memo(forwardRef<IBreadcrumb, BreadcrumbComponentProps>((props: BreadcrumbComponentProps, ref: Ref<IBreadcrumb>) => {
        const {
            size = Size.Medium,
            disabled = false,
            onItemClick,
            unstyled = false,
            className,
            children,
            ...rest
        } = props;

        const { dir } = useProviderContext();

        useEffect((): void => {
            preRender('breadcrumb');
        }, []);

        const hookReturn: UseBreadcrumbReturn = useBreadcrumb({ size, disabled, onItemClick });

        const sizeClassName: string = useMemo((): string => {
            switch (size) {
            case Size.Small:
                return BREADCRUMB_CLASSES.SMALL;
            case Size.Large:
                return BREADCRUMB_CLASSES.LARGE;
            case Size.Medium:
            default:
                return BREADCRUMB_CLASSES.MEDIUM;
            }
        }, [size]);

        const rootClassName: string = useMemo((): string => {
            if (unstyled) {
                return className ?? '';
            }
            return [
                BREADCRUMB_CLASSES.ROOT,
                BREADCRUMB_CLASSES.DISPLAY_FLEX,
                BREADCRUMB_CLASSES.ALIGN_ITEMS_CENTER,
                sizeClassName,
                COMMON_CLASSES.CONTROL,
                dir === 'rtl' ? COMMON_CLASSES.RTL : '',
                className
            ].filter(Boolean).join(' ');
        }, [unstyled, sizeClassName, dir, className]);

        const mergedRootProps: HTMLAttributes<HTMLElement> = useMemo((): HTMLAttributes<HTMLElement> => ({
            ...hookReturn.rootProps,
            className: rootClassName
        }), [hookReturn.rootProps, rootClassName]);

        useImperativeHandle(ref, (): IBreadcrumb => ({
            size,
            disabled,
            onItemClick,
            unstyled,
            element: hookReturn.rootRef.current
        }), [size, disabled, onItemClick, unstyled, hookReturn.rootRef]);

        const providerValue: BreadcrumbContextValue = useMemo((): BreadcrumbContextValue => ({
            hook: hookReturn,
            unstyled
        }), [hookReturn, unstyled]);

        return (
            <BreadcrumbContextProvider value={providerValue}>
                <nav ref={hookReturn.rootRef as RefObject<HTMLElement>} {...mergedRootProps} {...rest}>
                    {children}
                </nav>
            </BreadcrumbContextProvider>
        );
    }));

Breadcrumb.displayName = 'Breadcrumb';
