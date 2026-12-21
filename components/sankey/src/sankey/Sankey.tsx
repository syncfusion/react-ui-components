import * as React from 'react';
import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef } from 'react';
import { preRender, useProviderContext } from '@syncfusion/react-base';
import { SankeyDefaults, SankeyInternals } from './base/default-properties';
import { SankeyLayoutModel, SankeyProps, SankeySize } from './base/interfaces';
import { useSankeyLayout } from './layout/LayoutContext';
import { SankeyProvider } from './layout/SankeyProvider';
import { SankeyRenderer } from './renderer/SankeyRenderer';
import { SankeyLegend } from './sankey-area/SankeyLegend';
import { SankeySeries } from './sankey-area/SankeySeries';
import { SankeySubtitle } from './sankey-area/SankeySubtitle';
import { SankeyTitle } from './sankey-area/SankeyTitle';
import { SankeyTooltip } from './sankey-area/SankeyTooltip';
import { isDevelopment, sankeyWarn } from './utils/helper';
import { useSankeySize } from './utils/useSankeySize';
import { setSankeyTelemetryFeatures, type SankeyTelemetryFeatures } from './base/telemetry';

/**
 * Ref type for the `<Sankey>` component.
 *
 * In addition to the component props, the ref contains internal members used
 * by Sankey utilities. Those members are not part of the public API.
 *
 * @public
 */
export interface ISankey extends SankeyProps {
    /**
     * Root HTML element used by Sankey utilities.
     *
     * @private
     */
    element: HTMLDivElement | null;

    /**
     * Returns the current computed layout for internal Sankey utilities.
     *
     * @returns The current layout, or `null` before it is available.
     *
     * @private
     */
    getLayout: () => SankeyLayoutModel | null;

    /**
     * Remeasures the host and recalculates the layout.
     *
     * @returns Nothing.
     *
     * @private
     */
    refresh: () => void;
}

const SUPPORTED_CHILDREN: Set<unknown> = new Set<unknown>([SankeyTitle, SankeySubtitle, SankeySeries, SankeyLegend, SankeyTooltip]);

/**
 * Resolves telemetry features from the mounted Sankey
 * child components.
 *
 * @param {React.ReactNode} children - The Sankey child
 * components.
 * @returns {SankeyTelemetryFeatures} The resolved
 * telemetry features.
 *
 * @private
 */
function resolveTelemetryFeatures(
    children: React.ReactNode
): SankeyTelemetryFeatures {
    const features:
    SankeyTelemetryFeatures = {
        title: false,
        subtitle: false,
        series: false,
        legend: false,
        tooltip: false
    };

    React.Children.forEach(
        children,
        (
            child: React.ReactNode
        ): void => {
            if (
                !React.isValidElement(
                    child
                )
            ) {
                return;
            }

            if (
                child.type === SankeyTitle
            ) {
                features.title = true;
            } else if (
                child.type ===
                SankeySubtitle
            ) {
                features.subtitle = true;
            } else if (
                child.type ===
                SankeySeries
            ) {
                features.series = true;
            } else if (
                child.type ===
                SankeyLegend
            ) {
                features.legend = true;
            } else if (
                child.type ===
                SankeyTooltip
            ) {
                features.tooltip = true;
            }
        }
    );

    return features;
}

/**
 * Bridges the imperative layout API from the layout context to the component's ref handle.
 * Synchronously exposes the current layout computation result and remeasure trigger.
 *
 * @param {Object} props - The bridge props containing the mutable ref for layout state.
 * @param {Object} props.bridge - The mutable ref that receives the current layout and remeasure callback.
 * @returns {null} Always returns null because it is a bridge component without rendered output.
 * @private
 */
function LayoutBridge(props: { bridge: React.MutableRefObject<{ layout: SankeyLayoutModel | null; remeasure: () => void }> }): null {
    const { bridge } = props;
    const { layout, remeasure } = useSankeyLayout();
    bridge.current = { layout, remeasure };
    return null;
}

