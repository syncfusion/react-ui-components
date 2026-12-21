import { useCallback, useMemo, JSX, ReactNode } from 'react';
import { isNullOrUndefined } from '@syncfusion/react-base';
import { DateService, MINUTES_PER_HOUR } from '../services/DateService';
import { TimeScaleProps, WorkHoursProps, SchedulerCellProps } from '../types/scheduler-types';
import { View } from '../types/enums';
import { CellData, TimelineSlot, BuildTimelineCells, WorkCell } from '../types/internal-interface';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { SchedulerHeaderRowsType, useSchedulerHeaderRowsContext } from '../context/scheduler-header-rows-context';
import { ResourceGroupingService, ResourceLevel, TimelineResourceRowMeta } from '../services/ResourceGroupingService';
import { CSS_CLASSES } from '../common/constants';
import { useVirtualizerContext, useEffectiveResourceRows } from '../context/virtualizer-context';
import { BASE_COLUMN_WIDTH } from '../services/EventService';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { VerticalRange } from '../virtualization/vertical-range';

/** A mounted vertical-view column. */
interface VerticalColumn {
    date: Date;
    dateIndex: number;
}

/**
 * Interface for the props accepted by useWorkCells hook
 */
interface UseWorkCellsProps {
    /**
     * The dates to render
     */
    renderDates: Date[];

    /**
     * The work days configuration
     */
    workDays: number[];

    /**
     * The work hours configuration
     */
    workHours: WorkHoursProps;

    /**
     * The custom template for cells
     */
    cell?: (props: SchedulerCellProps) => ReactNode;

    /**
     * The time scale configuration
     */
    timeScale: TimeScaleProps;

    /**
     * The start hour of the scheduler
     */
    startHour: string;

    /**
     * The end hour of the scheduler
     */
    endHour: string;

    /**
     * Whether it is a timeline view
     */
    isTimelineView?: boolean;

    /**
     * The time slots for timeline view
     */
    timeSlots?: TimelineSlot[];

    /**
     * Whether it is a month view
     */
    isMonthView?: boolean;

    /**
     * Active view type. Timeline year month cells differ from day/slot cells (T-030).
     */
    viewType?: View;
}

/**
 * Interface for the result of useWorkCells hook
 */
interface UseWorkCellsResult {
    /**
     * Processed work cell rows
     */
    workCellRows: {
        key: string;
        dataAttribute?: string;
        cells: WorkCell[];
        horizontalPaddingStart?: number;
        horizontalPaddingEnd?: number;
    }[];

    /** Full logical width of the timeline work-cell track. */
    horizontalWidth: number;

    /**
     * Function to render the cell template; the template type is always `workCell`, with `groupIndex` when grouping is on.
     */
    renderCellTemplate: (date: Date, groupIndex?: number) => JSX.Element | null;
}

/**
 * Custom hook to process work cells and provide related functionalities
 *
 * @param {UseWorkCellsProps} props - The props for work cells
 * @returns {UseWorkCellsResult} Processed cells data and related functions
 * @private
 */
