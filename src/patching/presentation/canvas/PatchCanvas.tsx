import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useUpdateNodeInternals,
  useViewport,
  type Connection,
  type Edge,
  type FinalConnectionState,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { NewNodeCable, NodeMove, PatchCheck, Placement } from '../../application/PatchService';
import type { Position as PatchPosition } from '../../domain/Layout';
import type { Catalog } from '../../domain/Catalog';
import type { Diagnostic } from '../../domain/Diagnostic';
import type { NodeTemplate } from '../../domain/NodeTemplate';
import type { PortDescription } from '../../domain/Catalog';
import type { DefaultValue, Edge as PatchEdge, MergeNode, ModulationBound, Parameter, PortReference } from '../../domain/Patch';
import { isLaneCount, type InputTarget, type ParameterSettings } from '../../domain/PatchEditing';
import { fittingPort, type LooseCable, type PortSide } from '../../domain/Ports';
import { NodeCatalog } from '../catalog/NodeCatalog';
import { NumberValue } from './NumberValue';
import { ParameterDialog } from '../parameters/ParameterDialog';
import { ParameterList } from '../parameters/ParameterList';
import type { ParameterPlayer } from '../parameters/ParameterPlayer';
import { markPatch, nodesConcerned, type PatchMarks } from '../diagnostics/patchMarks';
import { MERGE_SLOT_HEIGHT, MERGE_WIDTH } from '../view/patchLayout';
import { inMergeSection, movesOf, placementAt } from './patchPlacement';
import {
  modulatedPort,
  modulationHandle,
  type ModulationView,
  PORT_SECTION_WIDTH,
  portKey,
  portsCompleting,
  type NodeView,
  type PatchView,
  type PortView,
  type ValueView,
  type WireView,
} from '../view/PatchView';
import { ProblemList } from '../diagnostics/ProblemList';
import { useCableTooltip } from '../tooltips/useCableTooltip';
import { usePatchShortcuts } from '../shortcuts/usePatchShortcuts';
import { usePortTooltip } from '../tooltips/usePortTooltip';

type CanvasNode = Node<{ view: NodeView }>;
type CanvasEdge = Edge<{ wire: WireView }>;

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
  setMergeMode: (id: string, mode: MergeNode['mode']) => void;
  setLanes: (id: string, lanes: number) => void;
  connect: (from: PortReference, to: InputTarget) => void;
  modulate: (
    from: PortReference,
    to: PortReference,
    startValue: DefaultValue | undefined,
    sourceRange: PortDescription['range'],
  ) => void;
  setOffset: (cable: PatchEdge, bound: ModulationBound, offset: number) => void;
  setDefault: (port: PortReference, value: DefaultValue | undefined) => void;
  exposeParameter: (port: PortReference, settings: ParameterSettings) => void;
  removeParameter: (port: PortReference) => void;
  /** Returns the id of the new node. */
  addConnected: (template: NodeTemplate, placement: Placement, cable: NewNodeCable) => string | null;
  remove: (ids: string[], cables: PatchEdge[]) => void;
  undo: () => void;
  redo: () => void;
  revert: () => void;
}

interface PatchCanvasProps {
  view: PatchView;
  /** The parameters of the patch. */
  parameters: readonly Parameter[];
  player: ParameterPlayer;
  check: PatchCheck;
  /** `null` if the patch can only be looked at. */
  editing: PatchEditing | null;
  /** Whether the patch is in front, so that keys are meant for it. */
  active: boolean;
}

/** Where the node picked in the catalog goes, and the cable it is to be connected to. */
interface Adding {
  placement: Placement;
  cable?: LooseCable;
  /** Only merges are offered: for a merge section, or to replace a merge. */
  mergesOnly?: boolean;
  /** The merge node whose unit the picked one replaces. */
  replaced?: NodeView;
}

/** What the nodes need to know about the editing that is going on. */
interface Interaction {
  /** Where the errors of the patch are. */
  marks: PatchMarks;
  /** The ports that can take the cable being drawn; `null` while none is drawn. */
  completing: ReadonlySet<string> | null;
  connectable: boolean;
  /** `null` if merges cannot be replaced. */
  startReplacing: ((merge: NodeView) => void) | null;
  /** Opens the parameter of an input; `null` if parameters can't be changed. */
  startExposing: ((port: PortReference) => void) | null;
  /** `null` if values cannot be changed. */
  editing: PatchEditing | null;
}

