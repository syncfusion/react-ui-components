import { useRef } from 'react';

/**
 * Returns the array received on an earlier render while it holds the same items (compared by reference), so it
 * can be used as a stable memo dependency. A new array is returned as soon as any item is replaced.
 *
 * Used by the Chart and the Pie Chart series renderers to serialize the data sources only when the series collection
 * provides new series objects (which is how every data update reaches them), instead of on every animation frame,
 * hover or zoom step.
 *
 * @param {Array} items - The current items.
 * @returns {Array} The current items, or the earlier array holding the same items.
 * @private
 */
export function useSameItemsArray<T>(items: T[]): T[] {
    const itemsRef: React.MutableRefObject<T[]> = useRef<T[]>(items);
    const previous: T[] = itemsRef.current;
    if (previous !== items && (previous.length !== items.length ||
        items.some((item: T, index: number) => item !== previous[index as number]))) {
        itemsRef.current = items;
    }
    return itemsRef.current;
}
