import * as React from 'react';
import { useEffect, useState } from 'react';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import { ANIMATION_WINDOWS, runAnimation, windowProgress } from '../utils/animation';
import { prefersReducedMotion } from '../utils/helper';
import { SankeyLabelRenderer } from './SankeyLabelRenderer';
import { SankeyLinkLabelRenderer } from './SankeyLinkLabelRenderer';
import { SankeyLinkRenderer } from './SankeyLinkRenderer';
import { SankeyNodeRenderer } from './SankeyNodeRenderer';
import { useSankeySeriesA11y } from '../user-interaction/sankey-keyboard';
import type { AnimationHandle } from '../utils/animation';
import type { SankeyLayoutModel } from '../base/interfaces';

/**
 * Renders all series elements in the correct order: links, nodes, and labels.
 *
 * Manages the one-time initial animation (not replayed on resize, theme, or data updates).
 * Rendering order is mandatory: links → nodes → labels → optional link labels.
 *
 * @param {Object} props - The component props.
 * @param {string} props.idPrefix - The prefix for generating element IDs.
 * @returns {React.ReactElement | null} The SVG group containing all series elements or null if no layout.
 * @private
 */
export function SankeySeriesRenderer({ idPrefix }: { idPrefix: string }): React.ReactElement | null {
    const { layout, options } = useSankeyLayout();
    const { animationRef, root } = useSankey();
    const animationEnabled: boolean = options.animation.enable;
    const [progress, setProgress] = useState(() => (animationRef.current.played || !animationEnabled ? 1 : 0));
    const hasLayout: boolean = !!layout;
    const accessibility: ReturnType<typeof useSankeySeriesA11y> = useSankeySeriesA11y();

    useEffect(() => {
        if (!hasLayout || animationRef.current.played) {return; }
        animationRef.current.played = true;
        if (!animationEnabled) {
            setProgress(1);
            return;
        }
        if (prefersReducedMotion() || options.animation.duration === 0) {
            setProgress(1);
            return;
        }
        let animationFinished: boolean = false;
        const animationHandle: AnimationHandle = runAnimation(
            options.animation.duration,
            options.animation.delay,
            setProgress,
            (): void => {
                animationFinished = true;
            }
        );
        return () => {
            animationHandle.cancel();
            // Strict Mode / unmount mid-flight: allow a clean restart on remount.
            if (!animationFinished) {animationRef.current.played = false; }
        };
    }, [hasLayout]);

    if (!layout) {return null; }

    const animating: boolean = progress < 1;
    const clipId: string = `${idPrefix}_link_clip`;
    const linkAnimationProgress: number = windowProgress(progress, ANIMATION_WINDOWS.links);
    const layoutBounds: SankeyLayoutModel['bounds'] = layout.bounds;
    const isVertical: boolean = layout.orientation === 'Vertical';
    // Reveal links from source to target: left→right, right→left (RTL) or top→bottom (Vertical).
    const clipRect: { x: number; y: number; width: number; height: number } = isVertical
        ? {
            x: layoutBounds.x - 1,
            y: layoutBounds.y - 1,
            width: layoutBounds.width + 2,
            height: Math.max(0, (layoutBounds.height + 2) * linkAnimationProgress)
        }
        : ((): { x: number; y: number; width: number; height: number } => {
            const revealWidth: number = Math.max(0, (layoutBounds.width + 2) * linkAnimationProgress);
            return {
                x: root.enableRtl ? layoutBounds.x + layoutBounds.width + 1 - revealWidth : layoutBounds.x - 1,
                y: layoutBounds.y - 1,
                width: revealWidth,
                height: layoutBounds.height + 2
            };
        })();

    return (
        <g onKeyDown={accessibility.onKeyDown}>
            {animating && (
                <defs>
                    <clipPath id={clipId}>
                        <rect {...clipRect} />
                    </clipPath>
                </defs>
            )}
            <SankeyLinkRenderer clipId={animating ? clipId : undefined} />
            <SankeyNodeRenderer progress={progress} idPrefix={idPrefix} />
            <SankeyLabelRenderer progress={progress} />
            <SankeyLinkLabelRenderer progress={progress} />
        </g>
    );
}
