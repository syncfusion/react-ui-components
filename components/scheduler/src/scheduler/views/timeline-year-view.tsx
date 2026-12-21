import { FC, useEffect } from 'react';
import { initializeTelemetryFeature } from '@syncfusion/react-base';
import { TimelineYearViewProps } from '../types/scheduler-types';
import { ViewService } from '../services/ViewService';
import { CSS_CLASSES } from '../common/constants';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { TimelineYearDayGrid } from '../components/timeline-year/timeline-year-day-grid';
import { TimelineView } from './timeline-view';

/**
 * TimelineYearView - displays a year, or any number of months, on a timeline.
 * Without resource grouping each month is a row of day cells aligned by weekday.
 * With resource grouping each resource is a row with one cell per month.
 *
 * @example
 * ```tsx
 * <Scheduler defaultView="Fiscal year">
 *   <TimelineYearView name="Fiscal year" displayName="Fiscal year" firstMonthOfYear={3} />
 * </Scheduler>
 * ```
 *
 * @returns {JSX.Element} The rendered component.
 */
export const TimelineYearView: FC<TimelineYearViewProps> = () => {
    const { isGroupingEnabled, isCompact } = useResourceGroupingContext();
    useEffect(() => {
        initializeTelemetryFeature('TimelineYearView', 'Scheduler');
    }, []);
    // Grouping chooses the layout (no orientation prop): resources as rows on the timeline engine.
    // Compact grouping keeps the not-grouped day grid for the selected resource (E-8).
    const isGroupedLayout: boolean = isGroupingEnabled && !isCompact;
    return (
        <div className={isGroupedLayout
            ? `${ViewService.getTimelineViewClasses('TimelineYear')} ${CSS_CLASSES.TIMELINE_YEAR_GROUPED_VIEW}`
            : ViewService.getTimelineViewClasses('TimelineYear')}>
            {isGroupedLayout ? <TimelineView /> : <TimelineYearDayGrid />}
        </div>
    );
};

TimelineYearView.displayName = 'TimelineYearView';

export default TimelineYearView;
