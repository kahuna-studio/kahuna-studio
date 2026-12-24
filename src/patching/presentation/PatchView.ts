import type { Catalog, PortDescription } from '../domain/Catalog';
import type { PatchLayout } from '../domain/Layout';
import {
  allNodes,
  parsePortReference,
  type PatchDocument,
  type PatchNode,
  type Port,
} from '../domain/Patch';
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
  kind?: PortDescription['kind'];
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
}

interface Cable {
  from: Port;
  to: Port;
  isModulation: boolean;
}

interface NodePorts {
  inputs: PortView[];
  outputs: PortView[];
}

export function toPatchView(patch: PatchDocument, catalog: Catalog, layout: PatchLayout | null = null): PatchView {
  const patchNodes = allNodes(patch);
  const cables = readCables(patch, new Set(patchNodes.map((node) => node.id)));
  const ports = new Map(patchNodes.map((node) => [node.id, portsOf(node, catalog, cables)]));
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
    wires: cables.map(({ from, to, isModulation }) => ({
      id: `${from.node}.${portName(from)}->${to.node}.${portName(to)}`,
      source: from.node,
      sourcePort: portName(from),
      target: to.node,
      targetPort: portName(to),
      kind: ports.get(from.node)!.outputs.find((port) => port.id === portName(from))?.kind,
      isModulation,
    })),
  };
}

/* Edges that don't name two existing nodes can't be drawn. */
function readCables(patch: PatchDocument, nodeIds: Set<string>): Cable[] {
  return (patch.edges ?? []).flatMap((edge) => {
    const from = parsePortReference(edge.from);
    const to = parsePortReference(edge.to);
    const isModulation = edge.amount !== undefined && edge.amount !== null;
    return from && to && nodeIds.has(from.node) && nodeIds.has(to.node) ? [{ from, to, isModulation }] : [];
  });
}

/* The ports the catalog names, and those that have a cable without being named, e.g. of an unknown unit. */
function portsOf(node: PatchNode, catalog: Catalog, cables: Cable[]): NodePorts {
  const description = describe(node, catalog);
  const connectedInputs = cables.filter((cable) => cable.to.node === node.id).map((cable) => cable.to);
  const connectedOutputs = cables.filter((cable) => cable.from.node === node.id).map((cable) => cable.from);
  const inputs = listPorts(description?.inputs ?? [], connectedInputs);
  const outputs = listPorts(description?.outputs ?? [], connectedOutputs);
  /* A region has both on its left side, its outputs below its inputs. */
  const firstOutputRow = node.kind === 'region' ? inputs.length : 0;

  return { inputs: inRows(inputs, 0), outputs: inRows(outputs, firstOutputRow) };
}

function describe(node: PatchNode, catalog: Catalog) {
  switch (node.kind) {
    case 'interface':
      return catalog.interfaces.find((candidate) => candidate.interface === node.interface);
    case 'merge':
      return catalog.merge;
    default:
      return catalog.units.find((candidate) => candidate.unit === unitOf(node));
  }
}

/* A variadic input appears once per connection. */
function listPorts(described: PortDescription[], connected: Port[]): Omit<PortView, 'offsetY'>[] {
  const known = described.flatMap(({ name, kind, arity }) => {
    const indexed = connected
      .filter((port) => port.port === name && port.index !== undefined)
      .sort((first, second) => first.index! - second.index!)
      .map(portName);
    const ids = arity === 'variadic' && indexed.length > 0 ? [...new Set(indexed)] : [name];
    return ids.map((id) => ({ id, name: id, kind }));
  });
  const unknown = [...new Set(connected.map(portName))]
    .filter((id) => !known.some((port) => port.id === id))
    .map((id) => ({ id, name: id }));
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
