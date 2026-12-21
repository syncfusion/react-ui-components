import { FC, CSSProperties, useMemo, useRef, JSX } from 'react';
import { useProviderContext } from '@syncfusion/react-base';
import { WorkCell as WorkCellData } from '../types/internal-interface';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useWorkCells } from '../hooks/useWorkCells';
import { CSS_CLASSES } from '../common/constants';
import useCellInteraction from '../hooks/useCellInteraction';
import { DateService } from '../services/DateService';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { getResourceRowHeightStyle } from '../utils/dimension-util';
import { useVirtualizerContext } from '../context/virtualizer-context';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { ColumnSpacer } from './column-spacer';
import { WorkCellView } from './work-cell-view';

export const WorkCells: FC<{ eventHeight?: number }> = ({ eventHeight }: { eventHeight?: number }) => {
    const { renderDates } = useSchedulerRenderDatesContext();
    const { workDays, workHours, cell, timeScale, startHour, endHour, viewType, timeFormat,
        isTimelineView, isMonthView, rowAutoHeight, maxEventsStack, inlineEditing } = useSchedulerPropsContext();
    const { locale } = useProviderContext();
    const { isGroupingEnabled, resourceRowHeights } = useResourceGroupingContext();
    const virtualizer: ReturnType<typeof useVirtualizerContext> = useVirtualizerContext();
    const verticalVirtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const { timeSlots } = useMemo(
        () => DateService.getTimelineSlots(viewType, startHour, endHour, timeScale, timeFormat, locale),
        [viewType, startHour, endHour, timeScale, timeFormat, locale]
    );
    const { workCellRows, renderCellTemplate } = useWorkCells({
        renderDates, workDays, workHours, cell, timeScale, startHour, endHour, isTimelineView, timeSlots, isMonthView, viewType
    });
    const { handleCellClick, handleCellDoubleClick, handleKeyDown } = useCellInteraction();
    const canHostInline: boolean = !!inlineEditing && !isTimelineView;
    // A custom `cell` template may read state the cache cannot see (a ref or a store behind a stable function), so its output
    // is produced on every render, as before. Element reuse applies only to the built-in cell content.
    const canReuseElements: boolean = verticalVirtualizer.enabled && !cell;

    // While the virtual window shifts, most mounted cells are unchanged. Reusing the element of an unchanged cell lets React
    // skip it without creating a new element, which is the main cost of a window step. Used only by the vertical virtualizer.
    const elementCache: React.MutableRefObject<Map<string, { deps: unknown[]; element: JSX.Element }>> = useRef(new Map());
    const nextElementCache: Map<string, { deps: unknown[]; element: JSX.Element }> = new Map();
    const renderCell: (cell: WorkCellData, colIndex: number) => JSX.Element = (cell: WorkCellData, colIndex: number): JSX.Element => {
        const deps: unknown[] = [cell.className, cell.date.getTime(), cell.endDate?.getTime(), cell.isDisabled, cell.colSpan,
            cell.dataAttributes.date, cell.dataAttributes.dateKey, cell.dataAttributes.groupIndex, colIndex,
            verticalVirtualizer.enabled, isMonthView, canHostInline, renderCellTemplate, handleCellClick, handleCellDoubleClick,
            handleKeyDown];
        const cached: { deps: unknown[]; element: JSX.Element } | undefined = canReuseElements
            ? elementCache.current.get(cell.key) : undefined;
        if (cached && cached.deps.every((dep: unknown, index: number): boolean => Object.is(dep, deps[index as number]))) {
            nextElementCache.set(cell.key, cached);
            return cached.element;
        }
        const element: JSX.Element = (
            <WorkCellView
                key={cell.key}
                cell={cell}
                colIndex={colIndex}
                ariaEnabled={verticalVirtualizer.enabled}
                isMonthView={!!isMonthView}
                canHostInline={canHostInline}
                template={renderCellTemplate(cell.date, cell.groupIndex)}
                handleCellClick={handleCellClick}
                handleCellDoubleClick={handleCellDoubleClick}
                handleKeyDown={handleKeyDown}
            />
        );
        if (canReuseElements) { nextElementCache.set(cell.key, { deps, element }); }
        return element;
    };

    const renderedRows: JSX.Element[] = workCellRows.map((row: {
        key: string;
        dataAttribute?: string;
        cells: WorkCellData[];
        horizontalPaddingStart?: number;
        horizontalPaddingEnd?: number;
    }) => {
        const groupIndex: number | undefined = row.cells[0]?.groupIndex;
        const rowHeightStyle: CSSProperties | undefined = getResourceRowHeightStyle(
            isGroupingEnabled, rowAutoHeight, resourceRowHeights, groupIndex, maxEventsStack, eventHeight, isTimelineView
        );
        const virtualRow: ReturnType<typeof useVirtualizerContext>['rows'][number] | undefined =
            virtualizer.rows.find((candidate: ReturnType<typeof useVirtualizerContext>['rows'][number]) =>
                candidate.key === `resource-${groupIndex}`);
        return (
            <div
                key={row.key}
                className={`${CSS_CLASSES.WORK_CELLS_ROW}${virtualizer.enabled ? ` ${CSS_CLASSES.TIMELINE_VIRTUAL_ROW}` : ''}`}
                data-date={row.dataAttribute}
                data-group-index={groupIndex}
                role={verticalVirtualizer.enabled ? 'row' : undefined}
                style={{
                    ...rowHeightStyle,
                    ...(virtualizer.enabled ? {
                        top: virtualRow?.start ?? 0,
                        height: virtualRow?.size
                    } : {})
                }}
            >
                <ColumnSpacer width={row.horizontalPaddingStart} />
                {row.cells.map((cell: WorkCellData, cellIndex: number) => renderCell(cell, verticalVirtualizer.startIndex + cellIndex))}
                <ColumnSpacer width={row.horizontalPaddingEnd} />
            </div>
        );
    });

    elementCache.current = nextElementCache;

    return virtualizer.enabled ? (
        <div
            className={CSS_CLASSES.VIRTUAL_TRACK}
            style={{ height: virtualizer.totalHeight }}
        >
            {renderedRows}
        </div>
    ) : (
        <>
            <ColumnSpacer height={verticalVirtualizer.rows?.paddingStart} />
            {renderedRows}
            <ColumnSpacer height={verticalVirtualizer.rows?.paddingEnd} />
        </>
    );
};

WorkCells.displayName = 'WorkCells';

export default WorkCells;
