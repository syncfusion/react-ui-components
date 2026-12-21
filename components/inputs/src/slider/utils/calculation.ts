import { clampValue } from './validation';

export const percentageFromValue: (value: number, min: number, max: number) => number =
    (value: number, min: number, max: number): number => {
        if (max === min) {
            return 0;
        }
        return clampValue(((value - min) / (max - min)) * 100, 0, 100);
    };

export const valueFromPercentage: (percentage: number, min: number, max: number) => number =
    (percentage: number, min: number, max: number): number => min + (percentage / 100) * (max - min);

export const getHandlePosition: (value: number, min: number, max: number, trackLength: number, handleSize: number) => number =
    (value: number, min: number, max: number, trackLength: number, handleSize: number): number => {
        const axisLength: number = Math.max(0, trackLength - handleSize);
        return (percentageFromValue(value, min, max) / 100) * axisLength + handleSize / 2;
    };

export const valueFromPointer: (clientX: number, rect: { left: number; width: number }, handleSize: number, isRtl: boolean,
    min: number, max: number) => number =
    (clientX: number, rect: { left: number; width: number }, handleSize: number, isRtl: boolean, min: number, max: number): number => {
        const axisLength: number = rect.width - handleSize;
        if (axisLength <= 0) {
            return min;
        }
        const offset: number = isRtl ? rect.left + rect.width - clientX : clientX - rect.left;
        const fraction: number = clampValue((offset - handleSize / 2) / axisLength, 0, 1);
        return valueFromPercentage(fraction * 100, min, max);
    };

export const heightFromValue: (value: number, min: number, max: number, trackHeight: number, handleSize: number) => number =
    (value: number, min: number, max: number, trackHeight: number, handleSize: number): number =>
        getHandlePosition(value, min, max, trackHeight, handleSize);

export const valueFromPointerY: (clientY: number, rect: { top: number; height: number }, handleSize: number,
    min: number, max: number) => number =
    (clientY: number, rect: { top: number; height: number }, handleSize: number, min: number, max: number): number => {
        const axisLength: number = rect.height - handleSize;
        if (axisLength <= 0) {
            return min;
        }
        const offset: number = rect.top + rect.height - clientY;
        const fraction: number = clampValue((offset - handleSize / 2) / axisLength, 0, 1);
        return valueFromPercentage(fraction * 100, min, max);
    };

export const cssNumber: (n: number) => string = (n: number): string => String(Number(n.toFixed(3)));

export const handleStyle: (percentage: number, isRtl: boolean, vertical?: boolean) =>
{ left?: string; right?: string; bottom?: string; transform: string } =
    (percentage: number, isRtl: boolean, vertical: boolean = false):
    { left?: string; right?: string; bottom?: string; transform: string } => {
        const p: string = cssNumber(percentage);
        if (vertical) {
            return { bottom: `${p}%`, transform: `translate(-50%, ${percentage === 0 ? '0%' : `${p}%`})` };
        }
        const shift: string = percentage === 0 ? '0%' : `${isRtl ? '' : '-'}${p}%`;
        return isRtl ? { right: `${p}%`, transform: `translateX(${shift})` } : { left: `${p}%`, transform: `translateX(${shift})` };
    };

export const rangeStyle: (from: number, to: number, isRtl: boolean, vertical?: boolean) =>
{ left?: string; right?: string; bottom?: string; width?: string; height?: string } =
    (from: number, to: number, isRtl: boolean, vertical: boolean = false):
    { left?: string; right?: string; bottom?: string; width?: string; height?: string } => {
        if (vertical) {
            return { bottom: `${cssNumber(from)}%`, height: `${cssNumber(to - from)}%` };
        }
        const start: string = `${cssNumber(from)}%`;
        const width: string = `${cssNumber(to - from)}%`;
        return isRtl ? { right: start, width } : { left: start, width };
    };

export const tickStyle: (percentage: number, isRtl: boolean, vertical?: boolean) => { left?: string; right?: string; bottom?: string } =
    (percentage: number, isRtl: boolean, vertical: boolean = false): { left?: string; right?: string; bottom?: string } => {
        const from: string = `${cssNumber(percentage)}%`;
        if (vertical) {
            return { bottom: from };
        }
        return isRtl ? { right: from } : { left: from };
    };
