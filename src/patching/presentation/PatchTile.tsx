import { useMemo } from 'react';
import { Tile } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import type { LoadedPatch } from '../application/PatchService';
import { PatchCanvas } from './PatchCanvas';
import { toPatchView } from './PatchView';
import { usePatching } from './PatchingContext';
import { patchTile } from './tileInfo';
import { useSaveShortcut } from './useSaveShortcut';
import './PatchTile.css';

export function PatchTile() {
  const patching = usePatching();
  const loaded = useStore(patching.loaded);
  useSaveShortcut(patching);

  return (
    <Tile id={patchTile.id} scope={loaded?.instrument.name ?? 'Instrument'} hidden={!loaded}>
      {loaded && <PatchContents loaded={loaded} />}
    </Tile>
  );
}

function PatchContents({ loaded }: { loaded: LoadedPatch }) {
  const view = useMemo(
    () => (loaded.status === 'ready' ? toPatchView(loaded.patch, loaded.catalog, loaded.layout) : null),
    [loaded],
  );

  if (loaded.status === 'loading') return <p className="patch-message" role="status">Loading patch…</p>;
  if (loaded.status === 'failed') return <p className="patch-message failed" role="alert">{loaded.reason}</p>;

  return (
    <div className="patch-viewport">
      {/* Keyed, so that another instrument is shown as a whole again. */}
      {view && <PatchCanvas key={loaded.instrument.location} view={view} />}
      {loaded.readOnly && (
        <p className="patch-notice">READ-ONLY · use “Save as…” in the instrument details to edit a copy</p>
      )}
    </div>
  );
}
