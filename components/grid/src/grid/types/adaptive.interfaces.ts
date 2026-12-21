import { RowRenderingMode } from './enum';
import type { ComponentType } from 'react';
import type { AdaptiveDialogShellProps } from '../views/AdaptiveDialogShell';
import type { AdaptiveSortDialogProps } from '../views/AdaptiveSortDialog';
import type { AdaptiveFilterDialogProps } from '../views/AdaptiveFilterDialog';

/**
 * Configures the adaptive behavior of the grid.
 */
export interface AdaptiveSettings {
    /**
     * Enables or disables the adaptive behavior of the grid.
     *
     * @default false
     */
    enabled?: boolean;

    /**
     * Specifies how rows are rendered in adaptive mode.
     *
     * @default RowRenderingMode.Horizontal
     */
    rowRenderingMode?: RowRenderingMode | string;

    /**
     * Toolbar item ids hidden in adaptive mode. Defaults to the editing items
     * ('Edit', 'Delete', 'Update', 'Cancel'); set to an empty array to keep all items.
     *
     * @default ['Edit', 'Delete', 'Update', 'Cancel']
     */
    hiddenToolbarItems?: string[];

    /**
     * Root element the adaptive dialogs render into. Accepts an element instance or a
     * selector string (e.g. `'.sf-mobile-content'`). When provided, full-screen
     * dialogs are positioned inside this container instead of the document body.
     */
    dialogTarget?: HTMLElement | string | null;
}

/**
 * Adaptive feature module registered through the Grid `modules` property.
 *
 * @private
 */
export interface AdaptiveModuleType {
    useAdaptiveDialog: () => { isAdaptive: boolean; dialogStyle: { [key: string]: string | number } | undefined;
        dialogTarget: HTMLElement | null | undefined };
    AdaptiveDialogShell: ComponentType<AdaptiveDialogShellProps>;
    AdaptiveSortDialog: ComponentType<AdaptiveSortDialogProps>;
    AdaptiveFilterDialog: ComponentType<AdaptiveFilterDialogProps>;
    AdaptiveTouchSortPopup: ComponentType<{}>;
}
