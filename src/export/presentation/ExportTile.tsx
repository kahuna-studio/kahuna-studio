import { useLayoutEffect, useRef } from 'react';
import { Tile, TileBody, useWorkbench } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { canStart, EXPORT_TARGETS, type Export } from '../domain/Export';
import { useExport } from './ExportContext';
import { statusText, TARGET_LABELS } from './ExportView';
import { exportTile } from './tileInfo';
import './ExportTile.css';

export function ExportTile() {
  const exporting = useExport();
  const state = useStore(exporting.state);

  return (
    <Tile id={exportTile.id} scope={state.instrument?.name ?? 'Instrument'} hidden={!state.instrument}>
      <TileBody>
        <div className="export">
          <TargetSelection state={state} />
          <ExportActions state={state} />
          {state.instrument?.example && (
            <p className="export-hint">What is exported of an example is removed when it is opened again.</p>
          )}
          <p className="export-status" role="status">{statusText(state)}</p>
          {state.failure && <p className="export-problem" role="alert">{state.failure}</p>}
          <CompilerOutput lines={state.output} />
        </div>
      </TileBody>
    </Tile>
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

function ExportActions({ state }: { state: Export }) {
  const exporting = useExport();
  const { notify } = useWorkbench();
  const report = (error: unknown) => notify.error(String(error));

  return (
    <div className="export-actions">
      {state.status === 'building' ? (
        <button type="button" className="btn" onClick={() => void exporting.cancel().catch(report)}>■ Cancel</button>
      ) : (
        <button type="button" className="btn primary" disabled={!canStart(state)} onClick={() => void exporting.start()}>
          Export
        </button>
      )}
      {state.status === 'succeeded' && (
        <button type="button" className="btn" onClick={() => void exporting.showResults().catch(report)}>
          Open output folder
        </button>
      )}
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
