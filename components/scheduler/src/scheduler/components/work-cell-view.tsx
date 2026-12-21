import { MouseEvent, KeyboardEvent, FC, CSSProperties, memo, ReactNode } from 'react';
import { WorkCell as WorkCellData } from '../types/internal-interface';
import useCellInteraction from '../hooks/useCellInteraction';
import { WorkCell } from './work-cell';

interface WorkCellViewProps {
    cell: WorkCellData;
    colIndex: number;
    ariaEnabled: boolean;
    isMonthView: boolean;
    canHostInline: boolean;
    template: ReactNode;
    handleCellClick: ReturnType<typeof useCellInteraction>['handleCellClick'];
    handleCellDoubleClick: ReturnType<typeof useCellInteraction>['handleCellDoubleClick'];
    handleKeyDown: ReturnType<typeof useCellInteraction>['handleKeyDown'];
}

/**
 * One work cell. Memoized so a cell that stays mounted while the virtual window shifts is not re-rendered:
 * `WorkCells` rebuilds the cell objects on every shift, so the comparison is by value.
 *
 * @private
 */
export const WorkCellView: FC<WorkCellViewProps> = memo(({ cell, colIndex, ariaEnabled, isMonthView, canHostInline, template,
    handleCellClick, handleCellDoubleClick, handleKeyDown }: WorkCellViewProps) => {
    const colSpan: number = Math.max(1, cell.colSpan ?? 1);
    const cellStyle: CSSProperties | undefined = colSpan > 1
        ? ({ '--sf-scheduler-col-span': colSpan } as CSSProperties)
        : undefined;
    return (
        <WorkCell
            cell={cell}
            cellStyle={cellStyle}
            canHostInline={canHostInline}
            role={ariaEnabled ? 'gridcell' : undefined}
            ariaColIndex={ariaEnabled ? colIndex + 1 : undefined}
            onClick={(e: MouseEvent<HTMLElement>) =>
                handleCellClick(e, cell.date, isMonthView, cell.endDate)}
            onDoubleClick={(e: MouseEvent<HTMLElement>) =>
                handleCellDoubleClick(e, cell.date, isMonthView, cell.endDate)}
            onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
                handleKeyDown(e, cell.date, isMonthView, cell.endDate);
            }}
        >
            {template}
        </WorkCell>
    );
}, (prev: WorkCellViewProps, next: WorkCellViewProps): boolean =>
    prev.cell.className === next.cell.className && prev.cell.date.getTime() === next.cell.date.getTime() &&
    prev.cell.endDate?.getTime() === next.cell.endDate?.getTime() && prev.cell.isDisabled === next.cell.isDisabled &&
    prev.cell.colSpan === next.cell.colSpan && prev.cell.dataAttributes.date === next.cell.dataAttributes.date &&
    prev.cell.dataAttributes.dateKey === next.cell.dataAttributes.dateKey &&
    prev.cell.dataAttributes.groupIndex === next.cell.dataAttributes.groupIndex &&
    prev.colIndex === next.colIndex && prev.ariaEnabled === next.ariaEnabled && prev.isMonthView === next.isMonthView &&
    prev.canHostInline === next.canHostInline &&
    prev.template === next.template && prev.handleCellClick === next.handleCellClick &&
    prev.handleCellDoubleClick === next.handleCellDoubleClick && prev.handleKeyDown === next.handleKeyDown);
WorkCellView.displayName = 'WorkCellView';
