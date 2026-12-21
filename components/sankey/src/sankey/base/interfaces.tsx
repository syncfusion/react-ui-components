import type * as React from 'react';
import type {
    SankeyItemType,
    SankeyEdgeLabelPlacement,
    SankeyLabelPlacement,
    SankeyLegendPosition,
    SankeyOrientation,
    SankeyLegendShape,
    SankeyLinkColorType,
    SankeyNodeAlignment,
    SankeyNodeSort,
    SankeyTextOverflow,
    SankeyTheme,
    SankeyTitleAlignment,
    SankeyTitlePosition,
    SankeyVerticalAlignment,
    SankeyExportType
} from './enum';
import type { HorizontalAlignment, VerticalAlignment } from '@syncfusion/react-base';


export type {
    SankeyTheme,
    SankeyOrientation,
    SankeyNodeAlignment,
    SankeyVerticalAlignment,
    SankeyNodeSort,
    SankeyLinkColorType,
    SankeyLabelPlacement,
    SankeyEdgeLabelPlacement,
    SankeyTitleAlignment,
    SankeyTextOverflow,
    SankeyTitlePosition,
    SankeyLegendPosition,
    SankeyLegendShape,
    SankeyItemType,
    SankeyExportType
};

/**
 * Defines the configuration options for customizing the appearance of Sankey borders.
 *
 * @public
 */
export interface SankeyBorderProps {

    /**
     * Specifies the border color. Accepts any valid CSS color string, including hexadecimal and RGBA formats.
     * An empty string uses the theme default color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Sets the border width in pixels.
     *
     * @default 0
     */
    width?: number;

    /**
     * Sets the border opacity, from `0` (fully transparent) to `1` (fully opaque).
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Defines the dash pattern for the border stroke.
     * Accepts a string of numbers that specify the lengths of dashes and gaps.
     *
     * @default ''
     */
    dashArray?: string;
}

/**
 * Defines the margin settings around the Sankey diagram.
 *
 * @public
 */
export interface SankeyMarginProps {

    /**
     * Specifies the top margin of the Sankey diagram, in pixels.
     *
     * @default 10
     */
    top?: number;

    /**
     * Specifies the right margin of the Sankey diagram, in pixels.
     *
     * @default 10
     */
    right?: number;

    /**
     * Specifies the bottom margin of the Sankey diagram, in pixels.
     *
     * @default 10
     */
    bottom?: number;

    /**
     * Specifies the left margin of the Sankey diagram, in pixels.
     *
     * @default 10
     */
    left?: number;
}

/**
 * Font and text styling properties.
 *
 * @public
 */
export interface SankeyFontProps {

    /**
     * Text color as a CSS color string.
     * Empty string resolves to the theme default color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Font family name or stack (e.g., 'Arial, sans-serif').
     *
     * @default ''
     */
    fontFamily?: string;

    /**
     * Font size including unit (e.g., '14px', '1rem').
     *
     * @default '12px'
     */
    fontSize?: string;

    /**
     * Font weight (numeric: '100' to '900', or named: 'bold' or 'normal').
     *
     * @default '400'
     */
    fontWeight?: string;

    /**
     * Font style string (for example, 'Normal' or 'Italic').
     *
     * @default 'Normal'
     */
    fontStyle?: string;

    /**
     * Text opacity (0 = transparent, 1 = fully opaque).
     *
     * @default 1
     */
    opacity?: number;
}

/**
 * Defines animation settings for the initial rendering of a Sankey diagram.
 *
 * @public
 */
export interface SankeyAnimationProps {

    /**
     * Enables or disables the initial rendering animation for the Sankey diagram.
     * When set to `false`, the diagram is rendered immediately without animation.
     *
     * @default true
     */
    enable?: boolean;

    /**
     * Duration of the initial animation, in milliseconds.
     * Controls how long the Sankey diagram takes to appear.
     *
     * @default 1000
     */
    duration?: number;

    /**
     * Delay before the initial animation starts, in milliseconds.
     * Useful for sequencing the Sankey animation with other animations.
     *
     * @default 0
     */
    delay?: number;
}

/**
 * Accessibility options for the Sankey diagram container and keyboard navigation.
 *
 * These options control the container's accessible name, description, role, and keyboard focus.
 *
 * @public
 */
export interface SankeyAccessibilityProps {

    /**
     * Accessible name applied to the diagram container's `aria-label`. When omitted or empty,
     * the name is generated from the title (if provided) and the number of nodes and links.
     *
     * @default ''
     */
    ariaLabel?: string;

    /**
     * Additional accessible description for the diagram. When provided, it is referenced by the
     * container's `aria-describedby` attribute.
     *
     * @default ''
     */
    description?: string;

    /**
     * Enables keyboard focus and navigation for the diagram. Set to `false` to remove the container
     * from the sequential tab order and disable keyboard navigation of nodes and links.
     *
     * @default true
     */
    focusable?: boolean;

    /**
     * Specifies the ARIA role of the Sankey diagram container. Helps assistive technologies
     * understand the semantic purpose of the diagram (for example, `'region'`, `'figure'`, or
     * `'application'`). If not set, Sankey uses the `'region'` role.
     *
     * @default ''
     */
    role?: string;

    /**
     * Tab index for the diagram container and active keyboard-focusable items, including nodes,
     * links, and legend items. Use `0` to include the container in the natural tab order; use `-1`
     * to keep it programmatically focusable but out of that order.
     *
     * @default 0
     */
    tabIndex?: number;
}

