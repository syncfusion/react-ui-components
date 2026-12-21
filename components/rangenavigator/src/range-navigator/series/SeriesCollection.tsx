/**
 * Declarative series collection. Assigns a stable order to each `Series` child.
 */
import { Children, Fragment, isValidElement, useLayoutEffect, type FC, type JSX, type ReactNode } from 'react';
import { SeriesOrderContext, useRegistration, type RegistrationApi } from '../layout/RangeNavigatorProvider';
import type { RangeNavigatorSeriesCollectionProps } from '../base/interfaces';

/** @private */
export interface SeriesCollectionProps {
    children?: ReactNode;
}

/**
 * Groups `Series` children and preserves their declared rendering order.
 *
 * @param  {SeriesCollectionProps} props - The children to wrap.
 *
 * @returns {JSX.Element} The fragment that provides `SeriesOrderContext` to each child.
 * @public
 */
export const RangeNavigatorSeriesCollection: FC<RangeNavigatorSeriesCollectionProps> = function RangeNavigatorSeriesCollection(
    props: RangeNavigatorSeriesCollectionProps
): JSX.Element {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => {
        registration.setCollection(true);
        return () => registration.setCollection(false);
    }, [registration]);
    let order: number = 0;
    return (
        <>
            {Children.map(props.children, (child: ReactNode) => {
                if (!isValidElement(child)) { return null; }
                const index: number = order++;
                return (
                    <SeriesOrderContext.Provider value={index}>
                        <Fragment>{child}</Fragment>
                    </SeriesOrderContext.Provider>
                );
            })}
        </>
    );
};
