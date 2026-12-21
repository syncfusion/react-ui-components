import { useProviderContext } from '@syncfusion/react-base';
import { EventModel } from '../types/scheduler-types';
import { EventService } from '../services/EventService';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerLocalization } from '../common/locale';

/**
 * Builds the localized accessibility label for an event using the current locale and time format.
 *
 * @param {EventModel} event - The event to describe.
 * @returns {string} The aria-label text.
 * @private
 */
export const useEventAriaLabel: (event: EventModel) => string = (event: EventModel): string => {
    const { timeFormat } = useSchedulerPropsContext();
    const { locale } = useProviderContext();
    const resolvedLocale: string = locale || 'en-US';
    const { getString } = useSchedulerLocalization(resolvedLocale);

    return EventService.getAriaLabel(event, {
        locale: resolvedLocale,
        timeFormat,
        addTitleLabel: getString('addTitle'),
        allDayLabel: getString('allDay'),
        to: getString('to'),
        recurringEventLabel: getString('recurringEvent')
    });
};
