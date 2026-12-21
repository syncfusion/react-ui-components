import { useState, useEffect, useRef, memo, ReactElement, ReactNode, CSSProperties } from 'react';
import { ColumnTemplateProps } from '../types/column.interfaces';
import { ChangeHighlightService } from '../services/change-highlight.service';

const DEFAULT_FADE_DURATION: number = 3000;

type ChangeTemplateProps<T> = ColumnTemplateProps<T>;

interface ChangeDifference {
    value: number;
    isIncreasing: boolean;
}

interface ChangePresentation {
    difference: ChangeDifference | null;
    fadeDuration: number;
}

const getFiniteNumber: (value: unknown) => number | null = (value: unknown): number | null => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : null;
    }
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }
    const parsedValue: number = Number(value);
    return Number.isFinite(parsedValue) ? parsedValue : null;
};

const getTemplateDataValue: (data: unknown, field?: string) => unknown =
    (data: unknown, field?: string): unknown => {
        if (!field || typeof data !== 'object' || data === null) {
            return undefined;
        }
        //eslint-disable-next-line security/detect-object-injection
        return (data as Record<string, unknown>)[field];
    };

// ShowChangeTemplate - Built-in template component that highlights changed values.
export const ShowChangeTemplate: <T extends object>(props: ChangeTemplateProps<T>) => ReactElement = memo(
    function ShowChangeTemplate<T extends object>(props: ChangeTemplateProps<T>): ReactElement {
        const { data, column, changeHighlightContext } = props;
        const field: string | undefined = column?.field;
        const aggregateChange: {
            previousValue: unknown; currentValue: unknown; previousDisplayValue: unknown; currentDisplayValue: unknown;
        } = changeHighlightContext?.aggregateChange;
        const hasAggregateChange: boolean = aggregateChange !== undefined;
        const aggregatePreviousValue: unknown = aggregateChange?.previousValue;
        const aggregateCurrentValue: unknown = aggregateChange?.currentValue;
        const currentValue: ReactNode = hasAggregateChange
            ? aggregateChange.currentDisplayValue as ReactNode : field ? getTemplateDataValue(data, field) as ReactNode : null;
        const comparisonValue: unknown = hasAggregateChange ? aggregateCurrentValue : getTemplateDataValue(data, field);
        const alignmentClass: string = column?.textAlign?.toLowerCase() === 'right' ? ' sf-grid-change-show-template-right' : '';
        const [change, setChange] = useState<ChangePresentation | null>(null);
        const previousValueRef: React.RefObject<unknown> = useRef<unknown>(comparisonValue);
        const differenceRef: React.RefObject<HTMLSpanElement> = useRef<HTMLSpanElement>(null);
        const currentValueRef: React.RefObject<HTMLSpanElement> = useRef<HTMLSpanElement>(null);

        useEffect(() => {
            let previousValue: unknown = previousValueRef.current;
            const rowKey: string | number | undefined = changeHighlightContext?.rowKey;
            const prefersReducedMotion: boolean = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
            let fadeDuration: number = prefersReducedMotion
                ? 0
                : changeHighlightContext?.fadeDuration ?? DEFAULT_FADE_DURATION;
            if (hasAggregateChange) {
                const transition: { active: boolean; previousValue: unknown; duration: number } | undefined =
                rowKey !== undefined && field
                    ? ChangeHighlightService.startOrResumeTemplateTransition(
                        changeHighlightContext?.gridId ?? '', rowKey, field, aggregatePreviousValue,
                        comparisonValue, aggregateChange.previousDisplayValue, fadeDuration
                    )
                    : undefined;
                if (!transition?.active) {
                    previousValueRef.current = comparisonValue;
                    return undefined;
                }
                previousValue = transition.previousValue;
                fadeDuration = transition.duration;
            } else if (changeHighlightContext && rowKey !== undefined && field) {
                const storedValue: { found: boolean; value?: unknown; } = ChangeHighlightService.consumeTemplatePreviousValue(
                    changeHighlightContext.gridId, rowKey, field
                );
                if (storedValue.found) {
                    previousValue = storedValue.value;
                }
            }

            previousValueRef.current = comparisonValue;
            if (Object.is(previousValue, comparisonValue)) {
                return undefined;
            }

            const isNumericColumn: boolean = column?.type?.toLowerCase() === 'number' ||
                (!column?.type && typeof previousValue === 'number' && typeof comparisonValue === 'number');
            const previousNumber: number | null = isNumericColumn ? getFiniteNumber(previousValue) : null;
            const currentNumber: number | null = isNumericColumn ? getFiniteNumber(comparisonValue) : null;

            setChange({
                difference: previousNumber !== null && currentNumber !== null ? {
                    value: Math.abs(currentNumber - previousNumber),
                    isIncreasing: currentNumber > previousNumber
                } : null,
                fadeDuration
            });
        }, [currentValue, comparisonValue, field, column?.type, changeHighlightContext?.gridId,
            changeHighlightContext?.rowKey, changeHighlightContext?.fadeDuration, hasAggregateChange,
            aggregatePreviousValue, aggregateChange?.previousDisplayValue]);

        useEffect(() => {
            const differenceElement: HTMLSpanElement | null = differenceRef.current;
            const currentValueElement: HTMLSpanElement | null = currentValueRef.current;
            if (!change) {
                return undefined;
            }

            const animations: Animation[] = [];
            if (change.fadeDuration > 0 && differenceElement && change.difference) {
                animations.push(differenceElement.animate([{ opacity: 1 }, { opacity: 0 }], {
                    duration: change.fadeDuration, easing: 'ease-out', fill: 'forwards'
                }));
            }
            if (change.fadeDuration > 0 && currentValueElement) {
                animations.push(currentValueElement.animate([
                    { backgroundColor: 'var(--sf-grid-cell-change-highlight-background, #fff3b0)' },
                    { backgroundColor: 'transparent' }
                ], {
                    duration: change.fadeDuration, easing: 'ease-out', fill: 'forwards'

                }));
            }
            const timer: ReturnType<typeof setTimeout> = setTimeout(
                () => setChange(null),
                change.fadeDuration || 100
            );

            return () => {
                clearTimeout(timer);
                animations.forEach((animation: Animation) => animation.cancel());
            };
        }, [change]);

        return (
            <div
                className={`sf-grid-change-show-template${alignmentClass}`}
                style={change ? {
                    '--sf-grid-cell-change-highlight-fade-duration': `${change.fadeDuration}ms`
                } as CSSProperties : undefined}
            >
                <span
                    ref={currentValueRef}
                    className={`sf-grid-change-show-value${change ? ' sf-grid-change-show-value-highlight' : ''}`}
                >
                    {currentValue}
                </span>
                {change?.difference && (
                    <span
                        ref={differenceRef}
                        className={`sf-grid-change-difference ${change.difference.isIncreasing
                            ? 'sf-grid-change-increase' : 'sf-grid-change-decrease'}`}
                        aria-hidden="true"
                    >
                        {change.difference.isIncreasing ? '↑' : '↓'} {change.difference.value}
                    </span>
                )}
            </div>
        );
    }
) as unknown as <T extends object>(props: ChangeTemplateProps<T>) => ReactElement;

