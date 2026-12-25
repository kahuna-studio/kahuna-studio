import { useMemo, useState } from 'react';
import { useStore } from '../../../shared/presentation/useStore';
import { useExecution } from '../ExecutionContext';
import { RunOutput } from './RunOutput';
import { buttonView, opensByItself } from './RunView';
import { useRunShortcuts } from './useRunShortcuts';
import './RunButton.css';

/** Runs and stops the instrument, and shows what the run says. */
export function RunButton() {
  const execution = useExecution();
  const state = useStore(execution.execution);
  const report = useStore(execution.report);

  // While playing, a rejected patch leaves the output closed: it would cover the patch being edited.
  const situation = JSON.stringify([state.status, report.failure]);
  const [choice, setChoice] = useState<{ situation: string; open: boolean } | null>(null);
  const openByItself = opensByItself(state.status, report);
  const open = choice?.situation === situation ? choice.open : openByItself;
  const hasOutput = openByItself || report.rejection !== null || report.output.length > 0;

  const handlers = useMemo(() => ({
    onToggleRun: () => {
      setChoice(null);
      execution.toggle().catch((error: unknown) => console.error(error));
    },
    onPlayDemo: () => execution.playDemo(),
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
      {state.status === 'running' && (
        <button className="run-demo" type="button" title="Play a few demo notes" onClick={handlers.onPlayDemo}>
          ♪ Demo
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
