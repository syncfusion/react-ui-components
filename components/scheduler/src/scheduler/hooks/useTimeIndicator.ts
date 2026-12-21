import { useState, useRef, useCallback, useEffect, RefObject } from 'react';
import { DateService, MS_PER_MINUTE, MINUTES_PER_HOUR, HOURS_PER_DAY } from '../services/DateService';
import { ResourceGroupingContextType, useResourceGroupingContext } from '../context/resource-grouping-context';
import { CellData } from '../types/internal-interface';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';

// Define types for the hook
type TimeIndicatorColumn = {
    key: number;
    isCurrentDay: boolean;
    leftPosition: number;
    columnWidth: number;
};

type MultiDayViewInfo = {
    isMultiDayView: boolean;
    hasValidRenderDates: boolean;
    columns: TimeIndicatorColumn[];
    isCurrentDayRendered?: boolean;
};

export const useTimeIndicator: ({
    showTimeIndicator,
    startHour,
    endHour,
    renderDates,
    onPositionUpdate,
    timezone,
    viewMode
}: {
    showTimeIndicator: boolean;
    startHour: string;
    endHour: string;
    renderDates: Date[];
    onPositionUpdate?: (position: number, isWithinBounds: boolean) => void;
    timezone?: string;
    viewMode?: string;
}) => {
    position: number;
    currentTime: Date;
    isVisible: boolean;
    isWithinBounds: boolean;
    multiDayViewInfo: MultiDayViewInfo;
    updatePosition: () => void;
} = ({
    showTimeIndicator,
    startHour,
    endHour,
    renderDates,
    onPositionUpdate,
    timezone,
    viewMode
}: {
    showTimeIndicator: boolean;
    startHour: string;
    endHour: string;
    renderDates: Date[];
    onPositionUpdate?: (position: number, isWithinBounds: boolean) => void;
    timezone?: string;
    viewMode?: string;
}) => {
    const [position, setPosition] = useState<number>(0);
    const [currentTime, setCurrentTime] = useState<Date>(new Date());
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [isWithinBounds, setIsWithinBounds] = useState<boolean>(false);
    const intervalRef: RefObject<NodeJS.Timeout | null> = useRef<NodeJS.Timeout | null>(null);
    const resourceGrouping: ResourceGroupingContextType = useResourceGroupingContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();

    const isMultiDayView: boolean = renderDates.length > 1;
    const hasValidRenderDates: boolean = Boolean(renderDates && renderDates.length > 0);

    /**
     * Checks if the current time is within the scheduler bounds.
     * Accounts for scheduler timezone if provided.
     */
    const isTimeWithinSchedulerBounds: () => boolean = useCallback((): boolean => {
        const currentTime: Date = DateService.getCurrentTime(timezone);
        const startHourDate: Date = DateService.getStartEndHours(startHour);
        const endHourDate: Date = DateService.getStartEndHours(endHour);
        const currentTotalMinutes: number = currentTime.getHours() * MINUTES_PER_HOUR + currentTime.getMinutes();
        const startTotalMinutes: number = startHourDate.getHours() * MINUTES_PER_HOUR + startHourDate.getMinutes();
        const endTotalMinutes: number = endHourDate.getHours() === 0 && endHourDate.getMinutes() === 0 ?
            HOURS_PER_DAY * MINUTES_PER_HOUR : endHourDate.getHours() * MINUTES_PER_HOUR + endHourDate.getMinutes();

        return currentTotalMinutes >= startTotalMinutes && currentTotalMinutes <= endTotalMinutes;
    }, [startHour, endHour, timezone]);

    /**
     * Calculates the position of the time indicator based on current time and scheduler hours.
     * Accounts for scheduler timezone if provided.
     */
    const calculatePosition: () => number = useCallback((): number => {
        const currentTime: Date = DateService.getCurrentTime(timezone);
        const startHourDate: Date = DateService.getStartEndHours(startHour);
        const endHourDate: Date = DateService.getStartEndHours(endHour);

        const diffInMinutes: number = ((currentTime.getHours() - startHourDate.getHours()) * MINUTES_PER_HOUR) +
            (currentTime.getMinutes() - startHourDate.getMinutes());
        const startTotalMinutes: number = startHourDate.getHours() * MINUTES_PER_HOUR + startHourDate.getMinutes();
        const endTotalMinutes: number = endHourDate.getHours() === 0 && endHourDate.getMinutes() === 0 ?
            HOURS_PER_DAY * MINUTES_PER_HOUR : endHourDate.getHours() * MINUTES_PER_HOUR + endHourDate.getMinutes();
        const totalSchedulerMinutes: number = endTotalMinutes - startTotalMinutes;
        let positionPercentage: number = (diffInMinutes / totalSchedulerMinutes) * 100;
        if (viewMode === 'timeline') {
            const currentDayIndex: number = renderDates.findIndex((date: Date) => DateService.isSameDay(date, currentTime));
            if (currentDayIndex === -1) { return 0; }
            const totalRangeMinutes: number = totalSchedulerMinutes * renderDates.length;
            const positionMinutes: number = (currentDayIndex * totalSchedulerMinutes) + diffInMinutes;
            positionPercentage = (positionMinutes / totalRangeMinutes) * 100;
        }
        return Math.max(0, Math.min(100, positionPercentage));
    }, [startHour, endHour, timezone, viewMode, renderDates]);

    /**
     * Updates the position of the time indicator.
     */
    const updatePosition: () => void = useCallback((): void => {
        const now: Date = new Date();
        const withinBounds: boolean = isTimeWithinSchedulerBounds();

        if (Math.abs(now.getTime() - currentTime.getTime()) >= MS_PER_MINUTE) {
            setCurrentTime(now);
        }

        if (isWithinBounds !== withinBounds) {
            setIsWithinBounds(withinBounds);
        }

        if (isVisible !== (withinBounds && showTimeIndicator)) {
            setIsVisible(withinBounds && showTimeIndicator);
        }

        if (!withinBounds) {
            return;
        }

        const newPosition: number = calculatePosition();

        if (Math.abs(newPosition - position) > 0.1) {
            setPosition(newPosition);
        }

    }, [calculatePosition, currentTime, isVisible, isWithinBounds, position, showTimeIndicator, isTimeWithinSchedulerBounds]);

    // Set up the interval to update the position
    useEffect(() => {
        if (showTimeIndicator) {
            updatePosition();

            intervalRef.current = setInterval(() => {
                updatePosition();
            }, MS_PER_MINUTE);

            return () => {
                if (intervalRef.current) {
                    clearInterval(intervalRef.current);
                    intervalRef.current = null;
                }
            };
        }
        return undefined;
    }, [showTimeIndicator, updatePosition]);

    /**
     * Gets date information about rendered dates
     * Accounts for scheduler timezone to determine current day correctly
     */
    const getMultiDayViewInfo: () => MultiDayViewInfo = useCallback((): MultiDayViewInfo => {
        const currentTime: Date = DateService.getCurrentTime(timezone);
        const isCurrentDayRendered: boolean = renderDates?.length > 0 &&
            renderDates.some((date: Date) => DateService.isSameDay(date, currentTime));

        if (!hasValidRenderDates || !isCurrentDayRendered) {
            return {
                isMultiDayView,
                hasValidRenderDates,
                columns: [],
                isCurrentDayRendered: false
            };
        }

        if (!isMultiDayView) {
            const singleDayIsCurrentDay: boolean = renderDates.length === 1 &&
                DateService.isSameDay(renderDates[0], currentTime);

            return {
                isMultiDayView,
                hasValidRenderDates,
                columns: [],
                isCurrentDayRendered: singleDayIsCurrentDay
            };
        }

        // Builds indicator columns for vertical views (Day, Week, WorkWeek) and resource-grouped views.
        if (viewMode !== 'timeline' && resourceGrouping?.isGroupingEnabled && !resourceGrouping.groupConfig?.byDate) {
            const effectiveColumnLevels: CellData[][] = resourceGrouping.columnLevels;
            const effectiveLeafColumns: CellData[] = effectiveColumnLevels[effectiveColumnLevels.length - 1] || [];
            const dateColumns: (CellData & { date: Date })[] = effectiveLeafColumns.filter(
                (column: CellData): column is CellData & { date: Date } => column.date instanceof Date
            );

            if (dateColumns.length > 0) {
                const firstLeaf: CellData = dateColumns[0];
                const belongsToFirstLeaf: (column: CellData) => boolean = (column: CellData): boolean => {
                    if (firstLeaf.groupIndex !== undefined) {
                        return column.groupIndex === firstLeaf.groupIndex;
                    }
                    return firstLeaf.groupOrder !== undefined &&
                        column.groupOrder?.join('-') === firstLeaf.groupOrder.join('-');
                };
                const columnWidth: number = 100 / dateColumns.length;
                const columns: TimeIndicatorColumn[] = [];

                dateColumns.forEach((column: CellData, index: number) => {
                    // Only mounted columns get a bar; the percentages keep using the full column list so they stay aligned.
                    if (virtualizer.enabled && (index < virtualizer.startIndex || index > virtualizer.endIndex)) { return; }
                    const isCurrentDay: boolean = DateService.isSameDay(column.date, currentTime);
                    const isPreviousDay: boolean = column.date < currentTime && !isCurrentDay;

                    if (isCurrentDay || (isPreviousDay && belongsToFirstLeaf(column))) {
                        columns.push({
                            key: index,
                            isCurrentDay,
                            leftPosition: index * columnWidth,
                            columnWidth
                        });
                    }
                });

                return {
                    isMultiDayView,
                    hasValidRenderDates,
                    columns,
                    isCurrentDayRendered
                };
            }
        }

        const columns: TimeIndicatorColumn[] = renderDates.map((date: Date, index: number) => {
            const isCurrentDay: boolean = DateService.isSameDay(date, currentTime);
            const isPreviousDay: boolean = date < currentTime && !DateService.isSameDay(date, currentTime);
            const isFutureDay: boolean = date > currentTime && !DateService.isSameDay(date, currentTime);

            if (isFutureDay || (!isCurrentDay && !isPreviousDay)) {
                return null;
            }

            const columnWidthPercentage: number = 100 / renderDates.length;
            const leftPosition: number = index * columnWidthPercentage;

            return {
                key: date.getTime(),
                isCurrentDay,
                leftPosition,
                columnWidth: columnWidthPercentage
            };
        }).filter(Boolean);

        return {
            isMultiDayView,
            hasValidRenderDates,
            columns,
            isCurrentDayRendered
        };
    }, [isMultiDayView, hasValidRenderDates, renderDates, timezone, viewMode,
        resourceGrouping?.isGroupingEnabled, resourceGrouping?.groupConfig?.byDate, resourceGrouping?.columnLevels,
        virtualizer.enabled, virtualizer.startIndex, virtualizer.endIndex]);

    useEffect(() => {
        if (onPositionUpdate) {
            onPositionUpdate(position, isVisible && isWithinBounds && getMultiDayViewInfo().isCurrentDayRendered);
        }
    }, [position, isVisible, isWithinBounds, onPositionUpdate, getMultiDayViewInfo]);

    return {
        position,
        currentTime,
        isVisible,
        isWithinBounds,
        multiDayViewInfo: getMultiDayViewInfo(),
        updatePosition
    };
};

export default useTimeIndicator;
