/**
 * Range Navigator theme resolution for the supported Pure React themes.
 */
import type { IRangeStyle } from '../base/internal-interfaces';

/** Themes supported by the Pure React Range Navigator. */
/** @private */
export type RangeNavigatorTheme =
    'Material' | 'MaterialDark' | 'Material3' | 'Material3Dark' | 'Tailwind' | 'TailwindDark' | 'Bootstrap' | 'BootstrapDark';

const MATERIAL_PALETTE: string[] = [
    '#1E88E5', '#F25087', '#FB8C00', '#43A047', '#E53935',
    '#706C6C', '#F2BD02', '#00ACC1', '#7443B2', '#324070'
];

const TAILWIND_PALETTE: string[] = [
    '#7CCF00', '#8E51FF', '#E12AFB', '#00B8DB', '#FF6900',
    '#8E51FF', '#FF2056', '#00A6F4', '#00C950', '#F0B100'
];

const TAILWIND_DARK_PALETTE: string[] = [
    '#7CCF00', '#8E51FF', '#E12AFB', '#00B8DB', '#FF6900',
    '#8E51FF', '#FF2056', '#00A6F4', '#00C950', '#F0B100'
];

const BOOTSTRAP_PALETTE: string[] = [
    '#3F51B5', '#2196F3', '#FF9800', '#F44336', '#9C27B0',
    '#4CAF50', '#FDD835', '#2196F5', '#E91E63', '#673AB7'
];

/**
 * Returns whether the current user agent represents a mobile device.
 *
 * @returns {boolean} True if the user agent is a mobile device, false otherwise.
 * @private
 */
export function isDevice(): boolean {
    if (typeof navigator === 'undefined') { return false; }
    return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(navigator.userAgent);
}

/**
 * Returns the Material theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Material theme style object.
 * @private
 */
function materialStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#E0E0E0',
        axisLineColor: '#000000',
        labelFontColor: '#686868',
        unselectedRectColor: hasSeries ? 'rgba(255, 255, 255, 0.6)' : '#EEEEEE',
        thumpLineColor: 'rgba(189, 189, 189, 1)',
        thumbBackground: 'rgba(250, 250, 250, 1)',
        gripColor: '#757575',
        background: '#FFFFFF',
        thumbHoverColor: '#EEEEEE',
        selectedRegionColor: hasSeries ? 'transparent' : '#FF4081',
        tooltipBackground: '#000816',
        tooltipFontColor: '#dbdbdb',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: 'rgba(97, 97, 97, 1)', fontFamily: 'Roboto', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: 'rgba(249, 250, 251, 1)', fontFamily: 'Roboto', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Returns the Material Dark theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Material Dark theme style object.
 * @private
 */
function materialDarkStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#414040',
        axisLineColor: '#6F6C6C',
        labelFontColor: '#DADADA',
        unselectedRectColor: hasSeries ? 'rgba(43, 43, 43, 0.6)' : '#514F4F',
        thumpLineColor: '#969696',
        thumbBackground: '#333232',
        gripColor: '#DADADA',
        background: 'transparent',
        thumbHoverColor: '#BFBFBF',
        selectedRegionColor: hasSeries ? 'rgba(22, 22, 22, 0.6)' : '#FF4081',
        tooltipBackground: '#F4F4F4',
        tooltipFontColor: '#333232',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: 'rgba(255, 255, 255, 0.6)', fontFamily: 'Roboto', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: 'rgba(18, 18, 18, 1)', fontFamily: 'Roboto', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Returns the Tailwind theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Tailwind theme style object.
 * @private
 */
function tailwindStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#E5E7EB',
        axisLineColor: '#D1D5DB',
        labelFontColor: '#6B7280',
        unselectedRectColor: hasSeries ? 'transparent' : '#E5E7EB',
        thumpLineColor: '#9CA3AF',
        thumbBackground: '#FFFFFF',
        gripColor: '#6B7280',
        background: 'transparent',
        thumbHoverColor: '#374151',
        selectedRegionColor: hasSeries ? 'rgba(79, 70, 229, 0.3)' : '#4F46E5',
        tooltipBackground: '#111827',
        tooltipFontColor: '#F9FAFB',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: '#6B7280', fontFamily: 'Inter', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: '#F9FAFB', fontFamily: 'Inter', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Returns the Tailwind Dark theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Tailwind Dark theme style object.
 * @private
 */
function tailwindDarkStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#374151',
        axisLineColor: '#4B5563',
        labelFontColor: '#9CA3AF',
        unselectedRectColor: hasSeries ? 'transparent' : '#4B5563',
        thumpLineColor: '#6B7280',
        thumbBackground: '#1F2937',
        gripColor: '#D1D5DB',
        background: 'transparent',
        thumbHoverColor: '#E5E7EB',
        selectedRegionColor: hasSeries ? 'rgba(255, 255, 255, 0.6)' : '#22D3EE',
        tooltipBackground: '#E9ECEF',
        tooltipFontColor: '#1F2937',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: '#9CA3AF', fontFamily: 'Inter', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: '#1F2937', fontFamily: 'Inter', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Returns the Bootstrap theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Bootstrap theme style object.
 * @private
 */
function bootstrapStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#E9ECEF',
        axisLineColor: '#DEE2E6',
        labelFontColor: '#212529',
        unselectedRectColor: hasSeries ? 'rgba(255, 255, 255, 0.6)' : '#EEEEEE',
        thumpLineColor: 'rgba(189, 189, 189, 1)',
        thumbBackground: '#FFFFFF',
        gripColor: '#495057',
        background: 'transparent',
        thumbHoverColor: '#EEEEEE',
        selectedRegionColor: hasSeries ? 'transparent' : '#428BCA',
        tooltipBackground: '#212529',
        tooltipFontColor: '#FFFFFF',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: '#212529', fontFamily: 'Helvetica', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: '#FFFFFF', fontFamily: 'Helvetica', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Returns the Bootstrap Dark theme style configuration.
 *
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number} thumbWidth - The width of the thumb/slider handle.
 * @param {number} thumbHeight - The height of the thumb/slider handle.
 * @returns {IRangeStyle} The Bootstrap Dark theme style object.
 * @private
 */
function bootstrapDarkStyle(hasSeries: boolean, thumbWidth: number, thumbHeight: number): IRangeStyle {
    return {
        gridLineColor: '#343A40',
        axisLineColor: '#495057',
        labelFontColor: '#DEE2E6',
        unselectedRectColor: hasSeries ? 'rgba(43, 43, 43, 0.6)' : '#514F4F',
        thumpLineColor: '#969696',
        thumbBackground: '#333232',
        gripColor: '#DADADA',
        background: 'transparent',
        thumbHoverColor: '#BFBFBF',
        selectedRegionColor: hasSeries ? 'rgba(22, 22, 22, 0.6)' : '#428BCA',
        tooltipBackground: '#F0F0F0',
        tooltipFontColor: '#333232',
        thumbWidth,
        thumbHeight,
        axisLabelFont: {
            color: '#DEE2E6', fontFamily: 'Helvetica', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        },
        tooltipLabelFont: {
            color: '#212529', fontFamily: 'Helvetica', size: '12px',
            fontStyle: 'Normal', fontWeight: '400'
        }
    };
}

/**
 * Resolves the Range Navigator style for a supported Pure React theme.
 *
 * @param {RangeNavigatorTheme} theme - The theme name to resolve styles for.
 * @param {boolean} hasSeries - Whether the range navigator has data series.
 * @param {number | null | undefined} thumbSizeWidth - Optional custom thumb width (pixels).
 * @param {number | null | undefined} thumbSizeHeight - Optional custom thumb height (pixels).
 * @returns {IRangeStyle} The resolved theme style configuration.
 * @private
 */
export function getRangeThemeColor(
    theme: RangeNavigatorTheme,
    hasSeries: boolean,
    thumbSizeWidth: number | null | undefined,
    thumbSizeHeight: number | null | undefined
): IRangeStyle {
    const defaultThumbSize: number = isDevice() ? 15 : 20;
    const thumbWidth: number = thumbSizeWidth == null ? defaultThumbSize : thumbSizeWidth;
    const thumbHeight: number = thumbSizeHeight == null ? defaultThumbSize : thumbSizeHeight;

    switch (theme) {
    case 'MaterialDark':
    case 'Material3Dark':
        return materialDarkStyle(hasSeries, thumbWidth, thumbHeight);
    case 'Tailwind':
        return tailwindStyle(hasSeries, thumbWidth, thumbHeight);
    case 'TailwindDark':
        return tailwindDarkStyle(hasSeries, thumbWidth, thumbHeight);
    case 'Bootstrap':
        return bootstrapStyle(hasSeries, thumbWidth, thumbHeight);
    case 'BootstrapDark':
        return bootstrapDarkStyle(hasSeries, thumbWidth, thumbHeight);
    case 'Material':
    case 'Material3':
    default:
        return materialStyle(hasSeries, thumbWidth, thumbHeight);
    }
}

/**
 * Returns the series palette for a supported Pure React theme.
 *
 * @param {RangeNavigatorTheme} theme - The theme name to get the palette for.
 * @returns {string[]} Array of color hex codes for the theme palette.
 * @private
 */
export function getSeriesColor(theme: RangeNavigatorTheme): string[] {
    switch (theme) {
    case 'Tailwind':
        return TAILWIND_PALETTE.slice();
    case 'TailwindDark':
        return TAILWIND_DARK_PALETTE.slice();
    case 'Bootstrap':
    case 'BootstrapDark':
        return BOOTSTRAP_PALETTE.slice();
    case 'Material':
    case 'MaterialDark':
    case 'Material3':
    case 'Material3Dark':
    default:
        return MATERIAL_PALETTE.slice();
    }
}