const InteractionContext = createContext<Interaction>({
  marks: { nodes: new Map(), ports: new Map(), unconnected: new Set(), wires: new Set() },
  completing: null,
  connectable: false,
  startReplacing: null,
  startExposing: null,
  editing: null,
});

/**
 * The patch on a canvas that can be panned and zoomed. With `editing`, a click on empty canvas
 * opens the catalog, nodes can be selected, moved and deleted, cables can be drawn
 * between ports and removed, values of inputs and offsets of modulations can be changed, and inputs
 * can be made parameters. The parameters are listed, to be turned while the instrument plays.
 * The errors of the patch are marked where they are and listed.
 */
export function PatchCanvas(props: PatchCanvasProps) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  );
}

function Flow({ view, parameters, player, check, editing, active }: PatchCanvasProps) {
  const [grid, setGrid] = useState(false);
  const { nodes, onNodesChange, selectOnly } = useCanvasNodes(view);
  const marks = useMemo(() => markPatch(view, check.diagnostics), [view, check]);
  const { edges, onEdgesChange } = useCanvasEdges(view, marks);
  const flow = useReactFlow<CanvasNode>();
  const area = useRef<HTMLDivElement>(null);
  const pointer = useRef<PatchPosition | null>(null);
  /* The catalog is open while this is set. */
  const [adding, setAdding] = useState<Adding | null>(null);
  const [loose, setLoose] = useState<LooseCable | null>(null);
  /* The input whose parameter is open. */
  const [exposing, setExposing] = useState<PortReference | null>(null);
  const slots = useMemo(() => parameterSlots(view), [view]);
  const exposed = exposing === null ? undefined : slots.get(exposing);
  const cableTooltip = useCableTooltip(view.wires);

  /* Leaving the patch closes the catalog and the parameter. */
  if (!active && adding) setAdding(null);
  if (!active && exposing !== null) setExposing(null);

  /* What the catalog is opened for at a point of the screen. */
  const addingAt = useCallback((point: PatchPosition, cable?: LooseCable): Adding => {
    const position = flow.screenToFlowPosition(point);
    return {
      placement: placementAt(view, position),
      mergesOnly: inMergeSection(view, position),
      ...(cable && { cable }),
    };
  }, [flow, view]);

  const handlers = useMemo(() => ({
    onUndo: () => editing?.undo(),
    onRedo: () => editing?.redo(),
    onRevert: () => editing?.revert(),
    onDelete: () => editing?.remove(
      flow.getNodes().filter((node) => node.selected).map((node) => node.id),
      view.wires.filter((wire) => flow.getEdge(wire.id)?.selected).map((wire) => wire.edge),
    ),
    /* At the pointer if it is over the canvas, else in the middle of it. */
    onAdd: () => {
      const bounds = area.current!.getBoundingClientRect();
      const middle = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      setAdding(addingAt(pointer.current ?? middle));
    },
  }), [addingAt, editing, flow, view]);
  usePatchShortcuts(active && editing !== null && adding === null && !exposed, handlers);

  const interaction = useMemo<Interaction>(() => ({
    marks,
    completing: loose && portsCompleting(view, loose),
    connectable: editing !== null,
    startReplacing: editing && ((merge: NodeView) =>
      setAdding({ placement: { container: null, position: merge }, mergesOnly: true, replaced: merge })),
    startExposing: editing && setExposing,
    editing,
  }), [view, marks, loose, editing]);

  /* A click on empty canvas first drops a selection. */
  const onPaneClick = (event: MouseEvent) => {
    const hasSelection = [...flow.getNodes(), ...flow.getEdges()].some((element) => element.selected);
    if (editing && !hasSelection) setAdding(addingAt({ x: event.clientX, y: event.clientY }));
  };

  /* React Flow also reports the drag of a selection rectangle here. */
  const onDragStop = (dragged: CanvasNode[]) => editing?.move(movesOf(view, dragged));

  const onConnect = ({ source, sourceHandle, target, targetHandle }: Connection) => {
    const from = portKey(source, sourceHandle!);
    const modulated = modulatedPort(targetHandle!);
    if (modulated !== null) {
      const unitDefault = findPort(view, target, 'input', modulated)?.value?.unitDefault;
      const sourceRange = findPort(view, source, 'output', sourceHandle!)?.range;
      editing?.modulate(from, portKey(target, modulated), unitDefault, sourceRange);
      return;
    }
    const port = findPort(view, target, 'input', targetHandle!);
    editing?.connect(from, {
      reference: portKey(target, targetHandle!),
      variadic: port?.variadic ?? false,
    });
  };

  /* A cable dropped on empty canvas asks for a node to connect it to. */
  const onConnectEnd = (event: globalThis.MouseEvent | TouchEvent, connection: FinalConnectionState) => {
    setLoose(null);
    const droppedOnCanvas = (event.target as Element).classList.contains('react-flow__pane');
    if (!droppedOnCanvas || connection.toHandle || !connection.fromHandle) return;

    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    const cable = looseCable(view, connection.fromHandle.nodeId, connection.fromHandle.type, connection.fromHandle.id!);
    if (cable) setAdding(addingAt({ x: point.clientX, y: point.clientY }, cable));
  };

  const pick = (template: NodeTemplate) => {
    const { placement, cable, replaced } = adding!;
    if (replaced && template.kind === 'merge') {
      editing?.setMergeMode(replaced.id, template.mode);
    } else {
      const id = cable
        ? editing?.addConnected(template, placement, newNodeCable(template, editing.catalog, cable))
        : editing?.add(template, placement);
      if (id) selectOnly(id);
    }
    setAdding(null);
  };

  const show = (diagnostic: Diagnostic) => void flow.fitView({
    ...FIT_OPTIONS,
    nodes: nodesConcerned(view, diagnostic).map((id) => ({ id })),
  });

  return (
    <div
      className={`patch-canvas ${editing ? 'editable' : ''} ${loose ? 'connecting' : ''}`}
      ref={area}
      onPointerMove={(event) => (pointer.current = { x: event.clientX, y: event.clientY })}
      onPointerLeave={() => (pointer.current = null)}
      onPointerDown={cableTooltip.hide}
      onWheel={cableTooltip.hide}
    >
      <InteractionContext.Provider value={interaction}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onEdgeMouseEnter={(event, edge) => cableTooltip.hover(event, edge.id)}
          onEdgeMouseMove={(event, edge) => cableTooltip.hover(event, edge.id)}
          onEdgeMouseLeave={cableTooltip.hide}
          onPaneClick={onPaneClick}
          onNodeDragStop={(_event, _node, dragged) => onDragStop(dragged)}
          onConnectStart={(_event, { nodeId, handleId, handleType }) =>
            setLoose(looseCable(view, nodeId!, handleType!, handleId!))}
          connectionLineStyle={{ stroke: cableColor(loose?.stream.kind) }}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          isValidConnection={({ target, targetHandle, source, sourceHandle }) => {
            const cable = looseCable(view, source, 'source', sourceHandle!);
            return cable !== null && portsCompleting(view, cable).has(portKey(target, targetHandle!));
          }}
          fitView
          fitViewOptions={FIT_OPTIONS}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          nodesDraggable={editing !== null}
          elementsSelectable={editing !== null}
          nodeDragThreshold={DRAG_THRESHOLD}
          selectionMode={SelectionMode.Full}
          nodesConnectable={editing !== null}
          connectOnClick={false}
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
      </InteractionContext.Provider>
      {cableTooltip.element}
      <ProblemList check={check} canShow={(diagnostic) => nodesConcerned(view, diagnostic).length > 0} onShow={show} />
      <ParameterList
        parameters={parameters}
        slots={slots}
        player={player}
        editing={editing && { edit: setExposing, remove: editing.removeParameter }}
      />
      {editing && exposed && (
        <ParameterDialog
          key={exposed.port}
          slot={exposed}
          suggestedName={suggestedName(view, exposed.port)}
          onApply={(settings) => {
            editing.exposeParameter(exposed.port, settings);
            setExposing(null);
          }}
          onRemove={() => {
            editing.removeParameter(exposed.port);
            setExposing(null);
          }}
          onClose={() => setExposing(null)}
        />
      )}
      <ZoomControls grid={grid} onToggleGrid={() => setGrid((current) => !current)} />
      {editing && adding && (
        <NodeCatalog
          catalog={editing.catalog}
          offers={(template) => isOffered(template, editing.catalog, adding)}
          onPick={pick}
          onClose={() => setAdding(null)}
        />
      )}
    </div>
  );
}

