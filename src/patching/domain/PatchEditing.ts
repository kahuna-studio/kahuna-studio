/* Changes of a patch and its layout. Every function returns a new document and leaves the given one
   as it is; objects that are touched are copied, so that fields the types don't name are kept. */

import type { PatchLayout, Position } from './Layout';
import { allNodes, parsePortReference, type Edge, type PatchDocument, type PatchNode } from './Patch';
import type { NodeTemplate } from './NodeTemplate';

/** The id of a region, or `null` for the outside of all regions. */
export type ContainerId = string | null;

/** Positions by node id, as `patch.layout.json` holds them. */
export type Positions = Readonly<Record<string, Position>>;

export const DEFAULT_LANES = 8;

/** Adds a node made from `template` at the end of a container and names it. */
export function addNode(
  patch: PatchDocument,
  template: NodeTemplate,
  container: ContainerId,
): { patch: PatchDocument; id: string } {
  const id = nextFreeId(patch, template);
  const node = createNode(id, template);
  return { patch: { ...patch, nodes: appendTo(patch.nodes, container, [node]) }, id };
}

/**
 * Removes nodes, those inside of removed regions included, with their cables and port values.
 * The remaining connections of a variadic input are numbered from 0 again.
 */
export function deleteNodes(
  patch: PatchDocument,
  ids: readonly string[],
): { patch: PatchDocument; deletedIds: string[] } {
  const deleted = new Set(allNodes(patch).filter((node) => ids.includes(node.id)).flatMap(idsWithin));
  if (deleted.size === 0) return { patch, deletedIds: [] };

  const touches = (reference: string) => deleted.has(parsePortReference(reference)?.node ?? '');
  const removedEdges = (patch.edges ?? []).filter((edge) => touches(edge.from) || touches(edge.to));
  const keptEdges = (patch.edges ?? []).filter((edge) => !removedEdges.includes(edge));

  return {
    patch: {
      ...patch,
      nodes: without(patch.nodes, deleted),
      ...(patch.edges && { edges: renumberInputs(keptEdges, removedEdges) }),
      ...(patch.defaults && {
        defaults: Object.fromEntries(Object.entries(patch.defaults).filter(([port]) => !touches(port))),
      }),
    },
    deletedIds: [...deleted],
  };
}

/**
 * Moves nodes into other containers. Cables stay, also those that now cross the border of a region:
 * whether that is allowed is for the compiler to say. A region cannot be moved into itself.
 */
export function moveToContainers(
  patch: PatchDocument,
  destinations: ReadonlyMap<string, ContainerId>,
): PatchDocument {
  const containers = containersOf(patch);
  return allNodes(patch)
    .filter((node) => destinations.has(node.id) && destinations.get(node.id) !== containers.get(node.id))
    .reduce((current, node) => moveToContainer(current, node.id, destinations.get(node.id)!), patch);
}

/** The container of every node. */
export function containersOf(patch: PatchDocument): Map<string, ContainerId> {
  return new Map([
    ...patch.nodes.map((node) => [node.id, null] as const),
    ...allNodes(patch).flatMap((node) =>
      node.kind === 'region' ? node.nodes.map((child) => [child.id, node.id] as const) : []),
  ]);
}

/** Stores the given positions, in addition to those the layout already has. */
export function withPositions(layout: PatchLayout | null, positions: Positions): PatchLayout {
  const changed = Object.entries(positions).map(([id, position]) => [
    id,
    { ...layout?.nodes?.[id], x: Math.round(position.x), y: Math.round(position.y) },
  ]);
  return { ...layout, nodes: { ...layout?.nodes, ...Object.fromEntries(changed) } };
}

export function withoutPositions(layout: PatchLayout, ids: readonly string[]): PatchLayout {
  const kept = Object.entries(layout.nodes ?? {}).filter(([id]) => !ids.includes(id));
  return { ...layout, nodes: Object.fromEntries(kept) };
}

function createNode(id: string, template: NodeTemplate): PatchNode {
  switch (template.kind) {
    case 'interface':
      return { id, kind: 'interface', interface: template.interface };
    case 'merge':
      return { id, kind: 'merge', mode: template.mode };
    case 'region':
      return { id, kind: 'region', region: template.unit, lanes: DEFAULT_LANES, nodes: [] };
    default:
      return { id, kind: template.kind, unit: template.unit };
  }
}

/* E.g. `to_freq_1` for the second converter `to-freq`: hyphens are avoided in ids. */
function nextFreeId(patch: PatchDocument, template: NodeTemplate): string {
  const base = baseName(template).replace(/[^A-Za-z0-9_]/g, '_');
  const taken = new Set(allNodes(patch).map((node) => node.id));
  /* One candidate more than there are ids, so one of them is free. */
  return Array.from({ length: taken.size + 1 }, (_, number) => `${base}_${number}`).find((id) => !taken.has(id))!;
}

function baseName(template: NodeTemplate): string {
  switch (template.kind) {
    case 'interface':
      return template.interface;
    case 'merge':
      return 'merge';
    default:
      return template.shortName;
  }
}

function moveToContainer(patch: PatchDocument, id: string, destination: ContainerId): PatchDocument {
  const node = allNodes(patch).find((candidate) => candidate.id === id)!;
  if (destination !== null && idsWithin(node).includes(destination)) return patch;

  return { ...patch, nodes: appendTo(without(patch.nodes, new Set([id])), destination, [node]) };
}

function appendTo(
  nodes: readonly PatchNode[],
  container: ContainerId,
  added: readonly PatchNode[],
): readonly PatchNode[] {
  if (container === null) return [...nodes, ...added];

  return nodes.map((node) => {
    if (node.kind !== 'region') return node;
    return node.id === container
      ? { ...node, nodes: [...node.nodes, ...added] }
      : { ...node, nodes: appendTo(node.nodes, container, added) };
  });
}

function without(nodes: readonly PatchNode[], ids: ReadonlySet<string>): PatchNode[] {
  return nodes
    .filter((node) => !ids.has(node.id))
    .map((node) => (node.kind === 'region' ? { ...node, nodes: without(node.nodes, ids) } : node));
}

function idsWithin(node: PatchNode): string[] {
  return node.kind === 'region' ? [node.id, ...node.nodes.flatMap(idsWithin)] : [node.id];
}

/* Only the inputs that lost a connection are numbered anew. */
function renumberInputs(edges: readonly Edge[], removed: readonly Edge[]): Edge[] {
  const affected = new Set(removed.map((edge) => inputOf(edge)));

  return edges.map((edge) => {
    const port = parsePortReference(edge.to);
    if (port?.index === undefined || !affected.has(inputOf(edge))) return edge;

    const indices = edges
      .filter((other) => inputOf(other) === inputOf(edge))
      .map((other) => parsePortReference(other.to)!.index!);
    const index = [...new Set(indices)].sort((first, second) => first - second).indexOf(port.index);
    return { ...edge, to: `${inputOf(edge)}[${index}]` };
  });
}

/* The target port without the index of the connection. */
function inputOf(edge: Edge): string {
  return edge.to.replace(/\[[0-9]+]$/, '');
}
