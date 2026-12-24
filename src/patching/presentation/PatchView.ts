import type { Catalog, PortDescription } from '../domain/Catalog';
import type { PatchLayout } from '../domain/Layout';
import {
  allNodes,
  parsePortReference,
  type Edge,
  type PatchDocument,
  type PatchNode,
  type Port,
} from '../domain/Patch';
import { completes, describeNode, outputStreams, streamOf, type LooseCable, type Stream } from '../domain/Ports';
import { FRAME_PADDING, layoutPatch, type Box, type Frame, type Size } from './patchLayout';

/* View model of the patch editor: the nodes with their ports and regions, and the wires between them.
   Positions come from the layout of the patch; those it does not name are computed.
   Pure functions. */

export const NODE_WIDTH = 176;
const HEADER_HEIGHT = 42;
const PORT_ROW_HEIGHT = 20;
const NODE_PADDING = 8;
/** The room inside of a region for the ports it offers to its nodes, such as the voice of `poly`. */
export const LANE_PORT_WIDTH = 110;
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
  caption: string;
  inputs: PortView[];
  /** The outputs of a region face its inside. */
  outputs: PortView[];
}

export interface PortView {
  id: string;
  name: string;
  /** What an output provides, or what an input takes. */
  stream: Stream;
  variadic?: boolean;
  /** Vertical position relative to the node. */
  offsetY: number;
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
}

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
  const cables = readCables(patch, new Set(patchNodes.map((node) => node.id)));
  const streams = outputStreams(patch, catalog);
  const ports = new Map(patchNodes.map((node) => [node.id, portsOf(node, catalog, cables, streams, options)]));
  const boxes = layoutPatch(patch.nodes, cables.map(({ from, to }) => ({ from: from.node, to: to.node })), {
    unit: (node) => unitSize(ports.get(node.id)!),
    region: (node) => regionFrame(node, ports.get(node.id)!),
  }, layout);
  const parents = parentsOf(patchNodes);

  return {
    nodes: patchNodes.map((node) => ({
      id: node.id,
      ...(parents.has(node.id) && { parentId: parents.get(node.id) }),
      isRegion: node.kind === 'region',
      ...(node.kind === 'region' && { contentOrigin: contentOrigin(ports.get(node.id)!) }),
      caption: captionOf(node, catalog),
      ...boxes.get(node.id)!,
      ...ports.get(node.id)!,
    })),
    wires: cables.map(({ from, to, isModulation, edge }) => ({
      id: `${from.node}.${portName(from)}${isModulation ? '~>' : '->'}${to.node}.${portName(to)}`,
      source: from.node,
      sourcePort: portName(from),
      target: to.node,
      targetPort: portName(to),
      kind: ports.get(from.node)!.outputs.find((port) => port.id === portName(from))?.stream.kind,
      isModulation,
      edge,
    })),
  };
}

/** The ports, as `node.port` handles, that can take the other end of a loose cable. */
export function portsCompleting(view: PatchView, loose: LooseCable): ReadonlySet<string> {
  return new Set(view.nodes.flatMap((node) => [
    ...node.inputs.filter((port) => completes(loose, 'input', port.stream)).map((port) => portKey(node.id, port.id)),
    ...node.outputs.filter((port) => completes(loose, 'output', port.stream)).map((port) => portKey(node.id, port.id)),
  ]));
}

export function portKey(nodeId: string, portId: string): string {
  return `${nodeId}.${portId}`;
}

/* Edges that don't name two existing nodes can't be drawn. */
function readCables(patch: PatchDocument, nodeIds: Set<string>): Cable[] {
  return (patch.edges ?? []).flatMap((edge) => {
    const from = parsePortReference(edge.from);
    const to = parsePortReference(edge.to);
    const isModulation = edge.amount !== undefined && edge.amount !== null;
    return from && to && nodeIds.has(from.node) && nodeIds.has(to.node) ? [{ from, to, isModulation, edge }] : [];
  });
}