function findPort(view: PatchView, nodeId: string, side: PortSide, portId: string): PortView | undefined {
  const node = view.nodes.find((candidate) => candidate.id === nodeId);
  return (side === 'input' ? node?.inputs : node?.outputs)?.find((port) => port.id === portId);
}

/* The inputs that are or can become parameters, by `node.port`. */
function parameterSlots(view: PatchView) {
  return new Map(view.nodes.flatMap((node) => node.inputs.flatMap((port) =>
    (port.parameter ? [[port.parameter.port, port.parameter] as const] : []))));
}

/* E.g. "sine frequency". */
function suggestedName(view: PatchView, reference: PortReference): string {
  const node = view.nodes.find((candidate) => candidate.inputs.some((port) => port.parameter?.port === reference));
  const port = node?.inputs.find((candidate) => candidate.parameter?.port === reference);
  return `${node?.caption} ${port?.name}`;
}

/* The cable that hangs on a handle of the canvas: a `source` is an output, a `target` an input. */
function looseCable(view: PatchView, nodeId: string, type: 'source' | 'target', portId: string): LooseCable | null {
  const side: PortSide = type === 'source' ? 'output' : 'input';
  const port = findPort(view, nodeId, side, portId);
  if (!port) return null;
  return {
    reference: portKey(nodeId, portId),
    side,
    stream: port.stream,
    ...(port.variadic && { variadic: true }),
  };
}