/**
 * Series-level accessibility configuration for nodes and links.
 *
 * Controls screen reader text, ARIA roles, and keyboard focus for data elements.
 *
 * @public
 */
export interface SankeySeriesAccessibilityProps {

    /**
     * Enable or disable keyboard focus/navigation on nodes and links.
     *
     * @default true
     */
    focusable?: boolean;

    /**
     * Format template for accessible node descriptions.
     *
     * Available placeholders:
     * - node.id - Node identifier.
     * - node.label - Node label text.
     * - node.value - Node total flow value.
     * - node.incomingValue - Total incoming flow.
     * - node.outgoingValue - Total outgoing flow.
     * - index - Node index (0-based).
     * - count - Total node count.
     *
     * @default `'${node.label}, total ${node.value}, incoming ${node.incomingValue}, outgoing ${node.outgoingValue}'`
     */
    nodeDescriptionFormat?: string;

    /**
     * Format template for accessible link descriptions.
     *
     * Available placeholders:
     * - link.source.label - Source node label.
     * - link.target.label - Target node label.
     * - link.source.id - Source node identifier.
     * - link.target.id - Target node identifier.
     * - link.value - Link flow value.
     * - index - Link index (0-based).
     * - count - Total link count.
     *
     * @default `'${link.source.label} to ${link.target.label}, value: ${link.value}'`
     */
    linkDescriptionFormat?: string;

    /**
     * ARIA role assigned to node elements (e.g., 'img', 'button', 'none').
     *
     * @default 'img'
     */
    nodeRole?: string;

    /**
     * ARIA role assigned to link elements (e.g., 'img', 'button', 'none').
     *
     * @default 'img'
     */
    linkRole?: string;
}

/**
 * Configuration for the keyboard focus outline around interactive elements.
 *
 * @public
 */
export interface SankeyFocusOutlineProps {

    /**
     * Focus outline color as a CSS color string.
     * Empty string resolves to the theme accent color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Focus outline stroke thickness in pixels.
     *
     * @default 1.5
     */
    width?: number;

    /**
     * Space between the element boundary and the outline in pixels.
     *
     * @default 0
     */
    offset?: number;
}

/**
 * Width and height dimensions.
 *
 * @private
 */
export interface SankeySize {

    /**
     * Width dimension.
     */
    width: number;

    /**
     * Height dimension.
     */
    height: number;
}

/**
 * Position (x, y) and dimensions (width, height) of a rectangular area.
 *
 * @private
 */
export interface SankeyRect extends SankeySize {

    /**
     * X-coordinate (horizontal position).
     */
    x: number;

    /**
     * Y-coordinate (vertical position).
     */
    y: number;
}

/**
 * 2D position coordinates.
 *
 * @private
 */
export interface SankeyLocation {

    /**
     * X-coordinate (horizontal position).
     */
    x: number;

    /**
     * Y-coordinate (vertical position).
     */
    y: number;
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

/**
 * Configuration options for the `<Sankey>` component.
 *
 * @public
 */
export interface SankeyProps {

    /**
     * Unique identifier for the container element. A stable unique id is generated when omitted.
     *
     * @default Auto-generated with a sankey prefix and unique id
     */
    id?: string;

    /**
     * Configuration children: `SankeyTitle`, `SankeySubtitle`, `SankeySeries`, `SankeyLegend`, and `SankeyTooltip`.
     *
     * @default undefined
     * @private
     */
    children?: React.ReactNode;

    /**
     * Width of the component in pixels or CSS units, including percentages
     * (for example, `800`, `'800px'`, `'100%'`, or `'50vw'`).
     * Falls back to 600px if the parent provides no measurable width.
     *
     * @default '100%'
     */
    width?: string | number;

    /**
     * Height of the component in pixels or CSS units, including percentages
     * (for example, `600`, `'600px'`, `'100%'`, or `'60vh'`).
     * Falls back to 450px if the parent provides no measurable height.
     *
     * @default '450px'
     */
    height?: string | number;

    /**
     * Background color for the diagram container as a CSS color.
     * An empty string uses the theme's default background color.
     *
     * @default ''
     */
    background?: string;

    /**
     * URL or data URI of a background image, drawn inside the border and scaled to cover the container.
     *
     * @default ''
     */
    backgroundImage?: string;

    /**
     * Border around the container.
     *
     * @default { color: '', width: 0, opacity: 1, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Space in pixels between the container boundary and diagram content.
     *
     * @default { top: 10, right: 10, bottom: 10, left: 10 }
     */
    margin?: SankeyMarginProps;

    /**
     * Theme preset for the component's colors, fonts, and styling.
     *
     * @default 'Material'
     * @see SankeyTheme
     */
    theme?: SankeyTheme;

    /**
     * Flow direction of the diagram. Horizontal flow runs from left to right, or right to left in RTL mode;
     * vertical flow runs from top to bottom.
     *
     * @default 'Horizontal'
     */
    orientation?: SankeyOrientation;

    /**
     * Internal flag that enables right-to-left layout.
     *
     * @default false
     * @private
     */
    enableRtl?: boolean;

    /**
     * BCP 47 language tag used for number and date formatting (for example, `'en-US'` or `'de-DE'`).
     *
     * @default 'en-US'
     */
    locale?: string;

    /**
     * Accessibility options for the container, including its role, label, description, and focus behavior.
     *
     * @default { ariaLabel: '', description: '', focusable: true, role: '', tabIndex: 0 }
     */
    accessibility?: SankeyAccessibilityProps;

