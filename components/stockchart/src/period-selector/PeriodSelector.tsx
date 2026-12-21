import {
    forwardRef, useImperativeHandle, useRef, type ForwardRefExoticComponent, type JSX, type Ref, type RefAttributes, type RefObject
} from 'react';
import type { PeriodSelectorProps } from './base/interfaces';
import { usePeriodSelectorState, type PeriodSelectorState } from './hooks/usePeriodSelector';
import { PeriodSelectorLayout } from './layout/PeriodSelectorLayout';

/**
 * Extends the period selector properties with the members exposed through a `ref`.
 */
export interface IPeriodSelector extends PeriodSelectorProps {
    /**
     * Specifies the root DOM element of the period selector.
     *
     * @private
     */
    element?: HTMLDivElement | null;

    /**
     * Selects a period by its index in the `periods` collection, exactly as if its button was clicked,
     * except that `isInteraction` is `false` in the `onPeriodChange` arguments.
     *
     * @param {number} index - Index of the period to select.
     * @returns {void}
     */
    selectPeriod?: (index: number) => void;
}

/**
 * **The React PeriodSelector component** is a standalone toolbar of quick range buttons (`1M`, `6M`, `YTD`, `All`, ...)
 * with an optional date range picker. It is built on the React `Toolbar` and does not depend on any chart:
 * it reports the chosen range through `onPeriodChange` and the application applies it to a chart or any other view.
 *
 * ```typescript
 * import { PeriodSelector, Chart, ChartPrimaryXAxis, ChartSeries, ChartSeriesCollection } from '@syncfusion/react-charts';
 *
 * const [range, setRange] = useState<{ start?: Date, end?: Date }>({});
 *
 * <PeriodSelector
 *   minimum={firstDate}
 *   maximum={lastDate}
 *   start={range.start}
 *   end={range.end}
 *   onPeriodChange={(args) => setRange({ start: args.start, end: args.end })}
 * />
 * <Chart>
 *   <ChartPrimaryXAxis valueType="DateTime" minimum={range.start} maximum={range.end} />
 *   <ChartSeriesCollection>
 *     <ChartSeries dataSource={data} xField="x" yField="y" type="Line" />
 *   </ChartSeriesCollection>
 * </Chart>
 * ```
 */
export const PeriodSelector: ForwardRefExoticComponent<PeriodSelectorProps & RefAttributes<IPeriodSelector>> =
    forwardRef<IPeriodSelector, PeriodSelectorProps>(function PeriodSelector(props: PeriodSelectorProps, ref: Ref<IPeriodSelector>):
    JSX.Element {
        const rootRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
        const state: PeriodSelectorState = usePeriodSelectorState(props);
        const selectPeriod: (index: number) => void = state.selectPeriod;
        useImperativeHandle(ref, (): IPeriodSelector => ({ ...props, element: rootRef.current, selectPeriod }), [props, selectPeriod]);
        return <PeriodSelectorLayout props={props} state={state} rootRef={rootRef} />;
    });

PeriodSelector.displayName = 'PeriodSelector';
