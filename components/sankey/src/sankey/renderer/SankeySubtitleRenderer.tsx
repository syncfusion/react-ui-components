import * as React from 'react';
import { useSankeyLayout } from '../layout/LayoutContext';
import { SankeyTextBlock } from './SankeyTitleRenderer';

/**
 * Renders the subtitle block for the Sankey diagram.
 *
 * @param {Object} props - The component props.
 * @param {string} props.idPrefix - The prefix for generating element IDs.
 * @returns {React.ReactElement | null} The subtitle element or null if no subtitle is configured.
 * @private
 */
export function SankeySubtitleRenderer({ idPrefix }: { idPrefix: string }): React.ReactElement | null {
    const { titles } = useSankeyLayout();
    const subtitleBlock: (typeof titles)[number] | undefined = titles.find(
        (titleBlock: (typeof titles)[number]): boolean => titleBlock.kind === 'subtitle'
    );
    return subtitleBlock ? <SankeyTextBlock block={subtitleBlock} className="" id={`${idPrefix}_subtitle`} /> : null;
}
