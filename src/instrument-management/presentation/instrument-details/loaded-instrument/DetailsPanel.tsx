import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Instrument } from '../../../domain/Instrument';
import { useInstrumentManagement } from '../../shared/InstrumentManagementContext';
import { useStore } from '../../../../shared/presentation/useStore';
import { usePulse } from '../../../../shared/presentation/usePulse';
import { toDetailsView } from './InstrumentDetailsView';
import { InstrumentFormFields } from '../../shared/instrument-form/InstrumentFormFields';
import { DirectoryChangeActionSelector } from './DirectoryChangeActionSelector';
import { savedLocation } from './DetailsForm';
import type { DetailsFormState } from './useDetailsForm';
import '../../shared/instrument-form/InstrumentForm.css';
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
  const attention = useAttentionOnRefusedLeaving();

  const close = async () => {
    const result = await session.close();
    if (!result.ok && result.error === 'unsaved-changes') setConfirmingClose(true);
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void details.save();
  };

  return (
    <form className={`instrument-panel ${attention ? 'attention' : ''}`} autoComplete="off" onSubmit={save} noValidate>
      <header className="instrument-hero">
        <h2>{view.name}</h2>
        <p className="instrument-identity">
          <span>{view.identity}</span>
          <span className="pill">{view.version}</span>
          {view.example && <span className="badge">Example</span>}
          {details.modified && <span className="badge accent">Modified</span>}
        </p>
      </header>

      {view.example && (
        <p className="notice">
          Changes to an example are not kept. <strong>Keep a copy …</strong> makes it your own instrument.
        </p>
      )}

      <InstrumentFormFields
        form={details.form}
        setField={details.setField}
        leaveField={details.leaveField}
        chooseDirectory={details.chooseDirectory}
        target={view.example ? instrument.location : details.target}
        disabled={view.example}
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
          <button className="btn danger" type="button" onClick={() => void session.close({ discardChanges: true })}>
            Discard and close
          </button>
        </footer>
      ) : (
        <footer className="panel-actions">
          <button className="btn" type="button" onClick={() => void close()}>Close instrument</button>
          <span className="spacer" />
          {details.modified && <button className="btn ghost" type="button" onClick={details.revert}>Revert</button>}
          <button className={`btn ${view.example ? 'primary' : ''}`} type="button" onClick={onSaveAs}>
            {view.example ? 'Keep a copy …' : 'Save as …'}
          </button>
          {!view.example && (
            <button className="btn primary" type="submit" disabled={!details.modified || details.saving}>Save</button>
          )}
        </footer>
      )}
    </form>
  );
}

/** True for a moment whenever opening or creating another instrument was refused because of unsaved edits. */
function useAttentionOnRefusedLeaving(): boolean {
  const { session } = useInstrumentManagement();
  const refusals = useStore(session.refusedLeaving);
  const lastSeen = useRef(refusals);
  const [attention, drawAttention] = usePulse(900);

  useEffect(() => {
    if (refusals === lastSeen.current) return;
    lastSeen.current = refusals;
    drawAttention();
  }, [refusals, drawAttention]);

  return attention;
}
