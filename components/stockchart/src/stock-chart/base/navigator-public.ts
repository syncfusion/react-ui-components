import type { StockChartNavigatorTooltipDisplayMode } from './enum';

/**
 * Border of a Range Navigator element.
 */
export interface StockChartNavigatorBorderProps {
    /** Border color.
     * @default ''
     */
    color?: string;
    /** Border width in pixels.
     * @default 1
     */
    width?: number;
}

/**
 * Style of the Range Navigator overview.
 */
export interface StockChartNavigatorStyleProps {
    /** Thumb color.
     * @default ''
     */
    thumbColor?: string;
    /** Thumb width in pixels.
     * @default 20
     */
    thumbWidth?: number;
    /** Thumb border.
     * @default { width: 1, color: '' }
     */
    thumbBorder?: StockChartNavigatorBorderProps;
    /** Selected-region color.
     * @default ''
     */
    selectedRegionColor?: string;
    /** Unselected-region color.
     * @default ''
     */
    unselectedRegionColor?: string;
}

/**
 * Tooltip of the Range Navigator.
 */
export interface StockChartNavigatorTooltipProps {
    /** Shows the tooltip.
     * @default false
     */
    enable?: boolean;
    /** Tooltip fill color.
     * @default ''
     */
    fill?: string;
    /** Tooltip text color.
     * @default { color: '', size: '12px', fontFamily: '', fontWeight: '' }
     */
    textStyle?: { color?: string; size?: string; fontFamily?: string; fontWeight?: string };
    /** Format of the tooltip value.
     * @default ''
     */
    format?: string;
    /** Shows the tooltip only while the range is being changed.
     * @default 'OnDemand'
     */
    displayMode?: StockChartNavigatorTooltipDisplayMode;
}
