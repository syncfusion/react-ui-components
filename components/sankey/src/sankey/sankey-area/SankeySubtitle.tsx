import { useEffect, type FC } from 'react';
import { SankeyDefaults } from '../base/default-properties';
import type { SankeyTitleProps } from '../base/interfaces';
import { useSankeyDispatch } from '../layout/SankeyProvider';
import { mergeDefaults, stableKey } from '../utils/helper';

/**
 * SankeySubtitle configuration component.
 *
 * Registers the Sankey diagram's subtitle with the root component via context.
 * This is a configuration-only component that does not render any DOM elements.
 * The actual subtitle rendering is handled by the diagram layout system.
 *
 * Place inside the `<Sankey>` component to define the subtitle.
 *
 * @param {SankeyTitleProps} props - Subtitle configuration options.
 * @returns {null} - This component does not render.
 *
 * @example
 * ```tsx
 * <Sankey>
 *   <SankeyTitle text="Annual Report" />
 *   <SankeySubtitle text="2024" fontSize="14px" />
 * </Sankey>
 * ```
 *
 * @public
 */
export const SankeySubtitle: FC<SankeyTitleProps> = (props: SankeyTitleProps): null => {
    const { setSubtitle } = useSankeyDispatch();
    const subtitlePropsKey: string = stableKey(props);

    // Register or update subtitle configuration when props change.
    useEffect(() => {
        setSubtitle(mergeDefaults(SankeyDefaults.subtitle as SankeyTitleProps, props));
    }, [subtitlePropsKey, setSubtitle, props]);

    return null;
};
