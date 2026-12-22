import { useMemo, useState, type CSSProperties } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { LANE_PORT_WIDTH, type NodeView, type PatchView, type PortView, type WireView } from './PatchView';

type CanvasNode = Node<{ view: NodeView }>;

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2;
const FIT_OPTIONS = { padding: 0.08, maxZoom: 1 };

/** The patch on a canvas that can be panned and zoomed. Nothing on it can be changed yet. */
export function PatchCanvas({ view }: { view: PatchView }) {
  return (
    <ReactFlowProvider>
      <Flow view={view} />
    </ReactFlowProvider>
  );
}

function Flow({ view }: { view: PatchView }) {
  const [grid, setGrid] = useState(false);
  const nodes = useMemo(() => view.nodes.map(toCanvasNode), [view]);
  const edges = useMemo(() => view.wires.map(toCanvasEdge), [view]);

  return (
    <>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={FIT_OPTIONS}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        disableKeyboardA11y
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        panActivationKeyCode={null}
      >
        {grid && <Background variant={BackgroundVariant.Dots} gap={20} color="var(--node-border)" />}
      </ReactFlow>
      <ZoomControls grid={grid} onToggleGrid={() => setGrid((current) => !current)} />
    </>
  );
}

function ZoomControls({ grid, onToggleGrid }: { grid: boolean; onToggleGrid: () => void }) {
  const flow = useReactFlow();
  const { zoom } = useViewport();

  return (
    <div className="zoom">
      <button type="button" aria-label="Zoom out" onClick={() => void flow.zoomOut()}>−</button>
      <button type="button" aria-label="Reset zoom" onClick={() => void flow.zoomTo(1)}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" aria-label="Zoom in" onClick={() => void flow.zoomIn()}>＋</button>
      <button type="button" aria-label="Show whole patch" onClick={() => void flow.fitView(FIT_OPTIONS)}>⛶</button>
      <button
        type="button"
        aria-label="Toggle grid"
        aria-pressed={grid}
        className={grid ? 'active' : ''}
        onClick={onToggleGrid}
      >
        ⌗
      </button>
    </div>
  );
}

function UnitBox({ data: { view } }: NodeProps<CanvasNode>) {
  return (
    <div className="node">
      <NodeHeader view={view} />
      {view.inputs.map((port) => <PortPin key={port.id} port={port} side="in" />)}
      {view.outputs.map((port) => <PortPin key={port.id} port={port} side="out" />)}
    </div>
  );
}

function RegionBox({ data: { view } }: NodeProps<CanvasNode>) {
  return (
    <div className="region">
      <NodeHeader view={view} />
      {view.inputs.map((port) => <PortPin key={port.id} port={port} side="in" />)}
      {view.outputs.map((port) => <PortPin key={port.id} port={port} side="lane" />)}
    </div>
  );
}

function NodeHeader({ view }: { view: NodeView }) {
  return (
    <header>
      <small>{view.caption}</small>
      <strong>{view.id}</strong>
    </header>
  );
}

/* A `lane` pin is an output of a region, which sits inside of it and points at its nodes. */
function PortPin({ port, side }: { port: PortView; side: 'in' | 'out' | 'lane' }) {
  const style: CSSProperties = { top: port.offsetY, ...(side === 'lane' && { left: LANE_PORT_WIDTH, right: 'auto' }) };

  return (
    <>
      <span className={`port-name ${side}`} style={{ top: port.offsetY }}>{port.name}</span>
      <Handle
        id={port.id}
        type={side === 'in' ? 'target' : 'source'}
        position={side === 'in' ? Position.Left : Position.Right}
        className={`port ${port.kind ?? ''}`}
        style={style}
        isConnectable={false}
      />
    </>
  );
}

const NODE_TYPES = { unit: UnitBox, region: RegionBox };

function toCanvasNode(view: NodeView): CanvasNode {
  return {
    id: view.id,
    type: view.isRegion ? 'region' : 'unit',
    position: { x: view.x, y: view.y },
    width: view.width,
    height: view.height,
    ...(view.parentId !== undefined && { parentId: view.parentId }),
    data: { view },
  };
}

function toCanvasEdge(wire: WireView): Edge {
  return {
    id: wire.id,
    source: wire.source,
    sourceHandle: wire.sourcePort,
    target: wire.target,
    targetHandle: wire.targetPort,
    className: [wire.kind, wire.isModulation && 'modulation'].filter(Boolean).join(' '),
  };
}
