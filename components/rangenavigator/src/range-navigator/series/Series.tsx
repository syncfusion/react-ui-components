/**
 * Declarative Range Navigator series. Registers its configuration with the provider and renders
 * nothing itself; geometry is produced by `RangeSeriesRenderer`.
 */
import { useContext, useId, useLayoutEffect, type FC } from 'react';
import type { RangeNavigatorSeriesProps } from '../base/interfaces';
import { SeriesOrderContext, useRegistration, type RegistrationApi } from '../layout/RangeNavigatorProvider';

/** @private */
export type SeriesProps = RangeNavigatorSeriesProps;

/**
 * Registers a declarative series with the provider.
 *
 * @param  {SeriesProps} props - The series configuration (data source, query, x/y names, type, etc.).
 *
 * @returns {null} Renders nothing; geometry is produced by `RangeSeriesRenderer`.
 * @public
 */
export const RangeNavigatorSeries: FC<RangeNavigatorSeriesProps> = function RangeNavigatorSeries(props: RangeNavigatorSeriesProps): null {
    const registration: RegistrationApi = useRegistration();
    const order: number = useContext(SeriesOrderContext);
    const key: string = useId();
    // Register on every render: the provider ignores identical registrations.
    useLayoutEffect(() => {
        registration.setSeries(key, order, props);
    });
    useLayoutEffect(() => () => registration.removeSeries(key), [registration, key]);
    return null;
};
