import type { PortRanges } from '../../domain/Analysis';
import type { Catalog, PortDescription } from '../../domain/Catalog';
import type { PatchLayout } from '../../domain/Layout';
import {
  allNodes,
  isModulation,
  parsePortReference,
  type DefaultValue,
  type Edge,
  type MergeNode,
  type Parameter,
  type PatchDocument,
  type PatchNode,
  type Port,
  type PortReference,
  type RegionNode,
} from '../../domain/Patch';
import {
  completes,
  describeNode,
  outputStreams,
  streamOf,
  type LooseCable,
  type PortSide,
  type Stream,
} from '../../domain/Ports';
import { acceptsModulation, canModulate, valueInputOf, type ValueInput } from '../../domain/Values';
import { displayName, portDisplayName, withoutIndex } from './displayName';
import {
  FRAME_PADDING,
  layoutPatch,
  MERGE_SECTION_WIDTH,
  MERGE_WIDTH,
  ROW_GAP,
  type Box,
  type Frame,
  type Size,
} from './patchLayout';
import { cableInfo, portInfo, type PortInfo } from './portInfo';

/* View model of the patch editor: the nodes with their ports and regions, and the wires between them.
   Positions come from the layout of the patch; those it does not name are computed.
   Pure functions. */

const MODULATION_SUFFIX = '~';
export const NODE_WIDTH = 208;
const HEADER_HEIGHT = 40;
const PORT_ROW_HEIGHT = 24;
const NODE_PADDING = 8;
/** The entrance of a region at its left side: its inputs, and the ports it offers to its nodes, such
    as the voice of `poly`. */
export const PORT_SECTION_WIDTH = 176;
/** The room for the titles of the sections of a region, between its header and their content. */
const SECTION_TITLE_HEIGHT = 12;
/** The room an empty region offers, so that nodes can be put into it. */
const EMPTY_REGION_HEIGHT = 120;

export interface PatchView {
  /** Regions come before the nodes inside of them. */
  nodes: NodeView[];
  wires: WireView[];
}

export interface NodeView extends Box {
  id: string;
  /** The enclosing region; `x` and `y` are relative to it. */
  parentId?: string;
  isRegion: boolean;
  /** Regions only: the top left corner of the room for their nodes. */
  contentOrigin?: { x: number; y: number };
  /** Regions only: where the merge section starts, and where its free place is. */
  mergeSection?: { left: number; slotY: number };
  /** Regions only. */
  lanes?: number;
  /** Merges only. */
  mergeMode?: MergeNode['mode'];
  caption: string;
  inputs: PortView[];
  /** The outputs of a region face its inside, from the right side of its entrance. */
  outputs: PortView[];
}

export interface PortView {
  id: string;
  name: string;
  /** What an output provides, or what an input takes. */
  stream: Stream;
  /** What shape and color of the connector show: that of the cable at an input, else that of the
      port; absent while it is not determined. */
  connector?: ConnectorKind;
  /** What the editor tells about the port. */
  info: PortInfo;
  variadic?: boolean;
  /** The value of an input without a cable; absent if it takes none. */
  value?: ValueView;
  /** Set for an input that is a parameter or can become one. */
  parameter?: ParameterSlot;
  /** Set for an input that modulations can lead to. */
  modulatable?: boolean;
  /** The modulations of an input, each shown in a row of its own below the port. */
  modulations?: ModulationView[];
  /** The range of an output: as the compiler derived it, else as the catalog declares it. */
  range?: PortDescription['range'];
  /** Vertical position relative to the node. */
  offsetY: number;
}

export type ConnectorKind = 'event' | 'signal' | 'parameter';

export interface ModulationView {
  /** The edge of the patch that the row shows. */
  edge: Edge;
  low: number;
  high: number;
  /** Vertical position of the row relative to the node. */
  offsetY: number;
}

export interface ValueView {
  type: ValueInput;
  /** What applies: the value of the patch, else that of the unit; absent if there is neither. */
  current?: DefaultValue;
  /** The default of the unit. */
  unitDefault?: DefaultValue;
  /** Whether the patch sets the value. */
  isSet: boolean;
}

export interface ParameterSlot {
  port: PortReference;
  type: ValueInput;
  /** Absent while the port is not a parameter. */
  parameter?: Parameter;
  /** The value a parameter of the port starts at: that of the patch, else that of the unit. */
  start?: DefaultValue;
  /** The range of the port; `null` is an open side. */
  portRange: NonNullable<PortDescription['range']>;
}

