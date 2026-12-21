import { useEffect, type FC } from 'react';
import { SankeyDefaults } from '../base/default-properties';
import type { SankeyLegendProps } from '../base/interfaces';
import { useSankeyDispatch } from '../layout/SankeyProvider';
import { mergeDefaults, stableKey } from '../utils/helper';

/**
 * SankeyLegend configuration component.
 *
 * Registers the Sankey diagram's node legend with the root component via context.
 * This is a configuration-only component that does not render any DOM elements.
 * The actual legend rendering is handled by the diagram layout system.
 *
 * Simply declaring `<SankeyLegend />` enables the legend (visible by default).
 * Pass `visible={false}` to disable it.
 *
 * Place inside the `<Sankey>` component to define the legend.
 *
 * @param {SankeyLegendProps} props - Legend configuration options.
 * @returns {null} - This component does not render.
 *
 * @example
 * ```tsx
 * <Sankey>
 *   <SankeyLegend position="Right" shape="Rectangle" />
 * </Sankey>
 * ```
 *
 * @public
 */
export const SankeyLegend: FC<SankeyLegendProps> = (props: SankeyLegendProps): null => {
    const { setLegend } = useSankeyDispatch();
    const legendPropsKey: string = stableKey(props);
    const { template } = props;

    // Register or update legend configuration when props change.
    // The template is explicitly tracked in dependencies to ensure re-registration when it changes.
    useEffect(() => {
        setLegend(mergeDefaults({ ...SankeyDefaults.legend, visible: true } as SankeyLegendProps, props));
    }, [legendPropsKey, template, setLegend, props]);

    return null;
};