    /**
     * Outline drawn around the element that has keyboard focus.
     *
     * @default { color: '', width: 1.5, offset: 0 }
     */
    focusOutline?: SankeyFocusOutlineProps;

    /**
     * Content displayed when the data source is empty or not provided.
     * Accepts a string, React node, or function that returns a React node.
     *
     * @default null
     */
    noDataTemplate?: string | React.ReactNode | (() => React.ReactNode);

    /**
     * Triggered before a node is rendered. Provides the node model and its fill, opacity, and border,
     * which can be changed before rendering.
     *
     * @event nodeRender
     */
    nodeRender?: (args: SankeyNodeRenderEvent) => void;

    /**
     * Triggered before a link is rendered. Provides the link model and its fill, opacity, and border,
     * which can be changed before rendering.
     *
     * @event linkRender
     */
    linkRender?: (args: SankeyLinkRenderEvent) => void;

    /**
     * Triggered before a node label is rendered. Provides the node, label text, color, and position,
     * which can be changed before rendering.
     *
     * @event labelRender
     */
    labelRender?: (args: SankeyLabelRenderEvent) => void;

    /**
     * Triggered when the pointer enters a node. Provides the node model and the originating pointer
     * event, including its target and pointer coordinates.
     *
     * @event nodeEnter
     */
    nodeEnter?: (args: SankeyNodePointerEventArgs) => void;

    /**
     * Triggered when the pointer leaves a node. Provides the node model and the originating pointer
     * event, including its target and pointer coordinates.
     *
     * @event nodeLeave
     */
    nodeLeave?: (args: SankeyNodePointerEventArgs) => void;

    /**
     * Triggered when the pointer enters a link. Provides the link model, its original data record,
     * and the originating pointer event, including its target and pointer coordinates.
     *
     * @event linkEnter
     */
    linkEnter?: (args: SankeyLinkPointerEventArgs) => void;

    /**
     * Triggered when the pointer leaves a link. Provides the link model, its original data record,
     * and the originating pointer event, including its target and pointer coordinates.
     *
     * @event linkLeave
     */
    linkLeave?: (args: SankeyLinkPointerEventArgs) => void;

    /**
     * Triggered when a node is clicked or activated with Enter or Space. Provides the node model and
     * the originating mouse or keyboard event.
     *
     * @event onNodeClick
     */
    onNodeClick?: (args: SankeyNodeClickEvent) => void;

    /**
     * Triggered when a link is clicked or activated with Enter or Space. Provides the link model,
     * its original data record, and the originating mouse or keyboard event.
     *
     * @event onLinkClick
     */
    onLinkClick?: (args: SankeyLinkEvent) => void;

    /**
     * Triggered after the Sankey container dimensions change and its layout is recalculated.
     * Provides the new container width and height in pixels.
     *
     * @event onResize
     */
    onResize?: (args: SankeyResizeEvent) => void;

    /**
     * Triggered when a legend item is clicked or activated with Enter or Space. Provides the
     * corresponding node model and the originating mouse or keyboard event.
     *
     * @event onLegendClick
     */
    onLegendClick?: (args: SankeyLegendClickEvent) => void;

    /**
     * Triggered before a tooltip is rendered for a node or link. Provides the item type and model;
     * set `args.content` to replace its content with custom React content.
     *
     * @event onTooltipRender
     */
    onTooltipRender?: (args: SankeyTooltipRenderEvent) => void;
}

/**
 * Configuration for the `<SankeyTitle>` and `<SankeySubtitle>` components.
 *
 * @public
 */
export interface SankeyTitleProps {

    /**
     * Specifies the text content to display.
     *
     * @default ''
     */
    text?: string;

    /**
     * Specifies the font style of the text.
     *
     * @default 'Normal'
     */
    fontStyle?: string;

    /**
     * Font size including a CSS unit (for example, `'16px'`). The subtitle defaults to `'13px'`.
     *
     * @default '16px'
     */
    fontSize?: string;

    /**
     * Font weight of the text (for example, `'400'`, `'600'`, `'normal'`, or `'bold'`).
     * The subtitle defaults to `'400'`.
     *
     * @default '600'
     */
    fontWeight?: string;

    /**
     * Text color as a CSS color. An empty string uses the theme color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Horizontal alignment of the text.
     *
     * @default 'Center'
     */
    align?: SankeyTitleAlignment;

    /**
     * Font family of the text (for example, `'Arial, sans-serif'`). An empty string uses the theme font.
     *
     * @default ''
     */
    fontFamily?: string;

    /**
     * Opacity of the text (0 = transparent, 1 = opaque).
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Behavior of text that exceeds the available space.
     *
     * @default 'Wrap'
     */
    textOverflow?: SankeyTextOverflow;

    /**
     * Position of the text relative to the diagram. The subtitle inherits the title position when omitted.
     *
     * @default 'Top'
     */
    position?: SankeyTitlePosition;

    /**
     * X coordinate in pixels when `position` is `'Custom'`.
     *
     * @default 0
     */
    x?: number;

    /**
     * Y coordinate in pixels when `position` is `'Custom'`.
     *
     * @default 0
     */
    y?: number;

    /**
     * Background color of the text area. An empty string leaves it transparent.
     *
     * @default ''
     */
    background?: string;