export interface WireView {
  id: string;
  source: string;
  sourcePort: string;
  target: string;
  targetPort: string;
  kind?: PortDescription['kind'];
  isModulation: boolean;
  /** The edge of the patch that the wire draws. */
  edge: Edge;
  /** What the editor tells about the cable. */
  info: PortInfo;
}

interface Cable {
  from: Port;
  to: Port;
  isModulation: boolean;
  edge: Edge;
}

export interface ViewOptions {
  /** Gives every variadic input that has connections a free row for another one. */
  openInputs?: boolean;
  /** What the compiler derived for the ports. */
  ranges?: PortRanges;
}

type ListedPort = Omit<PortView, 'offsetY' | 'info' | 'modulations'> & { modulations?: Omit<ModulationView, 'offsetY'>[] };

type DescribedPort = ListedPort & { info: PortInfo; connector?: ConnectorKind };

interface NodePorts {
  inputs: PortView[];
  outputs: PortView[];
}

export function toPatchView(
  patch: PatchDocument,
  catalog: Catalog,
  layout: PatchLayout | null = null,
  options: ViewOptions = {},
): PatchView {
  const patchNodes = allNodes(patch);
  const cables = readCables(patch, new Set(patchNodes.map(node => node.id)));
  const streams = outputStreams(patch, catalog);
  const ports = new Map(patchNodes.map(node => [node.id, portsOf(node, patch, catalog, cables, streams, options)]));
  const boxes = layoutPatch(patch.nodes, cables.map(({ from, to }) => ({ from: from.node, to: to.node })), {
    unit: node => unitSize(node, ports.get(node.id)!),
    region: node => regionFrame(ports.get(node.id)!),
  }, layout);
  const parents = parentsOf(patchNodes);
  const captions = new Map(patchNodes.map(node => [node.id, captionOf(node, catalog)]));
  const nodesById = new Map(patchNodes.map(node => [node.id, node]));

  return {
    nodes: patchNodes.map(node => ({
      id: node.id,
      ...(parents.has(node.id) && { parentId: parents.get(node.id) }),
      isRegion: node.kind === 'region',
      ...(node.kind === 'region' && {
        lanes: node.lanes,
        contentOrigin: contentOrigin(ports.get(node.id)!),
        mergeSection: mergeSection(node, boxes, contentOrigin(ports.get(node.id)!)),
      }),
      ...(node.kind === 'merge' && { mergeMode: node.mode }),
      caption: captions.get(node.id)!,
      ...boxes.get(node.id)!,
      ...ports.get(node.id)!,
    })),
    wires: cables.map(cable => {
      const { from, to, isModulation: modulates, edge } = cable;
      const output = ports.get(from.node)!.outputs.find(port => port.id === portName(from));
      return {
        id: `${from.node}.${portName(from)}${modulates ? '~>' : '->'}${to.node}.${portName(to)}`,
        source: from.node,
        sourcePort: portName(from),
        target: to.node,
        targetPort: portName(to),
        kind: output?.stream.kind,
        isModulation: modulates,
        edge,
        info: infoOfCable(cable, captions, output, describeNode(nodesById.get(from.node)!, catalog)?.outputs ?? []),
      };
    }),
  };
}

/** The ports, as `node.port` handles, that can take the other end of a loose cable. */
export function portsCompleting(view: PatchView, loose: LooseCable): ReadonlySet<string> {
  return new Set(view.nodes.flatMap(node => [
    ...node.inputs.filter(port => completes(loose, 'input', port.stream)).map(port => portKey(node.id, port.id)),
    ...node.inputs
      .filter(port => port.modulatable && loose.side === 'output' && canModulate(loose.stream))
      .map(port => portKey(node.id, modulationHandle(port.id))),
    ...node.outputs.filter(port => completes(loose, 'output', port.stream)).map(port => portKey(node.id, port.id)),
  ]));
}

/** The id of the second target of an input, which takes modulations. */
export function modulationHandle(portId: string): string {
  return `${portId}${MODULATION_SUFFIX}`;
}

/** The input a modulation target belongs to, `null` for the id of a port. */
export function modulatedPort(handleId: string): string | null {
  return handleId.endsWith(MODULATION_SUFFIX) ? handleId.slice(0, -MODULATION_SUFFIX.length) : null;
}

