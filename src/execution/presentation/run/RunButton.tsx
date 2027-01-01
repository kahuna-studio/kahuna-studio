import { useEffect, useMemo } from 'react';
import { useToolbarPanel } from '../../../workbench';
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
  const openByItself = opensByItself(state.status, report);
  const { open, show, hide, toggle } = useToolbarPanel('run-output');
  const hasOutput = openByItself || report.rejection !== null || report.output.length > 0;

  // Every new situation decides anew whether the output is open.
  useEffect(() => {
    if (openByItself) show();
    else hide();
  }, [situation, openByItself, show, hide]);

  const handlers = useMemo(() => ({
    onToggleRun: () => {
      execution.toggle().catch((error: unknown) => console.error(error));
    },
    onPlayDemo: () => execution.playDemo(),
    onToggleOutput: toggle,
    onCloseOutput: hide,
  }), [execution, toggle, hide]);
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
