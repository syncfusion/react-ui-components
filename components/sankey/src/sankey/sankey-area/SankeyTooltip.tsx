import { useEffect, type FC } from 'react';
import { SankeyDefaults } from '../base/default-properties';
import type { SankeyTooltipProps } from '../base/interfaces';
import { useSankeyDispatch } from '../layout/SankeyProvider';
import { mergeDefaults, stableKey } from '../utils/helper';

/**
 * SankeyTooltip configuration component.
 *
 * Registers tooltip settings with the Sankey diagram via context.
 * This is a configuration-only component that does not render any DOM elements.
 * The actual tooltip rendering is delegated to `@syncfusion/react-svg-tooltip`,
 * which provides multi-theme support, responsive positioning, template rendering, animation, and accessibility.
 *
 * Place inside the `<Sankey>` component to enable and configure tooltips.
 *
 * @param {SankeyTooltipProps} props - Tooltip configuration options.
 * @returns {null} - This component does not render.
 *
 * @example
 * ```tsx
 * <Sankey>
 *   <SankeyTooltip
 *     enable={true}
 *     followPointer={true}
 *     fill="white"
 *     opacity={0.9}
 *     nodeFormat="Node: {value}"
 *     linkFormat="Flow: {value}"
 *     enableAnimation={true}
 *     duration={300}
 *   />
 * </Sankey>
 * ```
 *
 * @public
 */
export const SankeyTooltip: FC<SankeyTooltipProps> = (props: SankeyTooltipProps): null => {
    const { setTooltip } = useSankeyDispatch();
    const tooltipPropsKey: string = stableKey(props);
    const { nodeTemplate, linkTemplate } = props;

    // Register or update tooltip configuration when props change.
    // Templates are explicitly tracked in dependencies to ensure re-registration when they change.
    useEffect(() => {
        setTooltip(mergeDefaults(SankeyDefaults.tooltip as SankeyTooltipProps, props));
    }, [tooltipPropsKey, nodeTemplate, linkTemplate, setTooltip, props]);

    return null;
};
