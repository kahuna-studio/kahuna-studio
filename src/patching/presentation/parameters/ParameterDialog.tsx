import { useState, type FormEvent } from 'react';
import type { ParameterSettings } from '../../domain/PatchEditing';
import { draftOf, readDraft, type ParameterDraft } from './parameterValues';
import type { ParameterSlot } from '../view/PatchView';
import './Parameters.css';

interface ParameterDialogProps {
  slot: ParameterSlot;
  /** The name a new parameter starts with. */
  suggestedName: string;
  onApply: (settings: ParameterSettings) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** Makes a port a parameter, or changes or removes the one it is. */
export function ParameterDialog({ slot, suggestedName, onApply, onRemove, onClose }: ParameterDialogProps) {
  const [draft, setDraft] = useState(() => draftOf(slot, suggestedName));
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const read = readDraft(slot, draft);
    if (read.settings) onApply(read.settings);
    else setProblem(read.problem);
  };

  const field = (key: keyof ParameterDraft, label: string, autoFocus = false) => (
    <label>
      {label}
      <input
        type="text"
        inputMode={key === 'name' ? 'text' : 'decimal'}
        autoFocus={autoFocus}
        value={draft[key]}
        onFocus={event => event.target.select()}
        onChange={event => {
          setDraft({ ...draft, [key]: event.target.value });
          setProblem(null);
        }}
      />
    </label>
  );

  return (
    <form
      className="parameter-dialog"
      aria-label={`Parameter of ${slot.port}`}
      onSubmit={submit}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        onClose();
      }}
    >
      <strong>Parameter · {slot.port}</strong>
      {field('name', 'Name', true)}
      {slot.type === 'number' ? (
        <>
          {field('low', 'Minimum')}
          {field('high', 'Maximum')}
          {field('start', 'Start value')}
        </>
      ) : (
        <label>
          Start value
          <select value={String(draft.start === 'true')} onChange={event => setDraft({ ...draft, start: event.target.value })}>
            <option value="false">off</option>
            <option value="true">on</option>
          </select>
        </label>
      )}
      {problem && <p role="alert">{problem}</p>}
      <div className="parameter-actions">
        {slot.parameter && <button type="button" className="remove" onClick={onRemove}>Remove</button>}
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit">{slot.parameter ? 'Apply' : 'Export'}</button>
      </div>
    </form>
  );
}
