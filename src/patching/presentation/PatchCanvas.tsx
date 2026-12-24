import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useNodesState,
  useReactFlow,
  useViewport,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { NodeMove, Placement } from '../application/PatchService';
import type { Position as PatchPosition } from '../domain/Layout';
import type { Catalog } from '../domain/Catalog';
import type { NodeTemplate } from '../domain/NodeTemplate';
import { NodeCatalog } from './NodeCatalog';
import { movesOf, placementAt } from './patchPlacement';
import { LANE_PORT_WIDTH, type NodeView, type PatchView, type PortView, type WireView } from './PatchView';
import { usePatchShortcuts } from './usePatchShortcuts';

type CanvasNode = Node<{ view: NodeView }>;

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2;
const FIT_OPTIONS = { padding: 0.08, maxZoom: 1 };
/** Pixels the pointer has to travel before a click counts as a drag. */
const DRAG_THRESHOLD = 4;
const MULTI_SELECTION_KEYS = ['Control', 'Meta', 'Shift'];

/** What the canvas can do with the patch. */
export interface PatchEditing {
  catalog: Catalog;
  /** Returns the id of the new node. */
  add: (template: NodeTemplate, placement: Placement) => string | null;
  move: (moves: NodeMove[]) => void;
  remove: (ids: string[]) => void;
  undo: () => void;
  redo: () => void;
}

interface PatchCanvasProps {
  view: PatchView;
  /** `null` if the patch can only be looked at. */
  editing: PatchEditing | null;
  /** Whether the patch is in front, so that keys are meant for it. */
  active: boolean;
}

/**
 * The patch on a canvas that can be panned and zoomed. With `editing`, a click on empty canvas
 * opens the catalog, and nodes can be selected, moved and deleted.
 */
export function PatchCanvas(props: PatchCanvasProps) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  );
}

function Flow({ view, editing, active }: PatchCanvasProps) {
  const [grid, setGrid] = useState(false);
  const { nodes, onNodesChange, selectOnly } = useCanvasNodes(view);
  const edges = useMemo(() => view.wires.map(toCanvasEdge), [view]);
  const flow = useReactFlow<CanvasNode>();
  const area = useRef<HTMLDivElement>(null);
  const pointer = useRef<PatchPosition | null>(null);
  /* Where the node picked in the catalog goes; the catalog is open while this is set. */
  const [adding, setAdding] = useState<Placement | null>(null);

  /* Leaving the patch closes the catalog. */
  if (!active && adding) setAdding(null);

  const openCatalogAt = (point: PatchPosition) => setAdding(placementAt(view, flow.screenToFlowPosition(point)));

  const handlers = useMemo(() => ({
    onUndo: () => editing?.undo(),
    onRedo: () => editing?.redo(),
    onDelete: () => editing?.remove(flow.getNodes().filter((node) => node.selected).map((node) => node.id)),
    /* At the pointer if it is over the canvas, else in the middle of it. */
    onAdd: () => {
      const bounds = area.current!.getBoundingClientRect();
      const middle = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      setAdding(placementAt(view, flow.screenToFlowPosition(pointer.current ?? middle)));
    },
  }), [editing, flow, view]);
  usePatchShortcuts(active && editing !== null && adding === null, handlers);

  /* A click on empty canvas first drops a selection. */
  const onPaneClick = (event: MouseEvent) => {
    if (editing && !flow.getNodes().some((node) => node.selected)) openCatalogAt({ x: event.clientX, y: event.clientY });
  };

  /* React Flow also reports the drag of a selection rectangle here. */
  const onDragStop = (dragged: CanvasNode[]) => editing?.move(movesOf(view, dragged));

  const pick = (template: NodeTemplate) => {
    const id = editing?.add(template, adding!);
    if (id) selectOnly(id);
    setAdding(null);
  };

  return (
    <div
      className={`patch-canvas ${editing ? 'editable' : ''}`}
      ref={area}
      onPointerMove={(event) => (pointer.current = { x: event.clientX, y: event.clientY })}
      onPointerLeave={() => (pointer.current = null)}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        onNodesChange={onNodesChange}
        onPaneClick={onPaneClick}
        onNodeDragStop={(_event, _node, dragged) => onDragStop(dragged)}
        fitView
        fitViewOptions={FIT_OPTIONS}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        nodesDraggable={editing !== null}
        elementsSelectable={editing !== null}
        nodeDragThreshold={DRAG_THRESHOLD}
        selectionMode={SelectionMode.Full}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        disableKeyboardA11y
        deleteKeyCode={null}
        selectionKeyCode={editing ? 'Shift' : null}
        multiSelectionKeyCode={editing ? MULTI_SELECTION_KEYS : null}
        panActivationKeyCode={null}
      >
        {grid && <Background variant={BackgroundVariant.Dots} gap={20} color="var(--node-border)" />}
      </ReactFlow>
      <ZoomControls grid={grid} onToggleGrid={() => setGrid((current) => !current)} />
      {editing && adding && (
        <NodeCatalog catalog={editing.catalog} onPick={pick} onClose={() => setAdding(null)} />
      )}
    </div>
  );
}

/* The nodes of the view, with what React Flow keeps on them: selection, measures and drag positions. */
function useCanvasNodes(view: PatchView) {
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>(view.nodes.map(toCanvasNode));
  const nextSelection = useRef<string | null>(null);

  useLayoutEffect(() => {
    const selected = nextSelection.current;
    nextSelection.current = null;
    setNodes((current) => view.nodes.map((nodeView) => {
      const previous = current.find((node) => node.id === nodeView.id);
      return {
        ...toCanvasNode(nodeView),
        ...(previous?.measured && { measured: previous.measured }),
        selected: selected ? nodeView.id === selected : previous?.selected ?? false,
      };
    }));
  }, [view, setNodes]);

  /* Applies with the next change of the view, which is the one that brings the node. */
  const selectOnly = (id: string) => (nextSelection.current = id);

  return { nodes, onNodesChange, selectOnly };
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
      <strong>{view.caption}</strong>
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
    /* Clicks on the inside of a region are clicks on the canvas; its header selects and drags it. */
    ...(view.isRegion && { style: { pointerEvents: 'none' as const } }),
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
