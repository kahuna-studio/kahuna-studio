import { useMemo } from 'react';
import { Tile, useWorkbench } from '../../workbench';
import { KeyHint } from '../../shared/presentation/KeyHint';
import { useStore } from '../../shared/presentation/useStore';
import type { LoadedPatch, PatchService } from '../application/PatchService';
import { PatchCanvas, type PatchEditing } from './canvas/PatchCanvas';
import type { ParameterPlayer } from './parameters/ParameterPlayer';
import { drawnPositions } from './canvas/patchPlacement';
import { toPatchView, type PatchView } from './view/PatchView';
import { usePatching } from './PatchingContext';
import { patchTile } from './tileInfo';
import { useSaveShortcut } from './shortcuts/useSaveShortcut';
import './PatchTile.css';

interface PatchTileProps {
  /** Asks for a copy of the loaded example. */
  onKeepCopy: () => void;
  player: ParameterPlayer;
}

export function PatchTile({ onKeepCopy, player }: PatchTileProps) {
  const patching = usePatching();
  const loaded = useStore(patching.loaded);
  useSaveShortcut(patching, onKeepCopy);

  return (
    <Tile id={patchTile.id} scope={loaded?.instrument.name ?? 'Instrument'} hidden={!loaded}>
      {loaded && <PatchContents loaded={loaded} onKeepCopy={onKeepCopy} player={player} />}
    </Tile>
  );
}

const NOTHING_TO_DRAW = { patch: null, catalog: null, layout: null };
const NO_PARAMETERS: readonly never[] = [];

function PatchContents({ loaded, onKeepCopy, player }: PatchTileProps & { loaded: LoadedPatch }) {
  const patching = usePatching();
  const { activeTileId } = useWorkbench();
  /* The parts the drawing depends on; of a check, only the ranges. */
  const { patch, catalog, layout } = loaded.status === 'ready' ? loaded : NOTHING_TO_DRAW;
  const ranges = loaded.status === 'ready' ? loaded.check.ranges : undefined;
  const view = useMemo(
    () => (patch && catalog ? toPatchView(patch, catalog, layout, { openInputs: true, ranges }) : null),
    [patch, catalog, layout, ranges],
  );
  const editing = useMemo(
    () => (view && catalog ? editingOf(patching, catalog, view) : null),
    [patching, catalog, view],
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
          parameters={patch?.parameters ?? NO_PARAMETERS}
          player={player}
          check={loaded.check}
          editing={editing}
          active={activeTileId === patchTile.id}
        />
      )}
      {loaded.status === 'ready' && <PatchNotices loaded={loaded} onKeepCopy={onKeepCopy} />}
    </div>
  );
}

/* What the user should know about keeping the patch, with what can be done about it. */
function PatchNotices({ loaded, onKeepCopy }: { loaded: ReadyPatch; onKeepCopy: () => void }) {
  const patching = usePatching();
  const { example, saveProblem, changedSinceOpened } = loaded;
  const overwrite = () => void patching.overwrite().catch(console.error);

  return (
    <div className="patch-notices">
      {saveProblem?.kind === 'changed-on-disk' && (
        <p className="patch-notice problem" role="alert">
          CHANGED ON DISK · auto-save is paused
          <button type="button" onClick={() => void patching.reload()}>Reload</button>
          <button type="button" onClick={overwrite}>Overwrite</button>
        </p>
      )}
      {saveProblem?.kind === 'failed' && (
        <p className="patch-notice problem" role="alert">
          NOT SAVED · {saveProblem.reason}
          <button type="button" onClick={() => void patching.flush()}>Try again</button>
          <button type="button" onClick={overwrite}>Overwrite</button>
        </p>
      )}
      {example && (
        <p className="patch-notice">
          EXAMPLE · changes are not kept
          <button type="button" onClick={onKeepCopy}>Keep a copy …</button>
        </p>
      )}
      {changedSinceOpened && (
        <p className="patch-notice">
          <button type="button" onClick={() => patching.revertToOpened()}>Revert to opened state</button>
          <KeyHint keys="command+shift+r" />
        </p>
      )}
    </div>
  );
}

type ReadyPatch = Extract<LoadedPatch, { status: 'ready' }>;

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
    modulate: (from, to, startValue, sourceRange) => patching.modulate(from, to, startValue, sourceRange, drawn),
    setOffset: (cable, bound, offset) => patching.setOffset(cable, bound, offset, drawn),
    setDefault: (port, value) => patching.setDefault(port, value, drawn),
    remove: (ids, cables) => patching.remove(ids, cables, drawn),
    exposeParameter: (port, settings) => patching.exposeParameter(port, settings, drawn),
    removeParameter: (port) => patching.removeParameter(port, drawn),
    revert: () => patching.revertToOpened(),
    undo: () => patching.undo(),
    redo: () => patching.redo(),
  };
}
