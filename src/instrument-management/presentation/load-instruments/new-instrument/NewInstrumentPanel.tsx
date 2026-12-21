import { useWorkbench } from '../../../../workbench';
import { useInstrumentManagement } from '../../shared/InstrumentManagementContext';
import { useInstrumentForm } from '../../shared/instrument-form/useInstrumentForm';
import { initialForm } from '../../shared/instrument-form/NewInstrumentForm';
import { InstrumentFormFields } from '../../shared/instrument-form/InstrumentFormFields';
import { loadInstrumentsTile } from '../tileInfo';
import { LEAVING_REFUSED_MESSAGES } from '../../shared/messages';

export function NewInstrumentPanel({ onCancel }: { onCancel: () => void }) {
  const { session, queries } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const state = useInstrumentForm(
    { id: loadInstrumentsTile.id, leavingRefusedMessage: LEAVING_REFUSED_MESSAGES.newInstrument },
    () => initialForm(queries.newInstrumentDefaults()),
    (props) => session.create(props),
    notify.error,
  );

  return (
    <form className="instrument-panel" autoComplete="off" onSubmit={state.submit} noValidate>
      <header className="panel-header">
        <h2 className="panel-title">New instrument</h2>
      </header>

      <InstrumentFormFields form={state.form} setField={state.setField} leaveField={state.leaveField} chooseDirectory={state.chooseDirectory} target={state.target} />

      <footer className="panel-actions">
        <span className="spacer" />
        <button className="btn" type="button" onClick={onCancel}>Cancel</button>
        <button className="btn primary" type="submit" disabled={state.submitting}>Create instrument</button>
      </footer>
    </form>
  );
}