function isOffered(template: NodeTemplate, catalog: Catalog, { cable, mergesOnly, replaced }: Adding): boolean {
  if (mergesOnly && template.kind !== 'merge') return false;
  if (replaced && template.kind === 'merge') return template.mode !== replaced.mergeMode;
  return !cable || fittingPort(template, catalog, cable) !== null;
}

/* The catalog only offers templates with a fitting port. */
function newNodeCable(template: NodeTemplate, catalog: Catalog, loose: LooseCable): NewNodeCable {
  const port = fittingPort(template, catalog, loose)!;
  if (loose.side === 'output') {
    return { port: port.name, variadic: port.arity === 'variadic', from: loose.reference };
  }
  return { port: port.name, to: { reference: loose.reference, variadic: loose.variadic ?? false } };
}

/* The nodes of the view, with what React Flow keeps on them: selection, measures and drag positions. */
function useCanvasNodes(view: PatchView) {
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>(view.nodes.map(toCanvasNode));
  const updateNodeInternals = useUpdateNodeInternals();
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
    /* Ports can change without the node changing its size, which React Flow would not notice. */
    updateNodeInternals(view.nodes.map((node) => node.id));
  }, [view, setNodes, updateNodeInternals]);

  /* Applies with the next change of the view, which is the one that brings the node. */
  const selectOnly = (id: string) => (nextSelection.current = id);

  return { nodes, onNodesChange, selectOnly };
}

/* The wires of the view, which keep their selection while the patch changes around them. */
function useCanvasEdges(view: PatchView, marks: PatchMarks) {
  const [edges, setEdges, onEdgesChange] = useEdgesState<CanvasEdge>(view.wires.map((wire) => toCanvasEdge(wire, marks)));

  useLayoutEffect(() => {
    setEdges((current) => view.wires.map((wire) => ({
      ...toCanvasEdge(wire, marks),
      selected: current.find((edge) => edge.id === wire.id)?.selected ?? false,
    })));
  }, [view, marks, setEdges]);

  return { edges, onEdgesChange };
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
  const { marks } = useContext(InteractionContext);

  return (
    <div className={`node ${marks.nodes.has(view.id) ? 'faulty' : ''}`}>
      <NodeHeader view={view} />
      {view.inputs.map((port) => <PortPin key={port.id} nodeId={view.id} port={port} side="in" />)}
      {view.outputs.map((port) => <PortPin key={port.id} nodeId={view.id} port={port} side="out" />)}
    </div>
  );
}

