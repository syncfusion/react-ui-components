/**
 * Layout context: stable references shared by the renderers (root / svg elements, latest event
 * callbacks, selection state and the tooltip API). The value object is stable for the lifetime of
 * the component, so pointer interaction never re-renders consumers through this context.
 */
import { createContext, useContext, type RefObject } from 'react';
import type { RangeNavigatorEvents, RenderModel } from '../base/internal-interfaces';
import type { RangeNavigatorRef } from '../base/interfaces';
import type { RangeTooltipHandle } from '../renderer/RangeTooltipRenderer';
import type { RangeSliderHandle } from '../renderer/RangeSliderRenderer';

/** EJ2 `control.startValue / endValue` plus the last values emitted through `changed`. */
/** @private */
export interface SelectionState {
    startValue: number | null;
    endValue: number | null;
    lastEmitted: (number | Date)[] | null;
}
/** @private */

export interface LayoutContextValue {
    id: string;
    rootRef: RefObject<HTMLDivElement | null>;
    svgRef: RefObject<SVGSVGElement | null>;
    events: RefObject<RangeNavigatorEvents>;
    selection: SelectionState;
    tooltipRef: RefObject<RangeTooltipHandle | null>;
    sliderRef: RefObject<RangeSliderHandle | null>;
    modelRef: RefObject<RenderModel | null>;
    publicRef: { current: RangeNavigatorRef | null };
}
/** @private */

export const LayoutContext: React.Context<LayoutContextValue | null> = createContext<LayoutContextValue | null>(null);

const NULL_ROOT_REF: RefObject<HTMLDivElement | null> = { current: null };
const NULL_SVG_REF: RefObject<SVGSVGElement | null> = { current: null };
const NULL_TOOLTIP_REF: RefObject<RangeTooltipHandle | null> = { current: null };
const NULL_SLIDER_REF: RefObject<RangeSliderHandle | null> = { current: null };
const NULL_MODEL_REF: RefObject<RenderModel | null> = { current: null };
const NULL_EVENTS_REF: RefObject<RangeNavigatorEvents> = { current: {} };
const NULL_PUBLIC_REF: { current: RangeNavigatorRef | null } = { current: null };

const FALLBACK_LAYOUT: LayoutContextValue = {
    id: '',
    rootRef: NULL_ROOT_REF,
    svgRef: NULL_SVG_REF,
    events: NULL_EVENTS_REF,
    selection: { startValue: null, endValue: null, lastEmitted: null },
    tooltipRef: NULL_TOOLTIP_REF,
    sliderRef: NULL_SLIDER_REF,
    modelRef: NULL_MODEL_REF,
    publicRef: NULL_PUBLIC_REF
};

/**
 * Reads the layout context value, falling back to a default when no provider is mounted.
 *
 * @returns {LayoutContextValue} The active layout context value or a fallback.
 * @private
 */
export function useLayout(): LayoutContextValue {
    return useContext(LayoutContext) || FALLBACK_LAYOUT;
}
