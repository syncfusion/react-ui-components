import {
    Browser
} from '@syncfusion/react-base';

import type {
    SankeyTheme
} from '../base/interfaces';

/**
 * Defines the font configuration for a Sankey theme
 * element.
 *
 * @private
 */
export interface SankeyThemeFont {
    color: string;
    fontFamily: string;
    fontSize: string;
    fontStyle: string;
    fontWeight: string;
}

/**
 * Defines the complete theme style for the Sankey
 * diagram.
 *
 * @private
 */
export interface SankeyThemeStyle {
    name: SankeyTheme;
    background: string;
    chartBorder: string;

    titleFont: SankeyThemeFont;
    subtitleFont: SankeyThemeFont;
    labelFont: SankeyThemeFont;
    legendLabelFont: SankeyThemeFont;
    tooltipLabelFont: SankeyThemeFont;

    palette: string[];

    nodeBorder: string;
    linkBorder: string;

    tooltipFill: string;
    tooltipBorder: string;

    focusColor: string;
    noDataColor: string;
}

/**
 * Defines the Sankey theme styles.
 *
 * @private
 */
const THEMES: Record<
SankeyTheme,
SankeyThemeStyle
> = {
    Material: {
        name: 'Material',
        background: 'transparent',
        chartBorder: '#E7E0EC',

        titleFont: {
            color: '#1C1B1F',
            fontFamily: 'Roboto',
            fontSize: '16px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        subtitleFont: {
            color: '#49454E',
            fontFamily: 'Roboto',
            fontSize: '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        labelFont: {
            color: '#1E192B',
            fontFamily: 'Roboto',
            fontSize: '12px',
            fontStyle: 'Normal',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#1C1B1F',
            fontFamily: 'Roboto',
            fontSize:
        Browser.isDevice
            ? '12px'
            : '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        tooltipLabelFont: {
            color: '#F4EFF4',
            fontFamily: 'Roboto',
            fontSize: '12px',
            fontStyle: 'Normal',
            fontWeight: ''
        },

        palette: [
            '#1E88E5',
            '#F25087',
            '#FB8C00',
            '#43A047',
            '#E53935',
            '#706C6C',
            '#F2BD02',
            '#00ACC1',
            '#7443B2',
            '#324070'
        ],

        nodeBorder: '#FFFFFF',
        linkBorder: '#FFFFFF',

        tooltipFill: '#313033',
        tooltipBorder: '#313033',

        focusColor: '#49454E',
        noDataColor: '#49454E'
    },

    MaterialDark: {
        name: 'MaterialDark',
        background: 'transparent',
        chartBorder: '#49454F',

        titleFont: {
            color: '#E6E1E5',
            fontFamily: 'Roboto',
            fontSize: '16px',
            fontStyle: 'SemiBold',
            fontWeight: '600'
        },

        subtitleFont: {
            color: '#CAC4D0',
            fontFamily: 'Roboto',
            fontSize: '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        labelFont: {
            color: '#E8DEF8',
            fontFamily: 'Roboto',
            fontSize: '12px',
            fontStyle: 'Normal',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#E6E1E5',
            fontFamily: 'Roboto',
            fontSize:
        Browser.isDevice
            ? '12px'
            : '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        tooltipLabelFont: {
            color: '#313033',
            fontFamily: 'Roboto',
            fontSize: '12px',
            fontStyle: 'Normal',
            fontWeight: ''
        },

        palette: [
            '#1E88E5',
            '#F25087',
            '#FB8C00',
            '#43A047',
            '#E53935',
            '#706C6C',
            '#F2BD02',
            '#00ACC1',
            '#7443B2',
            '#324070'
        ],

        nodeBorder: '#000000',
        linkBorder: '#000000',

        tooltipFill: '#E6E1E5',
        tooltipBorder: '#E6E1E5',

        focusColor: '#CAC4D0',
        noDataColor: '#CAC4D0'
    },

    Tailwind: {
        name: 'Tailwind',
        background: 'transparent',
        chartBorder: '#E7E0EC',

        titleFont: {
            color: '#111827',
            fontFamily: 'Inter',
            fontSize: '18px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        subtitleFont: {
            color: '#6B7280',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'SemiBold',
            fontWeight: '600'
        },

        labelFont: {
            color: '#111827',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'Medium',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#6B7280',
            fontFamily: 'Inter',
            fontSize: '14px',
            fontStyle: 'Medium',
            fontWeight: '400'
        },

        tooltipLabelFont: {
            color: '#F9FAFB',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        palette: [
            '#7CCF00',
            '#8E51FF',
            '#E12AFB',
            '#00B8DB',
            '#FF6900',
            '#8E51FF',
            '#FF2056',
            '#00A6F4',
            '#00C950',
            '#F0B100',
            '#1F2937',
            '#9CA3AF',
            '#D1D5DB',
            '#E5E7EB'
        ],

        nodeBorder: '#FFFFFF',
        linkBorder: '#FFFFFF',

        tooltipFill: '#111827',
        tooltipBorder: '#111827',

        focusColor: '#4F46E5',
        noDataColor: '#6B7280'
    },

    TailwindDark: {
        name: 'TailwindDark',
        background: 'transparent',
        chartBorder: '#49454F',

        titleFont: {
            color: '#FFFFFF',
            fontFamily: 'Inter',
            fontSize: '18px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        subtitleFont: {
            color: '#F3F4F6',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'SemiBold',
            fontWeight: '600'
        },

        labelFont: {
            color: '#FFFFFF',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'Medium',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#9CA3AF',
            fontFamily: 'Inter',
            fontSize: '14px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        tooltipLabelFont: {
            color: '#1F2937',
            fontFamily: 'Inter',
            fontSize: '12px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        palette: [
            '#7CCF00',
            '#8E51FF',
            '#E12AFB',
            '#00B8DB',
            '#FF6900',
            '#8E51FF',
            '#FF2056',
            '#00A6F4',
            '#00C950',
            '#F0B100',
            '#1F2937',
            '#4B5563',
            '#374151',
            '#282F3C'
        ],

        nodeBorder: '#111827',
        linkBorder: '#111827',

        tooltipFill: '#F9FAFB',
        tooltipBorder: '#F9FAFB',

        focusColor: '#CAC4D0',
        noDataColor: '#9CA3AF'
    },

    Bootstrap: {
        name: 'Bootstrap',
        background: 'transparent',
        chartBorder: '#E7E0EC',

        titleFont: {
            color: '#212529',
            fontFamily: 'Helvetica',
            fontSize: '18px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        subtitleFont: {
            color: '#212529BF',
            fontFamily: 'Helvetica',
            fontSize: '12px',
            fontStyle: 'SemiBold',
            fontWeight: '600'
        },

        labelFont: {
            color: '#212529',
            fontFamily: 'Helvetica',
            fontSize: '12px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#212529',
            fontFamily: 'Helvetica',
            fontSize: '14px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        tooltipLabelFont: {
            color: '#FFFFFF',
            fontFamily: 'Helvetica',
            fontSize: '12px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        palette: [
            '#3F51B5',
            '#2196F3',
            '#FF9800',
            '#F44336',
            '#9C27B0',
            '#4CAF50',
            '#FDD835',
            '#2196F5',
            '#E91E63',
            '#673AB7'
        ],

        nodeBorder: '#FFFFFF',
        linkBorder: '#FFFFFF',

        tooltipFill: '#000000E5',
        tooltipBorder: '#000000E5',

        focusColor: '#0D6EFD',
        noDataColor: '#212529'
    },

    BootstrapDark: {
        name: 'BootstrapDark',
        background: 'transparent',
        chartBorder: '#49454F',

        titleFont: {
            color: '#DEE2E6',
            fontFamily: 'Helvetica',
            fontSize: '18px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        subtitleFont: {
            color: '#DEE2E6BF',
            fontFamily: 'Helvetica',
            fontSize: '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        labelFont: {
            color: '#DEE2E6',
            fontFamily: 'Helvetica',
            fontSize: '14px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        legendLabelFont: {
            color: '#DEE2E6',
            fontFamily: 'Helvetica',
            fontSize: '14px',
            fontStyle: 'Medium',
            fontWeight: '500'
        },

        tooltipLabelFont: {
            color: '#212529',
            fontFamily: 'Helvetica',
            fontSize: '12px',
            fontStyle: 'Regular',
            fontWeight: '400'
        },

        palette: [
            '#3F51B5',
            '#2196F3',
            '#FF9800',
            '#F44336',
            '#9C27B0',
            '#4CAF50',
            '#FDD835',
            '#2196F5',
            '#E91E63',
            '#673AB7'
        ],

        nodeBorder: '#212529',
        linkBorder: '#212529',

        tooltipFill: '#FFFFFFE5',
        tooltipBorder: '#FFFFFFE5',

        focusColor: '#0D6EFD',
        noDataColor: '#DEE2E6'
    }
};

/**
 * Returns the theme style for the specified Sankey theme.
 *
 * @param {SankeyTheme | undefined} theme - The Sankey theme.
 * @returns {SankeyThemeStyle} The resolved Sankey theme style.
 *
 * @private
 */
export function getSankeyTheme(
    theme: SankeyTheme | undefined
): SankeyThemeStyle {
    return THEMES[
        theme ?? 'Material'
    ] ?? THEMES.Material;
}

/**
 * Defines the supported Sankey theme names.
 *
 * @private
 */
export const SANKEY_THEMES: SankeyTheme[] = Object.keys(THEMES) as SankeyTheme[];