export function portKey(nodeId: string, portId: string): string {
  return `${nodeId}.${portId}`;
}

/* Edges that don't name two existing nodes can't be drawn. */
function readCables(patch: PatchDocument, nodeIds: Set<string>): Cable[] {
  return (patch.edges ?? []).flatMap(edge => {
    const from = parsePortReference(edge.from);
    const to = parsePortReference(edge.to);
    return from && to && nodeIds.has(from.node) && nodeIds.has(to.node)
      ? [{ from, to, isModulation: isModulation(edge), edge }]
      : [];
  });
}

/* The ports the catalog names, and those that have a cable without being named, e.g. of an unknown unit. */
function portsOf(
  node: PatchNode,
  patch: PatchDocument,
  catalog: Catalog,
  cables: Cable[],
  streams: (reference: string) => Stream,
  { openInputs = false, ranges }: ViewOptions,
): NodePorts {
  const description = describeNode(node, catalog);
  const connectedInputs = cables.filter(cable => cable.to.node === node.id).map(cable => cable.to);
  const connectedOutputs = cables.filter(cable => cable.from.node === node.id).map(cable => cable.from);
  const inputs = listPorts(description?.inputs ?? [], connectedInputs, openInputs, port => valueSlots(node, port, patch))
    .map(port => withValue(port, node, patch, description?.inputs ?? [], cables))
    .map(port => withModulations(port, node, cables))
    .map(port => {
      /* The inputs of a merge carry what its output provides. */
      const stream = node.kind === 'merge' ? streams(portKey(node.id, 'out')) : port.stream;
      const source = cables.find(cable => !cable.isModulation && cable.to.node === node.id && portName(cable.to) === port.id);
      const carried = source ? streams(portKey(source.from.node, portName(source.from))) : stream;
      return withConnector(withInfo(port, 'input', stream, description?.inputs ?? []), carried);
    });
  const outputs = listPorts(description?.outputs ?? [], connectedOutputs, false, () => null)
    .map(port => ({ ...port, stream: streams(portKey(node.id, port.id)) }))
    .map(port => withRange(port, description?.outputs ?? [], ranges?.outputs[portKey(node.id, port.id)]))
    .map(port => withConnector(withInfo(port, 'output', port.stream, description?.outputs ?? []), port.stream));
  /* A region has both on its left side, its outputs below its inputs. */
  const firstOutputRow = node.kind === 'region' ? inputs.length : 0;

  const top = node.kind === 'region' ? HEADER_HEIGHT + SECTION_TITLE_HEIGHT : HEADER_HEIGHT;

  const inputViews = inputRows(inputs, top);
  /* Outputs stand beside the ports of inputs, never beside their modulations, which need the width. */
  return { inputs: inputViews, outputs: outputRows(outputs, top, firstOutputRow, inputViews) };
}

function infoOfCable(
  { from, to, isModulation: modulates, edge }: Cable,
  captions: ReadonlyMap<string, string>,
  output: PortView | undefined,
  described: PortDescription[],
): PortInfo {
  return cableInfo({
    from: { unit: captions.get(from.node)!, port: portDisplayName(portName(from)) },
    to: { unit: captions.get(to.node)!, port: portDisplayName(portName(to)) },
    stream: output?.stream ?? {},
    range: output?.range,
    options: described.find(candidate => candidate.name === from.port)?.options,
    ...(modulates && { offsets: { low: edge.low ?? 0, high: edge.high ?? 0 } }),
  });
}

/* The connections of a variadic input, such as `in[1]`, share the description of `in`. */
function withInfo(port: ListedPort, side: PortSide, stream: Stream, described: PortDescription[]) {
  const description = described.find(candidate => candidate.name === withoutIndex(port.id));
  const patchValue = port.value?.isSet ? port.value.current : undefined;
  const modulation = modulationOf(port);
  const { range } = port;
  const parameter = port.parameter?.parameter?.name;
  return { ...port, info: portInfo({ name: port.name, side, stream, description, range, patchValue, modulation, parameter }) };
}

/* A `number` without a cable that settles it is neither a signal nor a parameter yet. */
function withConnector(port: DescribedPort, { kind }: Stream): DescribedPort {
  return kind === undefined || kind === 'number' ? port : { ...port, connector: kind };
}

/* What the modulations of an input do to its value, if that value is known: not with a cable. */
function modulationOf({ value, modulations }: ListedPort) {
  return typeof value?.current === 'number' && modulations
    ? { value: value.current, offsets: modulations }
    : undefined;
}

