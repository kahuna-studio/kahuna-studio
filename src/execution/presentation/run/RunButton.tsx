import { useMemo, useState } from 'react';
import { useStore } from '../../../shared/presentation/useStore';
import { useExecution } from '../ExecutionContext';
import { RunOutput } from './RunOutput';
import { buttonView } from './RunView';
import { useRunShortcuts } from './useRunShortcuts';
import './RunButton.css';

/** Runs and stops the instrument, and shows what the run says. */
export function RunButton() {
  const execution = useExecution();
  const state = useStore(execution.execution);
  const report = useStore(execution.report);

  // The output opens by itself while starting and for a problem, until the user chooses otherwise.
  const situation = JSON.stringify([state.status, report.failure, report.rejection]);
  const [choice, setChoice] = useState<{ situation: string; open: boolean } | null>(null);
  const openByItself = state.status === 'starting' || report.failure !== null || report.rejection !== null;
  const open = choice?.situation === situation ? choice.open : openByItself;
  const hasOutput = openByItself || report.output.length > 0;

  const handlers = useMemo(() => ({
    onToggleRun: () => {
      setChoice(null);
      execution.toggle().catch((error: unknown) => console.error(error));
    },
    onToggleOutput: () => setChoice({ situation, open: !open }),
    onCloseOutput: () => setChoice({ situation, open: false }),
  }), [execution, situation, open]);
  useRunShortcuts(handlers);

  const button = buttonView(state.status);

  return (
    <div className="run-controls">
      {hasOutput && (
        <button className="run-output-toggle" type="button" aria-expanded={open} onClick={handlers.onToggleOutput}>
          Output
        </button>
      )}
      <button
        className={`run ${state.status === 'starting' || state.status === 'running' ? 'running' : ''}`}
        type="button"
        disabled={state.status === 'no-target'}
        title={button.title}
        onClick={handlers.onToggleRun}
      >
        {button.label}
      </button>
      {open && <RunOutput execution={state} report={report} />}
    </div>
  );
}
