import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, type ForwardRefExoticComponent, type HTMLAttributes, type Ref, type RefAttributes } from 'react';
import { Orientation, preRender, useProviderContext } from '@syncfusion/react-base';
import { SplitterProps, UseReturnType } from './types';
import type { SplitterContextValue } from './internal-types';
import { useSplitter } from './use-splitter';
import { SplitterContextProvider } from './context/splitter-context';
import { SPLITTER_CLASSES } from './constants';

/**
 * Interface for Splitter component instance.
 */
export interface ISplitter extends SplitterProps {

    /**
     * Specifies the DOM element of the Splitter.
     *
     * @private
     * @default null
     */
    element: HTMLDivElement | null;
}

type SplitterComponentProps = SplitterProps & Omit<HTMLAttributes<HTMLDivElement>, keyof SplitterProps>;

/**
 * The Splitter divides its container into resizable, collapsible panes separated by draggable gutters. Panels and gutters are siblings that
 * the consumer composes; sizes can be controlled or uncontrolled, in pixels or percentages.
 *
 * ```typescript
 * import { Splitter, SplitterPanel, SplitterGutter, SplitterHandle, SplitterFirstButton, SplitterSecondButton } from '@syncfusion/react-layouts';
 *
 * export default function App() {
 *     return (
 *         <Splitter defaultSizes={['30%', '70%']} style={{ height: 300 }}>
 *             <SplitterPanel minSize={100}>Left</SplitterPanel>
 *             <SplitterGutter>
 *                 <SplitterFirstButton />
 *                 <SplitterHandle />
 *                 <SplitterSecondButton />
 *             </SplitterGutter>
 *             <SplitterPanel>Right</SplitterPanel>
 *         </Splitter>
 *     );
 * }
 * ```
 */
export const Splitter: ForwardRefExoticComponent<SplitterComponentProps & RefAttributes<ISplitter>> =
    memo(forwardRef<ISplitter, SplitterComponentProps>((props: SplitterComponentProps, ref: Ref<ISplitter>) => {
        const {
            orientation = Orientation.Horizontal,
            sizes,
            defaultSizes,
            onResize,
            onCollapse,
            unstyled = false,
            className,
            style,
            children,
            ...rest
        } = props;

        const { dir } = useProviderContext();

        useEffect(() => {
            preRender('splitter');
        }, []);

        const hookReturn: UseReturnType = useSplitter({ orientation, sizes, defaultSizes, onResize, onCollapse });

        const rootClassName: string = useMemo((): string => {
            if (unstyled) {
                return className ?? '';
            }
            return [
                SPLITTER_CLASSES.ROOT,
                orientation === Orientation.Vertical ? SPLITTER_CLASSES.VERTICAL : SPLITTER_CLASSES.HORIZONTAL,
                SPLITTER_CLASSES.CONTROL,
                dir === 'rtl' ? SPLITTER_CLASSES.RTL : '',
                className
            ].filter(Boolean).join(' ');
        }, [unstyled, orientation, dir, className]);

        const { rootProps, rootRef } = hookReturn;
        const mergedRootProps: HTMLAttributes<HTMLDivElement> = useMemo(() => ({
            ...rootProps,
            className: rootClassName,
            style: { ...rootProps.style, ...style }
        }), [rootProps, rootClassName, style]);

        useImperativeHandle(ref, (): ISplitter => ({
            orientation,
            sizes,
            defaultSizes,
            onResize,
            onCollapse,
            unstyled,
            element: rootRef.current
        }), [orientation, sizes, defaultSizes, onResize, onCollapse, unstyled, rootRef]);

        const providerValue: SplitterContextValue = useMemo(() => ({
            hook: hookReturn,
            orientation,
            unstyled
        }), [hookReturn, orientation, unstyled]);

        return (
            <SplitterContextProvider value={providerValue}>
                <div {...rest} {...mergedRootProps}>
                    {children}
                </div>
            </SplitterContextProvider>
        );
    }));

Splitter.displayName = 'Splitter';
