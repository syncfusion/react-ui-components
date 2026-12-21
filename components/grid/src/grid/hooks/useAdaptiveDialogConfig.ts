import { useGridMutableProvider } from '../contexts/GridProviders';
import type { AdaptiveDialogConfig } from './useAdaptiveDialog';

const NON_ADAPTIVE_DIALOG: AdaptiveDialogConfig = { isAdaptive: false, dialogStyle: undefined, dialogTarget: undefined };
const useNonAdaptiveDialog: () => AdaptiveDialogConfig = (): AdaptiveDialogConfig => NON_ADAPTIVE_DIALOG;

/**
 * Resolves the adaptive dialog configuration from the injected `AdaptiveModule`.
 * Returns the non-adaptive defaults when the module is not injected.
 *
 * @private
 * @returns {AdaptiveDialogConfig} Adaptive dialog state for dialog rendering.
 */
export const useAdaptiveDialogConfig: () => AdaptiveDialogConfig = (): AdaptiveDialogConfig => {
    const { adaptiveModule } = useGridMutableProvider();
    // The module is fixed for the lifetime of a Grid, so the hook order is stable.
    return (adaptiveModule?.useAdaptiveDialog ?? useNonAdaptiveDialog)();
};
