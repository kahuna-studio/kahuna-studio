import type { FolderChoice } from '../domain/Instrument';
import './InstrumentForm.css';

interface FolderChoiceFieldProps {
  /** Where the folder would be for each choice. */
  paths: Record<FolderChoice, string | null>;
  value: FolderChoice;
  disabled?: boolean;
  onChange: (value: FolderChoice) => void;
}

const OPTIONS: { choice: FolderChoice; label: string }[] = [
  { choice: 'move', label: 'Rename the folder after the new handle' },
  { choice: 'keep', label: 'Keep the folder where it is' },
];

/** Asked when the handle of a saved instrument changed: move its folder along, or leave it. */
export function FolderChoiceField({ paths, value, disabled, onChange }: FolderChoiceFieldProps) {
  return (
    <fieldset className="folder-choice" disabled={disabled}>
      <legend className="field-label">THE HANDLE CHANGED</legend>
      {OPTIONS.map(({ choice, label }) => (
        <label key={choice} className="folder-option">
          <input type="radio" name="folder" checked={value === choice} onChange={() => onChange(choice)} />
          <span>
            {label}
            <code title={paths[choice] ?? undefined}>{paths[choice]}</code>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