    /**
     * Border around the text area.
     *
     * @default { color: '', width: 0, opacity: 1, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Accessibility options for the text, including its ARIA label, role, and keyboard focus.
     *
     * @default { ariaLabel: '', role: 'heading', focusable: true, tabIndex: 0 }
     */
    accessibility?: SankeyAccessibilityProps;
}

/**
 * Shared configuration for node layout and appearance.
 *
 * @public
 */
export interface SankeyNodeSettingsProps {

    /**
     * Node thickness in pixels along the flow axis.
     *
     * @default 20
     */
    width?: number;

    /**
     * Spacing between nodes along the cross axis in pixels.
     *
     * @default 10
     */
    padding?: number;

    /**
     * Determines how nodes are assigned to columns along the flow axis.
     *
     * @default 'Right'
     */
    alignment?: SankeyNodeAlignment;

    /**
     * Alignment of nodes within the available cross-axis space.
     *
     * @default 'Center'
     */
    verticalAlignment?: SankeyVerticalAlignment;

    /**
     * Sort order for nodes ('Auto', 'Data', 'Ascending', or 'Descending').
     *
     * @default 'Auto'
     */
    sort?: SankeyNodeSort;

    /**
     * Node fill color as a CSS color string.
     * Empty string uses the theme color palette. This setting affects nodes only;
     * use linkSettings.fill or linkSettings.colorType to control link colors.
     *
     * @default ''
     */
    fill?: string;

    /**
     * Node border configuration (color, width, opacity, dash pattern).
     *
     * @default { color: '', width: 1, opacity: 1, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Node opacity at normal state (0 = transparent, 1 = fully opaque).
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Node opacity when highlighted or hovered.
     *
     * @default 1
     */
    highlightOpacity?: number;

    /**
     * Node opacity when inactive (when another element is highlighted).
     *
     * @default 0.3
     */
    inactiveOpacity?: number;
}

/**
 * Configuration for link appearance and behavior.
 *
 * @public
 */
export interface SankeyLinkProps {

    /**
     * Link color as a CSS color string.
     * Empty string derives from palette or nodeRender colors based on colorType.
     *
     * @default ''
     */
    fill?: string;

    /**
     * How link colors are determined ('Source', 'Target', or 'Blend').
     *
     * @default 'Blend'
     */
    colorType?: SankeyLinkColorType;

    /**
     * Link border configuration (color, width, opacity, dash pattern).
     *
     * @default { color: '', width: 0, opacity: 0.25, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Link opacity at normal state (0 = transparent, 1 = fully opaque).
     *
     * @default 0.35
     */
    opacity?: number;

    /**
     * Link opacity when highlighted or hovered.
     *
     * @default 1
     */
    highlightOpacity?: number;

    /**
     * Link opacity when inactive (when another element is highlighted).
     *
     * @default 0.3
     */
    inactiveOpacity?: number;

    /**
     * Link path curvature between 0 (straight) and 1 (maximum curve).
     * Typical range: 0.5 to 0.7.
     *
     * @default 0.55
     */
    curvature?: number;
}

/**
 * Configuration for labels displayed on nodes.
 *
 * @public
 */
export interface SankeyLabelProps {

    /**
     * Enable or disable node label rendering.
     *
     * @default true
     */
    visible?: boolean;

    /**
     * Horizontal placement of labels relative to nodes ('Left', 'Right', or 'Center').
     *
     * @default 'Left'
     */
    placement?: SankeyLabelPlacement;

    /**
     * Whether labels are positioned inside or outside node boundaries ('Inside' or 'Outside').
     *
     * @default 'Outside'
     */
    edgePlacement?: SankeyEdgeLabelPlacement;

    /**
     * Label text color as a CSS color string.
     * Empty string uses the theme default color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Font family for label text.
     *
     * @default ''
     */
    fontFamily?: string;

    /**
     * Font size for label text including unit (e.g., '12px').
     *
     * @default '12px'
     */
    fontSize?: string;

    /**
     * Font weight for label text.
     *
     * @default '400'
     */
    fontWeight?: string;

    /**
     * Font style string for label text (for example, 'Normal' or 'Italic').
     *
     * @default 'Normal'
     */
    fontStyle?: string;

    /**
     * Label text opacity (0 = transparent, 1 = fully opaque).
     *
     * @default 1
     */
    opacity?: number;

    /**
     * Plain-text format template containing node and value placeholders.
     *
     * Ignored when the `template` property is specified.
     *
     * Available placeholders:
     * - node.id - Node identifier.
     * - node.label - Node display label.
     * - node.value - Node total flow value.
     *
     * @default ''
     */
    format?: string;

    /**
     * HTML template string or React render function for custom label rendering.
     * Takes precedence over `format`. Function returning null falls back to `format`.
     *
     * @default ''
     */
    template?: string | ((props: SankeyNodeLabelTemplateProps) => React.ReactNode);
}

/**
 * Configuration for labels displayed on links (flow paths).
 *
 * Hidden by default.
 *
 * @public
 */
export interface SankeyLinkLabelProps {

    /**
     * Enable or disable link label rendering.
     *
     * @default false
     */
    visible?: boolean;

    /**
     * Plain-text format template containing link and value placeholders.
     *
     * Ignored when the `template` property is specified.
     *
     * Available placeholders:
     * - link.value - Link flow value.
     * - link.source.label - Source node label.
     * - link.target.label - Target node label.
     *
     * @default ''
     */
    format?: string;

