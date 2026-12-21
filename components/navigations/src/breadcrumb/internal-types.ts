import type { UseBreadcrumbReturn } from './types';

/**
 * Specifies the payload exposed via `BreadcrumbContext`.
 *
 * @private
 */
export interface BreadcrumbContextValue {
    /**
     * Specifies the hook return to read getters from.
     */
    hook: UseBreadcrumbReturn;

    /**
     * Specifies whether built-in theme classes are suppressed.
     */
    unstyled: boolean;
}

/**
 * Specifies the payload exposed via `BreadcrumbItemContext`.
 *
 * @private
 */
export interface BreadcrumbItemContextValue {
    /**
     * Specifies whether the item (or the whole breadcrumb) is disabled.
     */
    disabled: boolean;
}
