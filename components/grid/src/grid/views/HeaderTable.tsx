import {
    forwardRef,
    ForwardRefExoticComponent,
    RefAttributes,
    useImperativeHandle,
    useRef,
    useMemo,
    useCallback,
    useEffect,
    memo,
    JSX,
    RefObject,
    useState,
    useLayoutEffect
} from 'react';
import { HeaderRowsBase } from './HeaderRows';
import { HeaderRowsRef, HeaderTableRef, IHeaderTableBase } from '../types/interfaces';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import { buildVisibleColumnGroup, parseUnit } from '../utils/utils';
import type { ColumnProps } from '../types/column.interfaces';
import ColumnMenu from '../components/ColumnMenu';
import { useAdaptiveDialogConfig } from '../hooks/useAdaptiveDialogConfig';
import { AdaptiveColumnMenuContext } from '../contexts/AdaptiveColumnMenuContext';
import type { AdaptiveColumnMenuContextValue } from '../contexts/AdaptiveColumnMenuContext';

interface AdaptiveColumnMenuState {
    column: ColumnProps;
    position: { top: number; left: number };
}

/**
 * HeaderTableBase component renders the table structure for grid headers
 *
 * @component
 * @private
 * @param {Partial<IHeaderTableBase>} props - Component properties
 * @param {string} [props.className] - Additional CSS class names
 * @param {string} [props.role] - ARIA role attribute
 * @param {Object} [props.style] - Inline styles for the table
 * @param {RefObject<HeaderTableRef>} ref - Forwarded ref to expose internal elements and methods
 * @returns {JSX.Element} The rendered header table component
 */
