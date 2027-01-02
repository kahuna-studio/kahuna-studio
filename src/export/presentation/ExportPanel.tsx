import { useLayoutEffect, useRef } from 'react';
import { useWorkbench } from '../../workbench';
import { canStart, EXPORT_TARGETS, type Export } from '../domain/Export';
import { useExport } from './ExportContext';
import { statusText, TARGET_LABELS } from './ExportView';

/** The panel below the toolbar: what is exported, and how the last export went. */
export function ExportPanel({ state }: { state: Export }) {
  return (
    <section className="toolbar-panel export-panel" aria-label="Export">
      <TargetSelection state={state} />
      <ChosenFolderAction state={state} />
      <p className="export-status" role="status">{statusText(state)}</p>
      {state.failure && <p className="export-problem" role="alert">{state.failure}</p>}
      <ExportedFiles files={state.files} />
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

function ChosenFolderAction({ state }: { state: Export }) {
  const exporting = useExport();
  const report = useErrorReport();

  return (
    <div className="export-actions">
      <button
        type="button"
        className="btn"
        disabled={!canStart(state)}
        onClick={() => void exporting.startInChosenFolder().catch(report)}
      >
        Export to…
      </button>
    </div>
  );
}

function ExportedFiles({ files }: { files: readonly string[] }) {
  const exporting = useExport();
  const report = useErrorReport();

  if (files.length === 0) return null;
  return (
    <ul className="export-files" aria-label="Exported files">
      {files.map((file) => (
        <li key={file}>
          <span>{file}</span>
          <button type="button" className="btn" onClick={() => void exporting.reveal(file).catch(report)}>Show</button>
        </li>
      ))}
    </ul>
  );
}

function useErrorReport() {
  const { notify } = useWorkbench();
  return (error: unknown) => notify.error(String(error));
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
