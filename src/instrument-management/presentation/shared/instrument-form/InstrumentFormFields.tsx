import type { ReactNode } from 'react';
import { TextField } from './TextField';
import type { FormField } from './NewInstrumentForm';
import { targetPathHint } from './fieldValidation';
import './InstrumentForm.css';

interface InstrumentFormFieldsProps {
  form: { values: Readonly<Record<FormField, string>>; errors: Readonly<Partial<Record<FormField, string>>> };
  setField: (field: FormField, value: string) => void;
  /** Called when the user leaves a field, so an invalid value is flagged right away. */
  leaveField: (field: FormField) => void;
  chooseDirectory: () => void;
  /** The full path of the instrument directory, or null while parent directory or handle are invalid. */
  target: string | null;
  disabled?: boolean;
  /** Further questions about the directory, shown below its path. */
  children?: ReactNode;
}

/**
 * The fields of an instrument, the same for a new instrument, "save as" and the details of the
 * loaded instrument: name; creator handle, instrument handle and version; the parent directory
 * with the path of the instrument directory below it.
 */
export function InstrumentFormFields({ form, setField, leaveField, chooseDirectory, target, disabled, children }: InstrumentFormFieldsProps) {
  const text = (field: FormField, label: string, extra: { placeholder?: string; large?: boolean } = {}) => (
    <TextField
      label={label}
      value={form.values[field]}
      error={form.errors[field]}
      disabled={disabled}
      onChange={(value) => setField(field, value)}
      onBlur={() => leaveField(field)}
      {...extra}
    />
  );

  return (
    <div className="instrument-form">
      {text('name', 'Name', { placeholder: 'Velvet Keys', large: true })}

      <div className="field-grid">
        {text('creator', 'Creator handle')}
        {text('handle', 'Instrument handle')}
        {text('version', 'Version')}
      </div>

      <div className="field">
        <span className="field-label">Parent directory</span>
        <div className="location-picker">
          <code title={form.values.parentDirectory}>{form.values.parentDirectory}</code>
          <button className="btn" type="button" disabled={disabled} onClick={chooseDirectory}>Choose …</button>
        </div>
        <p className={`target-path ${target ? '' : 'pending'}`} title={target ?? undefined}>
          {target ?? targetPathHint(form.values)}
        </p>
        <span className="field-error">{form.errors.parentDirectory}</span>
        {children}
      </div>
    </div>
  );
}
