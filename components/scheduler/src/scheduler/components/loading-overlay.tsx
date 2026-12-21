import { FC, JSX } from 'react';
import { Spinner } from '@syncfusion/react-popups';
import { useProviderContext } from '@syncfusion/react-base';
import { useSchedulerLocalization } from '../common/locale';

/**
 * Props of the LoadingOverlay component.
 */
interface LoadingOverlayProps {
    /**
     * Whether the overlay is shown.
     */
    isVisible: boolean;
}

/**
 * A spinner over the whole area of its nearest positioned ancestor, announced to assistive technology as a status.
 * Views use it to block their content while data of a newly exposed range loads.
 *
 * @private
 * @param {LoadingOverlayProps} props - Visibility of the overlay.
 * @returns {JSX.Element} The overlay, which renders nothing while it is not visible.
 */
export const LoadingOverlay: FC<LoadingOverlayProps> = ({ isVisible }: LoadingOverlayProps): JSX.Element => {
    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    return <Spinner overlay visible={isVisible} label={getString('loading')} />;
};
