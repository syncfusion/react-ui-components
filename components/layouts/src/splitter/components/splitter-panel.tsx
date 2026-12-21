import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useStableId } from '@syncfusion/react-base';
import { useSplitterContext } from '../context/splitter-context';
import { SPLITTER_CLASSES, PANEL_ID_PREFIX } from '../constants';
import type { SplitterContextValue } from '../internal-types';

/**
 * `SplitterPanel` is one resizable pane of the `Splitter`.
 *
 * ```tsx
 * import { Splitter, SplitterPanel, SplitterGutter } from '@syncfusion/react-layouts';
 *
 * export default function App() {
 *     return (
 *         <Splitter defaultSizes={['30%', '70%']}>
 *             <SplitterPanel minSize={100}>Left</SplitterPanel>
 *             <SplitterGutter />
 *             <SplitterPanel>Right</SplitterPanel>
 *         </Splitter>
 *     );
 * }
 * ```
 */
export interface SplitterPanelProps {
    /**
     * Specifies the identity of the panel.
     *
     * @default -
     */
    value?: string;

    /**
     * Specifies the minimum size of the panel, in pixels or percentage.
     *
     * @default -
     */
    minSize?: string | number;

    /**
     * Specifies the maximum size of the panel, in pixels or percentage.
     *
     * @default -
     */
    maxSize?: string | number;

    /**
     * Specifies the size in pixels the panel collapses to. Collapse and restore ignore `minSize` and `maxSize`.
     *
     * @default -
     */
    collapsedSize?: number;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the panel.
     *
     * @default -
     */
    className?: string;
}

type ISplitterPanelProps = SplitterPanelProps & Omit<HTMLAttributes<HTMLDivElement>, keyof SplitterPanelProps>;

export const SplitterPanel: FC<ISplitterPanelProps> = memo((props: ISplitterPanelProps): ReactNode => {
    const { value, minSize, maxSize, collapsedSize = 0, children, className, style, ...restProps } = props;
    const ctx: SplitterContextValue = useSplitterContext();
    const generatedId: string = useStableId(PANEL_ID_PREFIX);
    const panelId: string = value ?? generatedId;
    const { style: hookStyle, ...hookProps } = ctx.hook.getPanelProps(panelId, minSize, maxSize, collapsedSize);
    const collapsed: boolean = ctx.hook.state.collapsed.get(panelId) === true;

    const mergedClassName: string = useMemo((): string => {
        if (ctx.unstyled) {
            return className ?? '';
        }
        return [
            SPLITTER_CLASSES.PANEL,
            collapsed ? SPLITTER_CLASSES.COLLAPSED : '',
            className
        ].filter(Boolean).join(' ');
    }, [ctx.unstyled, collapsed, className]);

    return (
        <div {...restProps} {...hookProps} className={mergedClassName} style={{ ...hookStyle, ...style }}>
            {children}
        </div>
    );
});

SplitterPanel.displayName = 'SplitterPanel';
