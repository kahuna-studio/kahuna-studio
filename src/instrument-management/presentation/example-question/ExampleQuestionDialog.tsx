import { useState } from 'react';
import { useWorkbench } from '../../../workbench';
import { ModalDialog } from '../../../shared/presentation/ModalDialog';
import { useStore } from '../../../shared/presentation/useStore';
import type { ExampleQuestion } from '../../application/InstrumentSession';
import { useInstrumentManagement } from '../shared/InstrumentManagementContext';
import { InstrumentFormFields } from '../shared/instrument-form/InstrumentFormFields';
import { saveAsForm } from '../shared/instrument-form/NewInstrumentForm';
import { useInstrumentForm } from '../shared/instrument-form/useInstrumentForm';
import '../shared/InstrumentPanel.css';
import './ExampleQuestionDialog.css';

/** Asks about an example whenever the session does: keep it before leaving, or keep a copy now. */
export function ExampleQuestionDialog() {
  const { session } = useInstrumentManagement();
  const question = useStore(session.question);
  return question && <Question question={question} />;
}

function Question({ question }: { question: ExampleQuestion }) {
  const { session } = useInstrumentManagement();
  const [keeping, setKeeping] = useState(question.reason === 'keeping');
  const cancel = () => session.answerQuestion(false);

  if (keeping) {
    return <KeepCopy question={question} onCancel={question.reason === 'leaving' ? () => setKeeping(false) : cancel} />;
  }
  return (
    <ModalDialog title="Keep your changes?" onEscape={cancel}>
      <p>“{question.instrument.name}” is an example. Changes to it are lost unless you keep a copy.</p>
      <footer>
        <button className="btn discard" type="button" onClick={() => session.answerQuestion(true)}>Discard</button>
        <span className="spacer" />
        <button className="btn" type="button" onClick={cancel}>Cancel</button>
        <button className="btn primary" type="button" data-initial-focus onClick={() => setKeeping(true)}>
          Keep a copy …
        </button>
      </footer>
    </ModalDialog>
  );
}

/* Once the copy is saved, what asked for leaving the example goes on. */
function KeepCopy({ question, onCancel }: { question: ExampleQuestion; onCancel: () => void }) {
  const { session, queries } = useInstrumentManagement();
  const { notify } = useWorkbench();
  const state = useInstrumentForm(
    null,
    () => saveAsForm(question.instrument, queries.newInstrumentDefaults()),
    async (props) => {
      const result = await session.saveAs(props);
      if (result.ok) session.answerQuestion(true);
      return result;
    },
    notify.error,
  );

  return (
    <ModalDialog title="Keep a copy" onEscape={onCancel}>
      <form className="example-copy" autoComplete="off" onSubmit={state.submit} noValidate>
        <InstrumentFormFields form={state.form} setField={state.setField} leaveField={state.leaveField} chooseDirectory={state.chooseDirectory} target={state.target} />
        <footer>
          <span className="spacer" />
          <button className="btn" type="button" onClick={onCancel}>Cancel</button>
          <button className="btn primary" type="submit" disabled={state.submitting}>Save copy</button>
        </footer>
      </form>
    </ModalDialog>
  );
}
