import { useState, type KeyboardEvent } from 'react';

interface NumberValueProps {
  label: string;
  /** Shown while the number is not being changed. */
  text: string;
  /** What the field starts with. */
  initial: string;
  className?: string;
  /** Which numbers can be applied; others mark the field as invalid. */
  accepts?: (value: number) => boolean;
  /** `undefined` for an emptied field. */
  onCommit: (value: number | undefined) => void;
}

/**
 * A number on the canvas, changed in place: a click opens a field, Enter applies it, Escape or
 * leaving the field discards it. A decimal comma is read as a point.
 */
export function NumberValue({ label, text, initial, className = 'port-value set', accepts, onCommit }: NumberValueProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const close = () => {
    setDraft(null);
    setInvalid(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const parsed = parseNumber(draft!);
      if (parsed === null || (parsed !== undefined && accepts && !accepts(parsed))) return setInvalid(true);
      onCommit(parsed);
      close();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    }
  };

  if (draft === null) {
    return (
      <button
        type="button"
        className={`${className} nodrag nopan`}
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation();
          setDraft(initial);
        }}
      >
        {text}
      </button>
    );
  }

  return (
    <input
      autoFocus
      type="text"
      inputMode="decimal"
      className="port-value nodrag nopan"
      aria-label={label}
      aria-invalid={invalid}
      value={draft}
      onFocus={(event) => event.target.select()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onChange={(event) => {
        setDraft(event.target.value);
        setInvalid(false);
      }}
      onKeyDown={onKeyDown}
      onBlur={close}
    />
  );
}

/* `undefined` for an empty text, `null` for one that is no number. */
function parseNumber(text: string): number | undefined | null {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return undefined;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}