/* The derived range knows the patch, e.g. what an operator calculates; the catalog only knows the unit. */
function withRange(port: ListedPort, described: PortDescription[], derived: PortDescription['range']): ListedPort {
  const range = derived ?? described.find(candidate => candidate.name === port.id)?.range;
  return range ? { ...port, range } : port;
}

function withModulations(port: ListedPort, node: PatchNode, cables: Cable[]): ListedPort {
  const modulations = cables
    .filter(cable => cable.isModulation && cable.to.node === node.id && portName(cable.to) === port.id)
    .map(({ edge }) => ({ edge, low: edge.low ?? 0, high: edge.high ?? 0 }));
  return modulations.length > 0 ? { ...port, modulations } : port;
}

/* An input that is fed by a cable has no value to show: the cable wins. It can't become a parameter,
   but stays one if it was. */
function withValue(
  port: ListedPort,
  node: PatchNode,
  patch: PatchDocument,
  described: PortDescription[],
  cables: Cable[],
): ListedPort {
  const description = described.find(candidate => candidate.name === withoutIndex(port.id));
  /* A variadic input has its values at its indices; without one, the row is only there for a cable. */
  if (!description || (description.arity === 'variadic' && port.id === description.name)) return port;

  const modulatable = acceptsModulation(node, description);
  const type = valueInputOf(node, description);
  const isFed = cables.some(cable => !cable.isModulation && cable.to.node === node.id && portName(cable.to) === port.id);
  const stored = patch.defaults?.[portKey(node.id, port.id)];
  const current = stored ?? description.default;
  const reference = portKey(node.id, port.id);
  const parameter = patch.parameters?.find(candidate => candidate.port === reference);

  return {
    ...port,
    ...(modulatable && { modulatable }),
    ...(type && (!isFed || parameter) && {
      parameter: {
        port: reference,
        type,
        portRange: description.range ?? [null, null],
        ...(parameter && { parameter }),
        ...(current !== undefined && { start: current }),
      },
    }),
    ...(type && !isFed && {
      value: {
        type,
        isSet: stored !== undefined,
        ...(current !== undefined && { current }),
        ...(description.default !== undefined && { unitDefault: description.default }),
      },
    }),
  };
}

/* A variadic input appears once per connection. One that takes values has a row for every index up
   to the highest in use, at least as many as it needs, and when open one for the next index. */
function listPorts(
  described: PortDescription[],
  connected: Port[],
  openInputs: boolean,
  valueSlots: (port: PortDescription) => number | null,
): ListedPort[] {
  const known = described.flatMap(port => {
    const { name, arity } = port;
    const variadic = arity === 'variadic';
    const slots = variadic ? valueSlots(port) : null;
    const indexed = [...new Set(connected
      .filter(other => other.port === name && other.index !== undefined)
      .sort((first, second) => first.index! - second.index!)
      .map(portName))];
    const open = variadic && openInputs ? [name] : [];
    const connectedIds = variadic && indexed.length > 0 ? [...indexed, ...open] : [name];
    const ids = slots === null
      ? connectedIds
      : Array.from({ length: slots + (openInputs ? 1 : 0) }, (_, index) => `${name}[${index}]`);
    return ids.map(id => ({ id, name: portDisplayName(id), stream: streamOf(port), ...(variadic && { variadic }) }));
  });
  const unknown = [...new Set(connected.map(portName))]
    .filter(id => !known.some(port => port.id === id))
    .map(id => ({ id, name: portDisplayName(id), stream: {} }));
  return [...known, ...unknown];
}

/* The number of indices of a variadic input that takes values, `null` for any other. */
function valueSlots(node: PatchNode, port: PortDescription, patch: PatchDocument): number | null {
  if (!valueInputOf(node, port)) return null;

  const references = [
    ...(patch.edges ?? []).map(edge => edge.to),
    ...Object.keys(patch.defaults ?? {}),
    ...(patch.parameters ?? []).map(parameter => parameter.port),
  ];
  const indices = references.flatMap(reference => {
    const target = parsePortReference(reference);
    return target?.node === node.id && target.port === port.name ? target.index ?? [] : [];
  });
  return Math.max(port.minConnections ?? 0, ...indices.map(index => index + 1));
}

