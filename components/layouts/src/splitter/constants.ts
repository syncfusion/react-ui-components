export const SPLITTER_CLASSES: Record<string, string> = {
    CONTROL: 'sf-control',
    RTL: 'sf-rtl',
    ROOT: 'sf-splitter',
    HORIZONTAL: 'sf-splitter-horizontal',
    VERTICAL: 'sf-splitter-vertical',
    PANEL: 'sf-splitter-panel',
    COLLAPSED: 'sf-splitter-collapsed',
    GUTTER: 'sf-splitter-gutter',
    GUTTER_DISABLED: 'sf-splitter-gutter-disabled',
    HANDLE: 'sf-splitter-handle',
    BUTTON: 'sf-splitter-button',
    FIRST_BUTTON: 'sf-splitter-first-button',
    SECOND_BUTTON: 'sf-splitter-second-button',
    CONTENT_CENTER: 'sf-content-center'
} as const;

export const KEYBOARD_STEP: number = 10;
export const KEYBOARD_SHIFT_STEP: number = 50;
export const PANEL_ID_PREFIX: string = 'sf-splitter-panel-';
export const GUTTER_ID_PREFIX: string = 'sf-splitter-gutter-';
export const SPLITTER_LOCALE: Record<string, string> = {
    collapse: 'Collapse panel',
    expand: 'Expand panel'
};
