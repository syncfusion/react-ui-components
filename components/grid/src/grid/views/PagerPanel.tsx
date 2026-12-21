import { PageProps, Pager, PagerRef } from '@syncfusion/react-pager/src/page';
import { forwardRef, ForwardRefExoticComponent, RefAttributes,  Ref, memo, JSX, useRef, useCallback, useState, useEffect } from 'react';
import { IGrid } from '../types/grid.interfaces';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { PagerArgsInfo } from '../types/page.interfaces';
import { MutableGridSetter } from '../types/interfaces';
import { ActionType } from '../types/enum';

// Keep in sync with $pager-adaptive-breakpoint in react-themes/styles/pager/pager/_*-definition.scss.
// Both drive the mobile pager cutoff: the SCSS variable feeds the media query, this constant is the
// runtime fallback when the theme does not expose --sf-adaptive-max-width on the grid element.
const ADAPTIVE_PAGER_MAX_WIDTH: number = 769;

/**
 * Reads the theme-declared adaptive breakpoint (`--sf-adaptive-max-width` on `.sf-grid`)
 * and falls back to the compiled-in constant when absent.
 *
 * @param {HTMLElement} gridElement - Grid element containing the adaptive breakpoint.
 * @returns {number} Adaptive pager breakpoint in pixels.
 */
const getAdaptiveMaxWidth: (gridElement: HTMLElement) => number = (gridElement: HTMLElement): number => {
    const declared: string = getComputedStyle(gridElement).getPropertyValue('--sf-adaptive-max-width');
    const parsed: number = parseInt(declared, 10);
    return isNaN(parsed) ? ADAPTIVE_PAGER_MAX_WIDTH : parsed;
};

/**
 * PagerPanelBase component renders the pagination controls for the grid.
 * This component encapsulates pagination functionality by wrapping the Pager component,
 * handling page navigation events, and maintaining synchronization between the grid state and pagination UI.
 * It supports features like page size selection, navigation buttons, and custom templates for pagination rendering.
 *
 * @param {Partial<PageProps>} props - Configuration for the pager including current page, total pages, and page count state
 * @param {Ref<PagerRef>} ref - Forwarded ref that exposes imperative methods for parent components
 * @returns {JSX.Element} The rendered pager element.
 */

const PagerPanelBase: ForwardRefExoticComponent<PageProps & RefAttributes<PagerRef>> =
    memo(forwardRef<PagerRef, Partial<PageProps>>((props: Partial<PageProps>, ref: Ref<PagerRef>): JSX.Element => {
        const grid: Partial<IGrid> & Partial<MutableGridSetter> = useGridComputedProvider();
        const { setCurrentPage, setGridAction, allowKeyboard, pageSettings, adaptiveSettings } = grid;
        const { totalRecordsCount, cssClass, editModule } = useGridMutableProvider();
        const isAdaptive: boolean = !!adaptiveSettings?.enabled;
        const pagerRef: React.RefObject<PagerRef> = useRef<PagerRef>(null);
        const [isPagerNarrow, setIsPagerNarrow] = useState<boolean>(false);
        useEffect((): void => {
            if (!isAdaptive || typeof ResizeObserver === 'undefined') {
                return;
            }
            const gridElement: HTMLElement | null | undefined = pagerRef.current?.element?.closest('.sf-grid');
            if (isNullOrUndefined(gridElement)) {
                return;
            }
            const adaptiveMaxWidth: number = getAdaptiveMaxWidth(gridElement);
            const observer: ResizeObserver = new ResizeObserver((): void => {
                setIsPagerNarrow(gridElement.getBoundingClientRect().width <= adaptiveMaxWidth);
            });
            observer.observe(gridElement);
            return observer.disconnect.bind(observer);
        }, [isAdaptive]);
        const isAdaptivePager: boolean = isAdaptive && isPagerNarrow;
        const setPagerRef: (instance: PagerRef) => void = useCallback((instance: PagerRef | null): void => {
            pagerRef.current = instance;
            if (typeof ref === 'function') {
                ref(instance);
            } else if (ref) {
                ref.current = instance;
            }
        }, [ref]);
        const clickHander: (e: PagerArgsInfo) => void = async(e: PagerArgsInfo) => {
            // Stop the third-party pager from changing its visual page before confirmation.
            e.cancel = true;
            e.isPageLoading = false;
            const args: PagerArgsInfo = {
                cancel: false, currentPage: e.currentPage, previousPage: e.oldPage, requestType: ActionType.Paging
            };
            args.type = 'pageChanging';
            args.isPageLoading = false;
            const confirmResult: boolean = await editModule?.checkUnsavedChanges?.() ?? true;
            if (!isNullOrUndefined(confirmResult) && !confirmResult) {
                return;
            }
            grid.onPageChangeStart?.(args);
            if (args.cancel) {
                return;
            }
            setCurrentPage(args.currentPage as number);
            setGridAction(args);
            pagerRef.current?.goToPage?.(args.currentPage as number);
        };

        return (
            <Pager
                ref={setPagerRef}
                className={cssClass + ' sf-grid-pager' + (isAdaptivePager ? ' sf-adaptive' : '')}
                totalRecordsCount={totalRecordsCount}
                pageSize={props.pageSize}
                pageCount={props.pageCount}
                currentPage={pageSettings.currentPage}
                enableRtl={grid.enableRtl}
                locale={grid.locale}
                click={clickHander}
                template={props.template}
                allowKeyboard={allowKeyboard}
            />
        );
    }
    ));

/**
 * Set display name for debugging purposes
 */
PagerPanelBase.displayName = 'PagerPanelBase';

/**
 * Export the PagerPanelBase component for direct usage if needed
 *
 * @private
 */
export { PagerPanelBase };
