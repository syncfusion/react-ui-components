import { FC, JSX, ReactNode } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useWeekDayHeader, WeekDayHeaderCell } from '../hooks/useWeekDayHeader';
import { CSS_CLASSES } from '../common/constants';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { getVisibleColumnLevels } from '../virtualization/vertical-column-levels';
import { VisibleColumnCell } from '../types/internal-interface';
import { ColumnSpacer } from './column-spacer';
import { VerticalLoadingStripe } from './vertical-loading-stripe';

export const WeekDayHeader: FC = () => {

    const { showWeekNumber, weekDay, resourceHeader, group, enableLazyLoading } = useSchedulerPropsContext();
    const { weekdayHeaderCells, monthColumnLevels } = useWeekDayHeader();
    const { isGroupingEnabled } = useResourceGroupingContext();
    const showNativeTitle: boolean = !group?.headerTooltipTemplate;
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const showLoadingStripe: boolean = !!enableLazyLoading && virtualizer.enabled;


    const renderWeekdayCell: (cell: WeekDayHeaderCell) => JSX.Element = (cell: WeekDayHeaderCell): JSX.Element => {
        return (
            <div
                key={cell.key}
                className={cell.className}
            >
                {weekDay ? weekDay({ day: cell.day })
                    : (
                        <div className={CSS_CLASSES.HEADER_DAY}>{cell.day}</div>
                    )
                }
            </div>
        );
    };

    const renderResourceHeader: () => JSX.Element = (): JSX.Element | null => {
        const lastLevelIndex: number = monthColumnLevels.length - 1;
        const visibleLevels: VisibleColumnCell[][] = getVisibleColumnLevels(
            monthColumnLevels,
            virtualizer.enabled ? virtualizer.startIndex : 0, virtualizer.enabled ? virtualizer.endIndex : Infinity);
        return (
            <>
                {visibleLevels.map((level: VisibleColumnCell[], levelIndex: number) => {
                    const isLastLevel: boolean = levelIndex === lastLevelIndex;
                    return (
                        <div
                            key={`${CSS_CLASSES.RESOURCE_HEADER}-${levelIndex}`}
                            className={`${CSS_CLASSES.RESOURCE_HEADER} ${isLastLevel ? `${CSS_CLASSES.RESOURCE_HEADER_LAST_LEVEL}` : ''}`}
                        >
                            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingStart} />}
                            {level.map(({ cell: header, cellIndex, colSpan, clipped }: VisibleColumnCell) => {
                                const cellStyle: React.CSSProperties = {
                                    '--sf-scheduler-col-span': colSpan
                                } as React.CSSProperties;
                                if (clipped && levelIndex < lastLevelIndex) {
                                    Object.assign(cellStyle, { flex: `0 0 ${colSpan * virtualizer.columnSize}px`, width: colSpan * virtualizer.columnSize });
                                }

                                if (header.type === 'resourceHeader') {
                                    const resource: Record<string, any> = header.resourceData;
                                    const resourceNameField: string = header.resource?.textField || '';
                                    const resourceName: string = resource?.[`${resourceNameField}`] || '';

                                    return (
                                        <div
                                            key={`${levelIndex}-${cellIndex}`}
                                            className={`${CSS_CLASSES.RESOURCE_HEADER_CELL} ${header.cssClass || ''}`}
                                            style={cellStyle}
                                            data-resource-key={header.groupOrder?.join('|')}
                                            {...(showNativeTitle ? { title: resourceName } : {})}
                                        >
                                            {resourceHeader
                                                ? resourceHeader({ resourceData: header.resourceData, resource: header.resource })
                                                : (<div className={CSS_CLASSES.ELLIPSIS}>{resourceName}</div>)
                                            }
                                        </div>
                                    );
                                } else if (header.type === 'monthWeekday') {
                                    const dayName: string = header.dayName || '';
                                    const isRangeHeader: boolean = virtualizer.enabled && levelIndex < lastLevelIndex;
                                    const dayContent: ReactNode = weekDay ? weekDay({ day: dayName })
                                        : (
                                            <div className={CSS_CLASSES.HEADER_DAY}>{dayName}</div>
                                        );

                                    return (
                                        <div
                                            key={`${levelIndex}-${cellIndex}`}
                                            className={`${CSS_CLASSES.RESOURCE_HEADER_CELL} ${header.className?.join(' ') || ''}`}
                                            style={cellStyle}
                                        >
                                            {isRangeHeader ? <div className={CSS_CLASSES.HEADER_STICKY}>{dayContent}</div> : dayContent}
                                        </div>
                                    );
                                }
                                return null;
                            })}
                            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingEnd} />}
                        </div>
                    );
                })}
            </>
        );
    };

    return (
        <div className={`${CSS_CLASSES.HEADER_SECTION} ${isGroupingEnabled && monthColumnLevels ? `${CSS_CLASSES.RESOURCE_GROUP_MONTH_HEADER}` : ''}`}>
            {showWeekNumber && (
                <div className={CSS_CLASSES.LEFT_INDENT}></div>
            )}

            <div className={CSS_CLASSES.RIGHT_SECTION}>
                <div className={CSS_CLASSES.DATE_HEADER_CONTAINER}>
                    {showLoadingStripe && <VerticalLoadingStripe />}
                    {isGroupingEnabled && monthColumnLevels ? (
                        renderResourceHeader()
                    ) : (
                        <div className={CSS_CLASSES.DATE_HEADER}>
                            <div className={CSS_CLASSES.HEADER_ROW}>
                                {weekdayHeaderCells.map((cell: WeekDayHeaderCell) => renderWeekdayCell(cell))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

WeekDayHeader.displayName = 'WeekDayHeader';
export default WeekDayHeader;

