import {
    forwardRef, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState,
    type ForwardRefExoticComponent,
    type JSX, type RefAttributes
} from 'react';
import { preRender } from '@syncfusion/react-base';
import { RangeNavigatorProps, RangeNavigatorModel, Size } from './base/interfaces';
import { RangeNavigatorProvider } from './layout/RangeNavigatorProvider';
import { RangeNavigatorRenderer } from './renderer/RangeNavigatorRenderer';
import { removeMeasureElement } from './utils/helper';

const ROOT_CLASS: string = 'e-control e-rangenavigator e-lib';

/**
 * Public instance contract for the React Range Navigator component.
 *
 * Exposes the public configuration and root element through a ref.
 * Use standalone print() and export() functions for printing and exporting.
 *
 * The interface name must contain the component name and must not contain
 * `Props`. The API documentation generator only creates the component overview
 * from an `I*` interface that meets both rules.
 *
 * @public
 */
export interface IRangeNavigator extends RangeNavigatorProps {
    /**
     * Specifies the root DOM element of the Range Navigator.
     *
     * @private
     */
    element: HTMLDivElement | null;
}

/**
 * **The React Range Navigator component** enables developers to display and
 * select a range of data from a continuous data source.
 *
 * It supports multiple series types, themes, range selection, tooltips,
 * responsive rendering, and export through a ref.
 *
 * ```tsx
 * import { RangeNavigator, RangeNavigatorSeries, RangeNavigatorSeriesCollection } from '@syncfusion/react-rangenavigator';
 *
 * <RangeNavigator valueType="DateTimeCategory">
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries dataSource={data} xName="date" yName="value" type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param props - Configuration properties for the Range Navigator.
 * @param ref - Ref exposing the Range Navigator instance API.
 */
export const RangeNavigator: ForwardRefExoticComponent<RangeNavigatorProps & RefAttributes<IRangeNavigator>> =
    forwardRef<IRangeNavigator, RangeNavigatorProps>(function RangeNavigator(
        props: RangeNavigatorProps,
        ref: React.Ref<IRangeNavigator>
    ): JSX.Element {
        const generatedId: string = 'rangenavigator_57725_' + useId().replace(/[^a-zA-Z0-9]/g, '');
        const id: string = props.id || generatedId;
        const rootRef: React.RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const modelProps: RangeNavigatorModel = props;
        const svgRef: React.RefObject<SVGSVGElement | null> = useRef<SVGSVGElement | null>(null);
        const publicRef: React.RefObject<IRangeNavigator | null> = useRef<IRangeNavigator | null>(null);
        const propsRef: React.RefObject<RangeNavigatorModel> = useRef(modelProps);
        propsRef.current = modelProps;
        const [containerSize, setContainerSize] = useState<Size | null>(null);
        const [parentHeight, setParentHeight] = useState(0);

        /* ---------------- size observation ---------------- */
        const measure: () => void = useCallback((): void => {
            const root: HTMLDivElement | null = rootRef.current;
            if (!root) { return; }
            const width: number = root.clientWidth || root.offsetWidth;
            const parent: HTMLElement | null = root.parentElement;
            setParentHeight(parent ? parent.clientHeight : 0);
            setContainerSize((prev: Size | null) => (prev && prev.width === width && prev.height === 0 ? prev : { width, height: 0 }));
        }, []);

        useLayoutEffect(() => {
            measure();
            const root: HTMLDivElement | null = rootRef.current;
            let observer: ResizeObserver | null = null;
            if (root && typeof ResizeObserver !== 'undefined') {
                observer = new ResizeObserver(() => measure());
                observer.observe(root);
            }
            window.addEventListener('resize', measure);
            return () => {
                observer?.disconnect();
                window.removeEventListener('resize', measure);
                removeMeasureElement();
            };
        }, [measure]);

        /* ---------------- license banner (preRender) ---------------- */
        useLayoutEffect(() => {
            const root: HTMLDivElement | null = rootRef.current;
            if (!root) { return; }
            const banner: Element | null = document.querySelector('.e-license-banner');
            if (banner) { root.appendChild(banner.cloneNode(true)); }
        }, []);

        /* ---------------- public API (simplified) ---------------- */
        const api: IRangeNavigator = {
            get element(): HTMLDivElement | null { return rootRef.current; }
        };
        publicRef.current = api;
        useImperativeHandle(ref, () => api);

        useEffect(() => {
            preRender('rangenavigator');
        }, []);

        return (
            <div
                ref={rootRef}
                id={id}
                data-theme={modelProps.theme || 'Material'}
                className={ROOT_CLASS + (modelProps.className ? ' ' + modelProps.className : '')}
                tabIndex={0}
                role="region"
                aria-label="Range navigator Syncfusion interactive chart."
                style={{
                    touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', position: 'relative', display: 'block',
                    outline: 'none', ...modelProps.style
                }}
            >
                <RangeNavigatorProvider
                    id={id}
                    rootProps={modelProps}
                    containerSize={containerSize}
                    parentHeight={parentHeight}
                    rootRef={rootRef}
                    svgRef={svgRef}
                    publicRef={publicRef}
                    renderer={<RangeNavigatorRenderer />}
                >
                    {modelProps.children}
                </RangeNavigatorProvider>
            </div>
        );
    });