/* Each input takes a row, followed by one for each of its modulations. */
function inputRows(ports: DescribedPort[], top: number): PortView[] {
  return ports.map(({ modulations, ...port }, index) => {
    const portRow = rowCount(ports.slice(0, index));
    return {
      ...port,
      offsetY: rowCenter(top, portRow),
      ...(modulations && {
        modulations: modulations.map((modulation, index) => ({
          ...modulation,
          offsetY: rowCenter(top, portRow + 1 + index),
        })),
      }),
    };
  });
}

/* Outputs take the rows of the inputs' ports first, then the free ones below all inputs. */
function outputRows(ports: DescribedPort[], top: number, firstRow: number, inputs: PortView[]): PortView[] {
  const end = rowCount(inputs);
  const portRows = inputs.map(input => (input.offsetY - rowCenter(top, 0)) / PORT_ROW_HEIGHT);
  return ports.map(({ modulations: _none, ...port }, index) => {
    const row = firstRow + index;
    return { ...port, offsetY: rowCenter(top, portRows[row] ?? end + row - portRows.length) };
  });
}

function rowCenter(top: number, row: number): number {
  return top + row * PORT_ROW_HEIGHT + PORT_ROW_HEIGHT / 2;
}

function rowCount(ports: readonly { modulations?: readonly unknown[] }[]): number {
  return ports.reduce((rows, port) => rows + 1 + (port.modulations?.length ?? 0), 0);
}

/* The rows a unit needs to hold the lowest of its ports and modulations. */
function rowsUsed({ inputs, outputs }: NodePorts, top: number): number {
  const centers = outputs.map(port => (port.offsetY - rowCenter(top, 0)) / PORT_ROW_HEIGHT + 1);
  return Math.max(rowCount(inputs), ...centers);
}

function portName({ port, index }: Port): string {
  return index === undefined ? port : `${port}[${index}]`;
}

function unitSize(node: PatchNode, { inputs, outputs }: NodePorts): Size {
  return {
    width: node.kind === 'merge' ? MERGE_WIDTH : NODE_WIDTH,
    height: heightOfRows(rowsUsed({ inputs, outputs }, HEADER_HEIGHT)),
  };
}

function regionFrame(ports: NodePorts): Frame {
  const { x: insetLeft, y: insetTop } = contentOrigin(ports);
  const portsHeight = heightOfRows(rowCount(ports.inputs) + ports.outputs.length) + SECTION_TITLE_HEIGHT;

  return {
    insetLeft,
    insetTop,
    minContentWidth: NODE_WIDTH,
    minHeight: Math.max(portsHeight, EMPTY_REGION_HEIGHT),
  };
}

function contentOrigin({ inputs, outputs }: NodePorts): { x: number; y: number } {
  return {
    x: inputs.length + outputs.length > 0 ? PORT_SECTION_WIDTH + FRAME_PADDING : FRAME_PADDING,
    y: HEADER_HEIGHT + SECTION_TITLE_HEIGHT + NODE_PADDING,
  };
}

/* The free place follows the last merge. */
function mergeSection(region: RegionNode, boxes: Map<string, Box>, origin: { y: number }) {
  const bottoms = region.nodes
    .filter(node => node.kind === 'merge')
    .map(merge => boxes.get(merge.id)!)
    .map(box => box.y + box.height + ROW_GAP);

  return { left: boxes.get(region.id)!.width - MERGE_SECTION_WIDTH, slotY: Math.max(origin.y, ...bottoms) };
}

function heightOfRows(rows: number): number {
  return HEADER_HEIGHT + rows * PORT_ROW_HEIGHT + NODE_PADDING;
}

function captionOf(node: PatchNode, catalog: Catalog): string {
  switch (node.kind) {
    case 'interface':
      return displayName(node.interface);
    case 'merge':
      return `merge · ${node.mode}`;
    default: {
      const name = catalog.units.find(candidate => candidate.unit === unitOf(node))?.shortName;
      return name === undefined ? `${unitOf(node)} (unknown)` : displayName(name);
    }
  }
}

function unitOf(node: Exclude<PatchNode, { kind: 'interface' | 'merge' }>): string {
  return node.kind === 'region' ? node.region : node.unit;
}

function parentsOf(nodes: PatchNode[]): Map<string, string> {
  return new Map(
    nodes.flatMap(node => (node.kind === 'region' ? node.nodes.map(child => [child.id, node.id] as const) : [])),
  );
}
