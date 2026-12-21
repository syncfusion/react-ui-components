import type * as React from 'react';
import type { SankeyLinkInfo, SankeyNodeInfo } from '../base/interfaces';
import { applyTokens } from './helper';

/**
 * Resolved template content from string or function templates.
 * Includes either a React node or HTML string, depending on template type.
 *
 * @private
 */
export type SankeyTemplateContent = { node?: React.ReactNode; html?: string } | null;

/**
 * Builds a token lookup table for node templates.
 * Tokens can be used in string templates via key placeholders.
 *
 * Available tokens:
 * - node.id - Node identifier
 * - node.label - Node display label
 * - node.value - Formatted total flow value
 * - node.incomingValue - Formatted incoming flow
 * - node.outgoingValue - Formatted outgoing flow
 *
 * @param {SankeyNodeInfo} node - The node to generate tokens for.
 * @param {Function} fmt - Number formatting function.
 * @returns {Object} Token table for string template substitution.
 * @private
 */
export function nodeTokens(
    node: SankeyNodeInfo,
    fmt: (v: number) => string
): Record<string, string> {
    return {
        'node.id': node.id,
        'node.label': node.label,
        'node.value': fmt(node.value),
        'node.incomingValue': fmt(node.incomingValue),
        'node.outgoingValue': fmt(node.outgoingValue)
    };
}

/**
 * Builds a token lookup table for link templates.
 * Tokens can be used in string templates via key placeholders.
 *
 * Available tokens:
 * - link.id - Link identifier (source→target#index)
 * - link.source.id - Source node identifier
 * - link.source.label - Source node label
 * - link.target.id - Target node identifier
 * - link.target.label - Target node label
 * - link.value - Formatted flow value
 *
 * @param {SankeyLinkInfo} link - The link to generate tokens for.
 * @param {Function} fmt - Number formatting function.
 * @returns {Object} Token table for string template substitution.
 * @private
 */
export function linkTokens(
    link: SankeyLinkInfo,
    fmt: (v: number) => string
): Record<string, string> {
    return {
        'link.id': link.id,
        'link.source.id': link.source.id,
        'link.source.label': link.source.label,
        'link.target.id': link.target.id,
        'link.target.label': link.target.label,
        'link.value': fmt(link.value)
    };
}

/**
 * Resolves a template (string or function) into rendered content.
 *
 * - **String template**: Token substitution (for example, node.label and node.value) with HTML escaping.
 * - **Function template**: Invoked with args; returns React node or null to fall back.
 * - **Undefined**: Returns null (no template).
 *
 * @param {string|Function|undefined} template - String or function template, or undefined for no template.
 * @param {Object} args - Arguments passed to function templates (node/link model).
 * @param {Object} tokens - Token lookup table for string substitution.
 * @returns {SankeyTemplateContent} Resolved template content (React node or HTML) or null.
 * @private
 */
export function resolveTemplate<A>(
    template: string | ((args: A) => React.ReactNode) | undefined,
    args: A,
    tokens: Record<string, string>
): SankeyTemplateContent {
    if (!template) {return null; }

    if (typeof template === 'function') {
        const output: React.ReactNode = template(args);
        return output === null || output === undefined || output === false ? null : { node: output };
    }

    return { html: applyTokens(template, tokens, true) };
}
