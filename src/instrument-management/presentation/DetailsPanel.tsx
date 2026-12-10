import { useState, type FormEvent } from 'react';
import type { Instrument } from '../domain/Instrument';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { toDetailsView } from './InstrumentDetailsView';
import { TextField } from './TextField';
import type { DetailsFormState } from './useDetailsForm';
import './InstrumentForm.css';
import './DetailsPanel.css';

interface DetailsPanelProps {
  instrument: Instrument;
  details: DetailsFormState;
  onSaveAs: () => void;
}

export function DetailsPanel({ instrument, details, onSaveAs }: DetailsPanelProps) {
  const { session } = useInstrumentManagement();
  const [confirmingClose, setConfirmingClose] = useState(false);
  const view = toDetailsView(instrument);
  const { form, setField } = details;

  const close = () => {
    const result = session.close();
    if (!result.ok && result.error === 'unsaved-changes') setConfirmingClose(true);
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void details.save();
  };

  return (
    <form className="instrument-panel" autoComplete="off" onSubmit={save} noValidate>
      <header className="instrument-hero">
        <span className="monogram large" aria-hidden>{view.monogram}</span>
        <div className="instrument-hero-text">
          <h2>{view.name}</h2>
          <p className="instrument-identity">
            <span>{view.identity}</span>
            <span className="pill">{view.version}</span>
            {view.readOnly && <span className="badge">READ-ONLY</span>}
            {details.modified && <span className="badge accent">MODIFIED</span>}
          </p>
        </div>
      </header>

      {view.readOnly && (
        <p className="notice">
          Examples are read-only. Use <strong>Save as …</strong> to create your own editable copy.
        </p>
      )}

      <div className="field-grid two">
        <TextField label="NAME" value={form.values.name} error={form.errors.name} wide disabled={view.readOnly} onChange={(value) => setField('name', value)} />
        <TextField label="CREATOR HANDLE" value={form.values.creator} error={form.errors.creator} disabled={view.readOnly} onChange={(value) => setField('creator', value)} />
        <TextField label="VERSION" value={form.values.version} error={form.errors.version} disabled={view.readOnly} onChange={(value) => setField('version', value)} />
      </div>

      <dl className="fixed-facts">
        {view.fixedFacts.map(({ label, value }) => (
          <div className="fact" key={label}>
            <dt>{label}</dt>
            <dd title={value}>{value}</dd>
          </div>
        ))}
        <div className="fact">
          <dt>LIBRARIES</dt>
          <dd className="chips">{view.libraries.map((library) => <span key={library}>{library}</span>)}</dd>
        </div>
      </dl>
      <p className="fact-hint">Handle and location define the folder. To change them, save a copy.</p>

      {confirmingClose ? (
        <footer className="panel-actions confirm" role="alertdialog" aria-label="Unsaved changes">
          <span>Unsaved changes will be lost.</span>
          <span className="spacer" />
          <button className="btn" type="button" onClick={() => setConfirmingClose(false)}>Keep editing</button>
          <button className="btn danger" type="button" onClick={() => session.close({ discardChanges: true })}>
            Discard and close
          </button>
        </footer>
      ) : (
        <footer className="panel-actions">
          <button className="btn" type="button" onClick={close}>Close instrument</button>
          <span className="spacer" />
          {details.modified && <button className="btn ghost" type="button" onClick={details.revert}>Revert</button>}
          <button className={`btn ${view.readOnly ? 'primary' : ''}`} type="button" onClick={onSaveAs}>Save as …</button>
          {!view.readOnly && (
            <button className="btn primary" type="submit" disabled={!details.modified || details.saving}>Save</button>
          )}
        </footer>
      )}
    </form>
  );
}
