import { Children, isValidElement, memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useStableId } from '@syncfusion/react-base';
import { useSplitterContext } from '../context/splitter-context';
import { SplitterGutterContextProvider } from '../context/splitter-gutter-context';
import { SplitterHandle } from './splitter-handle';
import { SplitterSecondButton } from './splitter-second-button';
import { SPLITTER_CLASSES, GUTTER_ID_PREFIX } from '../constants';
import type { SplitterContextValue, SplitterGutterContextValue } from '../internal-types';

/**
 * `SplitterGutter` is the divider between two panels that holds the handle and the collapse buttons.
 *
 * ```tsx
 * import { Splitter, SplitterPanel, SplitterGutter, SplitterHandle, SplitterFirstButton, SplitterSecondButton } from '@syncfusion/react-layouts';
 *
 * export default function App() {
 *     return (
 *         <Splitter>
 *             <SplitterPanel>Left</SplitterPanel>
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
export interface SplitterGutterProps {
    /**
     * Specifies whether the adjacent panels can be resized by drag and keyboard.
     * When `false`, the handle is not focusable and resizing is disabled.
     *
     * @default true
     */
    resizable?: boolean;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the gutter.
     *
     * @default -
     */
    className?: string;
}

type ISplitterGutterProps = SplitterGutterProps & Omit<HTMLAttributes<HTMLDivElement>, keyof SplitterGutterProps>;

const isType: (child: ReactNode, type: unknown) => boolean = (child: ReactNode, type: unknown): boolean =>
    isValidElement(child) && child.type === type;

const arrange: (children: ReactNode) => ReactNode[] = (children: ReactNode): ReactNode[] => {
    const items: ReactNode[] = Children.toArray(children);
    if (items.some((child: ReactNode): boolean => isType(child, SplitterHandle))) {
        return items;
    }
    const index: number = items.findIndex((child: ReactNode): boolean => isType(child, SplitterSecondButton));
    const handle: ReactNode = <SplitterHandle key="sf-splitter-default-handle" />;
    if (index < 0) {
        return [...items, handle];
    }
    return [...items.slice(0, index), handle, ...items.slice(index)];
};

export const SplitterGutter: FC<ISplitterGutterProps> = memo((props: ISplitterGutterProps): ReactNode => {
    const { resizable = true, children, className, style, ...restProps } = props;
    const ctx: SplitterContextValue = useSplitterContext();
    const gutterId: string = useStableId(GUTTER_ID_PREFIX);
    const { style: hookStyle, ...hookProps } = ctx.hook.getGutterProps(gutterId);
    const gutterIndex: number = ctx.hook.getGutterIndex(gutterId);

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            SPLITTER_CLASSES.GUTTER,
            SPLITTER_CLASSES.CONTENT_CENTER,
            resizable ? '' : SPLITTER_CLASSES.GUTTER_DISABLED,
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, resizable, className]);

    const contextValue: SplitterGutterContextValue = useMemo(() => ({ gutterIndex, resizable }), [gutterIndex, resizable]);

    return (
        <SplitterGutterContextProvider value={contextValue}>
            <div {...restProps} {...hookProps} className={mergedClassName} style={{ ...hookStyle, ...style }}>
                {arrange(children)}
            </div>
        </SplitterGutterContextProvider>
    );
});

SplitterGutter.displayName = 'SplitterGutter';
