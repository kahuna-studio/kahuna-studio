import type { DirectoryChangeAction } from '../../../domain/Instrument';
import '../../shared/instrument-form/InstrumentForm.css';

interface DirectoryChangeActionSelectorProps {
  /** Where the directory would be for each choice. */
  paths: Record<DirectoryChangeAction, string | null>;
  value: DirectoryChangeAction;
  disabled?: boolean;
  onChange: (value: DirectoryChangeAction) => void;
}

const OPTIONS: { choice: DirectoryChangeAction; label: string }[] = [
  { choice: 'move', label: 'Rename the directory after the new handle' },
  { choice: 'keep', label: 'Keep the directory where it is' },
];

/** Asked when the handle of a saved instrument changed: move its directory along, or leave it. */
export function DirectoryChangeActionSelector({ paths, value, disabled, onChange }: DirectoryChangeActionSelectorProps) {
  return (
    <fieldset className="directory-choice" disabled={disabled}>
      <legend className="field-label">The handle changed</legend>
      {OPTIONS.map(({ choice, label }) => (
        <label key={choice} className="directory-option">
          <input type="radio" name="directory" checked={value === choice} onChange={() => onChange(choice)} />
          <span>
            {label}
            <code title={paths[choice] ?? undefined}>{paths[choice]}</code>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