/* Signals enter a region through the entrance at its left and leave it through the merges at its
   right. Clicks on both sections go through to the canvas. */
function RegionBox({ data: { view } }: NodeProps<CanvasNode>) {
  const { marks, editing } = useContext(InteractionContext);
  const { left, slotY } = view.mergeSection!;

  return (
    <div className={`region ${marks.nodes.has(view.id) ? 'faulty' : ''}`}>
      <NodeHeader view={view} />
      {view.inputs.length + view.outputs.length > 0 && (
        <div className="region-section entrance" style={{ width: PORT_SECTION_WIDTH }}>
          <span>IN</span>
        </div>
      )}
      <div className="region-section merges" style={{ left }}>
        <span>MERGE</span>
      </div>
      {editing && (
        <div className="merge-slot" style={{ left: left + 16, width: MERGE_WIDTH, top: slotY, height: MERGE_SLOT_HEIGHT }}>
          ＋ merge
        </div>
      )}
      {view.inputs.map((port) => <PortPin key={port.id} nodeId={view.id} port={port} side="in" />)}
      {view.outputs.map((port) => <PortPin key={port.id} nodeId={view.id} port={port} side="lane" />)}
    </div>
  );
}

function NodeHeader({ view }: { view: NodeView }) {
  const { marks, startReplacing } = useContext(InteractionContext);

  return (
    <header title={marks.nodes.get(view.id)}>
      <strong>{view.caption}</strong>
      {view.lanes !== undefined && <Lanes id={view.id} lanes={view.lanes} />}
      {view.mergeMode && startReplacing && (
        <button
          type="button"
          className="replace nodrag nopan"
          aria-label={`Replace ${view.id}`}
          title="Replace the merge unit"
          onClick={(event) => {
            event.stopPropagation();
            startReplacing(view);
          }}
        >
          ⇄
        </button>
      )}
    </header>
  );
}

/* The number of lanes of a region, changed in place. */
function Lanes({ id, lanes }: { id: string; lanes: number }) {
  const { editing } = useContext(InteractionContext);

  return (
    <span className="lanes">
      {editing ? (
        <NumberValue
          label={`Lanes of ${id}`}
          text={String(lanes)}
          initial={String(lanes)}
          accepts={isLaneCount}
          onCommit={(number) => number !== undefined && editing.setLanes(id, number)}
        />
      ) : lanes}
      {' '}{lanes === 1 ? 'lane' : 'lanes'}
    </span>
  );
}

/* A `lane` pin is an output of a region, which sits on the inner side of its entrance and points at
   its nodes. */
function PortPin({ nodeId, port, side }: { nodeId: string; port: PortView; side: 'in' | 'out' | 'lane' }) {
  const { completing, connectable, marks, startExposing } = useContext(InteractionContext);
  const problem = marks.ports.get(portKey(nodeId, port.id));
  const faulty = problem === undefined ? '' : 'faulty';
  const connector = [
    port.connector,
    port.parameter?.parameter && 'exposed',
    port.modulations && 'modulated',
    marks.unconnected.has(portKey(nodeId, port.id)) && 'unconnected',
  ].filter(Boolean).join(' ');
  const tooltip = usePortTooltip(port.info, problem, side === 'in' ? 'left' : 'right');
  const fit = completing && (completing.has(portKey(nodeId, port.id)) ? 'fits' : 'misfit');
  /* A lane pin is centered on the edge of the entrance. */
  const style: CSSProperties = {
    top: port.offsetY,
    ...(side === 'lane' && { left: PORT_SECTION_WIDTH, right: 'auto', transform: 'translate(-50%, -50%)' }),
  };

  return (
    <>
      <span
        className={`port-name ${side} ${fit ?? ''} ${faulty}`}
        style={{ top: port.offsetY, ...(side === 'lane' && { left: PORT_SECTION_WIDTH - 10 }) }}
        {...tooltip.anchor}
      >
        {port.parameter && startExposing ? (
          <button
            type="button"
            className="port-label nodrag nopan"
            aria-label={`Parameter of ${port.parameter.port}`}
            onClick={(event) => {
              event.stopPropagation();
              startExposing(port.parameter!.port);
            }}
          >
            {port.name}
          </button>
        ) : port.name}
        {port.value && <PortValue reference={portKey(nodeId, port.id)} value={port.value} />}
      </span>
      <Handle
        id={port.id}
        type={side === 'in' ? 'target' : 'source'}
        position={side === 'in' ? Position.Left : Position.Right}
        className={`port ${connector} ${fit ?? ''}`}
        style={style}
        {...tooltip.anchor}
        isConnectable={connectable}
      />
      {port.modulatable && connectable && <ModulationTarget nodeId={nodeId} port={port} />}
      {port.modulations?.map((modulation) => (
        <ModulationRow key={modulation.edge.from} modulation={modulation} />
      ))}
      {tooltip.element}
    </>
  );
}

