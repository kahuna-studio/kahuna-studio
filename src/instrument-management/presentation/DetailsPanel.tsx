import { useState, type FormEvent } from 'react';
import type { Instrument } from '../domain/Instrument';
import { useInstrumentManagement } from './InstrumentManagementContext';
import { toDetailsView } from './InstrumentDetailsView';
import { InstrumentFormFields } from './InstrumentFormFields';
import { DirectoryChangeActionSelector } from './DirectoryChangeActionSelector';
import { savedLocation } from './DetailsForm';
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
        <h2>{view.name}</h2>
        <p className="instrument-identity">
          <span>{view.identity}</span>
          <span className="pill">{view.version}</span>
          {view.readOnly && <span className="badge">READ-ONLY</span>}
          {details.modified && <span className="badge accent">MODIFIED</span>}
        </p>
      </header>

      {view.readOnly && (
        <p className="notice">
          Examples are read-only. Use <strong>Save as …</strong> to create your own editable copy.
        </p>
      )}

      <InstrumentFormFields
        form={details.form}
        setField={details.setField}
        chooseDirectory={details.chooseDirectory}
        target={view.readOnly ? instrument.location : details.target}
        disabled={view.readOnly}
      >
        {details.asksForActionOnDirectoryChange && (
          <DirectoryChangeActionSelector
            value={details.form.actionOnDirectoryChange}
            onChange={details.setActionOnDirectoryChange}
            paths={{ move: savedLocation({ ...details.form, actionOnDirectoryChange: 'move' }, instrument), keep: savedLocation({ ...details.form, actionOnDirectoryChange: 'keep' }, instrument) }}
          />
        )}
      </InstrumentFormFields>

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
