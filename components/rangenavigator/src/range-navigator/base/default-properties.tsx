/**
 * Centralized EJ2 Range Navigator defaults.
 */
import type {
    AnimationModel, BorderModel, FontModel, MajorGridLinesModel, MajorTickLinesModel, MarginModel,
    RangeNavigatorSeriesProps, RangeNavigatorTooltipProps, ThumbSettingsProps
} from './interfaces';
import type { ResolvedRootConfig, ResolvedSeries, ResolvedStyleSettings, ResolvedTooltip } from './internal-interfaces';

/**
 * EJ2 `Font` defaults (complex overrides applied per usage).
 *
 * @private
 */

export const FONT_DEFAULTS: Required<FontModel> = {
    fontStyle: 'Normal', size: '16px', fontWeight: 'Normal', color: '', textAlignment: 'Center',
    fontFamily: 'Segoe UI', opacity: 1, textOverflow: 'Wrap'
};

/**
 * Root `labelStyle` default: `{ fontFamily: '', size: '', fontStyle: '', fontWeight: '', color: '' }`.
 *
 * @private
 */

export const LABEL_STYLE_DEFAULTS: FontModel = {
    ...FONT_DEFAULTS, fontFamily: '', size: '', fontStyle: '', fontWeight: '', color: ''
};

/**
 * Tooltip `textStyle` default: `{ fontFamily: '', size: '12px', fontStyle: 'Normal', fontWeight: '', color: '' }`.
 *
 * @private
 */

export const TOOLTIP_TEXT_STYLE_DEFAULTS: FontModel = {
    ...FONT_DEFAULTS, fontFamily: '', size: '12px', fontStyle: 'Normal', fontWeight: '', color: ''
};


export const MARGIN_DEFAULTS: Required<MarginModel> = { top: 5, bottom: 5, right: 5, left: 5 };

export const NAVIGATOR_BORDER_DEFAULTS: BorderModel = { color: '', width: 1, dashArray: '' };

export const MAJOR_GRID_LINES_DEFAULTS: Required<MajorGridLinesModel> = { width: 1, dashArray: '', color: '' };

export const MAJOR_TICK_LINES_DEFAULTS: Required<MajorTickLinesModel> = { width: 1, height: 5, color: '' };

/**
 * Series animation default: `{ enable: true }` on top of EJ2 Animation defaults.
 *
 * @private
 */

export const SERIES_ANIMATION_DEFAULTS: Required<AnimationModel> = { enable: true, duration: 1000, delay: 0 };

export const SERIES_BORDER_DEFAULTS: BorderModel = { color: 'transparent', width: 2, dashArray: '' };


export const SERIES_DEFAULTS: Required<Omit<RangeNavigatorSeriesProps, 'query' | 'animation' | 'border'>> = {
    dataSource: [], xName: '', yName: '', type: 'Line', fill: '', stroke: '', strokeWidth: 1, width: 1, opacity: 1, dashArray: '0'
};


export const THUMB_DEFAULTS: Required<Omit<ThumbSettingsProps, 'border'>> & { border: BorderModel } = {
    width: 20, height: 20, border: { width: 1, color: '', dashArray: '' }, fill: 'rgba(250, 250, 250, 1)', type: 'Circle'
};


export const TOOLTIP_DEFAULTS: Required<Omit<RangeNavigatorTooltipProps, 'textStyle' | 'border'>> = {
    enable: false, opacity: 0.75, fill: '', format: '', displayMode: 'OnDemand'
};

export const TOOLTIP_BORDER_DEFAULTS: BorderModel = { color: '', width: null, dashArray: '' };

/**
 * Root scalar defaults.
 *
 * @private
 */
