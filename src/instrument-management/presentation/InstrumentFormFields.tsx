import { TextField } from './TextField';
import { targetPath } from './NewInstrumentForm';
import type { InstrumentFormState } from './useInstrumentForm';
import './InstrumentForm.css';

/** Name, location and the folder preview; creator, handle and version behind "More options". */
export function InstrumentFormFields({ state }: { state: InstrumentFormState }) {
  const { form, setField, optionsVisible } = state;
  const target = targetPath(form);

  return (
    <div className="instrument-form">
      <TextField
        label="NAME"
        value={form.values.name}
        error={form.errors.name}
        placeholder="Velvet Keys"
        large
        onChange={(value) => setField('name', value)}
      />

      <div className="field">
        <span className="field-label">LOCATION</span>
        <div className="location-picker">
          <code title={form.values.directory}>{form.values.directory}</code>
          <button className="btn" type="button" onClick={state.chooseDirectory}>Choose …</button>
        </div>
        <span className="field-error">{form.errors.directory}</span>
      </div>

      <p className={`target-path ${target ? '' : 'pending'}`}>
        {target ? <>Creates <code>{target}</code></> : 'Enter a name to see where the instrument is created.'}
      </p>

      <button
        className="options-toggle"
        type="button"
        aria-expanded={optionsVisible}
        onClick={state.toggleOptions}
      >
        <span aria-hidden>{optionsVisible ? '▾' : '▸'}</span> More options
        {!optionsVisible && <small>{form.values.creator} · {form.values.handle || '—'} · {form.values.version}</small>}
      </button>

      {optionsVisible && (
        <div className="field-grid">
          <TextField label="CREATOR HANDLE" value={form.values.creator} error={form.errors.creator} onChange={(value) => setField('creator', value)} />
          <TextField label="INSTRUMENT HANDLE" value={form.values.handle} error={form.errors.handle} onChange={(value) => setField('handle', value)} />
          <TextField label="VERSION" value={form.values.version} error={form.errors.version} onChange={(value) => setField('version', value)} />
        </div>
      )}
    </div>
  );
}
