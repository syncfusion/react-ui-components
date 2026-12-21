import { initializeTelemetryFeature } from '@syncfusion/react-base';

/**
 * Specifies the Sankey telemetry component key.
 *
 * @private
 */
export const SANKEY_TELEMETRY_KEY:
string = 'Sankey';

/**
 * Defines the Sankey feature flags derived from the
 * mounted React child components.
 *
 * @private
 */
export interface SankeyTelemetryFeatures {
    title: boolean;
    subtitle: boolean;
    series: boolean;
    legend: boolean;
    tooltip: boolean;
}

/**
 * Reports the mounted Sankey features for telemetry.
 *
 * @param {SankeyTelemetryFeatures} features - The
 * mounted Sankey feature flags.
 * @returns {void}
 *
 * @private
 */
export function setSankeyTelemetryFeatures(
    features: SankeyTelemetryFeatures
): void {
    if (features.title) {
        initializeTelemetryFeature(
            'Title',
            SANKEY_TELEMETRY_KEY
        );
    }

    if (features.subtitle) {
        initializeTelemetryFeature(
            'SubTitle',
            SANKEY_TELEMETRY_KEY
        );
    }

    if (features.series) {
        initializeTelemetryFeature(
            'Series',
            SANKEY_TELEMETRY_KEY
        );
    }

    if (features.legend) {
        initializeTelemetryFeature(
            'Legend',
            SANKEY_TELEMETRY_KEY
        );
    }

    if (features.tooltip) {
        initializeTelemetryFeature(
            'Tooltip',
            SANKEY_TELEMETRY_KEY
        );
    }
}
