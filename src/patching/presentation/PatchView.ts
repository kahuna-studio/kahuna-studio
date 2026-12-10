import type { Patch, PatchNode, PortRef } from '../domain/Patch';

/* View model of the patch editor: where nodes, ports and wires are drawn. Positions are a
   presentation concern; until they are stored with the patch, nodes are laid out in
   columns by their distance from the signal sources. Pure functions. */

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

const MARGIN = 40;
const COLUMN_GAP = 100;
const ROW_GAP = 40;

export function toPatchView(patch: Patch): PatchView {
  const positions = layoutNodes(patch);
  const nodes = patch.nodes.map((node) => toNodeView(node, positions.get(node.id)!));
  const wires = patch.connections.map(({ from, to }) => ({
    key: `${from.node}.${from.port}->${to.node}.${to.port}`,
    path: wirePath(portPoint(patch, positions, from, 'out'), portPoint(patch, positions, to, 'in')),
  }));

  return {
    width: Math.max(0, ...nodes.map((node) => node.x + NODE_WIDTH)) + MARGIN,
    height: Math.max(0, ...nodes.map((node) => node.y + NODE_HEIGHT)) + MARGIN,
    nodes,
    wires,
  };
}

function toNodeView(node: PatchNode, position: Point): NodeView {
  return {
    id: node.id,
    kindLabel: node.kind.toUpperCase(),
    name: node.name,
    ...position,
    ports: [...portViews(node.inputs, 'in'), ...portViews(node.outputs, 'out')],
  };
}

function portViews(ports: readonly string[], side: PortView['side']): PortView[] {
  return ports.map((name, index) => ({ key: `${side}:${name}`, name, side, offsetY: portOffset(index, ports.length) }));
}

function portOffset(index: number, count: number): number {
  return (NODE_HEIGHT * (index + 1)) / (count + 1);
}

function layoutNodes(patch: Patch): Map<string, Point> {
  const depths = nodeDepths(patch);
  const rowsUsed = new Map<number, number>();
  const positions = new Map<string, Point>();

  for (const node of patch.nodes) {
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
function nodeDepths(patch: Patch): Map<string, number> {
  const depths = new Map(patch.nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < patch.nodes.length; pass++) {
    for (const { from, to } of patch.connections) {
      const candidate = depths.get(from.node)! + 1;
      if (candidate > depths.get(to.node)! && candidate < patch.nodes.length) depths.set(to.node, candidate);
    }
  }
  return depths;
}

function portPoint(patch: Patch, positions: Map<string, Point>, ref: PortRef, side: PortView['side']): Point {
  const node = patch.nodes.find((candidate) => candidate.id === ref.node)!;
  const ports = side === 'in' ? node.inputs : node.outputs;
  const position = positions.get(node.id)!;
  return {
    x: position.x + (side === 'in' ? 0 : NODE_WIDTH),
    y: position.y + portOffset(ports.indexOf(ref.port), ports.length),
  };
}

function wirePath(from: Point, to: Point): string {
  const bend = Math.max(40, Math.abs(to.x - from.x) / 2);
  return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
}
