import {
    FormEvent as ReactFormEvent, JSX, MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef,
    useState
} from 'react';
import { RowGroupicon } from '@syncfusion/react-icons/src/icons/row-group';
import { Variant } from '@syncfusion/react-base/src/enums';
import { Autocomplete, ChangeEvent } from '@syncfusion/react-dropdowns';
import { Tooltip } from '@syncfusion/react-popups/src/tooltip/index';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import type { ColumnProps } from '../types/column.interfaces';
import { isNoValueOperator, mapGridColumnTypeToFieldType } from '../utils/inlineAdvancedFilterUtils';
import type { AdvancedFilterButton, InlineAdvancedFilterProps, InlineConnector, InlineStage, InlineToken } from '../types/inline-filter.interfaces';

/** CSS class constants for the inline filter surface. */
const CSS_INLINE_HOST: string = 'sf-inline-advanced-filter';
const CSS_INLINE_HOST_INNER: string = 'sf-inline-advanced-filter-inner';
const CSS_INLINE_INPUT_ROW: string = 'sf-inline-advanced-filter-input-row';
const CSS_INLINE_BUILDER_BUTTON: string = 'sf-inline-advanced-filter-builder';
const CSS_INLINE_ACTIONS: string = 'sf-inline-advanced-filter-actions';
const CSS_INLINE_AUTOCOMPLETE: string = 'sf-inline-advanced-filter-autocomplete';
const CSS_INLINE_OPERATOR_POPUP: string = 'sf-inline-advanced-filter-operator-popup';
const CSS_INLINE_VALIDATION_TOOLTIP: string = 'sf-inline-filter-validation-tooltip';
const CSS_INLINE_SUGGESTION_FOCUS: string = 'sf-item-focus';
const CSS_INLINE_BTN: string = 'sf-btn sf-inline-advanced-filter-btn';
const INLINE_FILTER_POPUP_SETTINGS: { width: string; height: string } = { width: '180px', height: '250px' };
type AutocompleteFilterEvent = Parameters<
NonNullable<React.ComponentProps<typeof Autocomplete>['onFilter']>
>[0];

/**
 * Title Case helper for button labels (Apply -> "Apply", "Apply" stays).
 *
 * @param {string} value - Raw label value (e.g. "Apply").
 * @returns {string} Title Case label.
 * @private
 */
const toTitleCase: (value: string) => string =
    (value: string): string => {
        if (!value) {
            return value;
        }
        return value.charAt(0).toUpperCase() + value.substring(1);
    };

/**
 * Localized label for an inline Advanced Filter button.
 *
 * @param {AdvancedFilterButton} button - The button identifier.
 * @param {Record<string, string> | undefined} localization - Grid localization.
 * @returns {string} Title Case label.
 * @private
 */
const localizeButton: (button: AdvancedFilterButton, localization: Record<string, string> | undefined) => string =
    (button: AdvancedFilterButton, localization: Record<string, string> | undefined): string => {
        const map: Record<AdvancedFilterButton, string> = {
            'Apply': localization?.inlineFilterApplyButtonLabel || 'Apply',
            'Reset': localization?.inlineFilterResetButtonLabel || 'Reset',
            'Clear': localization?.inlineFilterClearButtonLabel || 'Clear',
            'Cancel': localization?.inlineFilterCancelButtonLabel || 'Cancel'
        };
        //eslint-disable-next-line security/detect-object-injection
        return toTitleCase(map[button] || button);
    };

/**
 * Inline Advanced Filter surface component.
 *
 * @param {InlineAdvancedFilterProps} props - Component props.
 * @returns {JSX.Element} The rendered inline host.
 * @private
 */
