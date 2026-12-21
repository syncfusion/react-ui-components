import * as React from 'react';
import { useSankey } from '../layout/SankeyProvider';

/**
 * Renders a no-data message when the Sankey diagram has no data to display.
 *
 * Displays a customizable message or template centered in the chart area.
 *
 * @returns {React.ReactElement} The no-data message container.
 * @private
 */
export function NoDataTemplateRenderer(): React.ReactElement {
    const { root, theme } = useSankey();
    const noDataTemplate: React.ReactNode | (() => React.ReactNode) = root.noDataTemplate;
    let content: React.ReactNode;
    if (typeof noDataTemplate === 'function') {content = (noDataTemplate as () => React.ReactNode)(); }
    else if (noDataTemplate !== undefined && noDataTemplate !== null && noDataTemplate !== '') {content = noDataTemplate as React.ReactNode; }
    else {content = 'No data to display'; }
    return (
        <div
            role="status"
            style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: theme.noDataColor,
                fontFamily: theme.labelFont.fontFamily,
                fontSize: theme.labelFont.fontSize,
                pointerEvents: 'none'
            }}
        >
            {content}
        </div>
    );
}