/**
 * **The React Sankey component** enables developers to visualize flow and relationship data through an interactive Sankey diagram.
 * It supports configurable nodes, links, labels, titles, legends, and tooltips, with responsive layouts and accessibility support.
 *
 * ```tsx
 * import { Sankey, SankeyLegend, SankeySeries, SankeyTitle } from '@syncfusion/react-sankey';
 *
 * <Sankey width="800px" height="600px" theme="Tailwind">
 *   <SankeyTitle text="Revenue Flow Diagram" />
 *   <SankeySeries dataSource={flowData} sourceField="from" targetField="to" valueField="value" />
 * </Sankey>
 * ```
 *
 * @public
 */
export const Sankey: React.ForwardRefExoticComponent<SankeyProps & React.RefAttributes<ISankey>> =
    forwardRef<ISankey, SankeyProps>(function Sankey(props: SankeyProps, ref: React.Ref<ISankey>): React.ReactElement {
        const reactId: string = useId();
        const { dir } = useProviderContext();
        const sankeyId: string = props.id || `sankey_${reactId.replace(/[^A-Za-z0-9]/g, '')}`;
        const hostRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
        const telemetryFeatures: SankeyTelemetryFeatures =
    useMemo<SankeyTelemetryFeatures>(
        () =>
            resolveTelemetryFeatures(
                props.children
            ),
        [
            props.children
        ]
    );

        const { size: hostSize, styleWidth, styleHeight, fallback, remeasure } = useSankeySize({
            width: props.width,
            height: props.height,
            defaults: { width: SankeyDefaults.root.width, height: SankeyDefaults.root.height },
            fallbackPx: { width: SankeyInternals.fallbackWidth, height: SankeyInternals.fallbackHeight },
            hostRef
        });

        const previousSize: React.RefObject<SankeySize | null> = useRef<SankeySize | null>(null);
        useEffect((): void => {
            const previous: SankeySize | null = previousSize.current;
            previousSize.current = hostSize;
            if (
                previous &&
            (previous.width !== hostSize.width || previous.height !== hostSize.height)
            ) {
                props.onResize?.({
                    id: sankeyId,
                    width: hostSize.width,
                    height: hostSize.height
                });
            }
        }, [hostSize.width, hostSize.height, props.onResize, sankeyId]);

        const bridge: React.RefObject<{
            layout: SankeyLayoutModel | null;
            remeasure: () => void;
        }> = useRef({ layout: null, remeasure: () => undefined });

        useImperativeHandle(
            ref,
            (): ISankey => ({
                element: hostRef.current,
                theme: props.theme,
                getLayout: () => bridge.current.layout,
                refresh: () => {
                // Synchronously re-measure the host so the layout context gets a fresh
                // size without waiting for the ResizeObserver tick. This matters when
                // callers programmatically mutate sibling layout (e.g. collapse a panel)
                // that the browser may not detect as a host size change.
                    remeasure();
                    bridge.current.remeasure();
                }
            }),
            [remeasure, props.theme]
        );

        // Trigger license banner pre-render on component mount.
        // This is related to Syncfusion license management and must be called
        // once per component instance on mount (empty dependency array).
        useEffect(() => {
            preRender('sankey');
        }, []);

        useEffect((): void => {
            setSankeyTelemetryFeatures(
                telemetryFeatures
            );
        }, [
            telemetryFeatures.title,
            telemetryFeatures.subtitle,
            telemetryFeatures.series,
            telemetryFeatures.legend,
            telemetryFeatures.tooltip
        ]);

        if (isDevelopment()) {
            React.Children.forEach(props.children, (child: React.ReactNode) => {
                if (React.isValidElement(child) && !SUPPORTED_CHILDREN.has(child.type)) {
                    const childName: string = typeof child.type === 'string'
                        ? child.type
                        : (child.type as { name?: string }).name ?? 'unknown';
                    sankeyWarn(`Unsupported direct child "${childName}".`);
                }
            });
        }

        // Keep the hostSize object identity stable for memoization in providers downstream.
        const sizeRef: React.RefObject<SankeySize> = useRef<SankeySize>(hostSize);
        if (sizeRef.current.width !== hostSize.width || sizeRef.current.height !== hostSize.height) {sizeRef.current = hostSize; }

        const { children, ...rest } = props;
        const enableRtl: boolean = props.enableRtl ?? dir === 'rtl';
        const rootProps: SankeyProps = useStableRootProps({ ...rest, enableRtl });

        return (
            <div
                ref={hostRef}
                id={sankeyId}
                tabIndex={props.accessibility?.focusable === false ? -1 : (props.accessibility?.tabIndex ?? 0)}
                dir={enableRtl ? 'rtl' : dir}
                data-size-fallback={fallback.width || fallback.height ? [fallback.width && 'width', fallback.height && 'height'].filter(Boolean).join(' ') : undefined}
                style={{
                    position: 'relative',
                    width: styleWidth,
                    height: styleHeight,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    outline: 'none'
                }}
                onBlur={(event: React.FocusEvent<HTMLDivElement>): void => {
                    const relatedTarget: Node | null = event.relatedTarget as Node | null;
                    if (
                        event.target !== event.currentTarget &&
                    relatedTarget &&
                    event.currentTarget.contains(relatedTarget)
                    ) {return; }
                    event.currentTarget.style.outline = 'none';
                    event.currentTarget.style.margin = '0px';
                }}
            >
                <SankeyProvider sankeyId={sankeyId} rootProps={rootProps} hostSize={sizeRef.current} hostRef={hostRef}>
                    {children}
                    <LayoutBridge bridge={bridge} />
                    <SankeyRenderer />
                </SankeyProvider>
            </div>
        );
    });