export const InlineAdvancedFilter: React.FC<InlineAdvancedFilterProps> = ({
    enabled,
    settings,
    controller,
    builderEnabled,
    onOpenDialog,
    hostRef: externalHostRef
}: InlineAdvancedFilterProps): JSX.Element | null => {
    const localHostRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement | null>(null);
    const defaultParentRef: React.RefObject<HTMLElement> = useRef<HTMLElement | null>(null);
    const focusedSuggestionRef: React.RefObject<HTMLElement> = useRef<HTMLElement | null>(null);
    const caretStageRef: React.RefObject<InlineStage | null> = useRef<InlineStage | null>(null);
    const connectorSuggestionsDismissedRef: React.RefObject<boolean> = useRef<boolean>(false);
    const validationTooltipTargetRef: React.RefObject<HTMLElement> = useRef<HTMLElement | null>(null);
    const openSuggestionsOnStageChangeRef: React.RefObject<boolean> = useRef<boolean>(false);
    const focusStageOnChangeRef: React.RefObject<boolean> = useRef<boolean>(false);
    const operatorCaretRef: React.RefObject<boolean> = useRef<boolean>(false);
    const clearRevisionRef: React.RefObject<number> = useRef<number>(controller.clearRevision);
    const [isSuggestionsOpen, setIsSuggestionsOpen] = useState<boolean>(false);
    const [hasConnectorSpace, setHasConnectorSpace] = useState<boolean>(false);
    const [connectorEditText, setConnectorEditText] = useState<string>('');
    const [caretPosition, setCaretPosition] = useState<number | null>(null);
    const [showOperatorsOnStageEntry, setShowOperatorsOnStageEntry] = useState<boolean>(false);
    const [validationTooltipTargetRevision, setValidationTooltipTargetRevision] = useState<number>(0);
    const [isValidationInputHovered, setIsValidationInputHovered] = useState<boolean>(false);
    const { serviceLocator, columns } = useGridComputedProvider() as {
        serviceLocator?: { getService: <T>(name: string) => T };
        columns?: ColumnProps[];
    };
    const { uiColumns } = useGridMutableProvider();

    const localization: Record<string, string> | undefined = useMemo(() => {
        try {
            const service: { getConstant?: (key: string) => string } | undefined =
                serviceLocator?.getService('localization') as { getConstant?: (key: string) => string };
            if (!service || typeof service.getConstant !== 'function') {
                return undefined;
            }
            const get: (key: string) => string = service.getConstant.bind(service);
            const keys: string[] = [
                'inlineFilterApplyButtonLabel', 'inlineFilterResetButtonLabel',
                'inlineFilterClearButtonLabel', 'inlineFilterCancelButtonLabel',
                'inlineFilterBuilderButtonLabel', 'inlineFilterBuilderLabel', 'inlineFilterAriaLabel',
                'inlineFilterMissingOperatorTooltip'
            ];
            const result: Record<string, string> = {};
            for (const k of keys) {
                //eslint-disable-next-line security/detect-object-injection
                result[k] = get(k);
            }
            return result;
        } catch {
            return undefined;
        }
    }, [serviceLocator]);

    // Buttons (case-sensitive values per spec; rendered as Title Case labels).
    const buttons: AdvancedFilterButton[] = useMemo(() => {
        const raw: AdvancedFilterButton[] | undefined = settings.buttons;
        if (!raw || raw.length === 0) {
            return ['Apply', 'Reset'];
        }
        const allowed: AdvancedFilterButton[] = ['Apply', 'Reset', 'Clear', 'Cancel'];
        return raw.filter((b: AdvancedFilterButton): boolean => allowed.indexOf(b) !== -1);
    }, [settings.buttons]);

    // Stage-derived Autocomplete props.
    const stage: InlineStage = controller.stage;
    const lastToken: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
    const hasMissingOperator: boolean = stage === 'operator'
        && !!lastToken
        && !('connector' in lastToken)
        && !!lastToken.field
        && !lastToken.operator;
    const validationTooltipMessage: string | undefined = hasMissingOperator
        ? localization?.inlineFilterMissingOperatorTooltip
            || 'Expression has an error. Option is missing at end of expression.'
        : controller.validationMessages[0]?.message;
    const isExpressionInvalid: boolean = hasMissingOperator || controller.validationMessages.length > 0;
    const OnValidationInputMouseEnter: (event: ReactMouseEvent<HTMLInputElement>) => void = useCallback(
        (event: ReactMouseEvent<HTMLInputElement>): void => {
            const autocompleteHost: Element | null =
                event.currentTarget.closest(`.${CSS_INLINE_AUTOCOMPLETE}`);
            validationTooltipTargetRef.current = autocompleteHost instanceof HTMLElement
                ? autocompleteHost
                : event.currentTarget;
            setValidationTooltipTargetRevision((revision: number): number => revision + 1);
            setIsValidationInputHovered(true);
        },
        []
    );
    const OnValidationInputMouseLeave: (event: ReactMouseEvent<HTMLInputElement>) => void = useCallback(
        (): void => {
            setIsValidationInputHovered(false);
        },
        []
    );
    const selectedFieldLabel: string = useMemo((): string => {
        const last: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
        if (last && !('connector' in last)) {
            return controller.fieldSuggestions.find((f: { field: string; label: string }) => f.field ===
            last.field)?.label ?? last.field;
        }
        return '';
    }, [controller.tokens, controller.fieldSuggestions]);
    const selectedOperatorLabel: string = useMemo((): string => {
        const last: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
        if (last && !('connector' in last) && last.operator) {
            return controller.operatorSuggestions.find((operator: { value: string; text: string }) => operator.value ===
            last.operator)?.text
                ?? last.operator;
        }
        return '';
    }, [controller.tokens, controller.operatorSuggestions]);

    const operatorEditText: string = controller.operatorEditText ?? '';
    const operatorEditTextWithSeparator: string = operatorEditText && !/^\s/.test(operatorEditText)
        ? ` ${operatorEditText}`
        : operatorEditText;
    /**
     * Autocomplete text input — derives the current editor text from the
     * tokens so the user can see the staged expression, and forwards raw
     * value updates to the controller when in the value stage.
     */
    const stageText: string = useMemo((): string => {
        if (stage === 'value') {
            const last: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
            if (last && !('connector' in last)) {
                const v: unknown = last.value;
                if (typeof v === 'string') {
                    return v;
                }
                if (v instanceof Date) {
                    return v.toISOString();
                }
                if (Array.isArray(v)) {
                    return v.map((x: unknown) => String(x)).join(', ');
                }
                if (v !== undefined && v !== null) {
                    return String(v);
                }
            }
            return '';
        }
        if (stage === 'field') {
            if (controller.fieldEditText !== null) {
                return `${controller.fieldInputPrefix}${controller.fieldEditText}`;
            }
            const last: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
            if (last && 'connector' in last) {
                return controller.expressionText ? `${controller.expressionText} ` : '';
            }
            return '';
        }
        if (stage === 'operator') {
            if (controller.operatorEditText !== null) {
                return `${controller.operatorInputPrefix}${operatorEditTextWithSeparator}`;
            }
            return controller.expressionText || selectedFieldLabel;
        }
        if (stage === 'connector') {
            return controller.expressionText
                ? `${controller.expressionText}${hasConnectorSpace ? ' ' : ''}${connectorEditText}`
                : '';
        }
        return '';
    }, [stage, controller.tokens, controller.expressionText, controller.fieldEditText, controller.fieldInputPrefix,
        controller.operatorEditText, controller.operatorInputPrefix, operatorEditTextWithSeparator,
        selectedFieldLabel, hasConnectorSpace, connectorEditText]);

    const valueText: string = useMemo(() => {
        if (stage !== 'value') {
            return '';
        }
        return `${controller.valueInputPrefix}${stageText ? ` ${stageText}` : ' '}`;
    }, [stage, stageText, controller.valueInputPrefix]);
    const valueSuggestionText: string = valueText.endsWith(' ') ? valueText : `${valueText} `;
    const stageFilterText: string = stage === 'field'
        ? `${controller.fieldInputPrefix}${controller.fieldEditText ?? ''}`
        : stage === 'operator'
            ? `${controller.operatorInputPrefix}${operatorEditTextWithSeparator}`
            : '';
    const previousStageFilterRef: React.MutableRefObject<{ stage: typeof stage; text: string }> = useRef({
        stage,
        text: stageFilterText
    });
    const previousStageFilterText: string = previousStageFilterRef.current.stage === stage
        ? previousStageFilterRef.current.text
        : '';
    const suggestionSearchText: string = previousStageFilterText && previousStageFilterText !== stageFilterText
        ? `${stageFilterText} ${previousStageFilterText}`
        : stageFilterText;
    const stageInputText: string = stage === 'field'
        ? `${controller.fieldInputPrefix}${controller.fieldEditText ?? ''}`
        : stage === 'operator'
            ? controller.operatorEditText !== null
                ? `${controller.operatorInputPrefix}${operatorEditTextWithSeparator}`
                : controller.expressionText || selectedFieldLabel
            : stage === 'connector'
                ? `${controller.expressionText}${hasConnectorSpace ? ' ' : ''}${connectorEditText}`
                : stage === 'value'
                    ? controller.valueInputPrefix
                    : '';
    const stageCaretPosition: number = Math.max(
        0,
        Math.min(
            caretStageRef.current === stage ? caretPosition ?? stageInputText.length : stageInputText.length,
            stageInputText.length
        )
    );
    const openingBracket: number = stageInputText.lastIndexOf('[', stageCaretPosition);
    const closingBracket: number = openingBracket < 0
        ? -1
        : stageInputText.indexOf(']', openingBracket + 1);
    const fieldAtCaret: string = closingBracket < 0
        ? ''
        : stageInputText.slice(openingBracket + 1, closingBracket).toLowerCase();
    const currentField: string = lastToken && !('connector' in lastToken)
        ? lastToken.field.toLowerCase()
        : '';
    const isConnectorConditionStage: boolean = stage === 'connector'
        && !!lastToken
        && !('connector' in lastToken);
    const isValueConnectorStage: boolean = isConnectorConditionStage && !!lastToken
        && !('connector' in lastToken)
        && !isNoValueOperator(lastToken.operator);
    const isNoValueConnectorStage: boolean = isConnectorConditionStage && !!lastToken
        && !('connector' in lastToken)
        && isNoValueOperator(lastToken.operator);
    const noValueOperatorFamily: string = isNoValueConnectorStage
        ? selectedOperatorLabel.toLowerCase().replace(/\bnot\b/g, '').replace(/\s+/g, ' ').trim()
        : '';
    const connectorOperatorStart: number = isConnectorConditionStage && selectedOperatorLabel && closingBracket >= 0
        ? controller.expressionText.indexOf(selectedOperatorLabel, closingBracket + 1)
        : -1;
    const connectorOperatorEnd: number = connectorOperatorStart < 0
        ? -1
        : connectorOperatorStart + selectedOperatorLabel.length;
    const connectorValueStart: number = connectorOperatorEnd < 0
        ? -1
        : connectorOperatorEnd + (isValueConnectorStage ? 1 : 0);
    const isCaretInValueOperand: boolean = (stage === 'value'
        && caretStageRef.current === stage
        && caretPosition !== null
        && caretPosition > controller.valueInputPrefix.length)
        || (isValueConnectorStage
            && caretStageRef.current === stage
            && caretPosition !== null
            && connectorValueStart >= 0
            && caretPosition > connectorValueStart
            && stageCaretPosition <= controller.expressionText.length);
    const isCaretInField: boolean = (stage === 'field' || stage === 'operator' || stage === 'value'
        || isConnectorConditionStage)
        && openingBracket >= 0
        && !isCaretInValueOperand
        && stageCaretPosition >= openingBracket
        && (closingBracket < 0 || stageCaretPosition <= closingBracket)
        && (stage === 'field' || fieldAtCaret === selectedFieldLabel.toLowerCase() || fieldAtCaret === currentField);
    const isCaretInOperator: boolean = (stage === 'value' || isConnectorConditionStage)
        && !isCaretInValueOperand
        && closingBracket >= 0
        && stageCaretPosition > closingBracket
        && stageCaretPosition <= (stage === 'value' ? controller.valueInputPrefix.length : connectorValueStart);

    useEffect(() => {
        previousStageFilterRef.current = { stage, text: stageFilterText };
    }, [stage, stageFilterText]);

    const stageSuggestions: { text: string; displayText: string; value: string; type?: string }[] = useMemo(() => {
        if (isCaretInField) {
            const fieldQuery: string = stageInputText.slice(openingBracket + 1, stageCaretPosition).toLowerCase();
            const hasFieldSuffix: boolean = closingBracket >= stageCaretPosition
                && stageInputText.slice(stageCaretPosition, closingBracket).length > 0;
            return controller.fieldSuggestions
                .filter((field: { label: string; field: string; type: string }) => !fieldQuery
                    || (hasFieldSuffix
                        ? field.field.toLowerCase().startsWith(fieldQuery)
                            || field.label.toLowerCase().startsWith(fieldQuery)
                        : field.field.toLowerCase() === fieldQuery
                            || field.label.toLowerCase() === fieldQuery))
                .map((field: { label: string; field: string; type: string }) => ({
                    text: stage === 'value'
                        ? `${valueSuggestionText}${field.field}`
                        : `${stageInputText} ${field.field}`,
                    displayText: field.label,
                    value: field.field,
                    type: field.type
                }));
        }
        if (isCaretInOperator) {
            const operatorQuery: string = stageInputText.slice(closingBracket + 1, stageCaretPosition).trim().toLowerCase();
            return controller.operatorSuggestions
                .filter((operator: { text: string; value: string }) => isNoValueConnectorStage
                    ? isNoValueOperator(operator.value)
                        && operator.text.toLowerCase().replace(/\bnot\b/g, '').replace(/\s+/g, ' ').trim()
                            === noValueOperatorFamily
                    : stage === 'connector' || showOperatorsOnStageEntry || !operatorQuery
                        || operator.text.toLowerCase().includes(operatorQuery))
                .map((operator: { text: string; value: string }) => ({
                    text: stage === 'value'
                        ? `${valueSuggestionText}${operator.value}`
                        : `${controller.expressionText} ${operator.value}`,
                    displayText: operator.text,
                    value: operator.value
                }));
        }
        if (stage === 'operator' && showOperatorsOnStageEntry && controller.operatorEditText === null) {
            return controller.operatorSuggestions
                .map((operator: { text: string; value: string }) => ({
                    text: `${stageInputText} ${operator.value}`,
                    displayText: operator.text,
                    value: operator.value
                }));
        }
        if (stage === 'field') {
            const fieldQuery: string = (controller.fieldEditText ?? '').trim();
            return controller.fieldSuggestions
                .filter((field: { label: string; field: string; type: string }) => !fieldQuery ||
                field.label.toLowerCase().includes(fieldQuery.toLowerCase()))
                .map((f: { label: string; field: string; type: string }) => ({
                    text: `${suggestionSearchText} ${f.field}`,
                    displayText: f.label,
                    value: f.field,
                    type: f.type
                }));
        }
        if (stage === 'operator') {
            const precedingFieldEnd: number = stageInputText.lastIndexOf(']', Math.max(0, stageCaretPosition - 1));
            const operatorSegment: string = precedingFieldEnd < 0
                ? ''
                : stageInputText.slice(precedingFieldEnd + 1);
            if (precedingFieldEnd >= 0 && operatorSegment.trim() && stageCaretPosition > precedingFieldEnd) {
                return controller.operatorSuggestions
                    .map((operator: { text: string; value: string }) => ({
                        text: `${stageInputText} ${operator.value}`,
                        displayText: operator.text,
                        value: operator.value
                    }));
            }
            if (
                closingBracket >= 0
                && stageCaretPosition === closingBracket + 1
                && !stageInputText.slice(stageCaretPosition).trim()
            ) {
                return [];
            }
            const operatorQuery: string = (controller.operatorEditText ?? '').trim();
            return controller.operatorSuggestions
                .filter((operator: { text: string; value: string }) => !operatorQuery ||
                operator.text.toLowerCase().includes(operatorQuery.toLowerCase())
                || operator.value.toLowerCase().includes(operatorQuery.toLowerCase()))
                .map((o: { text: string; value: string }) => ({
                    text: `${suggestionSearchText} ${o.value}`,
                    displayText: o.text,
                    value: o.value
                }));
        }
        if (stage === 'connector') {
            if (isCaretInValueOperand) {
                return [];
            }
            const connectorStart: number = stageInputText.length - connectorEditText.length;
            const connectorQuery: string = stageCaretPosition <= connectorStart
                ? ''
                : stageInputText.slice(connectorStart, stageCaretPosition).trim().toLowerCase();
            return controller.connectorSuggestions
                .filter((connector: InlineConnector) => !connectorQuery
                    || connector.toLowerCase().includes(connectorQuery))
                .map((c: InlineConnector) => ({
                    text: controller.expressionText ? `${controller.expressionText} ${c}` : c,
                    displayText: c,
                    value: c
                }));
        }
        return [];
    }, [
        stage,
        suggestionSearchText,
        controller.expressionText,
        controller.fieldInputPrefix,
        controller.operatorInputPrefix,
        controller.operatorEditText,
        controller.fieldEditText,
        controller.fieldSuggestions,
        controller.operatorSuggestions,
        controller.connectorSuggestions,
        connectorEditText,
        stageInputText,
        stageCaretPosition,
        valueSuggestionText,
        showOperatorsOnStageEntry,
        isNoValueConnectorStage,
        noValueOperatorFamily,
        isCaretInField,
        isCaretInOperator,
        isCaretInValueOperand,
        isValueConnectorStage,
        openingBracket,
        closingBracket
    ]);
    const isValueContextAutocompleteActive: boolean = stage === 'value'
        && caretStageRef.current === stage
        && (isCaretInField || isCaretInOperator);

    useEffect(() => {
        if (stage !== 'connector' || !isConnectorConditionStage || caretStageRef.current !== stage) {
            return;
        }
        const shouldOpenSuggestions: boolean = !connectorSuggestionsDismissedRef.current
            && (isCaretInField || isCaretInOperator || stageCaretPosition > controller.expressionText.length);
        if (isSuggestionsOpen !== shouldOpenSuggestions) {
            setIsSuggestionsOpen(shouldOpenSuggestions);
        }
    }, [
        stage,
        isConnectorConditionStage,
        stageCaretPosition,
        controller.expressionText,
        isCaretInField,
        isCaretInOperator,
        isSuggestionsOpen
    ]);

    useEffect(() => {
        if (!operatorCaretRef.current || stage !== 'value') {
            return;
        }
        const valueInput: HTMLInputElement | null =
            localHostRef.current?.querySelector<HTMLInputElement>('#sf-inline-advanced-filter-stage-value') ?? null;
        if (!valueInput) {
            return;
        }
        const position: number = controller.valueInputPrefix.length;
        caretStageRef.current = stage;
        if (caretPosition !== position || !isSuggestionsOpen) {
            setCaretPosition(position);
            setIsSuggestionsOpen(true);
            return;
        }
        valueInput.focus({ preventScroll: true });
        valueInput.setSelectionRange(position, position);
        operatorCaretRef.current = false;
    }, [stage, controller.tokens, controller.valueInputPrefix, caretPosition, isSuggestionsOpen]);

    const previousStageRef: React.MutableRefObject<typeof stage> = useRef(stage);
    useEffect(() => {
        if (previousStageRef.current !== stage) {
            previousStageRef.current = stage;
            setIsValidationInputHovered(false);
            if (stage !== 'connector') {
                setHasConnectorSpace(false);
                setConnectorEditText('');
            }
            setCaretPosition(null);
            caretStageRef.current = null;
            const shouldShowOperators: boolean = stage === 'operator'
                && openSuggestionsOnStageChangeRef.current;
            setShowOperatorsOnStageEntry(shouldShowOperators);
            const shouldOpenSuggestions: boolean = openSuggestionsOnStageChangeRef.current
                && (stageSuggestions.length > 0 || shouldShowOperators);
            const shouldFocusStage: boolean = openSuggestionsOnStageChangeRef.current
                || focusStageOnChangeRef.current;
            openSuggestionsOnStageChangeRef.current = false;
            focusStageOnChangeRef.current = false;
            connectorSuggestionsDismissedRef.current = false;
            setIsSuggestionsOpen(shouldOpenSuggestions);
            if (stage === 'value') {
                const valueInput: HTMLInputElement | null =
                    localHostRef.current?.querySelector<HTMLInputElement>(
                        '#sf-inline-advanced-filter-stage-value'
                    ) ?? null;
                valueInput?.focus({ preventScroll: true });
                valueInput?.setSelectionRange(valueInput.value.length, valueInput.value.length);
            } else if (shouldFocusStage) {
                localHostRef.current?.querySelector<HTMLInputElement>(
                    `#sf-inline-advanced-filter-stage-${stage}`
                )?.focus({ preventScroll: true });
            }
        }
    }, [stage, stageSuggestions.length, controller.operatorEditText]);

    const OnStageCaretChange: (event: React.SyntheticEvent<HTMLInputElement>) => void = useCallback(
        (event: React.SyntheticEvent<HTMLInputElement>): void => {
            const selectionStart: number | null = event.currentTarget.selectionStart;
            const position: number = selectionStart ?? event.currentTarget.value.length;
            caretStageRef.current = stage;
            if (stage === 'connector') {
                connectorSuggestionsDismissedRef.current = false;
            }
            setCaretPosition(position);
            const eventKey: string = event.type === 'keyup'
                ? (event.nativeEvent as KeyboardEvent).key
                : '';
            const isSuggestionNavigationKey: boolean = eventKey === 'ArrowDown' || eventKey === 'ArrowUp';
            const isSuggestionSelectionKeyUp: boolean = event.type === 'keyup'
                && (eventKey === 'Enter' || eventKey === 'Tab');
            const isOperatorEntrySelection: boolean = (event.type === 'select' || event.type === 'click')
                && showOperatorsOnStageEntry
                && controller.operatorEditText === null;
            if (
                stage === 'operator'
                && !isSuggestionNavigationKey
                && !isSuggestionSelectionKeyUp
                && !isOperatorEntrySelection
            ) {
                setShowOperatorsOnStageEntry(false);
            }
            if (stage === 'value') {
                const opening: number = event.currentTarget.value.lastIndexOf('[', position);
                const caretInExpressionPrefix: boolean = opening >= 0
                    && position >= opening
                    && position <= controller.valueInputPrefix.length;
                setIsSuggestionsOpen(caretInExpressionPrefix);
            }
        },
        [stage, controller.valueInputPrefix, showOperatorsOnStageEntry, controller.operatorEditText]
    );

    useEffect(() => {
        if (clearRevisionRef.current === controller.clearRevision) {
            return;
        }
        clearRevisionRef.current = controller.clearRevision;
        if (enabled) {
            setIsSuggestionsOpen(true);
        }
    }, [controller.clearRevision, enabled]);

    useEffect(() => {
        if (stage !== 'operator' || !isSuggestionsOpen) {
            return;
        }
        const operatorList: HTMLElement | null = document.getElementById(
            'sf-inline-advanced-filter-stage-operator_popup'
        )?.querySelector<HTMLElement>('.sf-list-parent') ?? null;
        if (operatorList) {
            operatorList.scrollTop = 0;
        }
    }, [stage, isSuggestionsOpen]);

    useEffect(() => {
        if ((stage === 'value' && !isValueContextAutocompleteActive) || !isSuggestionsOpen) {
            return undefined;
        }
        focusedSuggestionRef.current = null;
        const popupId: string = `sf-inline-advanced-filter-stage-${stage}_popup`;
        let popupObserver: MutationObserver | null = null;
        let mountObserver: MutationObserver | null = null;
        let popupElement: HTMLElement | null = null;
        let popupMouseOverHandler: ((event: MouseEvent) => void) | null = null;
        const focusSuggestion: (popup: HTMLElement, preferredOption: HTMLElement | null) => void =
            (popup: HTMLElement, preferredOption: HTMLElement | null): void => {
                const focusedOption: HTMLElement | null = popup.querySelector<HTMLElement>(
                    `.${CSS_INLINE_SUGGESTION_FOCUS}`
                );
                const firstOption: HTMLElement | null = popup.querySelector<HTMLElement>(
                    '[role="option"]:not([aria-disabled="true"])'
                );
                const optionToFocus: HTMLElement | null =
                    preferredOption && popup.contains(preferredOption)
                        && preferredOption.getAttribute('aria-disabled') !== 'true'
                        ? preferredOption
                        : firstOption;
                if (focusedOption && focusedOption !== optionToFocus) {
                    focusedOption.classList.remove(CSS_INLINE_SUGGESTION_FOCUS);
                }
                optionToFocus?.classList.add(CSS_INLINE_SUGGESTION_FOCUS);
                focusedSuggestionRef.current = optionToFocus;
            };
        const focusFirstSuggestion: (popup: HTMLElement) => void =
            (popup: HTMLElement): void => {
                const focusedOption: HTMLElement | null = focusedSuggestionRef.current;
                focusSuggestion(popup, focusedOption && popup.contains(focusedOption) ? focusedOption : null);
            };
        const observePopup: (popup: HTMLElement) => void = (popup: HTMLElement): void => {
            popupElement = popup;
            popup.style.minHeight = INLINE_FILTER_POPUP_SETTINGS.height;
            const onMouseOver: (event: MouseEvent) => void = (event: MouseEvent): void => {
                if (!(event.target instanceof Element)) {
                    return;
                }
                const hovered: HTMLElement | null = event.target.closest<HTMLElement>('[role="option"]');
                if (!hovered || !popup.contains(hovered) || hovered.getAttribute('aria-disabled') === 'true') {
                    return;
                }
                focusSuggestion(popup, hovered);
            };
            popupMouseOverHandler = onMouseOver;
            popup.addEventListener('mouseover', onMouseOver);
            focusFirstSuggestion(popup);
            popupObserver = new MutationObserver(() => focusFirstSuggestion(popup));
            popupObserver.observe(popup, { childList: true, subtree: true });
        };
        const popup: HTMLElement | null = document.getElementById(popupId);
        if (popup) {
            observePopup(popup);
        } else {
            mountObserver = new MutationObserver(() => {
                const mountedPopup: HTMLElement | null = document.getElementById(popupId);
                if (!mountedPopup) {
                    return;
                }
                mountObserver?.disconnect();
                mountObserver = null;
                observePopup(mountedPopup);
            });
            mountObserver.observe(document.body, { childList: true, subtree: true });
        }
        return (): void => {
            mountObserver?.disconnect();
            popupObserver?.disconnect();
            if (popupElement && popupMouseOverHandler) {
                popupElement.removeEventListener('mouseover', popupMouseOverHandler);
            }
        };
    }, [stage, isSuggestionsOpen, stageSuggestions, isValueContextAutocompleteActive]);

    /**
     * Autocomplete change handler — advances the stage by passing the selected
     * value through to the controller.
     */
    const selectStageSuggestion: (value: string) => void = useCallback((value: string): void => {
        if (!value) {
            return;
        }
        if (stage === 'field') {
            const typeDetectedColumns: ColumnProps[] = uiColumns?.current?.length ? uiColumns.current : columns ?? [];
            const columnType: string | undefined = typeDetectedColumns?.find((column: ColumnProps) => column.field === value)?.type;
            openSuggestionsOnStageChangeRef.current = true;
            controller.selectField(value, mapGridColumnTypeToFieldType(columnType));
            return;
        }
        if ((stage === 'operator' || stage === 'value' || stage === 'connector') && isCaretInField) {
            const last: InlineToken | undefined = controller.tokens[controller.tokens.length - 1];
            if (!last || 'connector' in last) {
                return;
            }
            const typeDetectedColumns: ColumnProps[] = uiColumns?.current?.length ? uiColumns.current : columns ?? [];
            const columnType: string | undefined = typeDetectedColumns.find(
                (column: ColumnProps) => column.field === value
            )?.type;
            controller.replaceCurrentField(value, mapGridColumnTypeToFieldType(columnType));
            if (stage === 'value') {
                operatorCaretRef.current = true;
                setShowOperatorsOnStageEntry(true);
            } else {
                setShowOperatorsOnStageEntry(true);
                setIsSuggestionsOpen(true);
            }
            return;
        }
        if ((stage === 'value' || stage === 'connector') && isCaretInOperator) {
            if (!controller.operatorSuggestions.some((operator: { value: string }) => operator.value === value)) {
                return;
            }
            if (isNoValueOperator(value)) {
                focusStageOnChangeRef.current = true;
            }
            controller.selectOperator(value);
            setShowOperatorsOnStageEntry(false);
            caretStageRef.current = null;
            setCaretPosition(null);
            setIsSuggestionsOpen(false);
            return;
        }
        if (stage === 'operator') {
            if (!controller.operatorSuggestions.some((operator: { value: string }) => operator.value === value)) {
                return;
            }
            if (isNoValueOperator(value)) {
                focusStageOnChangeRef.current = true;
            }
            controller.selectOperator(value);
            setShowOperatorsOnStageEntry(false);
            return;
        }
        if (stage === 'connector') {
            if (value !== 'And' && value !== 'Or') {
                return;
            }
            const connector: 'And' | 'Or' = value === 'Or' ? 'Or' : 'And';
            openSuggestionsOnStageChangeRef.current = true;
            controller.selectConnector(connector);
        }
    }, [
        stage,
        isCaretInField,
        isCaretInOperator,
        controller.tokens,
        controller.operatorSuggestions,
        controller.selectField,
        controller.replaceCurrentField,
        controller.selectOperator,
        controller.selectConnector,
        uiColumns,
        columns
    ]);

    const handleStageChange: (event: ChangeEvent) => void = useCallback((event: ChangeEvent): void => {
        const selectedItem: ChangeEvent['itemData'] = event?.itemData;
        if (!selectedItem || typeof selectedItem !== 'object' || !('value' in selectedItem)) {
            return;
        }
        selectStageSuggestion(String(selectedItem.value));
    }, [selectStageSuggestion]);
    const moveSuggestionFocus: (direction: 1 | -1) => void = useCallback((direction: 1 | -1): void => {
        const popup: HTMLElement | null = document.getElementById(
            `sf-inline-advanced-filter-stage-${stage}_popup`
        );
        if (!popup) {
            return;
        }
        const enabledOptions: HTMLElement[] = Array.from(
            popup.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])')
        );
        if (enabledOptions.length === 0) {
            return;
        }
        const currentOption: HTMLElement | null =
            focusedSuggestionRef.current && popup.contains(focusedSuggestionRef.current)
                ? focusedSuggestionRef.current
                : popup.querySelector<HTMLElement>(`[role="option"].${CSS_INLINE_SUGGESTION_FOCUS}`);
        const currentIndex: number = currentOption ? enabledOptions.indexOf(currentOption) : -1;
        const nextIndex: number = currentIndex < 0
            ? 0
            : Math.max(0, Math.min(enabledOptions.length - 1, currentIndex + direction));
        //eslint-disable-next-line security/detect-object-injection
        const nextOption: HTMLElement = enabledOptions[nextIndex];
        if (currentOption && currentOption !== nextOption) {
            currentOption.classList.remove(CSS_INLINE_SUGGESTION_FOCUS);
        }
        nextOption.classList.add(CSS_INLINE_SUGGESTION_FOCUS);
        focusedSuggestionRef.current = nextOption;
        if (typeof nextOption.scrollIntoView === 'function') {
            nextOption.scrollIntoView({ block: 'nearest' });
        }
    }, [stage]);
    const selectHighlightedSuggestion: () => void = useCallback((): void => {
        const popup: HTMLElement | null = document.getElementById(
            `sf-inline-advanced-filter-stage-${stage}_popup`
        );
        const focusedOption: HTMLElement | null =
            focusedSuggestionRef.current && popup?.contains(focusedSuggestionRef.current)
                ? focusedSuggestionRef.current
                : popup?.querySelector<HTMLElement>(`[role="option"].${CSS_INLINE_SUGGESTION_FOCUS}`) ?? null;
        const focusedValue: string | undefined = focusedOption?.dataset.value;
        const suggestion: { text: string; value: string } | undefined = stageSuggestions.find(
            (item: { value: string }) => item.value === focusedValue) ?? stageSuggestions[0];
        if (suggestion) {
            selectStageSuggestion(suggestion.value);
        }
    }, [stage, stageSuggestions, selectStageSuggestion]);

    const OnSuggestionMouseDownCapture: (event: ReactMouseEvent<HTMLDivElement>) => void = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>): void => {
            const target: EventTarget | null = event.target;
            if (target instanceof Element && target.closest('[id^="sf-inline-advanced-filter-stage-"][id$="_popup"]')) {
                event.preventDefault();
            }
        }, []);

    const OnSuggestionClick: (event: ReactMouseEvent<HTMLDivElement>) => void = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>): void => {
            const target: EventTarget | null = event.target;
            if (target instanceof Element && target.closest('[id^="sf-inline-advanced-filter-stage-"][id$="_popup"]')) {
                event.stopPropagation();
            }
        }, []);

    const renderSuggestion: (item: { text: string; displayText?: string }) => JSX.Element = useCallback(
        (item: { text: string; displayText?: string }): JSX.Element => (
            <span>{item.displayText ?? item.text}</span>
        ), []);

    const OnAutocompleteFocus: () => void = useCallback((): void => {
        if (stage !== 'connector' || hasConnectorSpace) {
            connectorSuggestionsDismissedRef.current = false;
            setIsSuggestionsOpen(true);
        }
    }, [stage, hasConnectorSpace]);

    const OnAutocompleteFilter: (event: AutocompleteFilterEvent) => void = useCallback((event: AutocompleteFilterEvent): void => {
        if (stage === 'operator') {
            event.preventDefaultAction = true;
            const prefix: string = controller.operatorInputPrefix.trimEnd();
            const query: string = event.text.startsWith(prefix)
                ? event.text.slice(prefix.length)
                : event.text;
            controller.updateOperatorEditText(query);
        } else if (stage === 'field') {
            event.preventDefaultAction = true;
            const inputPrefix: string = controller.fieldInputPrefix;
            const prefix: string = inputPrefix.trimEnd();
            const filterText: string = event.text.startsWith(prefix)
                ? event.text.slice(prefix.length)
                : event.text;
            const query: string = inputPrefix.endsWith(' ') && filterText.startsWith(' ')
                ? filterText.slice(1)
                : filterText;
            controller.updateFieldEditText(query);
        } else if (stage === 'connector') {
            event.preventDefaultAction = true;
            const prefix: string = controller.expressionText;
            const filterText: string = event.text.startsWith(prefix)
                ? event.text.slice(prefix.length)
                : '';
            const query: string = filterText.trimStart();
            setConnectorEditText(query);
        } else if (stage === 'value') {
            event.preventDefaultAction = true;
        }
    }, [
        stage,
        controller.operatorInputPrefix,
        controller.updateOperatorEditText,
        controller.fieldInputPrefix,
        controller.updateFieldEditText,
        controller.expressionText
    ]);

    const OnValueInput: (event: ReactFormEvent<HTMLInputElement>) => void = useCallback(
        (event: ReactFormEvent<HTMLInputElement>): void => {
            if (
                stage === 'connector'
                && isValueConnectorStage
                && !hasConnectorSpace
                && !connectorEditText
                && caretStageRef.current === stage
                && connectorValueStart >= 0
            ) {
                const selectionStart: number | null = event.currentTarget.selectionStart;
                if (selectionStart !== null && selectionStart > connectorValueStart) {
                    // Completed expressions stay in connector stage; sync operand edits to the token.
                    controller.applyTypedValue(event.currentTarget.value.slice(connectorValueStart));
                }
                return;
            }
            if (stage !== 'value' || isValueContextAutocompleteActive) {
                return;
            }
            const inputValue: string = event.currentTarget.value;
            const prefix: string = controller.valueInputPrefix;
            if (!inputValue.startsWith(prefix)) {
                return;
            }
            const value: string = inputValue.slice(prefix.length);
            controller.applyTypedValue(value.charAt(0) === ' ' ? value.slice(1) : value);
        },
        [stage, isValueConnectorStage, hasConnectorSpace, connectorEditText, connectorValueStart,
            isValueContextAutocompleteActive, controller.valueInputPrefix, controller.applyTypedValue]
    );

    const OnValueBeforeInput: (event: ReactFormEvent<HTMLInputElement>) => void = useCallback(
        (event: ReactFormEvent<HTMLInputElement>): void => {
            if (isValueContextAutocompleteActive) {
                event.preventDefault();
            }
        },
        [isValueContextAutocompleteActive]
    );

    const OnAutocompleteClose: (args?: { event?: unknown }) => void = useCallback((args?: { event?: unknown }): void => {
        if (!args?.event && (stage === 'field' || stage === 'connector')) {
            return;
        }
        const eventTarget: EventTarget | null =
            (args?.event as { target?: EventTarget } | undefined)?.target ?? null;
        const autocomplete: HTMLElement | null =
            localHostRef.current?.querySelector<HTMLElement>(`.${CSS_INLINE_AUTOCOMPLETE}`) ?? null;
        const connectorPopup: HTMLElement | null =
            document.getElementById('sf-inline-advanced-filter-stage-connector_popup');
        if (stage === 'connector'
            && eventTarget instanceof Node
            && !autocomplete?.contains(eventTarget)
            && !connectorPopup?.contains(eventTarget)) {
            connectorSuggestionsDismissedRef.current = true;
        }
        setIsSuggestionsOpen(false);
    }, [stage]);

    const OnBuilderKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void = useCallback(
        (event: React.KeyboardEvent<HTMLButtonElement>): void => {
            if (event.key === 'Tab' && event.shiftKey) {
                const inlineInput: HTMLInputElement | null =
                    localHostRef.current?.querySelector<HTMLInputElement>(
                        'input[id^="sf-inline-advanced-filter-stage-"]:not(:disabled)'
                    );
                if (inlineInput) {
                    event.preventDefault();
                    event.stopPropagation();
                    inlineInput.focus();
                }
                return;
            }
            if (event.key !== 'Tab' || event.shiftKey) {
                return;
            }
            const firstEnabledActionButton: HTMLButtonElement | null =
                localHostRef.current?.querySelector<HTMLButtonElement>(
                    `.${CSS_INLINE_ACTIONS} button:not(:disabled)`
                );
            if (firstEnabledActionButton) {
                event.preventDefault();
                event.stopPropagation();
                firstEnabledActionButton.focus();
            }
        },
        []
    );

    const OnActionKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void = useCallback(
        (event: React.KeyboardEvent<HTMLButtonElement>): void => {
            if (event.key !== 'Tab' || !event.shiftKey) {
                return;
            }
            const builderButton: HTMLButtonElement | null =
                localHostRef.current?.querySelector<HTMLButtonElement>(`#${CSS_INLINE_BUILDER_BUTTON}`);
            if (builderButton) {
                event.preventDefault();
                event.stopPropagation();
                builderButton.focus();
            }
        },
        []
    );

    const OnStageKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void = useCallback(
        (event: React.KeyboardEvent<HTMLInputElement>): void => {
            if (
                isValueContextAutocompleteActive
                && !event.altKey
                && !event.ctrlKey
                && !event.metaKey
                && (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete')
            ) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.stopPropagation();
                return;
            }
            if (stage === 'value' && event.key === 'Tab' && !event.shiftKey) {
                const builderButton: HTMLButtonElement | null =
                    localHostRef.current?.querySelector<HTMLButtonElement>(`#${CSS_INLINE_BUILDER_BUTTON}`);
                if (builderButton) {
                    event.preventDefault();
                    event.stopPropagation();
                    builderButton.focus();
                }
                return;
            }
            if (
                (stage !== 'value' || isValueContextAutocompleteActive)
                && isSuggestionsOpen
                && stageSuggestions.length > 0
                && (event.key === 'ArrowDown' || event.key === 'ArrowUp')
            ) {
                event.preventDefault();
                event.stopPropagation();
                moveSuggestionFocus(event.key === 'ArrowDown' ? 1 : -1);
                return;
            }
            if (
                (stage !== 'value' || isValueContextAutocompleteActive)
                && isSuggestionsOpen
                && stageSuggestions.length > 0
                && (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey))
            ) {
                event.preventDefault();
                event.stopPropagation();
                selectHighlightedSuggestion();
                return;
            }
            if (stage === 'connector' && event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                if (hasConnectorSpace) {
                    setConnectorEditText((text: string): string => `${text} `);
                } else {
                    setHasConnectorSpace(true);
                }
                setIsSuggestionsOpen(true);
                return;
            }
            if (event.key === 'Backspace') {
                event.stopPropagation();
            }
            if (
                stage === 'field'
                && event.key === 'Backspace'
                && (controller.fieldEditText !== null || controller.tokens.length === 0)
            ) {
                setIsSuggestionsOpen(true);
                if (controller.fieldEditText !== null) {
                    event.preventDefault();
                    const input: HTMLInputElement = event.currentTarget;
                    const prefixLength: number = controller.fieldInputPrefix.length;
                    const selectionStart: number = input.selectionStart ?? input.value.length;
                    const selectionEnd: number = input.selectionEnd ?? selectionStart;
                    const query: string = controller.fieldEditText;
                    const queryStart: number = Math.max(0, Math.min(query.length, selectionStart - prefixLength));
                    const queryEnd: number = Math.max(queryStart, Math.min(query.length, selectionEnd - prefixLength));
                    const deleteStart: number = selectionStart === selectionEnd && queryStart > 0
                        ? queryStart - 1
                        : queryStart;
                    controller.updateFieldEditText(
                        `${query.slice(0, deleteStart)}${query.slice(queryEnd)}`
                    );
                }
                return;
            }
            if (stage === 'field' && event.key === ' ') {
                setIsSuggestionsOpen(true);
                event.stopPropagation();
                return;
            }
            if (stage === 'operator' && event.key === ' ') {
                setIsSuggestionsOpen(true);
                event.stopPropagation();
                return;
            }
            if (stage === 'value' && event.key === ' ') {
                event.stopPropagation();
            }
            const input: HTMLInputElement = event.currentTarget;
            const isBackspaceAtEnd: boolean = event.key === 'Backspace'
                && input.selectionStart === input.selectionEnd
                && input.selectionEnd === input.value.length;
            if (stage === 'connector' && isBackspaceAtEnd && connectorEditText.length > 0) {
                event.preventDefault();
                event.stopPropagation();
                setConnectorEditText((text: string): string => text.slice(0, -1));
                setIsSuggestionsOpen(true);
                return;
            }
            const isBackspaceAtValueBoundary: boolean = event.key === 'Backspace'
                && input.selectionStart === input.selectionEnd
                && stage === 'value'
                && stageText === ''
                && input.selectionStart !== null
                && input.selectionStart >= controller.valueInputPrefix.length;
            if (
                isBackspaceAtValueBoundary
                || (isBackspaceAtEnd
                    && (stage === 'connector' || stage === 'operator'
                        || (stage === 'field' && (controller.tokens.length > 0 || controller.fieldEditText !== null))))
            ) {
                event.preventDefault();
                event.stopPropagation();
                openSuggestionsOnStageChangeRef.current = true;
                controller.backspace();
                return;
            }
            if (stage === 'value' && event.key === 'Enter') {
                event.preventDefault();
                controller.apply();
                return;
            }
            if (stage === 'value' && event.key === ' ' && controller.canApply) {
                event.preventDefault();
                openSuggestionsOnStageChangeRef.current = true;
                setHasConnectorSpace(true);
                controller.confirmValue();
            }
        }, [
            stage,
            isValueContextAutocompleteActive,
            stageText,
            setIsSuggestionsOpen,
            controller.tokens,
            controller.fieldEditText,
            controller.fieldInputPrefix,
            controller.updateFieldEditText,
            controller.backspace,
            controller.canApply,
            controller.apply,
            controller.confirmValue,
            connectorEditText,
            isSuggestionsOpen,
            stageSuggestions,
            moveSuggestionFocus,
            selectHighlightedSuggestion
        ]);

    /**
     * Assign the stable host element to both the local ref (for reparenting)
     * and the optional external ref (for layout measurement).
     */
    const setHostRef: (node: HTMLDivElement | null) => void = useCallback((node: HTMLDivElement | null): void => {
        localHostRef.current = node;
        if (externalHostRef) {
            (externalHostRef as { current: HTMLDivElement | null }).current = node;
        }
    }, [externalHostRef]);

    /**
     * Move the host to the configured external parent, or back to default
     * when the parent is invalid or detached.
     */
    useEffect((): void => {
        const host: HTMLDivElement | null = localHostRef.current;
        if (!host) {
            return;
        }
        const parent: HTMLElement | null | undefined = settings.inlineFilterParent;
        if (parent && parent.isConnected) {
            parent.appendChild(host);
        } else {
            const fallback: HTMLElement | null = defaultParentRef.current;
            if (fallback && fallback.isConnected && host.parentNode !== fallback) {
                fallback.appendChild(host);
            }
        }
    }, [settings.inlineFilterParent, enabled]);

    /**
     * Set the default parent ref via a ref-callback render prop. Renders a
     * marker element whose parent will be used as the default mount point.
     */
    const setDefaultParentRef: (node: HTMLDivElement | null) => void = useCallback((node: HTMLDivElement | null): void => {
        if (node) {
            defaultParentRef.current = node.parentElement;
            // If no external parent is configured, host lives where it is rendered.
            if (!settings.inlineFilterParent || !settings.inlineFilterParent.isConnected) {
                const host: HTMLDivElement | null = localHostRef.current;
                if (host && host.parentNode !== node) {
                    node.appendChild(host);
                }
            }
        }
    }, [settings.inlineFilterParent]);

    if (!enabled) {
        return null;
    }

    /**
     * Render an action button with localized Title Case label.
     *
     * @param {AdvancedFilterButton} button - The button identifier.
     * @returns {JSX.Element} The rendered button.
     */
    const renderActionButton: (button: AdvancedFilterButton) => JSX.Element =
        (button: AdvancedFilterButton): JSX.Element => {
            const label: string = localizeButton(button, localization);
            const id: string = `sf-inline-advanced-filter-btn-${button.toLowerCase()}`;
            let onClick: () => void = (): void => undefined;
            let disabled: boolean = false;
            switch (button) {
            case 'Apply':
                onClick = controller.apply;
                disabled = !controller.canApply;
                break;
            case 'Reset':
                onClick = (): void => {
                    openSuggestionsOnStageChangeRef.current = false;
                    setIsSuggestionsOpen(false);
                    controller.reset();
                };
                disabled = false;
                break;
            case 'Clear':
                onClick = (): void => {
                    openSuggestionsOnStageChangeRef.current = stage !== 'field';
                    controller.clear();
                    setIsSuggestionsOpen(true);
                };
                disabled = !controller.canClear;
                break;
            case 'Cancel':
                onClick = controller.cancel;
                disabled = false;
                break;
            }
            return (
                <button
                    key={button}
                    id={id}
                    type="button"
                    className={CSS_INLINE_BTN}
                    onClick={onClick}
                    onKeyDown={OnActionKeyDown}
                    disabled={disabled}
                    aria-label={label}
                >
                    {label}
                </button>
            );
        };

    return (
        <>
            <div
                ref={setDefaultParentRef}
                style={{ display: 'none' }}
                aria-hidden="true"
                data-role="inline-advanced-filter-default-parent"
            >
                <Tooltip
                    key={validationTooltipTargetRevision}
                    content={
                        <label className="sf-error" style={{ display: 'block' }}>
                            {validationTooltipMessage || ''}
                        </label>
                    }
                    target={validationTooltipTargetRef}
                    style={{ maxWidth: 'min(420px, calc(100vw - 24px))' }}
                    position="BottomCenter"
                    windowCollision={true}
                    opensOn="Custom"
                    open={isValidationInputHovered && !!validationTooltipMessage}
                    className={`sf-grid-error ${CSS_INLINE_VALIDATION_TOOLTIP}`}
                />
            </div>
            <div
                ref={setHostRef}
                className={CSS_INLINE_HOST}
                role="region"
                aria-label={localization?.inlineFilterAriaLabel || 'Advanced Filter Inline'}
                onMouseDownCapture={OnSuggestionMouseDownCapture}
                onClick={OnSuggestionClick}
            >
                <div className={CSS_INLINE_HOST_INNER}>
                    <div className={CSS_INLINE_INPUT_ROW}>
                        {builderEnabled && (
                            <button
                                id="sf-inline-advanced-filter-builder"
                                type="button"
                                className={`sf-btn ${CSS_INLINE_BUILDER_BUTTON}`}
                                onClick={onOpenDialog}
                                onKeyDown={OnBuilderKeyDown}
                                aria-label={localization?.inlineFilterBuilderButtonLabel || 'Open Advanced Filter builder'}
                                title={localization?.inlineFilterBuilderButtonLabel || 'Open Advanced Filter builder'}
                            >
                                <RowGroupicon />
                                <span className="sf-inline-advanced-filter-builder-label">
                                    {localization?.inlineFilterBuilderLabel || 'Builder'}
                                </span>
                            </button>
                        )}
                        <Autocomplete
                            key={stage}
                            id={`sf-inline-advanced-filter-stage-${stage}`}
                            dataSource={stageSuggestions}
                            fields={{ text: 'text', value: 'value' }}
                            placeholder=""
                            inputProps={{
                                placeholder: '',
                                className: stage === 'value' ? 'sf-inline-advanced-filter-input' : undefined,
                                onBeforeInput: OnValueBeforeInput,
                                onInput: OnValueInput,
                                onKeyDown: OnStageKeyDown,
                                onSelect: OnStageCaretChange,
                                onClick: OnStageCaretChange,
                                onKeyUp: OnStageCaretChange,
                                onMouseEnter: OnValidationInputMouseEnter,
                                onMouseLeave: OnValidationInputMouseLeave,
                                'aria-label': stage === 'value'
                                    ? `${selectedFieldLabel} ${selectedOperatorLabel}`
                                    : 'autocomplete',
                                'aria-invalid': isExpressionInvalid
                            }}
                            itemTemplate={renderSuggestion}
                            open={isSuggestionsOpen && stageSuggestions.length > 0
                                && (stage !== 'value' || isValueContextAutocompleteActive)}
                            filterType={stage === 'operator' || stage === 'field' ? 'Contains' : undefined}
                            onFilter={OnAutocompleteFilter}
                            onFocus={OnAutocompleteFocus}
                            onClick={OnAutocompleteFocus}
                            onClose={OnAutocompleteClose}
                            value={stage === 'value'
                                ? undefined
                                : stage === 'field' && controller.fieldEditText !== null
                                    ? stageText
                                    : valueText || stageText || null}
                            defaultValue={stage === 'value' ? valueText : undefined}
                            onChange={handleStageChange}
                            customValue={true}
                            minLength={0}
                            autofill={false}
                            variant={Variant.Outlined}
                            aria-invalid={isExpressionInvalid}
                            className={`${CSS_INLINE_AUTOCOMPLETE}${(stage === 'operator' || stage === 'connector')
                                ? ` ${CSS_INLINE_OPERATOR_POPUP}`
                                : ''}${isExpressionInvalid ? ' sf-error' : ''}`}
                            popupSettings={INLINE_FILTER_POPUP_SETTINGS}
                        />
                    </div>
                    <div className={CSS_INLINE_ACTIONS}>
                        {buttons.map(renderActionButton)}
                    </div>
                </div>
            </div>
        </>
    );
};

export default InlineAdvancedFilter;
