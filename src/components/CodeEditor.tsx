import { useLayoutEffect, useRef } from 'react';

/**
 * Plain monospace editor without autocompletion, as on paper. Tab inserts four spaces;
 * press Escape first to move focus out with Tab.
 */
export function CodeEditor({
  value,
  onChange,
  readOnly = false,
  rows = 16,
  label,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
  rows?: number;
  label: string;
  /** Ctrl+Enter / Cmd+Enter. */
  onSubmit?: () => void;
}) {
  const escaped = useRef(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  /** Caret position to restore after a programmatic edit (Tab). */
  const pendingCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pendingCaret.current !== null && ref.current) {
      ref.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [value]);
  return (
    <textarea
      ref={ref}
      aria-label={label}
      className="input block w-full resize-y font-mono text-sm leading-snug whitespace-pre"
      rows={rows}
      value={value}
      readOnly={readOnly}
      spellCheck={false}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      wrap="off"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          escaped.current = true;
          return;
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onSubmit) {
          e.preventDefault();
          onSubmit();
          return;
        }
        if (e.key === 'Tab' && !e.shiftKey && !escaped.current && !readOnly) {
          e.preventDefault();
          const el = e.currentTarget;
          const { selectionStart: start, selectionEnd: end } = el;
          pendingCaret.current = start + 4;
          onChange(`${value.slice(0, start)}    ${value.slice(end)}`);
        }
        escaped.current = false;
      }}
    />
  );
}
