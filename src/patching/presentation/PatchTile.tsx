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

const NOTHING_TO_DRAW = { patch: null, catalog: null, layout: null };

function PatchContents({ loaded }: { loaded: LoadedPatch }) {
  const patching = usePatching();
  const { activeTileId } = useWorkbench();
  /* The parts the drawing depends on; of a check, only the ranges. */
  const { patch, catalog, layout } = loaded.status === 'ready' ? loaded : NOTHING_TO_DRAW;
  const ranges = loaded.status === 'ready' ? loaded.check.ranges : undefined;
  const view = useMemo(
    () => (patch && catalog ? toPatchView(patch, catalog, layout, { openInputs: !loaded.readOnly, ranges }) : null),
    [patch, catalog, layout, loaded.readOnly, ranges],
  );
  const editing = useMemo(
    () => (view && catalog && !loaded.readOnly ? editingOf(patching, catalog, view) : null),
    [patching, catalog, view, loaded.readOnly],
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
          check={loaded.check}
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
    setMergeMode: (id, mode) => patching.setMergeMode(id, mode, drawn),
    setLanes: (id, lanes) => patching.setLanes(id, lanes, drawn),
    connect: (from, to) => patching.connect(from, to, drawn),
    addConnected: (template, placement, cable) => patching.addConnectedNode(template, placement, cable, drawn),
    rename: (id, newId) => patching.renameNode(id, newId, drawn),
    modulate: (from, to, startValue, sourceRange) => patching.modulate(from, to, startValue, sourceRange, drawn),
    setOffset: (cable, bound, offset) => patching.setOffset(cable, bound, offset, drawn),
    setDefault: (port, value) => patching.setDefault(port, value, drawn),
    remove: (ids, cables) => patching.remove(ids, cables, drawn),
    undo: () => patching.undo(),
    redo: () => patching.redo(),
  };
}
