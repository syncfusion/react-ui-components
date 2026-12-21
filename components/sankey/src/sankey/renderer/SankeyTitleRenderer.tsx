import * as React from 'react';
import type { SankeyTextBlockLayout } from '../layout/Layout-helper';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import { measureText } from '../utils/helper';

/**
 * Renders a text block element (title or subtitle) with optional background and border.
 *
 * This shared renderer handles text wrapping, alignment, and styling for both
 * title and subtitle components within the Sankey diagram.
 *
 * @param {Object} props - The component props.
 * @param {SankeyTextBlockLayout} props.block - The text block layout and styling information.
 * @param {string} props.className - Optional CSS class name for the group element.
 * @param {string} props.id - The element ID for accessibility and targeting.
 * @returns {React.ReactElement} The SVG group element containing the text block.
 * @private
 */
export function SankeyTextBlock(
    { block, className, id }: { block: SankeyTextBlockLayout; className: string; id: string }
): React.ReactElement {
    const { root, theme } = useSankey();
    const [isFocused, setIsFocused] = React.useState<boolean>(false);
    const role: string = block.props.accessibility?.role || 'heading';
    const { props, font, lines, lineHeight } = block;
    const pad: number = props.background || (props.border?.width ?? 0) > 0 ? 4 : 0;
    const hasBox: boolean = !!props.background || (props.border?.width ?? 0) > 0;
    const fontSize: number = parseFloat(font.fontSize) || 14;
    const textWidth: number = Math.max(...lines.map((line: string) => measureText(line, font).width));
    const focusWidth: number = hasBox ? block.width : textWidth;
    const focusX: number = hasBox ? 0 : block.textX - (
        block.anchor === 'middle' ? textWidth / 2 : block.anchor === 'end' ? textWidth : 0
    );
    const focusable: boolean = root.accessibility?.focusable !== false && props.accessibility?.focusable !== false;
    const tabIndexValue: number | undefined = focusable ? (props.accessibility?.tabIndex ?? 0) : undefined;

    /**
     * Prevents mouse interaction from moving focus to the title or subtitle.
     * Keyboard navigation through Tab and Shift+Tab remains supported.
     *
     * @param {React.MouseEvent<SVGGElement>} event - The mouse-down event.
     * @returns {void}
     * @private
     */
    const handleMouseDown: (event: React.MouseEvent<SVGGElement>) => void = (
        event: React.MouseEvent<SVGGElement>
    ): void => {
        if (focusable) {
            event.preventDefault();
        }
    };

    return (
        <g
            id={id}
            {...(className ? { className } : {})}
            transform={block.transform}
            role={role}
            aria-level={role === 'heading' ? (block.kind === 'title' ? 2 : 3) : undefined}
            aria-label={props.accessibility?.ariaLabel || props.text}
            tabIndex={tabIndexValue}
            focusable={focusable ? 'true' : 'false'}
            style={{ outline: 'none' }}
            onMouseDown={handleMouseDown}
            onFocus={() => setIsFocused(focusable)}
            onBlur={() => setIsFocused(false)}
        >
            {hasBox && (
                <rect
                    x={0}
                    y={0}
                    width={block.width}
                    height={block.height}
                    fill={props.background || 'transparent'}
                    stroke={props.border?.color || 'transparent'}
                    strokeWidth={props.border?.width ?? 0}
                    strokeOpacity={props.border?.opacity ?? 1}
                    strokeDasharray={props.border?.dashArray || undefined}
                />
            )}
            {isFocused && (
                <rect
                    className="e-sankey-title-focus"
                    x={focusX - 12}
                    y={-1}
                    width={focusWidth + 24}
                    height={block.height + 2}
                    fill="none"
                    stroke={root.focusOutline.color || theme.focusColor}
                    strokeWidth={root.focusOutline.width}
                    pointerEvents="none"
                />
            )}
            <text
                fill={block.color}
                opacity={props.opacity ?? 1}
                fontFamily={font.fontFamily}
                fontSize={font.fontSize}
                fontWeight={font.fontWeight}
                fontStyle={font.fontStyle.toLowerCase()}
                textAnchor={block.anchor}
            >
                {lines.map((line: string, i: number): React.ReactNode => (
                    <tspan key={i} x={block.textX} y={pad + i * lineHeight + (lineHeight + fontSize * 0.7) / 2}>
                        {line}
                    </tspan>
                ))}
            </text>
        </g>
    );
}

/**
 * Renders the title block for the Sankey diagram.
 *
 * @param {Object} props - The component props.
 * @param {string} props.idPrefix - The prefix for generating element IDs.
 * @returns {React.ReactElement | null} The title element or null if no title is configured.
 * @private
 */
export function SankeyTitleRenderer(
    { idPrefix }: { idPrefix: string }
): React.ReactElement | null {
    const { titles } = useSankeyLayout();
    const titleBlock: (typeof titles)[number] | undefined = titles.find(
        (textBlock: (typeof titles)[number]): boolean => textBlock.kind === 'title'
    );
    return titleBlock ? <SankeyTextBlock block={titleBlock} className="" id={`${idPrefix}_title`} /> : null;
}
