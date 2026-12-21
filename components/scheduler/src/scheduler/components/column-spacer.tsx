import { FC } from 'react';

/**
 * Props of the column spacer.
 *
 * @private
 */
interface ColumnSpacerProps {
    /**
     * Width in pixels of the unmounted columns the spacer stands for. Nothing is rendered unless it is positive.
     */
    width?: number;

    /**
     * Height in pixels of the unmounted time-slot rows the spacer stands for. Used instead of `width` on the row axis.
     */
    height?: number;
}

/**
 * Keeps the full logical track size where resource columns (`width`) or time-slot rows (`height`) are not mounted.
 *
 * @private
 * @param {ColumnSpacerProps} props The spacer size.
 * @returns {JSX.Element | null} A hidden fixed-size element, or `null` when there is nothing to fill.
 */
export const ColumnSpacer: FC<ColumnSpacerProps> = ({ width, height }: ColumnSpacerProps) => {
    if (height > 0) { return <div aria-hidden='true' style={{ height }} />; }
    return width > 0 ? <div aria-hidden='true' style={{ flex: `0 0 ${width}px`, width }} /> : null;
};