/* Where a cable is dropped to modulate an input instead of feeding it. Shown while one is drawn. */
function ModulationTarget({ nodeId, port }: { nodeId: string; port: PortView }) {
  const { completing } = useContext(InteractionContext);
  const id = modulationHandle(port.id);
  const offered = completing?.has(portKey(nodeId, id));

  return (
    <Handle
      id={id}
      type="target"
      position={Position.Left}
      className={`modulation-target ${offered ? 'fits' : ''}`}
      style={{ top: port.offsetY }}
      title={`Modulate ${port.name}`}
      isConnectableStart={false}
    >
      ~
    </Handle>
  );
}

/* One modulation of an input: where it comes from and how far it moves the value. */
function ModulationRow({ modulation: { edge, low, high, offsetY } }: { modulation: ModulationView }) {
  const { editing } = useContext(InteractionContext);

  return (
    <div className="modulation-row" style={{ top: offsetY }}>
      <span className="modulation-source" title={edge.from}>{edge.from}</span>
      {([['low', low], ['high', high]] as const).map(([bound, offset]) => (editing ? (
        <NumberValue
          key={bound}
          label={`${bound === 'low' ? 'Low' : 'High'} offset of ${edge.from} on ${edge.to}`}
          text={String(offset)}
          initial={String(offset)}
          onCommit={(number) => number !== undefined && editing.setOffset(edge, bound, number)}
        />
      ) : <span key={bound} className="port-value set">{offset}</span>))}
    </div>
  );
}

function PortValue({ reference, value }: { reference: PortReference; value: ValueView }) {
  const { editing } = useContext(InteractionContext);
  const text = value.current === undefined ? '–' : String(value.current);
  const className = `port-value ${value.isSet ? 'set' : ''}`;

  if (!editing) return <span className={className}>{text}</span>;

  if (value.type === 'boolean') {
    return (
      <button
        type="button"
        className={`${className} nodrag nopan`}
        aria-label={`Value of ${reference}`}
        onClick={(event) => {
          event.stopPropagation();
          editing.setDefault(reference, nextBoolean(value));
        }}
      >
        {text}
      </button>
    );
  }

  return (
    <NumberValue
      label={`Value of ${reference}`}
      className={className}
      text={text}
      initial={value.isSet ? String(value.current) : ''}
      onCommit={(number) => editing.setDefault(reference, number)}
    />
  );
}

/* A click switches the value; arriving at the default of the unit takes it out of the patch. */
function nextBoolean({ current, unitDefault, isSet }: ValueView): boolean | undefined {
  if (unitDefault !== undefined) return !current === unitDefault ? undefined : !current;
  if (!isSet) return true;
  return current === true ? false : undefined;
}

const NODE_TYPES = { unit: UnitBox, region: RegionBox };

/* The color of a cable by what it carries; neutral while that is not determined. */
function cableColor(kind: WireView['kind']): string {
  return kind === 'event' || kind === 'signal' || kind === 'parameter' ? `var(--cable-${kind})` : 'var(--muted)';
}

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
    /* The merges of a region have their place in its merge section. */
    ...(view.mergeMode && view.parentId !== undefined && { draggable: false }),
    data: { view },
  };
}

function toCanvasEdge(wire: WireView, marks: PatchMarks): CanvasEdge {
  return {
    id: wire.id,
    data: { wire },
    source: wire.source,
    sourceHandle: wire.sourcePort,
    target: wire.target,
    targetHandle: wire.targetPort,
    className: [wire.kind, wire.isModulation && 'modulation', marks.wires.has(wire.id) && 'faulty'].filter(Boolean).join(' '),
  };
}
