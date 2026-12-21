import { CSSProperties, ReactNode } from 'react';

/**
 * Defines the unit used by a period button of the period selector. They are:
 * ```props
 * Years :- Selects the last `interval` years of the data.
 * Quarter :- Selects the last `interval` quarters (3 months each) of the data.
 * Months :- Selects the last `interval` months of the data.
 * Weeks :- Selects the last `interval` weeks of the data.
 * Days :- Selects the last `interval` days of the data.
 * Hours :- Selects the last `interval` hours of the data.
 * Minutes :- Selects the last `interval` minutes of the data.
 * Seconds :- Selects the last `interval` seconds of the data.
 * YTD :- Selects from the first day of the year of the last data point up to the last data point.
 * All :- Selects the complete data range.
 * ```
 */
export type PeriodIntervalType =
    'Years' |
    'Quarter' |
    'Months' |
    'Weeks' |
    'Days' |
    'Hours' |
    'Minutes' |
    'Seconds' |
    'YTD' |
    'All';

export type PeriodSelectorOverflowMode =
    'Scrollable' |
    'Popup' |
    'MultiRow' |
    'Extended';

/**
 * Describes a single period button rendered by the period selector.
 */
export interface PeriodProps {
    /**
     * Specifies the text displayed on the period button, for example `1M`, `YTD` or `All`.
     */
    text: string;

    /**
     * Specifies the unit of the period.
     */
    intervalType: PeriodIntervalType;

    /**
     * Specifies the number of units covered by the period.
     * It is ignored when `intervalType` is `YTD` or `All`.
     *
     * @default 1
     */
    interval?: number;

    /**
     * Specifies whether the period is selected when the period selector is rendered for the first time.
     * Only the first enabled period with this flag set is applied.
     *
     * @default false
     */
    selected?: boolean;

    /**
     * Specifies whether the period button is disabled.
     *
     * @default false
     */
    disabled?: boolean;
}

/**
 * Describes the arguments of the `onPeriodChange` event of the period selector.
 */
export interface PeriodChangeEvent {
    /**
     * Set this to `true` to reject the change. The period selector keeps its current range.
     */
    cancel: boolean;

    /**
     * The period that was chosen. It is `null` when the range comes from the date range picker.
     */
    period: PeriodProps | null;

    /**
     * Index of the chosen period in the `periods` collection. It is `-1` for a custom date range.
     */
    index: number;

    /**
     * Start of the new range. Handlers may change it to adjust the range that is accepted.
     */
    start: Date;

    /**
     * End of the new range. Handlers may change it to adjust the range that is accepted.
     */
    end: Date;

    /**
     * `true` when the user caused the change, `false` when it comes from the initially `selected` period
     * or from the `selectPeriod` method.
     */
    isInteraction: boolean;
}

/**
 * Configures the standalone period selector.
 *
 * The period selector is a toolbar of quick range buttons (for example `1M`, `6M`, `YTD`, `All`) and an optional
 * date range picker. It does not draw or know about any chart: it reports the chosen range through `onPeriodChange`
 * and the application applies that range to a chart, range slider or any other view.
 */
export interface PeriodSelectorProps {
    /**
     * Specifies the id of the root element.
     *
     * @default undefined
     */
    id?: string;

    /**
     * Specifies an additional CSS class applied to the root element.
     *
     * @default ''
     */
    className?: string;

    /**
     * Specifies inline styles applied to the root element.
     *
     * @default undefined
     */
    style?: CSSProperties;

    /**
     * Specifies the width of the period selector.
     *
     * @default '100%'
     */
    width?: string | number;

    /**
     * Specifies the first value of the data. Periods such as `1M` or `All` are resolved against the
     * `minimum` and `maximum` values; a period never starts before `minimum`.
     * Pass a `Date` or epoch milliseconds.
     */
    minimum: Date | number;

    /**
     * Specifies the last value of the data. Every period ends at `maximum`.
     * Pass a `Date` or epoch milliseconds.
     */
    maximum: Date | number;

    /**
     * Specifies the period buttons. When omitted, `1M`, `3M`, `6M`, `YTD`, `1Y` and `All` are used.
     *
     * @default undefined
     */
    periods?: PeriodProps[];

    /**
     * Specifies the range currently shown by the connected view, to keep the highlighted button and the
     * date range picker in sync (controlled mode). Provide both `start` and `end` and update them from
     * `onPeriodChange` and from any other interaction that changes the visible range, such as zooming.
     *
     * When both are omitted the period selector keeps the range itself (uncontrolled mode).
     *
     * @default undefined
     */
    start?: Date | number | null;

    /**
     * Specifies the end of the range currently shown by the connected view. See `start`.
     *
     * @default undefined
     */
    end?: Date | number | null;

    /**
     * Specifies whether a date range picker is rendered at the end of the toolbar so that
     * a custom start and end date can be chosen.
     *
     * @default false
     */
    showDateRangePicker?: boolean;

    /**
     * Specifies the display format of the date range picker.
     *
     * @default 'MMM d, y'
     */
    dateFormat?: string;

    /**
     * Specifies whether the whole period selector is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies how the toolbar behaves when its items do not fit the available width.
     *
     * @default 'Scrollable'
     */
    overflowMode?: PeriodSelectorOverflowMode;

    /**
     * Specifies the accessible label of the toolbar.
     *
     * @default 'Period selector'
     */
    ariaLabel?: string;

    /**
     * Additional toolbar items rendered after the period buttons. Provide `ToolbarItem`, `ToolbarSeparator`
     * or `ToolbarSpacer` elements from `@syncfusion/react-navigations`.
     *
     * @default undefined
     */
    children?: ReactNode;

    /**
     * Triggers when a period button is clicked, a custom date range is chosen, the initially `selected` period is
     * applied, or `selectPeriod` is called. Use `args.start` and `args.end` to update the connected view.
     *
     * @event onPeriodChange
     */
    onPeriodChange?: (args: PeriodChangeEvent) => void;

    /**
     * Culture used by the toolbar buttons and the date range picker. When set, the selector supplies it through
     * the shared `@syncfusion/react-base` provider.
     *
     * @default undefined
     */
    locale?: string;

    /**
     * Renders the selector right-to-left. When set, the direction is supplied through the shared provider.
     *
     * @default undefined
     */
    enableRtl?: boolean;
}
