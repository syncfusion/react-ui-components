import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import type { SankeySize } from '../base/interfaces';
import type { SankeyTemplateContent } from '../utils/template';
import { sanitizeHtml } from '../utils/helper';

/** @private */
export interface SankeyMeasureItem {
    key: string;
    content: SankeyTemplateContent;
    style?: React.CSSProperties;
}

/**
 * Measures HTML and React templates used in the Sankey diagram during the measuring phase.
 *
 * Renders templates off-screen, reads their dimensions, and reports changes to the layout.
 * This allows the layout to reserve space before the visible render pass.
 *
 * @param {Object} props - The component props.
 * @param {SankeyMeasureItem[]} props.items - The template items to measure.
 * @param {Function} props.onMeasure - Callback with measured sizes for each item.
 * @returns {React.ReactElement | null} The hidden measurement container or null if no items.
 * @private
 */
export function TemplateMeasurer({
    items,
    onMeasure
}: {
    items: SankeyMeasureItem[];
    onMeasure: (sizes: Map<string, SankeySize>) => void;
}): React.ReactElement | null {
    const ref: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const last: React.RefObject<string> = useRef('');

    useLayoutEffect(() => {
        const host: HTMLDivElement | null = ref.current;
        const sizes: Map<string, SankeySize> = new Map<string, SankeySize>();
        if (host) {
            host.querySelectorAll<HTMLElement>('[data-measure-key]').forEach((el: HTMLElement) => {
                const r: DOMRect = el.getBoundingClientRect();
                sizes.set(el.dataset['measureKey'] as string, { width: Math.ceil(r.width), height: Math.ceil(r.height) });
            });
        }
        const signature: string = JSON.stringify([...sizes]);
        if (signature !== last.current) {
            last.current = signature;
            onMeasure(sizes);
        }
    });

    if (!items.length) {
        return null;
    }

    return (
        <div
            ref={ref}
            aria-hidden="true"
            className="e-sankey-measure"
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                visibility: 'hidden',
                pointerEvents: 'none',
                zIndex: -1
            }}
        >
            {items.map((item: SankeyMeasureItem) =>
                item.content ? (
                    <div
                        key={item.key}
                        data-measure-key={item.key}
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            width: 'max-content',
                            ...item.style
                        }}
                    >
                        {item.content.html !== undefined
                            ? <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content.html) }} />
                            : item.content.node}
                    </div>
                ) : null
            )}
        </div>
    );
}

/**
 * Renders resolved template content inside an SVG foreignObject element.
 *
 * @param {Object} props - The component props.
 * @param {number} props.x - The x-coordinate of the foreign object.
 * @param {number} props.y - The y-coordinate of the foreign object.
 * @param {SankeySize} props.size - The dimensions of the foreign object.
 * @param {SankeyTemplateContent} props.content - The template content to render.
 * @param {React.CSSProperties} [props.style] - Optional CSS styles.
 * @param {string} [props.className] - Optional CSS class name.
 * @param {number} [props.opacity] - Optional opacity value.
 * @returns {React.ReactElement | null} The foreign object element or null if no content.
 * @private
 */
export function SvgTemplate({
    x,
    y,
    size,
    content,
    style,
    className,
    opacity
}: {
    x: number;
    y: number;
    size: SankeySize;
    content: SankeyTemplateContent;
    style?: React.CSSProperties;
    className?: string;
    opacity?: number;
}): React.ReactElement | null {
    if (!content) {return null; }
    return (
        <foreignObject
            className={className}
            x={x}
            y={y}
            width={Math.max(1, size.width)}
            height={Math.max(1, size.height)}
            opacity={opacity}
            style={{ overflow: 'visible', pointerEvents: 'none' }}
        >
            <div style={{ width: 'max-content', ...style }}>
                {content.html !== undefined ? <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(content.html) }} /> : content.node}
            </div>
        </foreignObject>
    );
}
