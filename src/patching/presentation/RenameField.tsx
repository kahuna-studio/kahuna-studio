import { useState, type KeyboardEvent } from 'react';
import type { Result } from '../../shared/domain/Result';
import type { RenameError } from '../domain/PatchEditing';

const REASONS: Record<RenameError, string> = {
  'invalid-id': 'Start with a letter or _, then use letters, digits, _ and -',
  'id-taken': 'Another node has this id',
};

interface RenameFieldProps {
  id: string;
  onRename: (newId: string) => Result<void, RenameError>;
  onClose: () => void;
}

/** The id of a node, to be changed. Enter renames, Escape or leaving the field closes it. */
export function RenameField({ id, onRename, onClose }: RenameFieldProps) {
  const [value, setValue] = useState(id);
  const [error, setError] = useState<RenameError | null>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const result = onRename(value.trim());
      if (!result.ok) setError(result.error);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <div className="rename">
      <input
        autoFocus
        type="text"
        aria-label={`New id of ${id}`}
        spellCheck={false}
        value={value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setValue(event.target.value);
          setError(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={onClose}
      />
      {error && <span role="alert">{REASONS[error]}</span>}
    </div>
  );
}
