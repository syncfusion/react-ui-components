import { useCallback, type HTMLAttributes, type MouseEvent } from 'react';
import type { PropGetterFactoryArgs } from './types';

export const useFooterPropGetters: (args: PropGetterFactoryArgs) => {
    getFooterProps: () => HTMLAttributes<HTMLDivElement>;
    getApplyButtonProps: () => HTMLAttributes<HTMLButtonElement>;
    getCancelButtonProps: () => HTMLAttributes<HTMLButtonElement>;
} = (args: PropGetterFactoryArgs) => {
    const { l10n, apply, cancel } = args;

    const handleApplyClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            apply(event);
        },
        [apply]
    );

    const handleCancelClick: (event: MouseEvent<HTMLButtonElement>) => void = useCallback(
        (event: MouseEvent<HTMLButtonElement>): void => {
            event.preventDefault();
            cancel(event, 'api');
        },
        [cancel]
    );

    const getFooterProps: () => HTMLAttributes<HTMLDivElement> = useCallback(() => {
        return {
            'data-colorpicker-footer': true,
            hidden: false
        } as unknown as HTMLAttributes<HTMLDivElement>;
    }, []);

    const getApplyButtonProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-apply': true,
            'aria-label': l10n.apply,
            onClick: handleApplyClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [handleApplyClick, l10n.apply]);

    const getCancelButtonProps: () => HTMLAttributes<HTMLButtonElement> = useCallback(() => {
        return {
            type: 'button' as const,
            'data-colorpicker-cancel': true,
            'aria-label': l10n.cancel,
            onClick: handleCancelClick
        } as unknown as HTMLAttributes<HTMLButtonElement>;
    }, [handleCancelClick, l10n.cancel]);

    return {
        getFooterProps,
        getApplyButtonProps,
        getCancelButtonProps
    };
};
