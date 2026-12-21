import { AdaptiveModuleType } from '../types/adaptive.interfaces';
import { useAdaptiveDialog } from './useAdaptiveDialog';
import { AdaptiveDialogShell } from '../views/AdaptiveDialogShell';
import { AdaptiveSortDialog } from '../views/AdaptiveSortDialog';
import { AdaptiveFilterDialog } from '../views/AdaptiveFilterDialog';
import { AdaptiveTouchSortPopup } from '../views/AdaptiveTouchSortPopup';

/** Optional adaptive (mobile) feature. Inject through Grid's modules prop. */
export const AdaptiveModule: AdaptiveModuleType = {
    useAdaptiveDialog,
    AdaptiveDialogShell,
    AdaptiveSortDialog,
    AdaptiveFilterDialog,
    AdaptiveTouchSortPopup
};
