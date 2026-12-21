import { useEffect, useRef, useState, type ChangeEvent, type JSX, type KeyboardEvent, type RefObject } from 'react';
import type { DrawingRect } from '../../base/interfaces';

/** Properties of the inline text editor. */
export interface TextEditorProps {
    id: string;
    label: string;
    value: string;
    rect: DrawingRect;
    onCommit: (value: string) => void;
    onCancel: () => void;
}

/**
 * Inline editor of drawing texts. Enter commits (Shift + Enter inserts a line break), Escape cancels and leaving the
 * editor commits.
 *
 * @param {TextEditorProps} props - Properties.
 * @returns {JSX.Element} The editor.
 */
export function TextEditor(props: TextEditorProps): JSX.Element {
    const [value, setValue] = useState<string>(props.value);
    const area: RefObject<HTMLTextAreaElement | null> = useRef<HTMLTextAreaElement | null>(null);
    const done: RefObject<boolean> = useRef<boolean>(false);
    useEffect((): void => {
        area.current?.focus();
        area.current?.select();
    }, []);
    const commit: () => void = (): void => {
        if (!done.current) {
            done.current = true;
            props.onCommit(value);
        }
    };
    return (
        <textarea ref={area} id={props.id} className="sf-drawing-text-editor" aria-label={props.label} value={value}
            data-drawing-ui="true"
            style={{ left: props.rect.x, top: props.rect.y, width: Math.max(props.rect.width, 120),
                height: Math.max(props.rect.height, 40) }}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>): void => setValue(e.target.value)}
            onPointerDown={(e: React.PointerEvent): void => e.stopPropagation()}
            onBlur={commit}
            onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>): void => {
                e.stopPropagation();
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commit();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    done.current = true;
                    props.onCancel();
                }
            }} />
    );
}