    /**
     * HTML template string or React render function for custom link label rendering. Render
     * functions receive the complete `link` model and locale-formatted `formattedValue`.
     * Takes precedence over `format`. Function returning null falls back to `format`.
     *
     * @default ''
     */
    template?: string | ((props: SankeyLinkLabelTemplateProps) => React.ReactNode);

    /**
     * Link label text color as a CSS color string.
     * Empty string uses the theme default color.
     *
     * @default ''
     */
    color?: string;

    /**
     * Font family for link label text.
     *
     * @default ''
     */
    fontFamily?: string;

    /**
     * Font size for link label text including unit (e.g., '11px').
     *
     * @default '11px'
     */
    fontSize?: string;

    /**
     * Font weight for link label text.
     *
     * @default '400'
     */
    fontWeight?: string;

    /**
     * Font style string for link label text (for example, 'Normal' or 'Italic').
     *
     * @default 'Normal'
     */
    fontStyle?: string;

    /**
     * Link label text opacity (0 = transparent, 1 = fully opaque).
     *
     * @default 1
     */
    opacity?: number;
}

/**
 * Provides only display information about a Sankey node in templates and events.
 * Identity, layout, and flow-total fields remain internal to the Sankey model.
 *
 * @public
 */
export interface SankeyNodeModelProps {
    /** Display label for the node. */
    label: string;
    /** Total flow value represented by the node. */
    value: number;
    /** Computed fill color of the node. */
    fill: string;
    /** Computed border color of the node. */
    borderColor: string;
}

/**
 * Provides public information about a Sankey link in templates and events.
 *
 * @public
 */
export interface SankeyLinkModelProps {
    /** Display label describing the link's source and target nodes. */
    label: string;
    /** Source node of the link. */
    source: SankeyNodeModelProps;
    /** Target node of the link. */
    target: SankeyNodeModelProps;
    /** Flow value represented by the link. */
    value: number;
    /** Computed fill color of the link. */
    fill: string;
    /** Computed border color of the link. */
    borderColor: string;
}

/**
 * Arguments passed to node label template render functions.
 *
 * @public
 */
export interface SankeyNodeLabelTemplateProps {
    /**
     * The node model being rendered.
     */
    node: SankeyNodeModelProps;

    /**
     * The node's value formatted as a string.
     */
    formattedValue: string;
}

/**
 * Arguments passed to link label template render functions.
 *
 * @public
 */
export interface SankeyLinkLabelTemplateProps {
    /**
     * The link model being rendered.
     */
    link: SankeyLinkModelProps;

    /**
     * The link's value formatted as a string.
     */
    formattedValue: string;
}

/**
 * Arguments passed to legend item template render functions.
 *
 * @public
 */
export interface SankeyLegendTemplateProps {
    /**
     * The node model associated with this legend item.
     */
    node: SankeyNodeModelProps;

    /**
     * Fill color of the legend item.
     */
    fill: string;

    /**
     * The node's value formatted as a string.
     */
    formattedValue: string;
}

/**
 * Configuration of the `<SankeySeries>` component: data source, field mappings,
 * and node and link settings.
 *
 * @public
 */
export interface SankeySeriesProps {
    /**
     * Array of object records that define the links. Each record provides the
     * fields named by `sourceField`, `targetField`, and `valueField`.
     * For example: `[{ from: 'A', to: 'B', value: 10 }]`.
     *
     * @default []
     */
    dataSource?: object[];

    /**
     * Field of each record that identifies the source node.
     *
     * @default ''
     */
    sourceField?: string;

    /**
     * Field of each record that identifies the target node.
     *
     * @default ''
     */
    targetField?: string;

    /**
     * Field of each record that contains the link value.
     *
     * @default ''
     */
    valueField?: string;

    /**
     * Node fill colors as CSS color strings. Colors repeat when there are more
     * nodes than colors. An empty array uses the theme palette.
     *
     * @default []
     */
    palettes?: string[];

    /**
     * Node border colors as CSS color strings. Colors repeat when there are
     * more nodes than colors. An empty array uses the theme border colors.
     *
     * @default []
     */
    borderPalettes?: string[];

    /**
     * Settings shared by all nodes, including size, spacing, alignment, sort order, and appearance.
     *
     * @default { width: 20, padding: 10, alignment: 'Right', verticalAlignment: 'Center', sort: 'Auto', fill: '', border: { color: '', width: 1, opacity: 1, dashArray: '' }, opacity: 1, highlightOpacity: 1, inactiveOpacity: 0.3 }
     */
    nodeSettings?: SankeyNodeSettingsProps;

    /**
     * Settings shared by all links, including color, border, opacity, and curvature.
     *
     * @default { fill: '', colorType: 'Blend', border: { color: '', width: 0, opacity: 0.25, dashArray: '' }, opacity: 0.35, highlightOpacity: 1, inactiveOpacity: 0.3, curvature: 0.55 }
     */
    linkSettings?: SankeyLinkProps;

    /**
     * Settings for node label visibility, placement, appearance, and formatting.
     *
     * @default { visible: true, placement: 'Left', edgePlacement: 'Outside', color: '', fontFamily: '', fontSize: '12px', fontWeight: '400', fontStyle: 'Normal', opacity: 1, format: '', template: '' }
     */
    labelSettings?: SankeyLabelProps;

    /**
     * Settings for link label visibility, appearance, and formatting.
     *
     * @default { visible: false, format: '', template: '', color: '', fontFamily: '', fontSize: '11px', fontWeight: '400', fontStyle: 'Normal', opacity: 1 }
     */
    linkLabelSettings?: SankeyLinkLabelProps;