const HeaderTableBase: ForwardRefExoticComponent<Partial<IHeaderTableBase> & RefAttributes<HeaderTableRef>> =
    memo(forwardRef<HeaderTableRef, Partial<IHeaderTableBase>>(
        (props: Partial<IHeaderTableBase>, ref: RefObject<HeaderTableRef>) => {
            // Access grid context providers
            const { colElements: ColElements, offsetX, virtualSettings, columnWidthInfo, leftPinnedColumns,
                rightPinnedColumns } = useGridMutableProvider();
            const { id, scrollModule, rowNumberSettings, dragAndDropSettings, getVisibleColumns } = useGridComputedProvider();
            const { isAdaptive } = useAdaptiveDialogConfig();

            // Refs for DOM elements and child components
            const headerTableRef: RefObject<HTMLTableElement> = useRef<HTMLTableElement>(null);
            const rowSectionRef: RefObject<HeaderRowsRef> = useRef<HeaderRowsRef>(null);
            const adaptiveMenuTargetRef: RefObject<HTMLElement> = useRef<HTMLElement>(null);
            const activeAdaptiveColumnUidRef: RefObject<string> = useRef<string>(null);
            const [forceRerender, setForceRerender] = useState<Object>({});
            const [adaptiveMenu, setAdaptiveMenu] = useState<AdaptiveColumnMenuState | null>(null);
            const totalWidth: RefObject<number> = useRef(0);

            const openAdaptiveMenu: AdaptiveColumnMenuContextValue['openMenu'] = useCallback((
                column: ColumnProps,
                columnUid: string,
                target: HTMLElement,
                position: { top: number; left: number }
            ): void => {
                activeAdaptiveColumnUidRef.current = columnUid;
                adaptiveMenuTargetRef.current = target;
                setAdaptiveMenu({ column, position });
            }, []);

            const closeAdaptiveMenu: () => void = useCallback((): void => {
                activeAdaptiveColumnUidRef.current = null;
                adaptiveMenuTargetRef.current = null;
                setAdaptiveMenu(null);
            }, []);

            const refreshAdaptiveMenuTarget: AdaptiveColumnMenuContextValue['refreshTarget'] = useCallback((
                columnUid: string,
                target: HTMLElement | null
            ): void => {
                if (activeAdaptiveColumnUidRef.current === columnUid && target) {
                    adaptiveMenuTargetRef.current = target;
                }
            }, []);

            const activeColumnUid: string | null = activeAdaptiveColumnUidRef.current;
            useEffect((): void => {
                if (!isAdaptive && adaptiveMenu) {
                    closeAdaptiveMenu();
                }
            }, [isAdaptive, adaptiveMenu, closeAdaptiveMenu]);

            const adaptiveColumnMenuContextValue: AdaptiveColumnMenuContextValue = useMemo((): AdaptiveColumnMenuContextValue => ({
                isAdaptive,
                activeColumnUid,
                openMenu: openAdaptiveMenu,
                closeMenu: closeAdaptiveMenu,
                refreshTarget: refreshAdaptiveMenuTarget
            }), [isAdaptive, activeColumnUid, openAdaptiveMenu, closeAdaptiveMenu, refreshAdaptiveMenuTarget]);

            /**
             * Memoized colgroup element to prevent unnecessary re-renders
             * Contains column definitions for the table
             */
            const colGroupContent: JSX.Element = useMemo(() => {
                let visibleCols: JSX.Element[] = [];

                if (ColElements.length) {
                    if (!virtualSettings.enableColumn) {
                        visibleCols = ColElements;
                        if (columnWidthInfo.current.maxTableWidth || columnWidthInfo.current.resizeTableWidth) {
                            totalWidth.current = 0;
                            for (let i: number = 0; i < ColElements.length; i++) {
                                const styleWidth: number = ColElements[i as number]?.props?.style?.width;
                                totalWidth.current += parseUnit(styleWidth);
                            }
                        }
                    } else {
                        const startIndex: number = scrollModule?.virtualColumnInfo?.startIndex ?? 0;
                        const endIndex: number = scrollModule?.virtualColumnInfo?.endIndex ?? ColElements.length;
                        const nextGroup: { visibleCols: JSX.Element[]; totalWidth: number } = buildVisibleColumnGroup(
                            ColElements,
                            getVisibleColumns(),
                            leftPinnedColumns,
                            rightPinnedColumns,
                            startIndex,
                            endIndex
                        );
                        visibleCols = nextGroup.visibleCols;
                        totalWidth.current = nextGroup.totalWidth;
                    }
                }

                return (
                    <colgroup
                        key={`content-${id}-colgroup`}
                        id={`content-${id}-colgroup`}
                    >
                        {visibleCols.length > 0 ? visibleCols : null}
                    </colgroup>
                );
            }, [
                ColElements,
                id,
                offsetX,
                getVisibleColumns,
                virtualSettings.enableColumn,
                scrollModule?.virtualColumnInfo?.startIndex,
                scrollModule?.virtualColumnInfo?.endIndex,
                forceRerender, totalWidth.current, rowNumberSettings?.enabled, dragAndDropSettings?.enabled
            ]);

            /**
             * Expose internal elements and methods through the forwarded ref
             */
            useImperativeHandle(ref, () => ({
                headerTableRef: headerTableRef.current,
                getHeaderTable: () => headerTableRef.current,
                columnClientWidth: totalWidth.current,
                ...(rowSectionRef.current)
            }), [headerTableRef.current, rowSectionRef.current, totalWidth.current]);

            useLayoutEffect(() => {
                setForceRerender({});
            }, [offsetX]);

            /**
             * Memoized header rows component to prevent unnecessary re-renders
             */
            const headerRows: JSX.Element = useMemo(() => (
                <HeaderRowsBase
                    ref={rowSectionRef}
                    role="rowgroup"
                />
            ), []);

            return (
                <AdaptiveColumnMenuContext.Provider value={adaptiveColumnMenuContextValue}>
                    <>
                        <table
                            ref={headerTableRef}
                            {...props}
                            style={{
                                ...props.style, ...(columnWidthInfo.current.maxTableWidth || columnWidthInfo.current.resizeTableWidth ?
                                    { width: totalWidth.current } : {})
                            }}
                        >
                            {/* {leftPinnedColumns?.size && <caption className="sf-hide">PinnedRows_header_table</caption>} */}
                            {colGroupContent}
                            {headerRows}
                        </table>
                        {isAdaptive && adaptiveMenu && (
                            <ColumnMenu
                                column={adaptiveMenu.column}
                                position={adaptiveMenu.position}
                                targetRef={adaptiveMenuTargetRef}
                                onClose={closeAdaptiveMenu}
                            />
                        )}
                    </>
                </AdaptiveColumnMenuContext.Provider>
            );
        }
    ));

/**
 * Set display name for debugging purposes
 */
HeaderTableBase.displayName = 'HeaderTableBase';

/**
 * Export the HeaderTableBase component for use in other components
 *
 * @private
 */
export { HeaderTableBase };
