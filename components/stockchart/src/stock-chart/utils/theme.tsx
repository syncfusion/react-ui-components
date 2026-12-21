import type { DrawingColors } from '../../drawing-tool';
import type { StockChartIndicatorType, StockChartTheme } from '../base/enum';

/**
 * Colors of the Stock Chart chrome (toolbars, drawing overlay) for a theme. Chart and Range Navigator colors come
 * from their own theme implementations.
 *
 * @private
 */
export interface StockChartThemeStyle {
    isDark: boolean;
    background: string;
    surface: string;
    onSurface: string;
    onSurfaceVariant: string;
    border: string;
    primary: string;
    onPrimary: string;
    hover: string;
    bull: string;
    bear: string;
    lineSeries: string;
    drawing: DrawingColors;
    indicator: string;
    trendline: string;
    session: string;
    fontFamily: string;
}

/**
 * Resolves the chrome colors of a theme.
 *
 * @param {StockChartTheme} theme - Theme name.
 * @returns {StockChartThemeStyle} Colors.
 * @private
 */
export function getStockChartThemeStyle(theme: StockChartTheme): StockChartThemeStyle {
    const isDark: boolean = theme.indexOf('Dark') > -1;
    const family: string = theme.indexOf('Tailwind') === 0 ? 'Tailwind' : theme.indexOf('Bootstrap') === 0 ? 'Bootstrap' : 'Material';
    const primary: string = family === 'Tailwind' ? (isDark ? '#22D3EE' : '#4F46E5') :
        family === 'Bootstrap' ? (isDark ? '#6EA8FE' : '#0D6EFD') : (isDark ? '#D0BCFF' : '#6750A4');
    const background: string = isDark ? (family === 'Tailwind' ? '#1F2937' : family === 'Bootstrap' ? '#212529' : '#1C1B1F') : '#FFFFFF';
    const surface: string = isDark ? (family === 'Tailwind' ? '#111827' : family === 'Bootstrap' ? '#2B3035' : '#2B2930') : '#FFFFFF';
    const onSurface: string = isDark ? '#E6E1E5' : '#1C1B1F';
    const onSurfaceVariant: string = isDark ? '#CAC4D0' : '#49454F';
    const border: string = isDark ? '#49454F' : '#E0E0E0';
    return {
        isDark,
        background,
        surface,
        onSurface,
        onSurfaceVariant,
        border,
        primary,
        onPrimary: isDark ? '#1C1B1F' : '#FFFFFF',
        hover: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
        bull: isDark ? '#26A69A' : '#089981',
        bear: isDark ? '#EF5350' : '#F23645',
        lineSeries: isDark ? '#4FC3F7' : '#2962FF',
        drawing: {
            stroke: isDark ? '#82B1FF' : '#2962FF',
            selection: primary,
            handleFill: background,
            text: onSurface,
            fill: isDark ? '#82B1FF' : '#2962FF',
            positive: isDark ? '#26A69A' : '#089981',
            negative: isDark ? '#EF5350' : '#F23645',
            surface
        },
        indicator: isDark ? '#FFB74D' : '#F57C00',
        trendline: isDark ? '#F48FB1' : '#C2185B',
        session: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)',
        fontFamily: family === 'Material' ? 'Roboto, "Segoe UI", sans-serif' : 'Inter, "Segoe UI", system-ui, sans-serif'
    };
}

/**
 * Distinct colors of indicator series.
 *
 * @private
 */
export const INDICATOR_COLORS: string[] = ['#F57C00', '#00897B', '#8E24AA', '#3949AB', '#C0CA33', '#D81B60', '#6D4C41', '#00ACC1'];

const DEFAULT_INDICATOR_COLOR: string = '#606eff';

/**
 * Default color of active indicators when no explicit fill is configured.
 *
 * @param {StockChartIndicatorType[]} indicators - Active indicators in order.
 * @returns {Map<StockChartIndicatorType, string>} Color per indicator.
 * @private
 */
export function indicatorColors(indicators: StockChartIndicatorType[]): Map<StockChartIndicatorType, string> {
    return resolvedIndicatorColors(indicators, null);
}

/**
 * Declared indicator whose `fill` overrides the palette color.
 *
 * @private
 */
export interface DeclaredIndicatorFill {
    props: { fill?: string };
}

/** Declared indicators by type. */
type DeclaredFills = Map<StockChartIndicatorType, DeclaredIndicatorFill>;
/** Color per indicator. */
type IndicatorColorMap = Map<StockChartIndicatorType, string>;

/**
 * Colors of the active indicators: the declared `fill` of a `StockChartIndicator`, otherwise the palette color. The chart,
 * the legend and the tooltip all use these colors.
 *
 * @param {StockChartIndicatorType[]} indicators - Active indicators.
 * @param {Map<StockChartIndicatorType, DeclaredIndicatorFill> | null} declared - Declared indicators.
 * @returns {Map<StockChartIndicatorType, string>} Color per indicator.
 * @private
 */
export function resolvedIndicatorColors(indicators: StockChartIndicatorType[], declared: DeclaredFills | null): IndicatorColorMap {
    const colors: Map<StockChartIndicatorType, string> = new Map<StockChartIndicatorType, string>();
    indicators.forEach((type: StockChartIndicatorType): void => { colors.set(type, DEFAULT_INDICATOR_COLOR); });
    declared?.forEach((entry: DeclaredIndicatorFill, type: StockChartIndicatorType): void => {
        if (entry.props.fill !== undefined && colors.has(type)) { colors.set(type, entry.props.fill); }
    });
    return colors;
}
