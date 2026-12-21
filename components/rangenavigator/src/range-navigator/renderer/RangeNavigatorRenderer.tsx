/**
 * Composes the Range Navigator DOM in EJ2 order:
 * `_Secondary_Element` (tooltips) → `_svg` → `_ChartBorder` → `_chart` (series) → `_SeriesBorder`
 * → `_GridLines` → `_AxisLabels` → `_sliders`.
 */
import { useContext, useLayoutEffect, type JSX } from 'react';
import { useLayout } from '../layout/LayoutContext';
import { ModelContext } from '../layout/RangeNavigatorProvider';
import { RangeAxisRenderer } from './RangeAxisRenderer';
import { RangeSeriesRenderer } from './RangeSeriesRenderer';
import { RangeSliderRenderer } from './RangeSliderRenderer';
import { RangeTooltipRenderer } from './RangeTooltipRenderer';
import { n } from '../utils/helper';
import type { RenderModel } from '../base/internal-interfaces';
import type { LayoutContextValue } from '../layout/LayoutContext';

/**
 * The root renderer. Wires the layout context into the series / axis / slider / tooltip renderers
 * and forwards the resolved model to the top-level SVG tree.
 *
 * @returns {JSX.Element | null} The rendered SVG tree, or `null` when no model is available yet.
 * @private
 */
export function RangeNavigatorRenderer(): JSX.Element | null {
    const model: RenderModel | null = useContext(ModelContext);
    const layout: LayoutContextValue = useLayout();
    const { id } = layout;

    // EJ2 renderChart tail, once per render pass (version).
    useLayoutEffect(() => {
        if (!model) { return; }
        layout.sliderRef.current?.afterRender(model);
    }, [model?.version]);

    if (!model) { return null; }
    const { availableSize, config } = model;
    return (
        <>
            {config.tooltip.enable && (
                <div id={id + '_Secondary_Element'} style={{ position: 'relative' }}>
                    <RangeTooltipRenderer ref={layout.tooltipRef} model={model} />
                </div>
            )}
            <svg ref={layout.svgRef} id={id + '_svg'} width={n(availableSize.width)} height={n(availableSize.height)}
                aria-label="Interactive chart" style={{ display: 'block', overflow: 'hidden' }}
                xmlns="http://www.w3.org/2000/svg">
                <rect id={id + '_ChartBorder'} fill={model.background} stroke="transparent" strokeWidth={0} opacity={1}
                    x={0} y={0} width={n(availableSize.width)} height={n(availableSize.height)} />
                <RangeSeriesRenderer id={id} series={model.series} rtl={config.rtl} version={model.version}
                    borderPath={model.seriesBorderPath} borderColor={model.seriesBorderColor}
                    borderWidth={config.navigatorBorder.width ?? 1} borderDashArray={config.navigatorBorder.dashArray || ''} />
                <RangeAxisRenderer id={id} axis={model.axis} themeFont={model.themeStyle.axisLabelFont}
                    majorTickColor={config.majorTickLines.color || model.themeStyle.gridLineColor} />
                <RangeSliderRenderer ref={layout.sliderRef} model={model} />
            </svg>
        </>
    );
}
