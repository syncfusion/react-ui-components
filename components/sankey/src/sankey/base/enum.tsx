/**
 * Defines the built-in themes available for rendering the Sankey.
 * ```props
 * Material :- Renders the sankey using the Material theme.
 * MaterialDark :- Renders the sankey using the Material dark theme.
 * Tailwind :- Renders the sankey using the Tailwind theme.
 * TailwindDark :- Renders the sankey using the Tailwind dark theme.
 * Bootstrap :- Renders the sankey using the Bootstrap theme.
 * BootstrapDark :- Renders the sankey using the Bootstrap dark theme.
 * ```
 *
 * @default 'Material'
 *
 * @public
 */
export type SankeyTheme =
    'Material' |
    'MaterialDark' |
    'Tailwind' |
    'TailwindDark' |
    'Bootstrap' |
    'BootstrapDark';

/**
 * Defines the flow direction of the Sankey diagram.
 * ```props
 * Horizontal :- Flow direction from left to right (or right to left in RTL mode).
 * Vertical :- Flow direction from top to bottom.
 * ```
 *
 * @default 'Horizontal'
 *
 * @public
 */
export type SankeyOrientation = 'Horizontal' | 'Vertical';

/**
 * Defines how nodes are assigned to columns along the flow axis.
 * ```props
 * Left :- Assigns columns by each node's depth from the flow origin.
 * Right :- Assigns columns by each node's distance from the flow end.
 * Center :- Positions intermediate nodes based on their connections.
 * ```
 *
 * @default 'Right'
 *
 * @public
 */
export type SankeyNodeAlignment = 'Left' | 'Right' | 'Center';

/**
 * Defines how nodes are vertically aligned within their vertical space.
 * ```props
 * Top :- Nodes are aligned to the top.
 * Center :- Nodes are vertically centered.
 * Bottom :- Nodes are aligned to the bottom.
 * ```
 *
 * @default 'Center'
 *
 * @public
 */
export type SankeyVerticalAlignment = 'Top' | 'Center' | 'Bottom';

/**
 * Defines the sort order applied to nodes within each column.
 * ```props
 * Auto :- Nodes are positioned automatically to minimize link crossing.
 * Data :- Nodes appear in the order they occur in the dataSource.
 * Ascending :- Nodes are sorted by label in ascending order.
 * Descending :- Nodes are sorted by label in descending order.
 * ```
 *
 * @default 'Auto'
 *
 * @public
 */
export type SankeyNodeSort = 'Auto' | 'Data' | 'Ascending' | 'Descending';

/**
 * Defines how link colors are determined.
 * ```props
 * Source :- Links are colored by their source node color.
 * Target :- Links are colored by their target node color.
 * Blend :- Links use a blend of source and target node colors.
 * ```
 *
 * @default 'Blend'
 *
 * @public
 */
export type SankeyLinkColorType = 'Source' | 'Target' | 'Blend';

/**
 * Defines the horizontal placement of node labels.
 * ```props
 * Left :- Labels appear to the left of nodes.
 * Right :- Labels appear to the right of nodes.
 * Center :- Labels appear centered within or on the node.
 * ```
 *
 * @default 'Left'
 *
 * @public
 */
export type SankeyLabelPlacement = 'Left' | 'Right' | 'Center';

/**
 * Defines whether labels are positioned inside or outside node boundaries.
 * ```props
 * Inside :- Labels are positioned inside the node boundaries.
 * Outside :- Labels are positioned outside the node boundaries.
 * ```
 *
 * @default 'Outside'
 *
 * @public
 */
export type SankeyEdgeLabelPlacement = 'Inside' | 'Outside';

/**
 * Defines how title and subtitle text is aligned.
 * ```props
 * Left :- Text is aligned to the left.
 * Center :- Text is centered.
 * Right :- Text is aligned to the right.
 * ```
 *
 * @default 'Center'
 *
 * @public
 */
export type SankeyTitleAlignment = 'Left' | 'Center' | 'Right';

/**
 * Defines how text behaves when it exceeds available space.
 * ```props
 * Wrap :- Text wraps to multiple lines to fit within the container.
 * Trim :- Text is cut off with ellipsis (...) when it exceeds space.
 * None :- Text is displayed fully even if it overflows the container.
 * ```
 *
 * @default 'Wrap'
 *
 * @public
 */
export type SankeyTextOverflow = 'Wrap' | 'Trim' | 'None';

/**
 * Defines the position of title and subtitle relative to the diagram.
 * ```props
 * Top :- Positioned above the diagram.
 * Left :- Positioned to the left of the diagram.
 * Bottom :- Positioned below the diagram.
 * Right :- Positioned to the right of the diagram.
 * Custom :- Positioned using custom x/y coordinates.
 * ```
 *
 * @default 'Top'
 *
 * @public
 */
export type SankeyTitlePosition = 'Top' | 'Left' | 'Bottom' | 'Right' | 'Custom';

/**
 * Defines the position of the legend relative to the diagram.
 * ```props
 * Top :- Legend appears above the diagram.
 * Bottom :- Legend appears below the diagram.
 * Left :- Legend appears to the left of the diagram.
 * Right :- Legend appears to the right of the diagram.
 * ```
 *
 * @default 'Bottom'
 *
 * @public
 */
export type SankeyLegendPosition = 'Top' | 'Bottom' | 'Left' | 'Right';

/**
 * Defines the visual shape used for legend item markers.
 * ```props
 * Rectangle :- Legend markers are rectangular.
 * Circle :- Legend markers are circular.
 * Diamond :- Legend markers are diamond-shaped.
 * ```
 *
 * @default 'Rectangle'
 *
 * @public
 */
export type SankeyLegendShape = 'Rectangle' | 'Circle' | 'Diamond';

/**
 * Identifies whether an interactive element is a node or a link.
 * ```props
 * Node :- The element is a node (rectangular region showing accumulated flow).
 * Link :- The element is a link (curved path showing flow between nodes).
 * ```
 *
 * @private
 */
export type SankeyItemType = 'Node' | 'Link';

/**
 * Internal marker indicating which phase of layout computation is active.
 * ```props
 * measuring :- Measuring phase: determining sizes and positions.
 * rendering :- Rendering phase: drawing the diagram to the canvas.
 * ```
 *
 * @private
 */
export type SankeyRenderPhase = 'measuring' | 'rendering';

/**
 * Defines the supported Sankey export formats.
 * ```props
 * SVG :- Exports the Sankey diagram as an SVG file.
 * PNG :- Exports the Sankey diagram as a PNG file.
 * JPEG :- Exports the Sankey diagram as a JPEG file.
 * ```
 *
 * @public
 */
export type SankeyExportType =
    'SVG' |
    'PNG' |
    'JPEG';