(ShowChangeTemplate as unknown as { displayName?: string }).displayName = 'ShowChangeTemplate';

// SlideChangeTemplate - Built-in template component that animates value transitions.
export const SlideChangeTemplate: <T extends object>(props: ChangeTemplateProps<T>) => ReactElement = memo(
    function SlideChangeTemplate<T extends object>(props: ChangeTemplateProps<T>): ReactElement {
        const { data, column, changeHighlightContext } = props;
        const field: string | undefined = column?.field;
        const aggregateChange: {
            previousValue: unknown; currentValue: unknown; previousDisplayValue: unknown; currentDisplayValue: unknown;
        } = changeHighlightContext?.aggregateChange;
        const hasAggregateChange: boolean = aggregateChange !== undefined;
        const aggregatePreviousValue: unknown = aggregateChange?.previousValue;
        const aggregatePreviousDisplayValue: unknown = aggregateChange?.previousDisplayValue;
        const aggregateCurrentValue: unknown = aggregateChange?.currentValue;
        const currentValue: ReactNode = hasAggregateChange
            ? aggregateChange.currentDisplayValue as ReactNode : field ? getTemplateDataValue(data, field) as ReactNode : null;
        const comparisonValue: unknown = hasAggregateChange ? aggregateCurrentValue : getTemplateDataValue(data, field);
        const isRightAligned: boolean = column?.textAlign?.toLowerCase() === 'right';
        const [transition, setTransition] = useState<{ previousValue: unknown; duration: number; id: number } | null>(null);
        const previousValueRef: React.RefObject<unknown> = useRef<unknown>(comparisonValue);
        const transitionIdRef: React.RefObject<number> = useRef<number>(0);

        useEffect(() => {
            let previousValue: unknown = previousValueRef.current;
            let previousDisplayValue: unknown = aggregatePreviousDisplayValue;
            const rowKey: string | number | undefined = changeHighlightContext?.rowKey;
            const prefersReducedMotion: boolean = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
            let duration: number = prefersReducedMotion ? 0 : changeHighlightContext?.fadeDuration ?? DEFAULT_FADE_DURATION;
            if (hasAggregateChange) {
                const templateTransition: {
                    active: boolean; previousValue: unknown; previousDisplayValue: unknown; duration: number;
                } = rowKey !== undefined && field
                    ? ChangeHighlightService.startOrResumeTemplateTransition(
                        changeHighlightContext?.gridId ?? '', rowKey, field,
                        aggregatePreviousValue, comparisonValue, aggregatePreviousDisplayValue, duration
                    )
                    : undefined;
                if (!templateTransition?.active) {
                    previousValueRef.current = comparisonValue;
                    return;
                }
                previousValue = templateTransition.previousValue;
                previousDisplayValue = templateTransition.previousDisplayValue;
                duration = templateTransition.duration;
            } else if (changeHighlightContext && rowKey !== undefined && field) {
                const storedValue: { found: boolean; value?: unknown; } = ChangeHighlightService.consumeTemplatePreviousValue(
                    changeHighlightContext.gridId, rowKey, field
                );
                if (storedValue.found) {
                    previousValue = storedValue.value;
                }
            }

            previousValueRef.current = comparisonValue;
            if (Object.is(previousValue, comparisonValue)) {
                return;
            }

            transitionIdRef.current += 1;
            setTransition({
                previousValue: hasAggregateChange ? previousDisplayValue : previousValue,
                duration,
                id: transitionIdRef.current
            });
        }, [currentValue, comparisonValue, field, changeHighlightContext?.gridId, changeHighlightContext?.rowKey,
            changeHighlightContext?.fadeDuration, hasAggregateChange, aggregatePreviousValue,
            aggregatePreviousDisplayValue]);

        useEffect(() => {
            if (!transition) {
                return undefined;
            }
            const timer: ReturnType<typeof setTimeout> = setTimeout(
                () => setTransition(null),
                transition.duration || 0
            );
            return () => {
                clearTimeout(timer);
            };
        }, [transition]);

        const previousValueElement: ReactElement | null = transition ? (
            <span key={transition.id} className='sf-grid-change-slide-previous' aria-hidden='true'>
                {String(transition.previousValue ?? '')}
            </span>
        ) : null;
        const currentValueElement: ReactElement = (
            <span className='sf-grid-change-slide-current'>
                {currentValue}
            </span>
        );

        return (
            <div className={`sf-grid-change-slide-template${isRightAligned ? ' sf-grid-change-slide-template-right' : ''}${transition
                ? ' sf-grid-change-slide-active' : ''}`}
            style={transition ? {
                '--sf-grid-cell-change-highlight-fade-duration': `${transition.duration}ms`
            } as CSSProperties : undefined}>
                {isRightAligned ? previousValueElement : currentValueElement}
                {isRightAligned ? currentValueElement : previousValueElement}
            </div>
        );
    }
) as unknown as <T extends object>(props: ChangeTemplateProps<T>) => ReactElement;

(SlideChangeTemplate as unknown as { displayName?: string }).displayName = 'SlideChangeTemplate';
