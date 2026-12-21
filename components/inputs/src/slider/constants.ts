export const SLIDER_CLASSES: Record<string, string> = {
    ROOT: 'sf-slider',
    CONTROL: 'sf-control',
    TRACK: 'sf-slider-track',
    RANGE: 'sf-slider-range',
    HANDLE: 'sf-slider-handle',
    TOOLTIP: 'sf-slider-tooltip',
    TOOLTIP_VALUE: 'sf-slider-tooltip-value',
    DISABLED: 'sf-slider-disabled',
    READONLY: 'sf-slider-readonly',
    FOCUSED: 'sf-slider-focused',
    DRAGGING: 'sf-slider-dragging',
    SINGLE: 'sf-slider-single',
    RANGE_SLIDER: 'sf-slider-range-mode',
    RTL: 'sf-rtl',
    SHOW: 'sf-slider-show',
    VERTICAL: 'sf-slider-vertical',
    TICKS_CONTAINER: 'sf-slider-ticks',
    TICKS_BEFORE: 'sf-slider-ticks-before',
    TICKS_AFTER: 'sf-slider-ticks-after',
    TICK: 'sf-slider-tick',
    TICK_MAJOR: 'sf-slider-tick-major',
    TICK_SMALL: 'sf-slider-tick-small',
    TICK_LABEL: 'sf-slider-tick-label',
    INCREMENT_BUTTON: 'sf-slider-increment-btn',
    DECREMENT_BUTTON: 'sf-slider-decrement-btn',
    LIMITS_CONTAINER: 'sf-slider-limits',
    LIMIT: 'sf-slider-limit',
    LIMIT_MIN: 'sf-slider-limit-min',
    LIMIT_MAX: 'sf-slider-limit-max',
    GRID_ITEM: 'sf-slider-grid-item',
    CONTENT_CENTER: 'sf-content-center'
} as const;

export const DEFAULT_HANDLE_SIZE: number = 16;

export const MAX_HANDLES: number = 2;

export const MAX_TICK_INTERVALS: number = 1000;

export const DEFAULT_LARGE_STEP_INTERVALS: number = 10;

export const MAX_VALUE_TOOLTIP_LENGTH: number = 3;

export const PAGE_STEP_MULTIPLIER: number = 10;
