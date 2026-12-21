import { Orientation } from '@syncfusion/react-base';
import { memo, useCallback, useMemo, type ButtonHTMLAttributes, type FC, type MouseEvent, type ReactNode } from 'react';
import { Button, Variant, Size } from '@syncfusion/react-buttons';
import { ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ChevronDownIcon } from '@syncfusion/react-icons';
import { useSplitterContext } from '../context/splitter-context';
import { useSplitterGutterContext } from '../context/splitter-gutter-context';
import { SPLITTER_CLASSES } from '../constants';
import type { SplitterContextValue, SplitterGutterContextValue } from '../internal-types';

/**
 * `SplitterSecondButton` is the button that collapses or restores the panel after its gutter.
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
export interface SplitterSecondButtonProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the button.
     *
     * @default -
     */
    className?: string;
}

type ISplitterSecondButtonProps = SplitterSecondButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof SplitterSecondButtonProps | 'color'>;

export const SplitterSecondButton: FC<ISplitterSecondButtonProps> = memo((props: ISplitterSecondButtonProps): ReactNode => {
    const { onClick, children, className, style, ...restProps } = props;
    const ctx: SplitterContextValue = useSplitterContext();
    const gutter: SplitterGutterContextValue = useSplitterGutterContext();
    const { style: hookStyle, onClick: hookClick, ...hookProps } = ctx.hook.getButtonProps(gutter.gutterIndex, 'second');
    const collapsed: boolean = ctx.hook.isPanelCollapsed(gutter.gutterIndex + 1);
    const horizontal: boolean = ctx.orientation === Orientation.Horizontal;

    const handleClick: (e: MouseEvent<HTMLButtonElement>) => void = useCallback((e: MouseEvent<HTMLButtonElement>): void => {
        hookClick?.(e);
        onClick?.(e);
    }, [hookClick, onClick]);

    const mergedClassName: string | undefined = useMemo((): string | undefined => {
        if (ctx.unstyled) {
            return className;
        }
        return [SPLITTER_CLASSES.BUTTON, SPLITTER_CLASSES.SECOND_BUTTON, className].filter(Boolean).join(' ');
    }, [ctx.unstyled, className]);

    let icon: ReactNode;
    if (horizontal) {
        icon = collapsed ? <ChevronLeftIcon /> : <ChevronRightIcon />;
    } else {
        icon = collapsed ? <ChevronUpIcon /> : <ChevronDownIcon />;
    }

    return (
        <Button {...restProps} {...hookProps} variant={Variant.Outlined} size={Size.Small}
            className={mergedClassName} aria-label={restProps['aria-label'] ?? hookProps['aria-label']}
            style={{ ...hookStyle, ...style }} onClick={handleClick} icon={children ? null : icon}>
            {children}
        </Button>
    );
});

SplitterSecondButton.displayName = 'SplitterSecondButton';
