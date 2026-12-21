import { useEffect, type FC } from 'react';
import { SankeyDefaults } from '../base/default-properties';
import type { SankeyTitleProps } from '../base/interfaces';
import { useSankeyDispatch } from '../layout/SankeyProvider';
import { mergeDefaults, stableKey } from '../utils/helper';

/**
 * SankeyTitle configuration component.
 *
 * Registers the Sankey diagram's title with the root component via context.
 * This is a configuration-only component that does not render any DOM elements.
 * The actual title rendering is handled by the diagram layout system.
 *
 * Place inside the `<Sankey>` component to define the title.
 *
 * @param {SankeyTitleProps} props - Title configuration options.
 * @returns {null} - This component does not render.
 *
 * @example
 * ```tsx
 * <Sankey>
 *   <SankeyTitle text="Revenue Flow" fontSize="18px" />
 * </Sankey>
 * ```
 *
 * @public
 */
export const SankeyTitle: FC<SankeyTitleProps> = (props: SankeyTitleProps): null => {
    const { setTitle } = useSankeyDispatch();
    const titlePropsKey: string = stableKey(props);

    // Register or update title configuration when props change.
    useEffect(() => {
        setTitle(mergeDefaults(SankeyDefaults.title as SankeyTitleProps, props));
    }, [titlePropsKey, setTitle, props]);

    return null;
};