export const useWorkCells: (props: UseWorkCellsProps) => UseWorkCellsResult = (props: UseWorkCellsProps): UseWorkCellsResult => {
    const {
        renderDates,
        workDays,
        workHours,
        cell,
        timeScale,
        startHour,
        endHour,
        isTimelineView,
        timeSlots,
        isMonthView,
        viewType
    } = props;

    const { hours: startHours, minutes: startMinutes } = DateService.parseTimeString(startHour || '00:00');
    const { hours: endHours, minutes: endMinutes } = endHour === '24:00'
        ? { hours: 24, minutes: 0 } : DateService.parseTimeString(endHour || '24:00');

    const { isGroupingEnabled, columnLevels, leafResources } = useResourceGroupingContext();
    const virtualizer: ReturnType<typeof useVirtualizerContext> = useVirtualizerContext();
    const effectiveResourceHeaders: TimelineResourceRowMeta[] = useEffectiveResourceRows();
    const { timezone, dateRange } = useSchedulerPropsContext();
    const columnLastLevelData: CellData[] = useMemo((): CellData[] => isGroupingEnabled && !isTimelineView && columnLevels.length > 0
        ? columnLevels[columnLevels.length - 1]
        : [], [isGroupingEnabled, isTimelineView, columnLevels]);

    const headerRowsInfo: SchedulerHeaderRowsType = useSchedulerHeaderRowsContext();
    const headerLastLevelData: CellData[] = (isTimelineView && headerRowsInfo && headerRowsInfo.headerLastLevel.length > 0)
        ? headerRowsInfo.headerLastLevel : [];
    const effectiveLastLevelData: CellData[] = columnLastLevelData.length > 0
        ? columnLastLevelData : headerLastLevelData;
    const effectiveRenderDates: Date[] = useMemo((): Date[] => {
        return columnLastLevelData.length > 0
            ? columnLastLevelData.map((cell: CellData) => cell.date as Date)
            : renderDates;
    }, [columnLastLevelData, renderDates]);
    const verticalVirtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const verticalColumns: { date: Date; dateIndex: number }[] = useMemo(() => {
        const all: { date: Date; dateIndex: number }[] =
            effectiveRenderDates.map((date: Date, dateIndex: number) => ({ date, dateIndex }));
        return verticalVirtualizer.enabled && !isTimelineView
            ? all.slice(verticalVirtualizer.startIndex, verticalVirtualizer.endIndex + 1)
            : all;
    }, [effectiveRenderDates, verticalVirtualizer.enabled, verticalVirtualizer.startIndex, verticalVirtualizer.endIndex, isTimelineView]);
    const verticalPaddingStart: number | undefined =
        verticalVirtualizer.enabled && !isTimelineView ? verticalVirtualizer.paddingStart : undefined;
    const verticalPaddingEnd: number | undefined =
        verticalVirtualizer.enabled && !isTimelineView ? verticalVirtualizer.paddingEnd : undefined;
    const horizontalStartPx: number = virtualizer.horizontalScrollOffset ?? 0;
    const horizontalEndPx: number = horizontalStartPx + (virtualizer.horizontalViewportWidth ?? 0);
    const horizontalOverscanPx: number = BASE_COLUMN_WIDTH * (virtualizer.horizontalOverscan ?? 0);
    const horizontalRange: {
        totalWidth: number;
        startIndex: number;
        endIndex: number;
        paddingStart: number;
        paddingEnd: number;
    } = useMemo(() => {
        let totalWidth: number = 0;
        let startIndex: number = 0;
        let endIndex: number = effectiveLastLevelData.length - 1;
        let hasFoundStart: boolean = false;
        effectiveLastLevelData.forEach((cell: CellData, index: number) => {
            const cellWidth: number = BASE_COLUMN_WIDTH * Math.max(1, cell.colSpan ?? 1);
            const cellEnd: number = totalWidth + cellWidth;
            if (virtualizer.enabled && horizontalEndPx > 0 && cellEnd > horizontalStartPx - horizontalOverscanPx && !hasFoundStart) {
                startIndex = index;
                hasFoundStart = true;
            }
            if (!virtualizer.enabled || horizontalEndPx <= 0 || totalWidth < horizontalEndPx + horizontalOverscanPx) {
                endIndex = index;
            }
            totalWidth = cellEnd;
        });
        return {
            totalWidth,
            startIndex,
            endIndex,
            paddingStart: effectiveLastLevelData.slice(0, startIndex).reduce(
                (width: number, cell: CellData) => width + BASE_COLUMN_WIDTH * Math.max(1, cell.colSpan ?? 1), 0
            ),
            paddingEnd: effectiveLastLevelData.slice(endIndex + 1).reduce(
                (width: number, cell: CellData) => width + BASE_COLUMN_WIDTH * Math.max(1, cell.colSpan ?? 1), 0
            )
        };
    }, [effectiveLastLevelData, horizontalEndPx, horizontalOverscanPx, horizontalStartPx, virtualizer.enabled]);
    const horizontalColumns: { cell: CellData; index: number }[] = effectiveLastLevelData
        .slice(horizontalRange.startIndex, horizontalRange.endIndex + 1)
        .map((cell: CellData, index: number) => ({ cell, index: index + horizontalRange.startIndex }));

    const renderCellTemplate: (date: Date, groupIndex?: number) => JSX.Element | null = useCallback(
        (date: Date, groupIndex?: number): JSX.Element | null => {
            if (!cell) { return null; }
            return cell({ date, type: 'workCell', ...(groupIndex !== undefined ? { groupIndex } : {}) }) as JSX.Element;
        }, [cell]);

    const resourceWorkHours: Map<number, WorkHoursProps> = useMemo(() => {
        const resourceWorkHourMap: Map<number, WorkHoursProps> = new Map<number, WorkHoursProps>();
        if (isGroupingEnabled && !isTimelineView && workHours?.highlight) {
            leafResources?.forEach((leaf: ResourceLevel) => {
                if (!isNullOrUndefined(leaf.groupIndex)) {
                    resourceWorkHourMap.set(leaf.groupIndex, ResourceGroupingService.getResourceWorkHours(leaf, workHours));
                }
            });
        }
        return resourceWorkHourMap;
    }, [isGroupingEnabled, isTimelineView, leafResources, workHours]);

    // Built cells per column for the vertical virtualizer. A window shift mounts and unmounts only the edge columns, so the
    // cells of the columns that stay mounted are reused (same objects) instead of rebuilt. The map is replaced whenever any
    // input that shapes a cell changes, and when the calendar day changes (the `today` class).
    const todayKey: string = DateService.generateDateKey(new Date());
    const columnCellCache: Map<string, WorkCell> = useMemo(
        (): Map<string, WorkCell> => new Map<string, WorkCell>(),
        [timeScale, startHours, startMinutes, endHours, endMinutes, workDays, workHours, columnLastLevelData, dateRange,
            resourceWorkHours, effectiveRenderDates, todayKey, verticalVirtualizer.enabled]
    );

    const workCellRows: {
        key: string;
        dataAttribute?: string;
        cells: WorkCell[];
        horizontalPaddingStart?: number;
        horizontalPaddingEnd?: number;
    }[] = useMemo(() => {
        const rows: {
            key: string;
            dataAttribute?: string;
            cells: WorkCell[];
            horizontalPaddingStart?: number;
            horizontalPaddingEnd?: number;
        }[] = [];

        if (isTimelineView && timeSlots) {
            const now: Date = DateService.getCurrentTime(timezone);
            // Timeline year grouped cells are whole months (T-030): one column per month, template type and
            // disabled logic differ, and endDate is the first day of the next month for the whole-month click range.
            const isTimelineYear: boolean = viewType === 'TimelineYear';

            const buildCells: BuildTimelineCells = (groupIndex?: number, resourceWorkHours: WorkHoursProps = workHours): WorkCell[] =>
                horizontalColumns.map(({ cell, index: colIdx }: { cell: CellData; index: number }) => {
                    const isWeekendRow: boolean = !isTimelineYear && DateService.isWeekend(cell.date, workDays);
                    const isTodayRow: boolean = isTimelineYear
                        ? DateService.isSameMonth(cell.date, now)
                        : DateService.isSameDay(cell.date, now);
                    const isWorkDayRow: boolean = DateService.isWorkDay(cell.date, workDays);
                    const isMajor: boolean = cell.isMajorSlot;
                    const cellKey: string = !isNullOrUndefined(groupIndex) ? `cell-${groupIndex}-${colIdx}` : `cell-${colIdx}`;
                    const isWorkHour: boolean = isTimelineYear ||
                        DateService.isWorkHour(cell.date, resourceWorkHours, workDays) ||
                        (!isMonthView && isWorkDayRow && isNullOrUndefined(isMajor)); // IsMajor is undefined means no hour header.
                    const isDisabled: boolean = isTimelineYear
                        ? !DateService.isPeriodWithinRange(cell.date, cell.endDate ?? cell.date, dateRange)
                        : !DateService.isDateWithinRange(cell.date, dateRange);
                    const className: string = [
                        CSS_CLASSES.WORK_CELLS,
                        isDisabled ? CSS_CLASSES.DISABLED : '',
                        !isMonthView && !isTimelineYear && isMajor ? CSS_CLASSES.ALTERNATE_CELLS : '',
                        isTodayRow ? CSS_CLASSES.TODAY : '',
                        isWeekendRow ? CSS_CLASSES.WEEKEND : '',
                        isWorkHour ? CSS_CLASSES.WORK_HOURS : '',
                        isMonthView && isWorkDayRow ? CSS_CLASSES.WORK_DAYS : ''
                    ].filter(Boolean).join(' ');
                    const groupIndexProps: { groupIndex?: number } = !isNullOrUndefined(groupIndex) ? { groupIndex } : {};

                    return {
                        date: cell.date,
                        className,
                        key: cellKey,
                        dataAttributes: {
                            date: cell.date.getTime(),
                            dateKey: DateService.generateDateKey(cell.date),
                            ...groupIndexProps
                        },
                        isWorkHour,
                        isToday: isTodayRow,
                        isWeekend: isWeekendRow,
                        isDisabled,
                        isAlternate: !isMonthView && isMajor,
                        ...groupIndexProps,
                        colSpan: cell.colSpan ?? 1,
                        endDate: isTimelineYear ? (cell.endDate ?? cell.date) : cell.endDate
                    };
                });

            if (effectiveResourceHeaders?.length > 0) {
                effectiveResourceHeaders.forEach((row: TimelineResourceRowMeta) => {
                    const groupIndex: number = row.groupIndex;
                    rows.push({
                        key: !isNullOrUndefined(groupIndex) ? `timeline-row-${groupIndex}` : 'timeline-row',
                        cells: buildCells(groupIndex, ResourceGroupingService.getResourceWorkHours(row, workHours)),
                        horizontalPaddingStart: horizontalRange.paddingStart,
                        horizontalPaddingEnd: horizontalRange.paddingEnd
                    });
                });
            } else {
                rows.push({
                    key: 'timeline-row', cells: buildCells(),
                    horizontalPaddingStart: horizontalRange.paddingStart,
                    horizontalPaddingEnd: horizontalRange.paddingEnd
                });
            }
            return rows;
        }

        if (!timeScale?.enable) {
            // For disabled time scale, create a single row with full-day cells
            const cells: WorkCell[] = verticalColumns.map(({ date, dateIndex }: { date: Date; dateIndex: number }) => {
                const cellDate: Date = new Date(date);
                cellDate.setHours(0, 0, 0, 0);
                const isToday: boolean = DateService.isSameDay(date, new Date());
                const isWeekend: boolean = DateService.isWeekend(date, workDays);
                const groupIndex: number | undefined = columnLastLevelData[parseInt(dateIndex.toString(), 10)]?.groupIndex;
                const isWorkHour: boolean = DateService.isWorkHour(cellDate, {start: '00:00', end: '24:00', highlight: true }, workDays);

                const isDisabled: boolean = !DateService.isDateWithinRange(date, dateRange);
                const className: string = [
                    CSS_CLASSES.WORK_CELLS,
                    CSS_CLASSES.TIMESCALE_DISABLED_CELL,
                    isDisabled ? CSS_CLASSES.DISABLED : '',
                    isToday ? CSS_CLASSES.TODAY : '',
                    isWeekend ? CSS_CLASSES.WEEKEND : '',
                    isWorkHour ? CSS_CLASSES.WORK_HOURS : ''
                ].filter(Boolean).join(' ');

                return {
                    date: cellDate,
                    className,
                    key: `${dateIndex}-${date.getTime()}-timescale-disabled`,
                    dataAttributes: {
                        date: cellDate.getTime(),
                        dateKey: DateService.generateDateKey(date),
                        groupIndex
                    },
                    isToday,
                    isWeekend,
                    isDisabled,
                    groupIndex
                };
            });

            rows.push({
                key: 'disabled-timescale-row',
                cells,
                horizontalPaddingStart: verticalPaddingStart,
                horizontalPaddingEnd: verticalPaddingEnd
            });
        } else {
            // For enabled time scale, create rows based on time slots
            const startTimeInMinutes: number = startHours * MINUTES_PER_HOUR + startMinutes;
            const endTimeInMinutes: number = endHours * MINUTES_PER_HOUR + endMinutes;
            let intervalStartTime: number = startTimeInMinutes;
            let slotRow: number = 0;

            while (intervalStartTime < endTimeInMinutes) {
                for (let slotIndex: number = 0; slotIndex < timeScale.slotCount; slotIndex++) {
                    const slotTimeInMinutes: number = intervalStartTime + (slotIndex * (timeScale.interval / timeScale.slotCount));
                    if (slotTimeInMinutes >= endTimeInMinutes) {
                        break;
                    }
                    // Only the windowed time-slot rows are built; the spacers in `WorkCells` stand for the rest.
                    const mountedRows: VerticalRange | null = verticalVirtualizer.rows;
                    const isMounted: boolean = !mountedRows || (slotRow >= mountedRows.startIndex && slotRow <= mountedRows.endIndex);
                    slotRow++;
                    if (!isMounted) { continue; }

                    const currentHour: number = Math.floor(slotTimeInMinutes / MINUTES_PER_HOUR);
                    const currentMinute: number = Math.floor(slotTimeInMinutes % MINUTES_PER_HOUR);
                    const isLastSlotOfInterval: boolean = slotIndex === timeScale.slotCount - 1;
                    const isAlternate: boolean = !isLastSlotOfInterval;

                    const rowKey: string = `${currentHour}-${currentMinute}`;
                    const dataAttribute: string = `${currentHour}:${currentMinute.toString().padStart(2, '0')}`;

                    // Create cells for this row
                    const buildSlotCell: (column: VerticalColumn) => WorkCell = ({ date, dateIndex }: VerticalColumn): WorkCell => {
                        const cellDate: Date = new Date(date);
                        cellDate.setHours(currentHour, currentMinute, 0, 0);
                        const isToday: boolean = DateService.isSameDay(date, new Date());
                        const isWeekend: boolean = DateService.isWeekend(date, workDays);
                        const groupIndex: number | undefined = columnLastLevelData[parseInt(dateIndex.toString(), 10)]?.groupIndex;
                        const effectiveWorkHours: WorkHoursProps = resourceWorkHours.get(groupIndex as number) || workHours;
                        const isWorkHour: boolean = DateService.isWorkHour(cellDate, effectiveWorkHours, workDays);
                        const isDisabled: boolean = !DateService.isDateWithinRange(date, dateRange);
                        const className: string = [
                            CSS_CLASSES.WORK_CELLS,
                            isDisabled ? CSS_CLASSES.DISABLED : '',
                            isAlternate ? CSS_CLASSES.ALTERNATE_CELLS : '',
                            isToday ? CSS_CLASSES.TODAY : '',
                            isWeekend ? CSS_CLASSES.WEEKEND : '',
                            isWorkHour ? CSS_CLASSES.WORK_HOURS : ''
                        ].filter(Boolean).join(' ');

                        return {
                            date: cellDate,
                            className,
                            key: `${dateIndex}-${date.getTime()}-${currentHour}-${currentMinute}`,
                            dataAttributes: {
                                date: cellDate.getTime(),
                                groupIndex
                            },
                            isWorkHour,
                            isToday,
                            isWeekend,
                            isDisabled,
                            isAlternate,
                            groupIndex
                        };
                    };
                    const cells: WorkCell[] = verticalColumns.map((column: { date: Date; dateIndex: number }): WorkCell => {
                        if (!verticalVirtualizer.enabled) { return buildSlotCell(column); }
                        const cacheKey: string = `${column.dateIndex}|${rowKey}`;
                        let cell: WorkCell | undefined = columnCellCache.get(cacheKey);
                        if (!cell) {
                            cell = buildSlotCell(column);
                            columnCellCache.set(cacheKey, cell);
                        }
                        return cell;
                    });

                    rows.push({
                        key: rowKey,
                        dataAttribute,
                        cells,
                        horizontalPaddingStart: verticalPaddingStart,
                        horizontalPaddingEnd: verticalPaddingEnd
                    });
                }
                intervalStartTime += timeScale.interval;
            }
        }

        if (verticalVirtualizer.enabled) {
            // Keep only the cells of the mounted columns, so the cache does not grow with the scroll distance.
            columnCellCache.forEach((_cell: WorkCell, key: string): void => {
                const dateIndex: number = Number(key.slice(0, key.indexOf('|')));
                if (dateIndex < verticalVirtualizer.startIndex || dateIndex > verticalVirtualizer.endIndex) { columnCellCache.delete(key); }
            });
        }

        return rows;
    }, [
        verticalColumns,
        verticalPaddingStart,
        verticalPaddingEnd,
        timeScale,
        startHours,
        startMinutes,
        endHours,
        endMinutes,
        workDays,
        workHours,
        columnLastLevelData,
        isTimelineView,
        timeSlots,
        isMonthView,
        timezone,
        dateRange,
        resourceWorkHours,
        effectiveResourceHeaders,
        columnCellCache, verticalVirtualizer.rows?.startIndex, verticalVirtualizer.rows?.endIndex
        , horizontalColumns, horizontalRange.paddingStart, horizontalRange.paddingEnd
    ]);

    return {
        workCellRows,
        renderCellTemplate,
        horizontalWidth: horizontalRange.totalWidth
    };
};

export default useWorkCells;
