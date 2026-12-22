import { allNodes, parsePortReference, type PatchDocument, type PatchNode, type Port } from '../domain/Patch';

/* View model of the patch editor: where nodes, ports and wires are drawn. Positions are a
   presentation concern; until they are stored with the patch, nodes are laid out in
   columns by their distance from the signal sources. Without the catalog, a node shows the
   ports that have a cable, and regions are not drawn as frames. Pure functions. */

export const NODE_WIDTH = 155;
export const NODE_HEIGHT = 64;

export interface PatchView {
  width: number;
  height: number;
  nodes: NodeView[];
  wires: WireView[];
}

export interface NodeView {
  id: string;
  kindLabel: string;
  name: string;
  x: number;
  y: number;
  ports: PortView[];
}

export interface PortView {
  key: string;
  name: string;
  side: 'in' | 'out';
  /** Vertical position relative to the node. */
  offsetY: number;
}

export interface WireView {
  key: string;
  path: string;
}

interface Point {
  x: number;
  y: number;
}

interface Cable {
  from: Port;
  to: Port;
}

interface ConnectedPorts {
  inputs: string[];
  outputs: string[];
}

type Ports = Map<string, ConnectedPorts>;

const MARGIN = 40;
const COLUMN_GAP = 100;
const ROW_GAP = 40;

export function toPatchView(patch: PatchDocument): PatchView {
  const patchNodes = allNodes(patch);
  const cables = readCables(patch, new Set(patchNodes.map((node) => node.id)));
  const ports = connectedPorts(patchNodes, cables);
  const positions = layoutNodes(patchNodes, cables);
  const nodes = patchNodes.map((node) => toNodeView(node, positions.get(node.id)!, ports.get(node.id)!));
  const wires = cables.map(({ from, to }) => ({
    key: `${from.node}.${portName(from)}->${to.node}.${portName(to)}`,
    path: wirePath(portPoint(ports, positions, from, 'out'), portPoint(ports, positions, to, 'in')),
  }));

  return {
    width: Math.max(0, ...nodes.map((node) => node.x + NODE_WIDTH)) + MARGIN,
    height: Math.max(0, ...nodes.map((node) => node.y + NODE_HEIGHT)) + MARGIN,
    nodes,
    wires,
  };
}

/* Edges that don't name two existing nodes can't be drawn. */
function readCables(patch: PatchDocument, nodeIds: Set<string>): Cable[] {
  return (patch.edges ?? []).flatMap((edge) => {
    const from = parsePortReference(edge.from);
    const to = parsePortReference(edge.to);
    return from && to && nodeIds.has(from.node) && nodeIds.has(to.node) ? [{ from, to }] : [];
  });
}

function connectedPorts(nodes: PatchNode[], cables: Cable[]): Ports {
  return new Map(nodes.map((node) => [node.id, {
    inputs: distinct(cables.filter((cable) => cable.to.node === node.id).map((cable) => portName(cable.to))),
    outputs: distinct(cables.filter((cable) => cable.from.node === node.id).map((cable) => portName(cable.from))),
  }]));
}

function distinct(names: string[]): string[] {
  return [...new Set(names)];
}

function portName({ port, index }: Port): string {
  return index === undefined ? port : `${port}[${index}]`;
}

function toNodeView(node: PatchNode, position: Point, ports: ConnectedPorts): NodeView {
  return {
    id: node.id,
    kindLabel: node.kind.toUpperCase(),
    name: node.id,
    ...position,
    ports: [...portViews(ports.inputs, 'in'), ...portViews(ports.outputs, 'out')],
  };
}

function portViews(ports: readonly string[], side: PortView['side']): PortView[] {
  return ports.map((name, index) => ({ key: `${side}:${name}`, name, side, offsetY: portOffset(index, ports.length) }));
}

function portOffset(index: number, count: number): number {
  return (NODE_HEIGHT * (index + 1)) / (count + 1);
}

function layoutNodes(nodes: PatchNode[], cables: Cable[]): Map<string, Point> {
  const depths = nodeDepths(nodes, cables);
  const rowsUsed = new Map<number, number>();
  const positions = new Map<string, Point>();

  for (const node of nodes) {
    const depth = depths.get(node.id)!;
    const row = rowsUsed.get(depth) ?? 0;
    rowsUsed.set(depth, row + 1);
    positions.set(node.id, {
      x: MARGIN + depth * (NODE_WIDTH + COLUMN_GAP),
      y: MARGIN + row * (NODE_HEIGHT + ROW_GAP),
    });
  }
  return positions;
}

/* Longest path from any source, relaxed once per node, so feedback loops terminate. */
function nodeDepths(nodes: PatchNode[], cables: Cable[]): Map<string, number> {
  const depths = new Map(nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < nodes.length; pass++) {
    for (const { from, to } of cables) {
      const candidate = depths.get(from.node)! + 1;
      if (candidate > depths.get(to.node)! && candidate < nodes.length) depths.set(to.node, candidate);
    }
  }
  return depths;
}

function portPoint(ports: Ports, positions: Map<string, Point>, port: Port, side: PortView['side']): Point {
  const names = ports.get(port.node)![side === 'in' ? 'inputs' : 'outputs'];
  const position = positions.get(port.node)!;
  return {
    x: position.x + (side === 'in' ? 0 : NODE_WIDTH),
    y: position.y + portOffset(names.indexOf(portName(port)), names.length),
  };
}

function wirePath(from: Point, to: Point): string {
  const bend = Math.max(40, Math.abs(to.x - from.x) / 2);
  return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
}