    /**
     * Animation settings for the initial rendering of the Sankey diagram.
     *
     * @default { enable: true, duration: 1000, delay: 0 }
     */
    animation?: SankeyAnimationProps;

    /**
     * Accessibility settings for nodes and links.
     *
     * @default { focusable: true, nodeDescriptionFormat: built-in node description, linkDescriptionFormat: built-in link description, nodeRole: 'img', linkRole: 'img' }
     */
    accessibility?: SankeySeriesAccessibilityProps;

}

/**
 * Defines the configuration options for displaying and customizing the Sankey legend.
 *
 * @public
 */
export interface SankeyLegendProps {

    /**
     * Determines whether the legend is displayed. When set to `false`, the legend is hidden.
     *
     * @default true
     */
    visible?: boolean;

    /**
     * Determines where the legend appears relative to the diagram:
     * - `Top` and `Bottom` place the legend above or below the diagram with items arranged horizontally.
     * - `Left` and `Right` place the legend beside the diagram with items arranged vertically.
     *
     * @default 'Bottom'
     */
    position?: SankeyLegendPosition;

    /**
     * Aligns the legend within its available area. For `Top` and `Bottom` positions, use `Left`,
     * `Center`, or `Right`. For `Left` and `Right` positions, use `Top`, `Center`, or `Bottom`.
     * An alignment that does not match the legend orientation is treated as `Center`.
     *
     * @default 'Center'
     */
    align?: HorizontalAlignment | VerticalAlignment;

    /**
     * Specifies the shape of the marker displayed beside each legend item:
     * - `Rectangle` - Displays a rectangular marker.
     * - `Circle` - Displays a circular marker.
     * - `Diamond` - Displays a diamond-shaped marker.
     *
     * @default 'Rectangle'
     */
    shape?: SankeyLegendShape;

    /**
     * Sets the spacing between adjacent legend items, in pixels.
     *
     * @default 12
     */
    itemPadding?: number;

    /**
     * Sets the legend container's background color using a CSS color value. An empty string leaves
     * the background transparent.
     *
     * @default ''
     */
    background?: string;

    /**
     * Configures the legend container's border, including its color, width, opacity, and dash pattern.
     *
     * @default { color: '', width: 0, opacity: 1, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Customizes the font appearance and opacity of legend item text.
     *
     * @default { color: '', fontFamily: '', fontSize: '12px', fontWeight: '400', fontStyle: 'Normal', opacity: 1 }
     */
    textStyle?: SankeyFontProps;

    /**
     * Configures the legend's accessible name and role, and whether legend items can receive keyboard
     * focus. Items are keyboard reachable when both this setting and the root Sankey `focusable`
     * setting are enabled. Focused items support arrow keys, `Home`, `End`, `Enter`, `Space`, and `Escape`.
     *
     * @default { ariaLabel: 'Legend', role: 'list', focusable: false }
     */
    accessibility?: SankeyAccessibilityProps;

    /**
     * Customizes legend item labels with a template string or React render function. String templates
     * support `node.*` tokens (such as `node.label` and `node.value`); render functions receive a
     * `SankeyLegendTemplateProps` object containing `node`, `fill`, and `formattedValue`. The legend
     * shape marker remains visible.
     *
     * @default ''
     */
    template?: string | ((props: SankeyLegendTemplateProps) => React.ReactNode);
}

/**
 * Arguments provided to node tooltip template render functions.
 *
 * @public
 */
export interface SankeyNodeTooltipTemplateProps {
    /**
     * The node object being hovered.
     */
    node: SankeyNodeModelProps;

    /**
     * The formatted string representation of the value (after valueFormat application).
     */
    formattedValue: string;
}

/**
 * Arguments provided to link tooltip template and render event.
 *
 * @public
 */
export interface SankeyLinkTooltipTemplateProps {
    /**
     * The link object being hovered.
     */
    link: SankeyLinkModelProps;

    /**
     * The formatted string representation of the value (after valueFormat application).
     */
    formattedValue: string;
}

/**
 * Configuration for the Sankey diagram tooltip.
 *
 * @public
 */
export interface SankeyTooltipProps {
    /**
     * Enable or disable tooltips globally.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * If true, the tooltip follows the pointer. Otherwise it anchors to the hovered element.
     *
     * @default true
     */
    followPointer?: boolean;

    /**
     * Enable or disable the tooltip fade-in animation. Animation is disabled when reduced motion is preferred.
     *
     * @default true
     */
    enableAnimation?: boolean;

    /**
     * Duration of the fade-in animation in milliseconds.
     *
     * @default 300
     */
    duration?: number;

    /**
     * Background fill color of the tooltip container. Empty uses the theme color.
     *
     * @default ''
     */
    fill?: string;

    /**
     * Opacity of the tooltip container (0 to 1).
     *
     * @default 0.75
     */
    opacity?: number;

    /**
     * Border configuration for the tooltip container.
     *
     * @default { color: '', width: 1, opacity: 1, dashArray: '' }
     */
    border?: SankeyBorderProps;

    /**
     * Font styling for tooltip text.
     *
     * @default { color: '', fontFamily: '', fontSize: '12px', fontWeight: '400', fontStyle: 'Normal', opacity: 1 }
     */
    textStyle?: SankeyFontProps;

