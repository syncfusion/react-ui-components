import { JSX, ReactNode, RefObject, useContext, useEffect, useId } from 'react';
import { FindDetailTemplateContext, FindDetailTemplateContextValue } from '../contexts/FindContexts';
import { FindAPI, FindDetailTemplate, FindDetailTextProps } from '../types/find.interfaces';
import { GridRef } from '../types/grid.interfaces';
import { PageSettings } from '../types/page.interfaces';
import { wrapFindMatches } from './Column';

const FIND_DETAIL_TEXT_FIELD: string = 'reported';

/**
 * Reports and renders text emitted by an opaque component in an expanded detail-row template.
 * The text joins the parent Grid's Find results when `searchDetail` is enabled. Direct template
 * text and loaded nested Grid values remain searchable automatically.
 *
 * @param {FindDetailTextProps} props - Text value rendered and reported by the component.
 * @returns {JSX.Element} Rendered text with the active Find match highlighted.
 * @example
 * ```tsx
 * const OpaqueSummary = ({ text }: { text: string }) => (
 *     <FindDetailText>{text}</FindDetailText>
 * );
 * ```
 */
export const FindDetailText: (props: FindDetailTextProps) => JSX.Element = ({
    children
}: FindDetailTextProps): JSX.Element => {
    const detailContext: FindDetailTemplateContextValue | null = useContext(FindDetailTemplateContext);
    const findModule: FindAPI | undefined = detailContext?.findModule;
    const instanceId: string = useId();
    const detailTextId: string = `${detailContext?.templateId ?? 'find-detail-text'}:${instanceId}`;
    const text: string = String(children);
    const searchDetail: boolean = Boolean(detailContext?.findState.searchDetail);
    const parentRecord: unknown = detailContext?.parentRecord;
    const rowIndex: number | undefined = detailContext?.rowIndex;
    const gridRef: RefObject<GridRef<unknown>> | undefined = detailContext?.gridRef;
    const pageSettings: Pick<PageSettings, 'enabled' | 'pageSize'> | undefined = detailContext?.pageSettings;
    const hasDetailContext: boolean = detailContext !== null;

    useEffect(() => {
        if (!findModule || !hasDetailContext || !searchDetail || rowIndex === undefined || !gridRef) {
            return undefined;
        }
        const detailTemplate: FindDetailTemplate = {
            id: detailTextId,
            parentRecord,
            rowIndex,
            gridRef,
            pageSettings,
            textNodes: [{ field: FIND_DETAIL_TEXT_FIELD, text }]
        };
        findModule.registerDetailTemplate(detailTemplate);
        return () => findModule.unregisterDetailTemplate(detailTextId);
    }, [detailTextId, findModule, gridRef, hasDetailContext, pageSettings, parentRecord, rowIndex, searchDetail, text]);

    const matchState: { isMatch: boolean; isActive: boolean; activeOccurrence: number } =
        detailContext && findModule && searchDetail && rowIndex !== undefined
            ? findModule.getMatchState(parentRecord, FIND_DETAIL_TEXT_FIELD, detailTextId, rowIndex)
            : { isMatch: false, isActive: false, activeOccurrence: -1 };
    const renderedText: ReactNode = matchState.isMatch && detailContext?.findState.query
        ? wrapFindMatches(
            text,
            detailContext.findState.query,
            detailContext.findState.caseSensitive,
            matchState.activeOccurrence
        )
        : children;

    return <>{renderedText}</>;
};
