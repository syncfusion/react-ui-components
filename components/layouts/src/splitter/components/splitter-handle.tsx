import { Orientation } from '@syncfusion/react-base';
import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { ResizerHorizontalIcon, ResizerVerticalIcon } from '@syncfusion/react-icons';
import { useSplitterContext } from '../context/splitter-context';
import { useSplitterGutterContext } from '../context/splitter-gutter-context';
import { SPLITTER_CLASSES } from '../constants';
import type { SplitterContextValue, SplitterGutterContextValue } from '../internal-types';

/**
 * `SplitterHandle` is the draggable grip between two panels that resizes them.
 *
 * ```tsx
 * import { Splitter, SplitterPanel, SplitterGutter, SplitterHandle } from '@syncfusion/react-layouts';
 *
 * export default function App() {
 *     return (
 *         <Splitter>
 *             <SplitterPanel>Left</SplitterPanel>
 *             <SplitterGutter>
 *                 <SplitterHandle />
 *             </SplitterGutter>
 *             <SplitterPanel>Right</SplitterPanel>
 *         </Splitter>
 *     );
 * }
 * ```
 */
export interface SplitterHandleProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the handle.
     *
     * @default -
     */
    className?: string;
}

type ISplitterHandleProps = SplitterHandleProps & Omit<HTMLAttributes<HTMLDivElement>, keyof SplitterHandleProps>;

export const SplitterHandle: FC<ISplitterHandleProps> = memo((props: ISplitterHandleProps): ReactNode => {
    const { children, className, style, ...restProps } = props;
    const ctx: SplitterContextValue = useSplitterContext();
    const gutter: SplitterGutterContextValue = useSplitterGutterContext();
    const { style: hookStyle, ...hookProps } = ctx.hook.getHandleProps(gutter.gutterIndex, gutter.resizable);
    const horizontal: boolean = ctx.orientation === Orientation.Horizontal;

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            SPLITTER_CLASSES.HANDLE,
            SPLITTER_CLASSES.CONTENT_CENTER,
            gutter.resizable ? '' : SPLITTER_CLASSES.GUTTER_DISABLED,
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, gutter.resizable, className]);

    return (
        <div {...restProps} {...hookProps} className={mergedClassName} style={{ ...hookStyle, ...style }}>
            {children ?? (horizontal ? <ResizerVerticalIcon /> : <ResizerHorizontalIcon />)}
        </div>
    );
});

SplitterHandle.displayName = 'SplitterHandle';