export const ROOT_DEFAULTS: Omit<ResolvedRootConfig, 'labelStyle' | 'majorGridLines' | 'majorTickLines' | 'navigatorBorder' | 'margin' | 'rtl'> = {
    width: '600px',
    height: '120px',
    dataSource: null,
    xName: null,
    yName: null,
    query: undefined,
    minimum: null,
    maximum: null,
    interval: null,
    intervalType: 'Auto',
    labelIntersectAction: 'Hide',
    logBase: 10,
    valueType: 'Double',
    labelPosition: 'Outside',
    labelPlacement: 'Auto',
    animationDuration: 500,
    enableGrouping: false,
    enableDeferredUpdate: false,
    allowSnapping: false,
    allowIntervalData: false,
    useGroupingSeparator: false,
    groupBy: null,
    tickPosition: 'Outside',
    theme: 'Material',
    value: [],
    background: '',
    labelFormat: '',
    skeleton: '',
    skeletonType: 'DateTime',
    secondaryLabelAlignment: 'Middle',
    locale: 'en-US'
};

/**
 * Removes `undefined` keys so spreading never overrides defaults with `undefined`.
 *
 * @template T
 * @param {T | undefined | null} value - Object whose undefined properties should be dropped
 *
 * @returns {Partial<T>} A shallow copy containing only defined properties
 * @private
 */
export function clean<T extends object>(value: T | undefined | null): Partial<T> {
    if (!value) { return {}; }
    const entries: Array<[string, T[keyof T]]> = Object.entries(value) as Array<[string, T[keyof T]]>;
    return Object.fromEntries(entries.filter((entry: [string, T[keyof T]]) => entry[1] !== undefined)) as Partial<T>;
}

/**
 * Resolves a series configuration with EJ2 defaults.
 *
 * @param {RangeNavigatorSeriesProps} props - Series props supplied by the consumer
 *
 * @param {string} key - Stable series identity used by the renderer
 * @returns {ResolvedSeries} Series configuration with EJ2 defaults applied
 * @private
 */
export function resolveSeries(props: RangeNavigatorSeriesProps, key: string): ResolvedSeries {
    const seriesProps: Partial<RangeNavigatorSeriesProps> = clean(props);
    return {
        key,
        ...SERIES_DEFAULTS,
        ...seriesProps,
        query: props.query,
        animation: { ...SERIES_ANIMATION_DEFAULTS, ...clean(props.animation) },
        border: { ...SERIES_BORDER_DEFAULTS, ...clean(props.border) }
    } as ResolvedSeries;
}

/**
 * Resolves tooltip settings with EJ2 defaults.
 *
 * @param {RangeNavigatorTooltipProps | undefined} props - Tooltip settings supplied by the consumer
 *
 * @returns {ResolvedTooltip} Tooltip configuration with EJ2 defaults applied
 * @private
 */
export function resolveTooltip(props: RangeNavigatorTooltipProps | undefined): ResolvedTooltip {
    const tooltipProps: Partial<RangeNavigatorTooltipProps> = clean(props);
    return {
        ...TOOLTIP_DEFAULTS,
        ...tooltipProps,
        textStyle: { ...TOOLTIP_TEXT_STYLE_DEFAULTS, ...clean(props?.textStyle) },
        border: { ...TOOLTIP_BORDER_DEFAULTS, ...clean(props?.border) }
    } as ResolvedTooltip;
}

/**
 * Resolves navigator style settings (incl. thumb) with EJ2 defaults.
 *
 * @param {string | null | undefined} selectedRegionColor - Color of the selected slider region
 *
 * @param {string | null | undefined} unselectedRegionColor - Color of the unselected slider region
 * @param {ThumbSettingsProps | undefined} thumb - Thumb settings supplied by the consumer
 * @returns {ResolvedStyleSettings} Style configuration with EJ2 defaults applied
 * @private
 */
export function resolveStyleSettings(selectedRegionColor: string | null | undefined, unselectedRegionColor: string | null | undefined,
                                     thumb: ThumbSettingsProps | undefined): ResolvedStyleSettings {
    const thumbProps: Partial<ThumbSettingsProps> = clean(thumb);
    return {
        selectedRegionColor: selectedRegionColor ?? null,
        unselectedRegionColor: unselectedRegionColor ?? null,
        thumb: {
            ...THUMB_DEFAULTS,
            ...thumbProps,
            border: { ...THUMB_DEFAULTS.border, ...clean(thumb?.border) }
        } as ResolvedStyleSettings['thumb']
    };
}
