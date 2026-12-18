import { useMemo, type CSSProperties } from 'react';
import { Tile } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { NODE_HEIGHT, NODE_WIDTH, toPatchView, type NodeView } from './PatchView';
import { usePatchViewport } from './usePatchViewport';
import { usePatching } from './PatchingContext';
import { patchTile } from './tileInfo';
import './PatchTile.css';

export function PatchTile() {
  const loaded = useStore(usePatching().loaded);
  const view = useMemo(() => (loaded ? toPatchView(loaded.patch) : null), [loaded]);
  const viewport = usePatchViewport();

  return (
    <Tile id={patchTile.id} scope={loaded?.instrument.name ?? 'Instrument'} hidden={!view}>
      <div className={`patch-viewport ${viewport.grid ? 'grid' : ''}`}>
        {view && (
          <div
            className="patch-canvas"
            style={{ width: view.width, height: view.height, '--zoom': viewport.zoom } as CSSProperties}
          >
            <svg className="patch-wires" width={view.width} height={view.height} aria-hidden>
              {view.wires.map((wire) => <path key={wire.key} d={wire.path} />)}
            </svg>
            {view.nodes.map((node) => <PatchNodeBox key={node.id} node={node} />)}
          </div>
        )}
      </div>

      {loaded?.readOnly && (
        <p className="patch-notice">READ-ONLY · use “Save as…” in the instrument details to edit a copy</p>
      )}

      <div className="zoom">
        <button type="button" aria-label="Zoom out" onClick={viewport.zoomOut}>−</button>
        <button type="button" aria-label="Reset zoom" onClick={viewport.resetZoom}>
          {Math.round(viewport.zoom * 100)}%
        </button>
        <button type="button" aria-label="Zoom in" onClick={viewport.zoomIn}>＋</button>
        <button
          type="button"
          aria-label="Toggle grid"
          aria-pressed={viewport.grid}
          className={viewport.grid ? 'active' : ''}
          onClick={viewport.toggleGrid}
        >
          ⌗
        </button>
      </div>
    </Tile>
  );
}

function PatchNodeBox({ node }: { node: NodeView }) {
  return (
    <div className="node" style={{ left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT }}>
      <small>{node.kindLabel}</small>
      <strong>{node.name}</strong>
      {node.ports.map((port) => (
        <i
          key={port.key}
          className="port"
          title={port.name}
          style={{ top: port.offsetY, left: port.side === 'in' ? 0 : '100%' }}
        />
      ))}
    </div>
  );
}
