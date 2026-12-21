import {
    forwardRef, useImperativeHandle, useRef, type ForwardedRef, type ForwardRefExoticComponent, type JSX,
    type RefAttributes, type RefObject
} from 'react';
import type { DrawingToolProps, DrawingToolRef } from './base/interfaces';
import { useDrawingTool, type DrawingToolModel } from './hooks/useDrawingTool';
import { DrawingToolLayout } from './layout/DrawingToolLayout';

/**
 * Drawing overlay: renders the drawings of the panes and implements creation, selection, editing, snapping, the context
 * toolbar, settings, text editing, the drawing manager and keyboard access. The component is controlled: changes are
 * proposed through cancellable events and the host commits them.
 */
export const DrawingTool: ForwardRefExoticComponent<DrawingToolProps & RefAttributes<DrawingToolRef>> =
    forwardRef<DrawingToolRef, DrawingToolProps>(function DrawingTool(props: DrawingToolProps, ref: ForwardedRef<DrawingToolRef>):
    JSX.Element | null {
        const root: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const svg: RefObject<SVGSVGElement | null> = useRef<SVGSVGElement | null>(null);
        const model: DrawingToolModel = useDrawingTool(props, root);
        const id: string = props.id ?? 'sf-drawing';
        useImperativeHandle(ref, (): DrawingToolRef => ({
            get element(): HTMLDivElement | null { return root.current; },
            getExportSource: (): SVGSVGElement | null => svg.current,
            cancel: (): void => model.creation?.cancel()
        }), [model.creation]);
        if (!props.panes.length) {
            return null;
        }
        return <DrawingToolLayout id={id} model={model} props={props} root={root} svg={svg} />;
    });
