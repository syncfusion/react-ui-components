import { Children, createContext, isValidElement, useContext, useId, useLayoutEffect, type Context, type JSX, type ReactNode } from 'react';
import type { ChartChildKind, ChartChildParent, RegisteredChartChild, StockChartRegistration } from '../base/internal-interfaces';
import { OrderContext, useRegistration } from './StockChartProvider';
import { reportConfigurationIssue } from '../hooks/resolveChartChildren';

/** @private */
export interface StockChartChildProps {
    /** @private */
    children?: ReactNode;
}

/**
 * @private
 */
export const ChartChildParentContext: Context<ChartChildParent | null> = createContext<ChartChildParent | null>(null);

const AXIS_PARENTS: ChartChildParent['kind'][] = ['primaryXAxis', 'primaryYAxis', 'axis'];
const GRADIENT_PARENTS: ChartChildParent['kind'][] = ['series', 'marker', 'trendline', 'indicator', 'tooltip'];

/**
 * Allowed parent kinds for a chart child. `null` means the child belongs directly under StockChart.
 *
 * @param {ChartChildKind} kind - Child kind.
 * @returns {string[] | null} Allowed parents, or `null` for a root child.
 */
function parentsOf(kind: ChartChildKind): ChartChildParent['kind'][] | null {
    switch (kind) {
    case 'title':
    case 'subtitle':
    case 'chartArea':
    case 'primaryXAxis':
    case 'primaryYAxis':
    case 'axes':
    case 'indicators':
    case 'tooltip':
    case 'crosshair':
    case 'zoomSettings':
    case 'highlight':
    case 'annotations':
        return null;
    case 'axis':
        return ['axes'];
    case 'axisLabel':
    case 'axisTitle':
    case 'majorGridLines':
    case 'minorGridLines':
    case 'majorTickLines':
    case 'minorTickLines':
    case 'stripLines':
        return AXIS_PARENTS;
    case 'stripLine':
        return [...AXIS_PARENTS, 'stripLines'];
    case 'crosshairTooltip':
        return [...AXIS_PARENTS, 'crosshair'];
    case 'marker':
    case 'seriesLabel':
    case 'lastValueLabel':
    case 'trendlines':
        return ['series'];
    case 'dataLabel':
        return ['marker'];
    case 'trendline':
        return ['trendlines'];
    case 'indicator':
        return ['indicators'];
    case 'annotation':
        return ['annotations'];
    case 'linearGradient':
    case 'radialGradient':
        return GRADIENT_PARENTS;
    case 'gradientColorStop':
        return ['linearGradient', 'radialGradient'];
    default:
        return null;
    }
}

/**
 * Wraps each child with a registration order.
 *
 * @param {ReactNode} children - Declarative children.
 * @returns {ReactNode} The ordered children.
 * @private
 */
export function withChartChildOrder(children: ReactNode): ReactNode {
    let order: number = 0;
    return Children.map(children, (child: ReactNode): ReactNode => {
        if (!isValidElement(child)) { return child; }
        return <OrderContext.Provider value={order++}>{child}</OrderContext.Provider>;
    });
}

/**
 * Properties registered for a child, without nested elements.
 *
 * @param {object} props - Component properties.
 * @returns {object} Properties without children.
 */
function stripChildren(props: object): object {
    const { children: _children, ...rest } = props as { children?: ReactNode };
    void _children;
    return rest;
}

/**
 * Registers one declarative chart child and returns its key and nested elements.
 *
 * @param {ChartChildKind} kind - Child kind.
 * @param {object} props - Component properties.
 * @returns {object} The registration key and nested elements.
 * @private
 */
export function useChartChild(kind: ChartChildKind, props: object): { key: string; children: ReactNode } {
    const registration: StockChartRegistration | null = useRegistration();
    const parent: ChartChildParent | null = useContext(ChartChildParentContext);
    const order: number = useContext(OrderContext);
    const key: string = useId();
    const children: ReactNode = (props as { children?: ReactNode }).children;
    const allowed: ChartChildParent['kind'][] | null = parentsOf(kind);
    const misplaced: boolean = allowed === null ? parent !== null : !parent || !allowed.includes(parent.kind);
    if (misplaced) {
        reportConfigurationIssue('StockChart ' + kind + ' must be declared under ' +
            (allowed === null ? 'StockChart' : allowed.join(' or ')) + '; the element is ignored.');
    }
    const entry: RegisteredChartChild = { kind, parent, order, props: stripChildren(props) };
    useLayoutEffect((): void => {
        if (!registration) {
            reportConfigurationIssue('StockChart children must be declared inside <StockChart>; the element is ignored.');
            return;
        }
        registration.setChartChild(key, misplaced ? null : entry);
    });
    useLayoutEffect((): (() => void) => (): void => registration?.setChartChild(key, null), [registration, key]);
    return { key, children };
}

/**
 * Provides the parent context for nested chart children.
 *
 * @param {ChartChildKind} kind - Parent kind.
 * @param {string} key - Parent registration key.
 * @param {ReactNode} children - Nested elements.
 * @returns {JSX.Element} The parent provider.
 * @private
 */
export function provideChildren(kind: ChartChildKind, key: string, children: ReactNode): JSX.Element {
    return <ChartChildParentContext.Provider value={{ key, kind }}>{withChartChildOrder(children)}</ChartChildParentContext.Provider>;
}
