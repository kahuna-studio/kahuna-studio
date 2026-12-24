import { useMemo } from 'react';
import { Tile, useWorkbench } from '../../workbench';
import { KeyHint } from '../../shared/presentation/KeyHint';
import { useStore } from '../../shared/presentation/useStore';
import type { LoadedPatch, PatchService } from '../application/PatchService';
import { PatchCanvas, type PatchEditing } from './PatchCanvas';
import { drawnPositions } from './patchPlacement';
import { toPatchView, type PatchView } from './PatchView';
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
  const patching = usePatching();
  const { activeTileId } = useWorkbench();
  const view = useMemo(
    () => (loaded.status === 'ready'
      ? toPatchView(loaded.patch, loaded.catalog, loaded.layout, { openInputs: !loaded.readOnly })
      : null),
    [loaded],
  );
  const editing = useMemo(
    () => (loaded.status === 'ready' && !loaded.readOnly ? editingOf(patching, loaded.catalog, view!) : null),
    [patching, loaded, view],
  );

  if (loaded.status === 'loading') return <p className="patch-message" role="status">Loading patch…</p>;
  if (loaded.status === 'failed') return <p className="patch-message failed" role="alert">{loaded.reason}</p>;

  return (
    <div className="patch-viewport">
      {/* Keyed, so that another instrument is shown as a whole again. */}
      {view && (
        <PatchCanvas
          key={loaded.instrument.location}
          view={view}
          editing={editing}
          active={activeTileId === patchTile.id}
        />
      )}
      {loaded.readOnly && (
        <p className="patch-notice">READ-ONLY · use “Save as…” in the instrument details to edit a copy</p>
      )}
      {loaded.modified && (
        <p className="patch-notice" role="status">UNSAVED CHANGES · <KeyHint keys="command+s" /></p>
      )}
    </div>
  );
}

function editingOf(patching: PatchService, catalog: PatchEditing['catalog'], view: PatchView): PatchEditing {
  const drawn = drawnPositions(view);

  return {
    catalog,
    add: (template, placement) => patching.addNode(template, placement, drawn),
    move: (moves) => patching.moveNodes(moves, drawn),
    connect: (from, to) => patching.connect(from, to, drawn),
    addConnected: (template, placement, cable) => patching.addConnectedNode(template, placement, cable, drawn),
    rename: (id, newId) => patching.renameNode(id, newId, drawn),
    modulate: (from, to, startValue) => patching.modulate(from, to, startValue, drawn),
    setAmount: (cable, amount) => patching.setAmount(cable, amount, drawn),
    setDefault: (port, value) => patching.setDefault(port, value, drawn),
    remove: (ids, cables) => patching.remove(ids, cables, drawn),
    undo: () => patching.undo(),
    redo: () => patching.redo(),
  };
}
