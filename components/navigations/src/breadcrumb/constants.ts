/**
 * Specifies the class name tokens used by the Breadcrumb component.
 *
 * @private
 */
export const BREADCRUMB_CLASSES: Record<string, string> = {
    ROOT: 'sf-breadcrumb',
    LIST: 'sf-breadcrumb-list',
    ITEM: 'sf-breadcrumb-item',
    LINK: 'sf-breadcrumb-link',
    SEPARATOR: 'sf-breadcrumb-separator',
    ICON: 'sf-breadcrumb-icon',
    CURRENT: 'sf-breadcrumb-current',
    DISABLED: 'sf-breadcrumb-disabled sf-cursor-not-allowed sf-no-pointer',
    SMALL: 'sf-small',
    MEDIUM: 'sf-medium',
    LARGE: 'sf-large',
    DISPLAY_FLEX: 'sf-display-flex',
    DISPLAY_INLINE_FLEX: 'sf-display-inline-flex',
    FLEX_WRAP: 'sf-flex-wrap',
    ALIGN_ITEMS_CENTER: 'sf-content-center'
};

/**
 * Specifies the `data-slot` tokens emitted by every Breadcrumb part.
 *
 * @private
 */
export const BREADCRUMB_SLOTS: Record<string, string> = {
    ROOT: 'breadcrumb',
    LIST: 'breadcrumb-list',
    ITEM: 'breadcrumb-item',
    LINK: 'breadcrumb-link',
    SEPARATOR: 'breadcrumb-separator',
    ICON: 'breadcrumb-icon',
    CURRENT: 'breadcrumb-current'
};
