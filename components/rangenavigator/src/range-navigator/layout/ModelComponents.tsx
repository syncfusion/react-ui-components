/**
 * Structural configuration components for Range Navigator.
 * These components provide a declarative way to configure model properties without using props.
 */

import { Context, createContext, createElement, ReactElement, useContext, useLayoutEffect, type FC } from 'react';
import type {
    RangeNavigatorBorderProps, RangeNavigatorLabelStyleProps, RangeNavigatorGridlineProps,
    RangeNavigatorTickLineProps, RangeNavigatorMarginProps,
    RangeNavigatorTooltipProps,
    RangeNavigatorStyleProps,
    RangeNavigatorThumbSettingsProps
} from '../base/interfaces';
import { useRegistration, type RegistrationApi } from './RangeNavigatorProvider';

/**
 * Rangenavigator Margin component.
 *
 * Specifies the outer spacing around the Range Navigator plot area.
 *
 * @example
 * ```tsx
 * <RangeNavigator>
 *   <RangeNavigatorMargin left={10} right={10} top={20} bottom={20} />
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param {RangeNavigatorMarginProps} props Margin configuration (left, right, top, bottom in pixels)
 * @returns {null} Renders nothing; configuration is registered with the provider
 * @public
 */
export const RangeNavigatorMargin: FC<RangeNavigatorMarginProps> = function RangeNavigatorMargin(props: RangeNavigatorMarginProps): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setMargin(props); });
    useLayoutEffect(() => () => registration.setMargin(null), [registration]);
    return null;
};


/**
 * Border configuration component.
 *
 * Specifies the border styling for the Range Navigator container.
 *
 * @example
 * ```tsx
 * <RangeNavigator>
 *   <RangeNavigatorBorder color="#000000" width={2} />
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param {BorderModel} props Border configuration (color, width, etc.)
 * @returns {null} Renders nothing; configuration is registered with the provider
 * @public
 */
export const RangeNavigatorBorder: FC<RangeNavigatorBorderProps> = function RangeNavigatorBorder(props: RangeNavigatorBorderProps): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setBorder(props); });
    useLayoutEffect(() => () => registration.setBorder(null), [registration]);
    return null;
};

/**
 * Label style configuration component.
 *
 * Specifies the font and styling for axis labels.
 *
 * @example
 * ```tsx
 * <RangeNavigator>
 *   <RangeNavigatorLabelStyle fontFamily="Arial" size="12px" color="#000000" />
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param {FontModel} props Label style configuration (font properties)
 * @returns {null} Renders nothing; configuration is registered with the provider
 * @public
 */
export const RangeNavigatorLabelStyle: FC<RangeNavigatorLabelStyleProps> = function RangeNavigatorLabelStyle(
    props: RangeNavigatorLabelStyleProps
): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setLabelStyle(props); });
    useLayoutEffect(() => () => registration.setLabelStyle(null), [registration]);
    return null;
};

/**
 * Grid lines configuration component.
 *
 * Specifies the styling for major grid lines in the plot area.
 *
 * @example
 * ```tsx
 * <RangeNavigator>
 *   <RangeNavigatorGridLines color="#E0E0E0" width={1} dashArray="2" />
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param {MajorGridLinesModel} props Grid line configuration (color, width, dash pattern, etc.)
 * @returns {null} Renders nothing; configuration is registered with the provider
 * @private
 */
export const RangeNavigatorGridLines: FC<RangeNavigatorGridlineProps> = function RangeNavigatorGridLines(
    props: RangeNavigatorGridlineProps
): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setGridLines(props); });
    useLayoutEffect(() => () => registration.setGridLines(null), [registration]);
    return null;
};

/**
 * Tick lines configuration component.
 *
 * Specifies the styling for major tick marks on the axis.
 *
 * @example
 * ```tsx
 * <RangeNavigator>
 *   <RangeNavigatorTickLines color="#000000" width={1} />
 *   <RangeNavigatorSeriesCollection>
 *     <RangeNavigatorSeries type="Area" />
 *   </RangeNavigatorSeriesCollection>
 * </RangeNavigator>
 * ```
 *
 * @param {MajorTickLinesModel} props Tick line configuration (color, width, height, etc.)
 * @returns {null} Renders nothing; configuration is registered with the provider
 * @private
 */
export const RangeNavigatorTickLines: FC<RangeNavigatorTickLineProps> = function RangeNavigatorTickLines(
    props: RangeNavigatorTickLineProps
): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setTickLines(props); });
    useLayoutEffect(() => () => registration.setTickLines(null), [registration]);
    return null;
};


/**
 * Configures the appearance of major grid lines in the Range Navigator.
 *
 * @param {RangeNavigatorGridlineProps} props - Major grid line color, width, and dash pattern.
 * @returns {null} No visible output; registers the configuration with the Range Navigator.
 * @public
 */
export const RangeNavigatorMajorGridLines: FC<RangeNavigatorGridlineProps> = function RangeNavigatorMajorGridLines(
    props: RangeNavigatorGridlineProps
): null {
    return RangeNavigatorGridLines(props) as null;
};

/**
 * Configures the appearance of major tick lines in the Range Navigator.
 *
 * @param {RangeNavigatorTickLineProps} props - Major tick line color, width, and height.
 * @returns {null} No visible output; registers the configuration with the Range Navigator.
 * @public
 */
export const RangeNavigatorMajorTickLines: FC<RangeNavigatorTickLineProps> = function RangeNavigatorMajorTickLines(
    props: RangeNavigatorTickLineProps
): null {
    return RangeNavigatorTickLines(props) as null;
};

/**
 * Registers range tooltip settings without rendering visible content.
 *
 * @param {RangeNavigatorTooltipProps} props - Tooltip settings.
 * @returns {null} No visible content.
 * @public
 */
export const RangeNavigatorTooltip: FC<RangeNavigatorTooltipProps> = function RangeNavigatorTooltip(
    props: RangeNavigatorTooltipProps
): null {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setTooltip(props); });
    useLayoutEffect(() => () => registration.setTooltip(null), [registration]);
    return null;
};

const StyleScope: Context<boolean> = createContext(false);

/**
 * Registers navigator style settings and scopes nested `ThumbSettings`.
 *
 * @param {RangeNavigatorStyleProps} props - Navigator style settings.
 * @returns {ReactElement} The settings scope.
 * @public
 */
export const RangeNavigatorStyleSettings: FC<RangeNavigatorStyleProps> = function RangeNavigatorStyleSettings(
    props: RangeNavigatorStyleProps
): ReactElement {
    const registration: RegistrationApi = useRegistration();
    useLayoutEffect(() => { registration.setStyle(props); });
    useLayoutEffect(() => () => registration.setStyle(null), [registration]);
    return createElement(StyleScope.Provider, { value: true }, props.children);
};

/**
 * Registers thumb settings when nested inside `NavigatorStyleSettings`.
 *
 * @param {RangeNavigatorThumbSettingsProps} props - Thumb settings.
 * @returns {null} No visible content.
 * @public
 */
export const RangeNavigatorThumbSettings: FC<RangeNavigatorThumbSettingsProps> = function RangeNavigatorThumbSettings(
    props: RangeNavigatorThumbSettingsProps
): null {
    const registration: RegistrationApi = useRegistration();
    const inStyle: boolean = useContext(StyleScope);
    useLayoutEffect(() => { if (inStyle) { registration.setThumb(props); } });
    useLayoutEffect(() => () => registration.setThumb(null), [registration]);
    return null;
};
