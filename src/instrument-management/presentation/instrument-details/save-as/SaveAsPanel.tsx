import { useWorkbench } from '../../../../workbench';
import { useInstrumentManagement } from '../../shared/InstrumentManagementContext';
import { useInstrumentForm } from '../../shared/instrument-form/useInstrumentForm';
import { saveAsForm, type SaveAsSource } from '../../shared/instrument-form/NewInstrumentForm';
import { InstrumentFormFields } from '../../shared/instrument-form/InstrumentFormFields';
import { instrumentDetailsTile } from '../tileInfo';
import { LEAVING_REFUSED_MESSAGES } from '../../shared/messages';

interface SaveAsPanelProps {
  source: SaveAsSource;
  onCancel: () => void;
}

/** Saves the loaded instrument, including unsaved detail edits, into a new directory. */
export function SaveAsPanel({ source, onCancel }: SaveAsPanelProps) {
  const { session, queries } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const state = useInstrumentForm(
    { id: instrumentDetailsTile.id, leavingRefusedMessage: LEAVING_REFUSED_MESSAGES.saveAs },
    () => saveAsForm(source, queries.newInstrumentDefaults()),
    (props) => session.saveAs(props),
    notify.error,
  );

  return (
    <form className="instrument-panel" autoComplete="off" onSubmit={state.submit} noValidate>
      <header className="panel-header">
        <h2 className="panel-title">Save as</h2>
        <span className="panel-hint">Copy of “{source.name}” · the copy stays loaded</span>
      </header>

      <InstrumentFormFields form={state.form} setField={state.setField} leaveField={state.leaveField} chooseDirectory={state.chooseDirectory} target={state.target} />

      <footer className="panel-actions">
        <span className="spacer" />
        <button className="btn" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn primary" type="submit" disabled={state.submitting}>Save copy</button>
      </footer>
    </form>
  );
}
