import { useLayoutEffect, useRef } from 'react';
import { useWorkbench } from '../../workbench';
import { EXPORT_TARGETS, type Export } from '../domain/Export';
import { useExport } from './ExportContext';
import { statusText, TARGET_LABELS } from './ExportView';

/** The panel below the toolbar: what is exported, and how the last export went. */
export function ExportPanel({ state }: { state: Export }) {
  return (
    <section className="toolbar-panel export-panel" aria-label="Export">
      <TargetSelection state={state} />
      {state.instrument?.example && (
        <p className="export-hint">What is exported of an example is removed when it is opened again.</p>
      )}
      <p className="export-status" role="status">{statusText(state)}</p>
      {state.failure && <p className="export-problem" role="alert">{state.failure}</p>}
      {state.status === 'succeeded' && <ResultActions />}
      <CompilerOutput lines={state.output} />
    </section>
  );
}

function TargetSelection({ state }: { state: Export }) {
  const exporting = useExport();

  return (
    <fieldset className="export-targets" disabled={state.status === 'building'}>
      <legend className="section-title">FORMATS</legend>
      {EXPORT_TARGETS.map((target) => (
        <label key={target}>
          <input type="checkbox" checked={state.targets.includes(target)} onChange={() => exporting.toggleTarget(target)} />
          {TARGET_LABELS[target]}
        </label>
      ))}
    </fieldset>
  );
}

function ResultActions() {
  const exporting = useExport();
  const { notify } = useWorkbench();
  const report = (error: unknown) => notify.error(String(error));

  return (
    <div className="export-actions">
      <button type="button" className="btn" onClick={() => void exporting.showResults().catch(report)}>
        Open output folder
      </button>
    </div>
  );
}

function CompilerOutput({ lines }: { lines: readonly string[] }) {
  const log = useRef<HTMLPreElement>(null);

  // Follows the newest line.
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines]);

  if (lines.length === 0) return null;
  return <pre className="export-output" ref={log} tabIndex={0} aria-label="Compiler output">{lines.join('\n')}</pre>;
}
