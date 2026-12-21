import type {
    SankeyAnimationProps,
    SankeyLabelProps,
    SankeyLegendProps,
    SankeyLinkProps,
    SankeyNodeSettingsProps,
    SankeyProps,
    SankeyTitleProps,
    SankeyTooltipProps,
    SankeyMarginProps,
    SankeyBorderProps,
    SankeyAccessibilityProps,
    SankeyFocusOutlineProps,
    SankeyLinkLabelProps
} from './interfaces';

/** @private */
export type ResolvedLabelOptions = Required<Omit<SankeyLabelProps, 'template'>> & Pick<SankeyLabelProps, 'template'>;
/** @private */
export type ResolvedLinkLabelOptions = Required<Omit<SankeyLinkLabelProps, 'template'>> & Pick<SankeyLinkLabelProps, 'template'>;

/** @private */
type RootDefaults = SankeyProps & {
    width: string | number;
    height: string | number;
    margin: Required<SankeyMarginProps>;
    border: Required<SankeyBorderProps>;
    accessibility: SankeyAccessibilityProps;
    focusOutline: Required<SankeyFocusOutlineProps>;
};

/** @private */
type SankeyDefaultValues = {
    root: RootDefaults;
    title: SankeyTitleProps;
    subtitle: SankeyTitleProps;
    node: Required<SankeyNodeSettingsProps>;
    link: Required<SankeyLinkProps>;
    label: ResolvedLabelOptions;
    linkLabel: ResolvedLinkLabelOptions;
    animation: Required<SankeyAnimationProps>;
    legend: SankeyLegendProps;
    tooltip: SankeyTooltipProps;
};

/** @private */
type SankeyInternalValues = {
    readonly fallbackWidth: 600;
    readonly fallbackHeight: 450;
    readonly minLinkWidth: 1;
    readonly minNodeHeight: 1;
    readonly labelGap: 6;
    readonly legendGap: 10;
    readonly legendShapeSize: 10;
    readonly legendShapeGap: 6;
    readonly titleGap: 6;
    readonly relaxIterations: 6;
    readonly edgeLabelMaxRatio: 0.25;
};

/**
 * Single authoritative source of defaults for every Sankey configuration surface.
 * Empty color strings mean "resolve from palette / theme".
 *
 * @private
 */
export const SankeyDefaults: SankeyDefaultValues = {
    root: {
        width: '100%',
        height: '450px',
        background: '',
        backgroundImage: '',
        border: { color: '', width: 0, opacity: 1, dashArray: '' },
        margin: { top: 10, right: 10, bottom: 10, left: 10 },
        theme: 'Material',
        orientation: 'Horizontal',
        enableRtl: false,
        locale: 'en-US',
        accessibility: { ariaLabel: '', description: '', focusable: true, role: '', tabIndex: 0 },
        focusOutline: { color: '', width: 1.5, offset: 0 }
    } as RootDefaults,

    title: {
        text: '',
        fontStyle: 'Normal',
        fontSize: '16px',
        fontWeight: '600',
        color: '',
        align: 'Center',
        fontFamily: '',
        opacity: 1,
        textOverflow: 'Wrap',
        position: 'Top',
        background: '',
        border: { color: '', width: 0, opacity: 1, dashArray: '' },
        accessibility: { ariaLabel: '', role: 'heading', focusable: true, tabIndex: 0 }
    } as SankeyTitleProps,

    subtitle: {
        text: '',
        fontStyle: 'Normal',
        fontSize: '13px',
        fontWeight: '400',
        color: '',
        align: 'Center',
        fontFamily: '',
        opacity: 1,
        textOverflow: 'Wrap',
        // position: inherits the title position when not set
        background: '',
        border: { color: '', width: 0, opacity: 1, dashArray: '' },
        accessibility: { ariaLabel: '', role: 'heading', focusable: true, tabIndex: 0 }
    } as SankeyTitleProps,

    node: {
        width: 20,
        padding: 10,
        alignment: 'Right',
        verticalAlignment: 'Center',
        sort: 'Auto',
        fill: '',
        border: { color: '', width: 1, opacity: 1, dashArray: '' },
        opacity: 1,
        highlightOpacity: 1,
        inactiveOpacity: 0.3
    } as Required<SankeyNodeSettingsProps>,

    link: {
        fill: '',
        colorType: 'Blend',
        border: { color: '', width: 0, opacity: 0.25, dashArray: '' },
        opacity: 0.35,
        highlightOpacity: 1,
        inactiveOpacity: 0.3,
        curvature: 0.55
    } as Required<SankeyLinkProps>,

    label: {
        visible: true,
        placement: 'Left',
        edgePlacement: 'Outside',
        color: '',
        fontFamily: '',
        fontSize: '12px',
        fontWeight: '400',
        fontStyle: 'Normal',
        opacity: 1,
        format: '',
        template: ''
    } as ResolvedLabelOptions,

    linkLabel: {
        visible: false,
        format: '${link.value}',
        template: '',
        color: '',
        fontFamily: '',
        fontSize: '11px',
        fontWeight: '400',
        fontStyle: 'Normal',
        opacity: 1
    } as ResolvedLinkLabelOptions,

    animation: { enable: true, duration: 1000, delay: 0 } as Required<SankeyAnimationProps>,

    legend: {
        visible: true,
        position: 'Bottom',
        align: 'Center',
        shape: 'Rectangle',
        itemPadding: 12,
        background: '',
        border: { color: '', width: 0, opacity: 1, dashArray: '' },
        textStyle: { color: '', fontFamily: '', fontSize: '12px', fontWeight: '400', fontStyle: 'Normal', opacity: 1 },
        template: ''
    } as SankeyLegendProps,

    tooltip: {
        enable: false,
        followPointer: true,
        enableAnimation: true,
        duration: 300,
        fill: '',
        opacity: 0.75,
        border: { color: '', width: 1, opacity: 1, dashArray: '' },
        textStyle: { color: '', fontFamily: '', fontSize: '12px', fontWeight: '400', fontStyle: 'Normal', opacity: 1 },
        nodeFormat: '${node.label}: ${node.value}',
        linkFormat: '${link.source.label} → ${link.target.label}: ${link.value}',
        valueFormat: '',
        nodeTemplate: '',
        linkTemplate: '',
        fadeOutDuration: 1000
    } as SankeyTooltipProps
};

/**
 * Spacing constants used internally by the Sankey layout and renderers.
 *
 * @private
 */
export const SankeyInternals: SankeyInternalValues = {
    /** Used when a relative width/height resolves to 0 because the parent has no size. */
    fallbackWidth: 600,
    fallbackHeight: 450,
    minLinkWidth: 1,
    minNodeHeight: 1,
    labelGap: 6,
    legendGap: 10,
    legendShapeSize: 10,
    legendShapeGap: 6,
    titleGap: 6,
    relaxIterations: 6,
    edgeLabelMaxRatio: 0.25
} as const;
