import { memo, useEffect, useMemo, useRef, type FC, type HTMLAttributes, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { ActionOnScrollType, CollisionType, Popup } from '@syncfusion/react-popups';
import { useColorPickerApi, useRootOptions } from '../context/color-picker-context';
import { mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getPanelStateProps } from '../getters/component-props';

/**
 * `ColorPickerPanel` is a semantic popup surface for the content displayed by `ColorPicker`.
 * Provides consistent styling and structure for hosting picker and palette views within the popup.
 *
 * ```tsx
 * import { ColorPicker, ColorPickerTrigger, ColorPickerTriggerSwatch, ColorPickerPanel, ColorPickerPickerView, ColorPickerArea, ColorPickerEditRow, ColorPickerSliders, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerPreview, ColorPickerPreviewCurrent, ColorPickerPreviewPrevious, ColorPickerInputRow, ColorPickerFormatSelect, ColorPickerInput, ColorPickerChannelHexInput, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton, ColorPickerAreaThumb } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker>
 *             <ColorPickerTrigger>
 *                 <ColorPickerTriggerSwatch />
 *             </ColorPickerTrigger>
 *             <ColorPickerPanel>
 *                 <ColorPickerPickerView>
 *                     <ColorPickerArea>
 *                         <ColorPickerAreaThumb />
 *                     </ColorPickerArea>
 *                     <ColorPickerEditRow>
 *                         <ColorPickerSliders>
 *                             <ColorPickerHueSlider />
 *                             <ColorPickerAlphaSlider />
 *                         </ColorPickerSliders>
 *                         <ColorPickerPreview>
 *                             <ColorPickerPreviewCurrent />
 *                             <ColorPickerPreviewPrevious />
 *                         </ColorPickerPreview>
 *                     </ColorPickerEditRow>
 *                     <ColorPickerInputRow>
 *                         <ColorPickerChannelHexInput />
 *                         <ColorPickerInput />
 *                         <ColorPickerFormatSelect />
 *                     </ColorPickerInputRow>
 *                     <ColorPickerFooter>
 *                         <ColorPickerCancelButton />
 *                         <ColorPickerApplyButton />
 *                     </ColorPickerFooter>
 *                 </ColorPickerPickerView>
 *             </ColorPickerPanel>
 *         </ColorPicker>
 *     );
 * }
 * ```
 */
export interface ColorPickerPanelProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerPanelProps = ColorPickerPanelProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerPanel: FC<IColorPickerPanelProps> =
    memo((props: IColorPickerPanelProps): ReactNode => {
        const { children, className, ...restProps } = props;
        const api: ReturnType<typeof useColorPickerApi> = useColorPickerApi();
        const rootOptions: ReturnType<typeof useRootOptions> = useRootOptions();
        const panelRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);

        const FOCUSABLE_SELECTOR: string = [
            'a[href]',
            'button:not([disabled])',
            'input:not([disabled])',
            'select:not([disabled])',
            'textarea:not([disabled])',
            '[tabindex]:not([tabindex="-1"])'
        ].join(',');

        const getFocusables: (container: HTMLElement | null) => HTMLElement[] = (container: HTMLElement | null): HTMLElement[] => {
            if (!container) {
                return [];
            }
            return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
                .filter((element: HTMLElement) => element.getClientRects().length > 0);
        };

        useEffect(() => {
            if (!api.open || api.inline) {
                return undefined;
            }
            const trigger: HTMLElement | null = rootOptions.triggerRef.current;
            const frame: number = requestAnimationFrame((): void => {
                const panel: HTMLDivElement | null = panelRef.current;
                if (panel && !panel.contains(document.activeElement)) {
                    (getFocusables(panel)[0] ?? panel).focus();
                }
            });
            return (): void => {
                cancelAnimationFrame(frame);
                const active: Element | null = document.activeElement;
                if (!active || active === document.body || panelRef.current?.contains(active) || !document.body.contains(active)) {
                    (getFocusables(trigger)[0] ?? null)?.focus();
                }
            };
        }, [api.open, api.inline, rootOptions.triggerRef]);

        useEffect(() => {
            if (!api.open || api.inline) {
                return undefined;
            }
            const handlePointerDown: (event: PointerEvent) => void = (event: PointerEvent): void => {
                const target: Node | null = event.target as Node | null;
                if (!target) {
                    return;
                }
                const root: HTMLDivElement | null = rootOptions.rootRef.current;
                const trigger: HTMLElement | null = rootOptions.triggerRef.current;
                const panel: HTMLDivElement | null = panelRef.current;
                if (
                    (root && root.contains(target)) ||
                    (trigger && trigger.contains(target)) ||
                    (panel && panel.contains(target))
                ) {
                    return;
                }
                api.cancel(event as unknown as SyntheticEvent, 'outside');
            };
            const handleKeyDown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
                if (event.key === 'Escape' && !event.defaultPrevented) {
                    const active: HTMLElement | null = document.activeElement as HTMLElement | null;
                    const root: HTMLDivElement | null = rootOptions.rootRef.current;
                    const trigger: HTMLElement | null = rootOptions.triggerRef.current;
                    const panel: HTMLDivElement | null = panelRef.current;
                    if (
                        !active ||
                        !((root && root.contains(active)) || (trigger && trigger.contains(active)) || (panel && panel.contains(active)))
                    ) {
                        return;
                    }
                    event.preventDefault();
                    api.cancel(event as unknown as SyntheticEvent, 'escape');
                    return;
                }
                if (event.key !== 'Tab') {
                    return;
                }
                const container: HTMLDivElement | null = panelRef.current;
                if (!container) {
                    return;
                }
                const active: HTMLElement | null = document.activeElement as HTMLElement | null;
                if (!active) {
                    return;
                }
                const triggerFocusables: HTMLElement[] = getFocusables(rootOptions.triggerRef.current);
                const panelFocusables: HTMLElement[] = getFocusables(container);
                if (panelFocusables.length === 0) {
                    return;
                }
                const first: HTMLElement = panelFocusables[0];
                const last: HTMLElement = panelFocusables[panelFocusables.length - 1];
                if (triggerFocusables.includes(active)) {
                    if (!event.shiftKey && active === triggerFocusables[triggerFocusables.length - 1]) {
                        event.preventDefault();
                        first.focus();
                    }
                    return;
                }
                if (!container.contains(active)) {
                    return;
                }
                if (event.shiftKey) {
                    if (active === first || active === container) {
                        event.preventDefault();
                        last.focus();
                    }
                } else if (active === last) {
                    event.preventDefault();
                    (triggerFocusables[0] ?? first).focus();
                }
            };
            document.addEventListener('pointerdown', handlePointerDown, true);
            document.addEventListener('keydown', handleKeyDown, true);
            return (): void => {
                document.removeEventListener('pointerdown', handlePointerDown, true);
                document.removeEventListener('keydown', handleKeyDown, true);
            };
        }, [api.cancel, api.open, api.inline, api.setOpen, rootOptions.rootRef, rootOptions.triggerRef]);

        const stateClasses: string = useMemo((): string => {
            return [
                rootOptions.disabled ? COLORPICKER_CLASSES.DISABLED : ''
            ].filter(Boolean).join(' ');
        }, [rootOptions.disabled]);

        const panelClassName: string = useMemo((): string => {
            if (rootOptions.unstyled) {
                return [stateClasses, className].filter(Boolean).join(' ');
            }
            return [
                COLORPICKER_CLASSES.ROOT,
                stateClasses,
                className
            ].filter(Boolean).join(' ');
        }, [rootOptions.unstyled, stateClasses, className]);

        const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
            return mergePropsWithClass(
                api.getPanelProps() as object,
                { ...getPanelStateProps(rootOptions.unstyled), ...restProps },
                panelClassName
            ) as HTMLAttributes<HTMLDivElement>;
        }, [api, rootOptions.unstyled, panelClassName, restProps]);

        if (api.inline) {
            return (
                <div
                    ref={panelRef}
                    {...merged}
                    className={`${COLORPICKER_CLASSES.PANEL} ${merged.className ?? ''}`.trim()}
                >
                    {children}
                </div>
            );
        }

        const popupNode: ReactNode = (
            <Popup
                open={api.open}
                relateTo={rootOptions.triggerRef.current ?? undefined}
                anchorAlign={{ horizontal: 'left', vertical: 'bottom' }}
                popupAlign={{ horizontal: 'left', vertical: 'top' }}
                collision={{ X: CollisionType.Flip, Y: CollisionType.Flip }}
                actionOnScroll={ActionOnScrollType.Reposition}
                autoReposition={true}
                zIndex={1000}
                className={`${COLORPICKER_CLASSES.PANEL}`}
            >
                <div
                    ref={panelRef}
                    tabIndex={-1}
                    {...merged}
                >
                    {children}
                </div>
            </Popup>
        );

        if (!api.open) {
            return null;
        }

        return typeof document === 'undefined'
            ? popupNode
            : createPortal(popupNode, document.body);
    });

ColorPickerPanel.displayName = 'ColorPickerPanel';
