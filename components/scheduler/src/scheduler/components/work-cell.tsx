import { FC, ReactNode, MouseEvent, KeyboardEvent, CSSProperties, JSX } from 'react';
import { WorkCell as WorkCellData } from '../types/internal-interface';
import { buildInlineCellKey, useSchedulerInlineEditSelector } from '../context/scheduler-inline-edit-context';
import type { InlineEditTarget } from '../context/scheduler-inline-edit-context';
import { CSS_CLASSES } from '../common/constants';
import { InlineAppointment } from './inline-appointment';

interface WorkCellProps {
    cell: WorkCellData;
    cellStyle?: CSSProperties;
    /** False when this surface never hosts an inline cell editor. */
    canHostInline: boolean;
    /** Grid role of the cell, when the vertical virtualizer exposes columns. */
    role?: string;
    /** Index of the cell inside the visible columns. */
    ariaColIndex?: number;
    onClick: (e: MouseEvent<HTMLElement>) => void;
    onDoubleClick: (e: MouseEvent<HTMLElement>) => void;
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
    children?: ReactNode;
}

/**
 * One work cell. It subscribes to its own inline-edit key only, so starting or ending an edit
 * re-renders just the cell that hosts the editor.
 *
 * @param {WorkCellProps} props - Component props.
 * @returns {HTMLElement} The work cell.
 * @private
 */
export const WorkCell: FC<WorkCellProps> = (
    { cell, cellStyle, canHostInline, role, ariaColIndex, onClick, onDoubleClick, onKeyDown, children }: WorkCellProps
): JSX.Element => {
    const isInlineEditing: boolean = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): boolean => active?.kind === 'cell'
            && active.key === buildInlineCellKey('work', cell.date, cell.dataAttributes.groupIndex),
        canHostInline
    );
    return (
        <div
            className={[cell.className, isInlineEditing ? CSS_CLASSES.INLINE_EDIT_HOST : null].filter(Boolean).join(' ')}
            style={cellStyle}
            data-date={cell.dataAttributes.date}
            data-date-key={cell.dataAttributes.dateKey}
            data-group-index={cell.dataAttributes.groupIndex}
            aria-disabled={cell.isDisabled ? true : undefined}
            role={role}
            aria-colindex={ariaColIndex}
            onClick={onClick}
            onDoubleClick={onDoubleClick}
            onKeyDown={onKeyDown}
        >
            {children}
            {isInlineEditing && (
                <InlineAppointment groupIndex={cell.dataAttributes.groupIndex} className={CSS_CLASSES.INLINE_CELL} />
            )}
        </div>
    );
};

WorkCell.displayName = 'WorkCell';