    /**
     * Format string for node tooltips. Supports `node.label` and `node.value` tokens.
     * If not specified, the nodeTemplate or a default text is used.
     *
     * @default 'node.label: node.value'
     */
    nodeFormat?: string;

    /**
     * Format string for link tooltips. Supports `link.source.label`, `link.target.label`, and `link.value` tokens.
     * If not specified, the linkTemplate or a default text is used.
     *
     * @default 'link.source.label → link.target.label: link.value'
     */
    linkFormat?: string;

    /**
     * Number format for tooltip values. Supports `n0`..`n9` (number), `c0`..`c9` (currency), `p0`..`p9` (percent),
     * or a custom format containing the `{value}` token.
     *
     * @default ''
     */
    valueFormat?: string;

    /**
     * HTML template string or React render function for custom node tooltip rendering.
     * Function receives `node` and locale-formatted `formattedValue` in
     * SankeyNodeTooltipTemplateProps and returns React content.
     *
     * @default ''
     */
    nodeTemplate?: string | ((props: SankeyNodeTooltipTemplateProps) => React.ReactNode);

    /**
     * HTML template string or React render function for custom link tooltip rendering.
     * Function receives `link` and locale-formatted `formattedValue` in
     * SankeyLinkTooltipTemplateProps and returns React content.
     *
     * @default ''
     */
    linkTemplate?: string | ((props: SankeyLinkTooltipTemplateProps) => React.ReactNode);

    /**
     * Delay in milliseconds before the tooltip fades out after the pointer leaves the element.
     *
     * @default 1000
     */
    fadeOutDuration?: number;
}

/**
 * Event arguments for node click events.
 * Fired when a node is clicked or focused with keyboard.
 *
 * @event onNodeClick
 * @public
 */
export interface SankeyNodeClickEvent {
    /**
     * The Sankey component's unique id.
     */
    id: string;

    /**
     * The node that was clicked.
     */
    node: SankeyNodeModelProps;

    /**
     * The originating DOM event (mouse or keyboard).
     */
    event: React.MouseEvent | React.KeyboardEvent;
}

/**
 * Event arguments for link click events.
 * Fired when a link is clicked or focused with keyboard.
 *
 * @event onLinkClick
 * @public
 */
export interface SankeyLinkEvent {
    /**
     * The Sankey component's unique id.
     */
    id: string;

    /**
     * The link that was clicked.
     */
    link: SankeyLinkModelProps;

    /**
     * The original data object from the dataSource that corresponds to this link.
     */
    originalData: unknown;

    /**
     * The originating DOM event (mouse or keyboard).
     */
    event: React.MouseEvent | React.KeyboardEvent;
}

/**
 * Event arguments for node pointer enter and leave events.
 *
 * @public
 */
export interface SankeyNodePointerEventArgs {
    /** The Sankey component's unique id. */
    id: string;
    /** The affected node. */
    node: SankeyNodeModelProps;
    /** The originating pointer event. */
    event: React.PointerEvent;
}

/**
 * Event arguments for link pointer enter and leave events.
 *
 * @public
 */
export interface SankeyLinkPointerEventArgs {
    /** The Sankey component's unique id. */
    id: string;
    /** The affected link. */
    link: SankeyLinkModelProps;
    /** The original data object associated with the link. */
    originalData: object;
    /** The originating pointer event. */
    event: React.PointerEvent;
}

/**
 * Event arguments for container resize events.
 *
 * @event onResize
 * @public
 */
export interface SankeyResizeEvent {
    /**
     * The Sankey component's unique id.
     */
    id: string;

    /**
     * The new container width in pixels.
     */
    width: number;

    /**
     * The new container height in pixels.
     */
    height: number;
}

/**
 * Event arguments for legend item click events.
 *
 * @event onLegendClick
 * @public
 */
export interface SankeyLegendClickEvent {
    /**
     * The Sankey component's unique id.
     */
    id: string;

    /**
     * The legend node that was activated.
     */
    node: SankeyNodeModelProps;

    /**
     * The originating mouse or keyboard event.
     */
    event: React.MouseEvent | React.KeyboardEvent;
}

/**
 * Event arguments for tooltip rendering.
 *
 * @event onTooltipRender
 * @public
 */
export interface SankeyTooltipRenderEvent {
    /**
     * The Sankey component's unique id.
     */
    id: string;

    /**
     * The kind of Sankey item being shown.
     */
    type: 'Node' | 'Link';

    /**
     * The node being hovered or focused, when the item is a node.
     */
    node?: SankeyNodeModelProps;

    /**
     * The link being hovered or focused, when the item is a link.
     */
    link?: SankeyLinkModelProps;

    /**
     * Optional React content that replaces the configured tooltip content.
     */
    content?: React.ReactNode;
}

/**
 * Render event arguments for nodes.
 * Allows customization of node appearance before rendering.
 *
 * @event nodeRender
 * @public
 */
export interface SankeyNodeRenderEvent {
    /**
     * The node being rendered (read-only).
     */
    node: SankeyNodeModelProps;

    /**
     * Node fill color; can be modified before rendering.
     */
    fill: string;

    /**
     * Node opacity; can be modified before rendering.
     */
    opacity: number;

    /**
     * Node border configuration; can be modified before rendering.
     */
    border: SankeyBorderProps;

    /**
     * Pixel offset along the breadth axis, applied after layout. Can be modified before rendering.
     * - In Horizontal orientation: positive = down
     * - In Vertical orientation: positive = right
     *
     * @default 0
     */
    offset: number;
}

/**
 * Render event arguments for links.
 * Allows customization of link appearance before rendering.
 *
 * @event linkRender
 * @public
 */
export interface SankeyLinkRenderEvent {
    /**
     * The link being rendered (read-only).
     */
    link: SankeyLinkModelProps;