export default Sankey;

/**
 * Maintains object identity stability for root props to optimize memoization in downstream providers.
 *
 * Serializes props (excluding event handlers and templates) to detect meaningful changes.
 * When props are semantically unchanged, returns the previous object reference.
 * When props change, updates event handlers in-place without changing the object identity,
 * allowing providers to skip unnecessary re-renders while keeping handlers up-to-date.
 *
 * @param {SankeyProps} props - The current root props.
 * @returns {SankeyProps} A props object with stable identity across shallow-equivalent re-renders.
 *
 * @private
 */
function useStableRootProps(props: SankeyProps): SankeyProps {
    const key: string = JSON.stringify(props, (k: string, v: unknown) => (typeof v === 'function' ? `fn:${k}` : React.isValidElement(v) ? 'element' : v));
    const ref: React.RefObject<{ key: string; value: SankeyProps; }> = useRef<{ key: string; value: SankeyProps }>({ key, value: props });
    const tpl: React.ReactNode | (() => React.ReactNode) = props.noDataTemplate;
    const tplRef: React.RefObject<React.ReactNode | (() => React.ReactNode)> = useRef(tpl);
    if (ref.current.key !== key || tplRef.current !== tpl) {
        ref.current = { key, value: props };
        tplRef.current = tpl;
    } else {
    // Update event handlers without changing object identity, allowing memoized consumers to skip renders.
        Object.assign(        ref.current.value, {
            onNodeClick: props.onNodeClick,
            onLinkClick: props.onLinkClick,
            onResize: props.onResize,
            onLegendClick: props.onLegendClick,
            onTooltipRender: props.onTooltipRender,
            nodeRender: props.nodeRender,
            linkRender: props.linkRender,
            labelRender: props.labelRender,
            nodeEnter: props.nodeEnter,
            nodeLeave: props.nodeLeave,
            linkEnter: props.linkEnter,
            linkLeave: props.linkLeave
        });
    }
    return ref.current.value;
}