/* The ports the catalog names, and those that have a cable without being named, e.g. of an unknown unit. */
function portsOf(
  node: PatchNode,
  catalog: Catalog,
  cables: Cable[],
  streams: (reference: string) => Stream,
  { openInputs = false }: ViewOptions,
): NodePorts {
  const description = describeNode(node, catalog);
  const connectedInputs = cables.filter((cable) => cable.to.node === node.id).map((cable) => cable.to);
  const connectedOutputs = cables.filter((cable) => cable.from.node === node.id).map((cable) => cable.from);
  const inputs = listPorts(description?.inputs ?? [], connectedInputs, openInputs);
  const outputs = listPorts(description?.outputs ?? [], connectedOutputs, false)
    .map((port) => ({ ...port, stream: streams(portKey(node.id, port.id)) }));
  /* A region has both on its left side, its outputs below its inputs. */
  const firstOutputRow = node.kind === 'region' ? inputs.length : 0;

  return { inputs: inRows(inputs, 0), outputs: inRows(outputs, firstOutputRow) };
}

/* A variadic input appears once per connection. */
function listPorts(described: PortDescription[], connected: Port[], openInputs: boolean): Omit<PortView, 'offsetY'>[] {
  const known = described.flatMap((port) => {
    const { name, arity } = port;
    const indexed = [...new Set(connected
      .filter((other) => other.port === name && other.index !== undefined)
      .sort((first, second) => first.index! - second.index!)
      .map(portName))];
    const variadic = arity === 'variadic';
    const open = variadic && openInputs ? [name] : [];
    const ids = variadic && indexed.length > 0 ? [...indexed, ...open] : [name];
    return ids.map((id) => ({ id, name: id, stream: streamOf(port), ...(variadic && { variadic }) }));
  });
  const unknown = [...new Set(connected.map(portName))]
    .filter((id) => !known.some((port) => port.id === id))
    .map((id) => ({ id, name: id, stream: {} }));
  return [...known, ...unknown];
}

function inRows(ports: Omit<PortView, 'offsetY'>[], firstRow: number): PortView[] {
  return ports.map((port, row) => ({
    ...port,
    offsetY: HEADER_HEIGHT + (firstRow + row) * PORT_ROW_HEIGHT + PORT_ROW_HEIGHT / 2,
  }));
}

function portName({ port, index }: Port): string {
  return index === undefined ? port : `${port}[${index}]`;
}

function unitSize({ inputs, outputs }: NodePorts): Size {
  return { width: NODE_WIDTH, height: heightOfRows(Math.max(inputs.length, outputs.length)) };
}

function regionFrame(node: PatchNode, ports: NodePorts): Frame {
  const { x: insetLeft, y: insetTop } = contentOrigin(ports);
  const isEmpty = node.kind === 'region' && node.nodes.length === 0;
  const portsHeight = heightOfRows(ports.inputs.length + ports.outputs.length);

  return {
    insetLeft,
    insetTop,
    minWidth: isEmpty ? insetLeft + NODE_WIDTH + FRAME_PADDING : 0,
    minHeight: isEmpty ? Math.max(portsHeight, EMPTY_REGION_HEIGHT) : portsHeight,
  };
}

function contentOrigin({ outputs }: NodePorts): { x: number; y: number } {
  return {
    x: outputs.length > 0 ? LANE_PORT_WIDTH + 2 * FRAME_PADDING : FRAME_PADDING,
    y: HEADER_HEIGHT + NODE_PADDING,
  };
}

function heightOfRows(rows: number): number {
  return HEADER_HEIGHT + rows * PORT_ROW_HEIGHT + NODE_PADDING;
}

function captionOf(node: PatchNode, catalog: Catalog): string {
  switch (node.kind) {
    case 'interface':
      return node.interface;
    case 'merge':
      return `merge · ${node.mode}`;
    default: {
      const name = catalog.units.find((candidate) => candidate.unit === unitOf(node))?.shortName;
      const caption = name ?? `${unitOf(node)} (unknown)`;
      return node.kind === 'region' ? `${caption} · ${node.lanes} lanes` : caption;
    }
  }
}

function unitOf(node: Exclude<PatchNode, { kind: 'interface' | 'merge' }>): string {
  return node.kind === 'region' ? node.region : node.unit;
}

function parentsOf(nodes: PatchNode[]): Map<string, string> {
  return new Map(
    nodes.flatMap((node) => (node.kind === 'region' ? node.nodes.map((child) => [child.id, node.id] as const) : [])),
  );
}
