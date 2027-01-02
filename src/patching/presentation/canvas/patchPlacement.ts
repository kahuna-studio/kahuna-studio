import type { NodeMove, Placement } from '../../application/PatchService';
import type { Position } from '../../domain/Layout';
import type { Positions } from '../../domain/PatchEditing';
import { MERGE_SECTION_WIDTH } from '../view/patchLayout';
import type { NodeView, PatchView } from '../view/PatchView';

/* Where on the canvas something is put. "Canvas" positions count from the origin of the canvas,
   all others from the enclosing region. Pure functions. */

/** A node as it was dropped: its position relative to the region it was in while it was dragged. */
export interface DroppedNode {
  id: string;
  position: Position;
}

/** The innermost region at `point`, and `point` relative to it. */
export function placementAt(view: PatchView, point: Position): Placement {
  return placementIn(view, regionAt(view, point, new Set()), point);
}

/** Whether `point` is in the merge section of the innermost region there. */
export function inMergeSection(view: PatchView, point: Position): boolean {
  const region = regionAt(view, point, new Set());
  return region !== null && point.x >= originOf(view, region.id).x + region.width - MERGE_SECTION_WIDTH;
}

/**
 * The moves of dropped nodes. A node belongs to the innermost region that holds its center.
 * Nodes that were dropped where they already were are left out.
 */
export function movesOf(view: PatchView, dropped: readonly DroppedNode[]): NodeMove[] {
  const moving = new Set(dropped.flatMap((node) => idsWithin(view, node.id)));

  return dropped.flatMap(({ id, position }) => {
    const node = findNode(view, id);
    const corner = add(originOf(view, node.parentId), position);
    const center = add(corner, { x: node.width / 2, y: node.height / 2 });
    const move = { id, ...placementIn(view, regionAt(view, center, moving), corner) };
    return isUnmoved(node, move) ? [] : [move];
  });
}

/** The positions of all nodes, as they are drawn. */
export function drawnPositions(view: PatchView): Positions {
  return Object.fromEntries(view.nodes.map(({ id, x, y }) => [id, { x, y }]));
}

/* Inside of a region, nodes keep clear of its border and of the ports it offers. */
function placementIn(view: PatchView, region: NodeView | null, corner: Position): Placement {
  if (!region) return { container: null, position: round(corner) };

  const origin = originOf(view, region.id);
  const least = region.contentOrigin!;
  return {
    container: region.id,
    position: round({ x: Math.max(least.x, corner.x - origin.x), y: Math.max(least.y, corner.y - origin.y) }),
  };
}

/* Inner regions come after the outer ones in the view. */
function regionAt(view: PatchView, point: Position, excluded: ReadonlySet<string>): NodeView | null {
  return [...view.nodes].reverse().find((node) => {
    if (!node.isRegion || excluded.has(node.id)) return false;
    const corner = originOf(view, node.id);
    return point.x >= corner.x && point.x <= corner.x + node.width
      && point.y >= corner.y && point.y <= corner.y + node.height;
  }) ?? null;
}

/* The top left corner of a node on the canvas. */
function originOf(view: PatchView, id: string | undefined): Position {
  if (id === undefined) return { x: 0, y: 0 };
  const node = findNode(view, id);
  return add(originOf(view, node.parentId), node);
}

function idsWithin(view: PatchView, id: string): string[] {
  return [id, ...view.nodes.filter((node) => node.parentId === id).flatMap((node) => idsWithin(view, node.id))];
}

function findNode(view: PatchView, id: string): NodeView {
  return view.nodes.find((node) => node.id === id)!;
}

function isUnmoved(node: NodeView, move: NodeMove): boolean {
  return move.container === (node.parentId ?? null) && move.position.x === node.x && move.position.y === node.y;
}

function add(first: Position, second: Position): Position {
  return { x: first.x + second.x, y: first.y + second.y };
}

function round({ x, y }: Position): Position {
  return { x: Math.round(x), y: Math.round(y) };
}
