import * as React from 'react';
import { memo, useEffect, useRef, useState, JSX } from 'react';
import { useGridComputedProvider } from '../contexts/GridProviders';
import { SortDirection } from '../types/enum';
import { ArrowUpIcon } from '@syncfusion/react-icons/src/icons/arrow-up';
import { ArrowDownIcon } from '@syncfusion/react-icons/src/icons/arrow-down';

const LONGPRESS_DURATION: number = 500;
const CSS_TOUCH_POPUP: string = 'sf-adaptive-touch-popup';
const CSS_TOUCH_POPUP_ITEM: string = 'sf-adaptive-touch-popup-item';

/**
 * Adaptive touch interaction surface for the grid header.
 *
 * On touch devices in adaptive mode, a long press on a header cell opens a small
 * popup with ascending/descending sort icons,
 * restoring the sort affordance that hover/click headers provide on desktop.
 *
 * @private
 * @returns {JSX.Element | null} The touch sort popup, rendered only in adaptive mode.
 */
const AdaptiveTouchSortPopup: React.FC = memo((): JSX.Element | null => {
    const { adaptiveSettings, sortSettings, element } = useGridComputedProvider();
    const isAdaptive: boolean = !!adaptiveSettings?.enabled;
    const gridElementRef: React.RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const [popupAnchor, setPopupAnchor] = useState<{ field: string; x: number; y: number } | null>(null);
    const timerRef: React.RefObject<number | null> = useRef<number | null>(null);

    useEffect((): void => {
        if (!isAdaptive || isNullOrUndefinedElement(element)) {
            return;
        }
        const gridElement: HTMLElement = element as HTMLElement;
        gridElementRef.current = gridElement;
        const clearTimer: () => void = (): void => {
            if (timerRef.current !== null) {
                window.clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };
        const handleTouchStart: (e: TouchEvent) => void = (e: TouchEvent): void => {
            const headerCell: HTMLElement | null =
                ((e.target as HTMLElement)?.closest?.('.sf-grid-header-cell') as HTMLElement | null) ?? null;
            const columnUid: string | null = headerCell?.getAttribute('data-mappinguid') ?? null;
            if (!columnUid) {
                return;
            }
            const touch: Touch = e.touches[0];
            clearTimer();
            timerRef.current = window.setTimeout((): void => {
                setPopupAnchor({ field: columnUid, x: touch.clientX, y: touch.clientY });
            }, LONGPRESS_DURATION);
        };
        const handleTouchEnd: () => void = (): void => {
            clearTimer();
        };
        const handleScroll: () => void = (): void => {
            clearTimer();
            setPopupAnchor(null);
        };
        gridElement.addEventListener('touchstart', handleTouchStart, { passive: true });
        gridElement.addEventListener('touchend', handleTouchEnd, { passive: true });
        gridElement.addEventListener('touchmove', handleScroll, { passive: true });
        gridElement.addEventListener('scroll', handleScroll, { passive: true });
        const cleanupTouchSort: () => void = (): void => {
            clearTimer();
            gridElement.removeEventListener('touchstart', handleTouchStart);
            gridElement.removeEventListener('touchend', handleTouchEnd);
            gridElement.removeEventListener('touchmove', handleScroll);
            gridElement.removeEventListener('scroll', handleScroll);
        };
        return cleanupTouchSort.bind(null);
    }, [isAdaptive, element]);

    if (!isAdaptive || !popupAnchor) {
        return null;
    }

    const gridApi: {
        sortColumnAsync?: (field: string, direction: SortDirection) => Promise<void>;
        getColumns?: () => { uid?: string; field?: string }[];
        columns?: { uid?: string; field?: string }[];
    } = gridElementRef.current as never;
    const currentDirection: string | undefined = sortSettings?.columns?.find(
        (descriptor: { field?: string; direction?: string }): boolean => descriptor.field === popupAnchor.field
    )?.direction;

    const handleSort: (direction: SortDirection) => void = (direction: SortDirection): void => {
        const columns: { uid?: string; field?: string }[] = gridApi?.getColumns?.() ?? gridApi?.columns ?? [];
        const field: string | undefined = columns.find((column: { uid?: string; field?: string }): boolean =>
            column.uid === popupAnchor.field)?.field;
        if (field) {
            gridApi?.sortColumnAsync?.(field, direction);
        }
        setPopupAnchor(null);
    };

    return (
        <div className={CSS_TOUCH_POPUP} style={{ left: popupAnchor.x, top: popupAnchor.y }} role="menu">
            <button
                type="button"
                className={`${CSS_TOUCH_POPUP_ITEM}${currentDirection === SortDirection.Ascending ? ' sf-active' : ''}`}
                onClick={(): void => handleSort(SortDirection.Ascending)}
                aria-label="Sort ascending"
            >
                <ArrowUpIcon aria-hidden="true" width={20} height={20} />
            </button>
            <button
                type="button"
                className={`${CSS_TOUCH_POPUP_ITEM}${currentDirection === SortDirection.Descending ? ' sf-active' : ''}`}
                onClick={(): void => handleSort(SortDirection.Descending)}
                aria-label="Sort descending"
            >
                <ArrowDownIcon aria-hidden="true" width={20} height={20} />
            </button>
        </div>
    );
});

const isNullOrUndefinedElement: (element: unknown) => boolean = (element: unknown): boolean =>
    element === null || element === undefined;

AdaptiveTouchSortPopup.displayName = 'AdaptiveTouchSortPopup';

export { AdaptiveTouchSortPopup };
