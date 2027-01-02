import type { PatchLayout, Position } from '../../domain/Layout';
import type { PatchNode, RegionNode } from '../../domain/Patch';

/* Where the nodes of a patch are drawn. Each region is laid out on its own, inside out: its nodes are
   placed in columns by their distance from the signal sources, then the region takes part in the
   layout around it as one box. A node with a stored position is put there instead. The merges of a region
   are the exception: they are stacked in the merge section at its right side, wherever the layout has
   them. Positions are relative to the enclosing region. Pure functions. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** A cable between two nodes, by their ids. */
export interface Link {
  from: string;
  to: string;
}

/** The room a region needs around its nodes. */
export interface Frame {
  insetLeft: number;
  insetTop: number;
  /** The least room between the left inset and the merge section. */
  minContentWidth: number;
  minHeight: number;
}

export interface Measures {
  unit: (node: PatchNode) => Size;
  region: (node: PatchNode) => Frame;
}

interface Context {
  links: Link[];
  measures: Measures;
  stored: PatchLayout | null;
  boxes: Map<string, Box>;
}

export const FRAME_PADDING = 24;
export const MERGE_WIDTH = 176;
const MERGE_SECTION_PADDING = 16;
export const MERGE_SECTION_WIDTH = MERGE_WIDTH + 2 * MERGE_SECTION_PADDING;
/** The room below the last merge of a region, where another one can be put. */
export const MERGE_SLOT_HEIGHT = 34;
/** Room for the cables between the nodes of a region and its merges. */
const MERGE_SECTION_GAP = 48;
const MARGIN = 0;
const COLUMN_GAP = 80;
export const ROW_GAP = 28;

export function layoutPatch(
  nodes: readonly PatchNode[],
  links: Link[],
  measures: Measures,
  stored: PatchLayout | null = null,
): Map<string, Box> {
  const context: Context = { links, measures, stored, boxes: new Map() };
  layoutContainer(nodes, { x: MARGIN, y: MARGIN }, context);
  return context.boxes;
}

/* Places `nodes`, starting at `origin`, and everything inside of them into `boxes`, and returns how
   far they reach. */
function layoutContainer(nodes: readonly PatchNode[], origin: Position, context: Context): Size {
  const sizes = new Map(nodes.map((node) => [node.id, nodeSize(node, context)]));
  const siblingLinks = liftLinks(nodes, context.links);
  const computed = placeInColumns(columnsOf(nodes, siblingLinks), sizes, siblingLinks);
  const placed = [...computed].map(([id, box]): [string, Box] => [
    id,
    { ...box, ...(storedPosition(id, context.stored) ?? { x: origin.x + box.x, y: origin.y + box.y }) },
  ]);
  placed.forEach(([id, box]) => context.boxes.set(id, box));
  return boundsOf(placed.map(([, box]) => box));
}

function nodeSize(node: PatchNode, context: Context): Size {
  return node.kind === 'region' ? layoutRegion(node, context) : context.measures.unit(node);
}

/* Places everything inside of the region and returns the size the region needs for it. */
function layoutRegion(region: RegionNode, context: Context): Size {
  const { insetLeft, insetTop, minContentWidth, minHeight } = context.measures.region(region);
  const inner = region.nodes.filter((node) => node.kind !== 'merge');
  const reach = layoutContainer(inner, { x: insetLeft, y: insetTop }, context);
  const sectionLeft = Math.max(insetLeft + minContentWidth, reach.width) + MERGE_SECTION_GAP;
  const mergeBottom = stackMerges(region, { x: sectionLeft + MERGE_SECTION_PADDING, y: insetTop }, context);

  return {
    width: sectionLeft + MERGE_SECTION_WIDTH,
    height: Math.max(minHeight, reach.height + FRAME_PADDING, mergeBottom + MERGE_SLOT_HEIGHT + FRAME_PADDING),
  };
}

