import { ReactNode, Children, isValidElement, ReactElement } from 'react';
import { View } from '../types/enums';
import { ViewsInfo } from '../types/internal-interface';
import { ViewSpecificProps } from '../types/scheduler-types';
import { CSS_CLASSES } from '../common/constants';

/**
 * ViewService provides methods for managing views within the Scheduler component.
 *
 * @private
 */
export class ViewService {
    /**
     * Process child views to extract view information
     *
     * @param {ReactNode} children - Children components
     * @param {function(string): string} [getString] - Optional localization getter for display names
     * @returns {ViewsInfo[]} Array of view information
     */
    static getViewsInfo(children: ReactNode, getString?: (key: string) => string): ViewsInfo[] {
        const viewsInfo: ViewsInfo[] = [];
        const uniqueNames: Set<string> = new Set<string>();

        Children.forEach(children, (child: ReactNode) => {
            if (isValidElement(child)) {
                const type: { displayName?: string } = child.type as { displayName?: string };
                const childProps: ViewSpecificProps = child.props as ViewSpecificProps || {};
                let viewType: View | null = null;

                switch (type.displayName) {
                case 'DayView':
                    viewType = 'Day';
                    break;
                case 'WeekView':
                    viewType = 'Week';
                    break;
                case 'WorkWeekView':
                    viewType = 'WorkWeek';
                    break;
                case 'MonthView':
                    viewType = 'Month';
                    break;
                case 'YearView':
                    viewType = 'Year';
                    break;
                case 'TimelineDayView':
                    viewType = 'TimelineDay';
                    break;
                case 'TimelineWeekView':
                    viewType = 'TimelineWeek';
                    break;
                case 'TimelineWorkWeekView':
                    viewType = 'TimelineWorkWeek';
                    break;
                case 'TimelineMonthView':
                    viewType = 'TimelineMonth';
                    break;
                case 'TimelineYearView':
                    viewType = 'TimelineYear';
                    break;
                case 'AgendaView':
                    viewType = 'Agenda';
                    break;
                default:
                    break;
                }
                if (viewType) {
                    const viewName: string = childProps.name || childProps.displayName || viewType;
                    if (!uniqueNames.has(viewName)) {
                        uniqueNames.add(viewName);
                        viewsInfo.push({
                            viewType,
                            name: viewName,
                            displayName: childProps.displayName || getString(viewType.toLowerCase()),
                            interval: childProps.interval || 1,
                            component: child as ReactElement
                        });
                    }
                }
            }
        });

        return viewsInfo;
    }

    /**
     * Find view information by name or type
     *
     * @param {ViewsInfo[]} viewsInfo - Array of view information
     * @param {string} viewNameOrType - View name or type to search for
     * @returns {ViewsInfo | undefined} View information if found
     */
    static findViewByNameOrType(viewsInfo: ViewsInfo[], viewNameOrType: string): ViewsInfo | undefined {
        const componentByName: ViewsInfo | undefined = viewsInfo.find(
            (comp: ViewsInfo) => comp.name === viewNameOrType
        );
        if (componentByName) {
            return componentByName;
        }
        const viewType: View | null = viewNameOrType as View;
        return viewsInfo.find((comp: ViewsInfo) => comp.viewType === viewType) || null;
    }

    /**
     * Get the default view information
     *
     * @param {ViewsInfo[]} viewsInfo - Array of view information
     * @returns {ViewsInfo | undefined} Default view information
     */
    static getDefaultView(viewsInfo: ViewsInfo[]): ViewsInfo | undefined {
        return viewsInfo.length > 0 ? viewsInfo[0] : undefined;
    }

    /**
     * Check if a specific view type is available using a getter
     *
     * @param {ViewsInfo[]} getAvailableViews - Function returning available views
     * @param {View} viewType - View type to check (e.g., 'Day')
     * @returns {boolean} True if the view type exists in available views
     */
    static isViewAvailable(
        getAvailableViews: () => ViewsInfo[] | undefined,
        viewType: View
    ): boolean {
        const views: ViewsInfo[] | undefined = getAvailableViews?.();
        return Array.isArray(views) && views.some((v: ViewsInfo) => v.viewType === viewType);
    }

    /**
     * Convenience helper to check if Day view is available
     *
     * @param {ViewsInfo[]} getAvailableViews - Function returning available views
     * @returns {boolean} True if Day view exists in available views
     */
    static isDayViewAvailable(getAvailableViews: () => ViewsInfo[] | undefined): boolean {
        return ViewService.isViewAvailable(getAvailableViews, 'Day');
    }

    /**
     * Name of the view a Timeline year day number leads to: the first offered of TimelineDay, Day.
     *
     * @param {ViewsInfo[]} getAvailableViews - Function returning available views
     * @returns {string | null} The view name, or null when neither view is offered
     */
    static getDateActivationTarget(getAvailableViews: () => ViewsInfo[] | undefined): string | null {
        const views: ViewsInfo[] = getAvailableViews?.() ?? [];
        const target: ViewsInfo | undefined = (['TimelineDay', 'Day'] as View[])
            .map((type: View): ViewsInfo | undefined => views.find((v: ViewsInfo): boolean => v.viewType === type))
            .find((v: ViewsInfo | undefined): boolean => !!v);
        return target ? target.name : null;
    }

    /**
     * Convenience helper to check if Agenda view is available
     *
     * @param {ViewsInfo[]} getAvailableViews - Function returning available views
     * @returns {boolean} True if Agenda view exists in available views
     */
    static isAgendaViewAvailable(getAvailableViews: () => ViewsInfo[] | undefined): boolean {
        return ViewService.isViewAvailable(getAvailableViews, 'Agenda');
    }

    /**
     * Maps a timeline view type to its composed CSS class string
     * (base `sf-timeline-view` + view-specific class). Falls back to the
     * day view class for unknown values.
     *
     * @param {string} view - Active timeline view type.
     * @returns {string} Composed CSS class string for the timeline view container.
     */
    static getTimelineViewClasses(view: string): string {
        let viewSpecificClass: string;
        switch (view) {
        case 'TimelineDay':
            viewSpecificClass = CSS_CLASSES.TIMELINE_DAY_VIEW;
            break;
        case 'TimelineWeek':
            viewSpecificClass = CSS_CLASSES.TIMELINE_WEEK_VIEW;
            break;
        case 'TimelineWorkWeek':
            viewSpecificClass = CSS_CLASSES.TIMELINE_WORKWEEK_VIEW;
            break;
        case 'TimelineMonth':
            viewSpecificClass = CSS_CLASSES.TIMELINE_MONTH_VIEW;
            break;
        case 'TimelineYear':
            viewSpecificClass = CSS_CLASSES.TIMELINE_YEAR_VIEW;
            break;
        default:
            viewSpecificClass = CSS_CLASSES.TIMELINE_DAY_VIEW;
        }
        return `${CSS_CLASSES.TIMELINE_VIEW} ${viewSpecificClass}`;
    }
}
