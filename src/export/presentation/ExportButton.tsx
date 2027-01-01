import { useEffect, useMemo } from 'react';
import { useToolbarPanel } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { canStart, type Export } from '../domain/Export';
import { useExport } from './ExportContext';
import { ExportPanel } from './ExportPanel';
import { useExportShortcuts } from './useExportShortcuts';
import './ExportButton.css';

/** Exports the instrument into the selected formats; the arrow opens the choices and what the build says. */
export function ExportButton() {
  const exporting = useExport();
  const state = useStore(exporting.state);
  const { open, show, hide, toggle } = useToolbarPanel('export');
  const hasInstrument = state.instrument !== null;

  useEffect(() => {
    if (state.status === 'failed') show();
  }, [state.status, show]);

  const handlers = useMemo(() => ({
    onTogglePanel: () => { if (hasInstrument) toggle(); },
    onClosePanel: hide,
  }), [hasInstrument, toggle, hide]);
  useExportShortcuts(handlers);

  return (
    <div className="export-controls">
      <MainButton state={state} />
      <button
        className="export-toggle"
        type="button"
        aria-label="Export options"
        aria-expanded={open}
        title="Export options"
        disabled={!hasInstrument}
        onClick={toggle}
      >
        ▾
      </button>
      {open && hasInstrument && <ExportPanel state={state} />}
    </div>
  );
}

function MainButton({ state }: { state: Export }) {
  const exporting = useExport();
  const building = state.status === 'building';
  const onClick = () => void (building ? exporting.cancel() : exporting.start()).catch((error: unknown) => console.error(error));

  return (
    <button
      className={`export-main ${building ? 'building' : ''}`}
      type="button"
      disabled={!building && !canStart(state)}
      title={building ? 'Cancel the export' : 'Export the instrument'}
      onClick={onClick}
    >
      {building ? '■ Cancel export' : 'Export'}
    </button>
  );
}
