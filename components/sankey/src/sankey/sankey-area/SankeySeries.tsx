import { useEffect, useId } from 'react';
import type { SankeySeriesProps } from '../base/interfaces';
import { useSankeyDispatch } from '../layout/SankeyProvider';
import { sankeyWarn, stableKey } from '../utils/helper';

/**
 * Registers the Sankey data series (nodes and links) with the layout context.
 *
 * Configuration-only component that renders nothing. Data source and series options are passed
 * to the layout context where they are merged with defaults and used to compute graph layout.
 *
 * Only one series per Sankey diagram is supported.
 *
 * @param {SankeySeriesProps} props - Series configuration including dataSource and field mappings.
 * @returns {null} - Always returns null (configuration-only, non-rendering component).
 *
 * @example
 * ```tsx
 * <Sankey>
 *   <SankeySeries
 *     dataSource={[
 *       { from: 'A', to: 'X', value: 10 },
 *       { from: 'X', to: 'B', value: 8 }
 *     ]}
 *     sourceField="from"
 *     targetField="to"
 *     valueField="value"
 *   />
 * </Sankey>
 * ```
 *
 * @public
 */
export const SankeySeries: (props: SankeySeriesProps) => null = (
    props: SankeySeriesProps
): null => {
    const { registerSeries } = useSankeyDispatch();
    const seriesRegistrationId: string = useId();
    const { dataSource, ...seriesOptions } = props;
    const seriesOptionsKey: string = stableKey(seriesOptions);
    const labelTemplate: NonNullable<SankeySeriesProps['labelSettings']>['template'] | undefined = props.labelSettings?.template;
    const linkLabelTemplate: NonNullable<SankeySeriesProps['linkLabelSettings']>['template'] | undefined =
        props.linkLabelSettings?.template;

    useEffect(() => {
        if (!dataSource) {sankeyWarn('Missing dataSource.'); }
        if (!props.sourceField || !props.targetField || !props.valueField) {
            sankeyWarn('Missing sourceField/targetField/valueField.');
        }
        registerSeries(seriesRegistrationId, props);
    // Dependency array intentionally does not include individual fields from props.
    // The stableKey (seriesOptionsKey) captures structural changes; templates are tracked separately.
    }, [
        seriesRegistrationId,
        dataSource,
        seriesOptionsKey,
        labelTemplate,
        linkLabelTemplate,
        registerSeries
    ]);

    return null;
};