/* One below the other, in the order of their sources. Returns where the next one would start. */
function stackMerges(region: RegionNode, origin: Position, context: Context): number {
  const merges = region.nodes.filter((node) => node.kind === 'merge');
  const links = liftLinks(region.nodes, context.links);
  const order = orderBySources(merges.map((merge) => merge.id), context.boxes, links);
  let y = origin.y;

  for (const id of order) {
    const size = context.measures.unit(merges.find((merge) => merge.id === id)!);
    context.boxes.set(id, { x: origin.x, y, ...size });
    y += size.height + ROW_GAP;
  }
  return y;
}

/* An entry without two numbers, e.g. edited by hand, counts as none. */
function storedPosition(id: string, stored: PatchLayout | null): Position | null {
  const position = stored?.nodes?.[id];
  return position && Number.isFinite(position.x) && Number.isFinite(position.y)
    ? { x: position.x, y: position.y }
    : null;
}

/* Links as they appear between `nodes`: an end inside of a region counts as the region. */
function liftLinks(nodes: readonly PatchNode[], links: Link[]): Link[] {
  const owners = new Map(nodes.flatMap((node) => idsWithin(node).map((id) => [id, node.id] as const)));
  return links.flatMap(({ from, to }) => {
    const source = owners.get(from);
    const target = owners.get(to);
    return source && target && source !== target ? [{ from: source, to: target }] : [];
  });
}

function idsWithin(node: PatchNode): string[] {
  return node.kind === 'region' ? [node.id, ...node.nodes.flatMap(idsWithin)] : [node.id];
}

function columnsOf(nodes: readonly PatchNode[], links: Link[]): string[][] {
  const depths = moveSourcesNextToTargets(longestPathDepths(nodes, links), links);
  const columnCount = Math.max(-1, ...depths.values()) + 1;
  return Array.from({ length: columnCount }, (_, column) =>
    nodes.map((node) => node.id).filter((id) => depths.get(id) === column),
  ).filter((column) => column.length > 0);
}

/* Longest path from any source, relaxed once per node, so feedback loops terminate. */
function longestPathDepths(nodes: readonly PatchNode[], links: Link[]): Map<string, number> {
  const depths = new Map(nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < nodes.length; pass++) {
    for (const { from, to } of links) {
      const candidate = depths.get(from)! + 1;
      if (candidate > depths.get(to)! && candidate < nodes.length) depths.set(to, candidate);
    }
  }
  return depths;
}

/* A source such as an LFO is placed right before what it feeds, which keeps its cables short. */
function moveSourcesNextToTargets(depths: Map<string, number>, links: Link[]): Map<string, number> {
  return new Map([...depths].map(([id, depth]) => {
    const isSource = !links.some((link) => link.to === id);
    const targetDepths = links.filter((link) => link.from === id).map((link) => depths.get(link.to)!);
    return [id, isSource && targetDepths.length > 0 ? Math.max(depth, Math.min(...targetDepths) - 1) : depth];
  }));
}

/* Within a column, nodes are ordered by the height of their sources, so that fewer cables cross. */
function placeInColumns(columns: string[][], sizes: Map<string, Size>, links: Link[]): Map<string, Box> {
  const boxes = new Map<string, Box>();
  let x = 0;

  for (const column of columns) {
    let y = 0;
    for (const id of orderBySources(column, boxes, links)) {
      const size = sizes.get(id)!;
      boxes.set(id, { x, y, ...size });
      y += size.height + ROW_GAP;
    }
    x += Math.max(...column.map((id) => sizes.get(id)!.width)) + COLUMN_GAP;
  }
  return boxes;
}

function orderBySources(column: string[], placed: Map<string, Box>, links: Link[]): string[] {
  const height = (id: string) => {
    const centers = links.flatMap(({ from, to }) => {
      const source = to === id ? placed.get(from) : undefined;
      return source ? [source.y + source.height / 2] : [];
    });
    return centers.length > 0 ? centers.reduce((sum, center) => sum + center, 0) / centers.length : 0;
  };
  return [...column].sort((first, second) => height(first) - height(second));
}

function boundsOf(boxes: Box[]): Size {
  return {
    width: Math.max(0, ...boxes.map((box) => box.x + box.width)),
    height: Math.max(0, ...boxes.map((box) => box.y + box.height)),
  };
}