    /**
     * Link fill color; can be modified before rendering.
     */
    fill: string;

    /**
     * Link opacity; can be modified before rendering.
     */
    opacity: number;

    /**
     * Link border configuration; can be modified before rendering.
     */
    border: SankeyBorderProps;
}

/**
 * Render event arguments for node labels.
 * Allows customization of label appearance before rendering.
 *
 * @event labelRender
 * @public
 */
export interface SankeyLabelRenderEvent {
    /**
     * The node whose label is being rendered (read-only).
     */
    node: SankeyNodeModelProps;

    /**
     * Label text; can be modified before rendering.
     */
    text: string;

    /**
     * Label text color; can be modified before rendering.
     */
    color: string;

    /**
     * X coordinate of the label in pixels; can be modified before rendering.
     */
    x: number;

    /**
     * Y coordinate of the label in pixels; can be modified before rendering.
     */
    y: number;
}

/**
 * Represents a node (source or target) in the Sankey diagram.
 *
 * @private
 */
export interface SankeyNodeInfo extends SankeyNodeModelProps {
    /**
     * Unique node identifier.
     */
    id: string;

    /**
     * Internal breadth-axis offset resolved through nodeRender.
     *
     * @private
     */
    offset?: number;

    /**
     * Display label for the node.
     */
    label: string;

    /**
     * Zero-based index of the node in the nodes array.
     */
    index: number;

    /**
     * Sum of values from all incoming links.
     */
    incomingValue: number;

    /**
     * Sum of values from all outgoing links.
     */
    outgoingValue: number;

    /**
     * Index of the first data record corresponding to this node in the original dataSource.
     */
    firstDataIndex: number;

    /**
     * Column number (breadth-first level) in the diagram layout.
     */
    column: number;

    /**
     * Vertical order of the node within its column.
     */
    order: number;

    /**
     * Total value (max of incoming and outgoing; for balance check).
     */
    value: number;

    /**
     * Left edge x-coordinate in pixels.
     */
    x0: number;

    /**
     * Right edge x-coordinate in pixels.
     */
    x1: number;

    /**
     * Top edge y-coordinate in pixels.
     */
    y0: number;

    /**
     * Bottom edge y-coordinate in pixels.
     */
    y1: number;

    /**
     * Computed fill color.
     */
    fill: string;

    /**
     * Computed border color.
     */
    borderColor: string;

    /**
     * Array of links originating from this node.
     */
    sourceLinks: SankeyLinkInfo[];

    /**
     * Array of links targeting this node.
     */
    targetLinks: SankeyLinkInfo[];
}

/**
 * Represents a link (flow path) in the Sankey diagram.
 *
 * @private
 */
export interface SankeyLinkInfo extends SankeyLinkModelProps {
    /**
     * Unique link identifier (typically composed from the source and target node identifiers).
     */
    id: string;

    /**
     * Zero-based index of the link in the links array.
     */
    index: number;

    /**
     * Source node of this link.
     */
    source: SankeyNodeInfo;

    /**
     * Target node of this link.
     */
    target: SankeyNodeInfo;

    /**
     * Flow value for this link.
     */
    value: number;

    /**
     * Original data object from the dataSource that generated this link.
     */
    originalData: object;

    /**
     * Computed link width in pixels (proportional to value).
     */
    width: number;

    /**
     * Y-offset of the link start point at the source node.
     */
    sourceOffset: number;

    /**
     * Y-offset of the link end point at the target node.
     */
    targetOffset: number;

    /**
     * Top edge y-coordinate of the link path in pixels.
     */
    y0: number;

    /**
     * Bottom edge y-coordinate of the link path in pixels.
     */
    y1: number;

    /**
     * SVG path data for rendering the link curve.
     */
    path: string;

    /**
     * Computed fill color.
     */
    fill: string;

    /**
     * Computed border color.
     */
    borderColor: string;

    /**
     * Optional unique gradient ID used for rendering.
     */
    gradientId?: string;
}

/**
 * Complete computed layout of nodes and links.
 * Available via ISankey.getLayout() after initial render.
 *
 * @private
 */
export interface SankeyLayoutModel {
    /**
     * Array of all nodes in the diagram.
     */
    nodes: SankeyNodeInfo[];

    /**
     * Array of all links in the diagram.
     */
    links: SankeyLinkInfo[];

    /**
     * Nodes organized by column (breadth-first level).
     */
    columns: SankeyNodeInfo[][];

    /**
     * Pixel scale factor for layout coordinates.
     */
    scale: number;

    /**
     * Bounding box of the plot area (content, excluding title/legend/margins).
     */
    bounds: SankeyRect;

    /**
     * The orientation of the diagram.
     */
    orientation: SankeyOrientation;

    /**
     * Whether right-to-left layout is active.
     */
    rtl: boolean;
}

/**
 * Represents the currently active (focused/selected) node or link.
 *
 * @private
 */
export interface SankeyActiveItem {
    /**
     * Type of active item ('Node' or 'Link').
     */
    type: SankeyItemType;

    /**
     * The active node (if type is 'Node').
     */
    node?: SankeyNodeInfo;

    /**
     * The active link (if type is 'Link').
     */
    link?: SankeyLinkInfo;
}
