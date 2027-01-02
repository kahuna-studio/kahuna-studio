/* Changes of a patch and its layout. Every function returns a new document and leaves the given one
   as it is; objects that are touched are copied, so that fields the types don't name are kept. */

import type { PatchLayout, Position } from './Layout';
import {
  allNodes,
  isModulation,
  parsePortReference,
  type DefaultValue,
  type Edge,
  type MergeNode,
  type ModulationBound,
  type Parameter,
  type PatchDocument,
  type PatchNode,
  type PortReference,
} from './Patch';
import type { NodeTemplate } from './NodeTemplate';

/** The id of a region, or `null` for the outside of all regions. */
export type ContainerId = string | null;

/** Positions by node id, as `patch.layout.json` holds them. */
export type Positions = Readonly<Record<string, Position>>;

export const DEFAULT_LANES = 8;

/** The input a cable is connected to: `node.port`, with the index of a connection that exists. */
export interface InputTarget {
  readonly reference: PortReference;
  readonly variadic: boolean;
}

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
 * Replaces the merge unit of a merge node, which keeps its id and cables. The same patch is returned
 * if `id` names no merge or it has that mode already.
 */
export function setMergeMode(patch: PatchDocument, id: string, mode: MergeNode['mode']): PatchDocument {
  const node = allNodes(patch).find(candidate => candidate.id === id);
  if (node?.kind !== 'merge' || node.mode === mode) return patch;
  return { ...patch, nodes: withMode(patch.nodes, id, mode) };
}

/** Whether a region can run with that many lanes. */
export function isLaneCount(lanes: number): boolean {
  return Number.isInteger(lanes) && lanes >= 1;
}

/**
 * Changes the number of lanes of a region. The same patch is returned if `id` names no region, it has
 * that many lanes already, or `lanes` is no lane count.
 */
export function setLanes(patch: PatchDocument, id: string, lanes: number): PatchDocument {
  const node = allNodes(patch).find(candidate => candidate.id === id);
  if (node?.kind !== 'region' || node.lanes === lanes || !isLaneCount(lanes)) return patch;
  return { ...patch, nodes: withLanes(patch.nodes, id, lanes) };
}

/**
 * Connects an output to an input. A variadic input without an index gets another connection; one
 * with an index beyond the first free one gets that one, so that no gap arises. Any other input has
 * the cable that fed it replaced; modulations of the port stay. The same patch is returned if the
 * cable already exists.
 */
export function connect(patch: PatchDocument, from: PortReference, to: InputTarget): PatchDocument {
  const edges = patch.edges ?? [];
  const reference = to.variadic ? variadicTarget(patch, to.reference) : to.reference;
  const replaced = edges.find(edge => edge.to === reference && !isModulation(edge));

  if (replaced?.from === from) return patch;
  return {
    ...patch,
    edges: replaced
      ? edges.map(edge => (edge === replaced ? { ...edge, from } : edge))
      : [...edges, { from, to: reference }],
  };
}

/**
 * Adds a modulation of an input by an output. A modulated input needs a value to start from: without
 * a cable or a value, it is given `startValue`, if there is one. The offsets span one unit up, and
 * also one unit down if `sourceRange` starts below zero. The same patch is returned if the modulation
 * exists already.
 */
export function modulate(
  patch: PatchDocument,
  from: PortReference,
  to: PortReference,
  startValue?: DefaultValue,
  sourceRange?: readonly [number | null, number | null],
): PatchDocument {
  const edges = patch.edges ?? [];
  if (edges.some(edge => edge.from === from && edge.to === to && isModulation(edge))) return patch;

  const hasStart = patch.defaults?.[to] !== undefined || edges.some(edge => edge.to === to && !isModulation(edge));
  const started = hasStart || startValue === undefined ? patch : setDefault(patch, to, startValue);
  return { ...started, edges: [...edges, { from, to, ...initialOffsets(sourceRange) }] };
}

/** Changes one of the two offsets of a modulation, given as the edge object of the patch. */
export function setOffset(patch: PatchDocument, cable: Edge, bound: ModulationBound, offset: number): PatchDocument {
  if (!patch.edges?.includes(cable) || !isModulation(cable) || cable[bound] === offset) return patch;
  return { ...patch, edges: patch.edges.map(edge => (edge === cable ? { ...edge, [bound]: offset } : edge)) };
}

/**
 * Gives an input a value, or takes it away with `undefined`. An index of a variadic input that is
 * left without value, cable and parameter is closed.
 */
export function setDefault(patch: PatchDocument, port: PortReference, value: DefaultValue | undefined): PatchDocument {
  const changed = withDefault(patch, port, value);
  return changed === patch || value !== undefined ? changed : renumberInputs(changed, [port]);
}

function withDefault(patch: PatchDocument, port: PortReference, value: DefaultValue | undefined): PatchDocument {
  if (patch.defaults?.[port] === value) return patch;

  const { defaults: previous, ...rest } = patch;
  const { [port]: _previousValue, ...others } = previous ?? {};
  const defaults = value === undefined ? others : { ...previous, [port]: value };
  return Object.keys(defaults).length > 0 ? { ...rest, defaults } : rest;
}

/** What the user chooses about a parameter; its id is given by the editor. */
export interface ParameterSettings {
  readonly name: string;
  readonly range?: readonly [number, number];
  /** The value to give the port in `defaults`; absent to leave it as it is. */
  readonly start?: DefaultValue;
}

/**
 * Makes a port a parameter, or changes the parameter it is, which keeps its id, unit and skew. The
 * same patch is returned if nothing changes.
 */
export function exposeParameter(patch: PatchDocument, port: PortReference, settings: ParameterSettings): PatchDocument {
  const { name, range, start } = settings;
  const started = start === undefined ? patch : setDefault(patch, port, start);
  const parameters = started.parameters ?? [];
  const existing = parameters.find(parameter => parameter.port === port);
  if (existing && existing.name === name && sameRange(existing.range, range)) return started;

  const { range: _previousRange, ...kept } = existing ?? { id: parameterId(name, parameters), name, port };
  const parameter: Parameter = { ...kept, name, ...(range && { range }) };
  return {
    ...started,
    parameters: existing
      ? parameters.map(candidate => (candidate === existing ? parameter : candidate))
      : [...parameters, parameter],
  };
}

/** Takes the parameter of a port away; the value of the port stays. */
export function removeParameter(patch: PatchDocument, port: PortReference): PatchDocument {
  const parameters = patch.parameters ?? [];
  const kept = parameters.filter(parameter => parameter.port !== port);
  return kept.length === parameters.length ? patch : renumberInputs(withParameters(patch, kept), [port]);
}

/** Removes cables, given as the edge objects of the patch. */
export function disconnect(patch: PatchDocument, cables: readonly Edge[]): PatchDocument {
  const removed = (patch.edges ?? []).filter(edge => cables.includes(edge));
  if (removed.length === 0) return patch;

  const kept = (patch.edges ?? []).filter(edge => !removed.includes(edge));
  return renumberInputs({ ...patch, edges: kept }, removed.map(edge => edge.to));
}

/**
 * Removes nodes, those inside of removed regions included, with their cables, port values and
 * parameters.
 * The remaining connections and values of a variadic input are numbered from 0 again.
 */
export function deleteNodes(
  patch: PatchDocument,
  ids: readonly string[],
): { patch: PatchDocument; deletedIds: string[] } {
  const deleted = new Set(allNodes(patch).filter(node => ids.includes(node.id)).flatMap(idsWithin));
  if (deleted.size === 0) return { patch, deletedIds: [] };

  const touches = (reference: string) => deleted.has(parsePortReference(reference)?.node ?? '');
  const removedEdges = (patch.edges ?? []).filter(edge => touches(edge.from) || touches(edge.to));
  const keptEdges = (patch.edges ?? []).filter(edge => !removedEdges.includes(edge));

  const parameters = patch.parameters?.filter(parameter => !touches(parameter.port));
  const remaining = {
    ...(parameters ? withParameters(patch, parameters) : patch),
    nodes: without(patch.nodes, deleted),
    ...(patch.edges && { edges: keptEdges }),
    ...(patch.defaults && {
      defaults: Object.fromEntries(Object.entries(patch.defaults).filter(([port]) => !touches(port))),
    }),
  };

  return {
    patch: renumberInputs(remaining, removedEdges.filter(edge => !touches(edge.to)).map(edge => edge.to)),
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
    .filter(node => destinations.has(node.id) && destinations.get(node.id) !== containers.get(node.id))
    .reduce((current, node) => moveToContainer(current, node.id, destinations.get(node.id)!), patch);
}

/** The container of every node. */
export function containersOf(patch: PatchDocument): Map<string, ContainerId> {
  return new Map([
    ...patch.nodes.map(node => [node.id, null] as const),
    ...allNodes(patch).flatMap(node =>
      node.kind === 'region' ? node.nodes.map(child => [child.id, node.id] as const) : []),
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

/* A patch without parameters has no list of them. */
function withParameters(patch: PatchDocument, parameters: readonly Parameter[]): PatchDocument {
  const { parameters: _previous, ...rest } = patch;
  return parameters.length > 0 ? { ...rest, parameters } : rest;
}

/* E.g. `filter_cutoff` for "Filter Cutoff": `^[a-z][a-z0-9_]*$`, as the compiler requires. */
function parameterId(name: string, parameters: readonly Parameter[]): string {
  const words = name.toLowerCase().match(/[a-z0-9]+/g)?.join('_') ?? '';
  const base = /^[a-z]/.test(words) ? words : ['parameter', words].filter(Boolean).join('_');
  const taken = new Set(parameters.map(parameter => parameter.id));
  if (!taken.has(base)) return base;
  return Array.from({ length: taken.size + 1 }, (_, number) => `${base}_${number + 2}`).find(id => !taken.has(id))!;
}

function sameRange(first?: readonly [number, number], second?: readonly [number, number]): boolean {
  return first?.[0] === second?.[0] && first?.[1] === second?.[1];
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
  const taken = new Set(allNodes(patch).map(node => node.id));
  /* One candidate more than there are ids, so one of them is free. */
  return Array.from({ length: taken.size + 1 }, (_, number) => `${base}_${number}`).find(id => !taken.has(id))!;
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
  const node = allNodes(patch).find(candidate => candidate.id === id)!;
  if (destination !== null && idsWithin(node).includes(destination)) return patch;

  return { ...patch, nodes: appendTo(without(patch.nodes, new Set([id])), destination, [node]) };
}

/* The first free index for `in` and for an index beyond it, else the index asked for. */
function variadicTarget(patch: PatchDocument, reference: PortReference): PortReference {
  const input = inputOf(reference);
  const free = Math.max(-1, ...usedIndices(patch, input)) + 1;
  const asked = parsePortReference(reference)?.index ?? free;
  return `${input}[${Math.min(asked, free)}]`;
}

/* The indices of a variadic input that have a cable, a value or a parameter, in order. */
function usedIndices(patch: PatchDocument, input: string): number[] {
  const references = [
    ...(patch.edges ?? []).filter(edge => !isModulation(edge)).map(edge => edge.to),
    ...Object.keys(patch.defaults ?? {}),
    ...(patch.parameters ?? []).map(parameter => parameter.port),
  ];
  const indices = references
    .filter(reference => inputOf(reference) === input)
    .flatMap(reference => parsePortReference(reference)?.index ?? []);
  return [...new Set(indices)].sort((first, second) => first - second);
}

/* A source that swings around zero moves the port in both directions. */
function initialOffsets(sourceRange?: readonly [number | null, number | null]): { low: number; high: number } {
  const [start] = sourceRange ?? [0];
  const isBipolar = start === null || start < 0;
  return { low: isBipolar ? -1 : 0, high: 1 };
}

function withMode(nodes: readonly PatchNode[], id: string, mode: MergeNode['mode']): PatchNode[] {
  return nodes.map(node => {
    if (node.kind === 'region') return { ...node, nodes: withMode(node.nodes, id, mode) };
    return node.id === id && node.kind === 'merge' ? { ...node, mode } : node;
  });
}

function withLanes(nodes: readonly PatchNode[], id: string, lanes: number): PatchNode[] {
  return nodes.map(node => {
    if (node.kind !== 'region') return node;
    return node.id === id ? { ...node, lanes } : { ...node, nodes: withLanes(node.nodes, id, lanes) };
  });
}

function appendTo(
  nodes: readonly PatchNode[],
  container: ContainerId,
  added: readonly PatchNode[],
): readonly PatchNode[] {
  if (container === null) return [...nodes, ...added];

  return nodes.map(node => {
    if (node.kind !== 'region') return node;
    return node.id === container
      ? { ...node, nodes: [...node.nodes, ...added] }
      : { ...node, nodes: appendTo(node.nodes, container, added) };
  });
}

function without(nodes: readonly PatchNode[], ids: ReadonlySet<string>): PatchNode[] {
  return nodes
    .filter(node => !ids.has(node.id))
    .map(node => (node.kind === 'region' ? { ...node, nodes: without(node.nodes, ids) } : node));
}

function idsWithin(node: PatchNode): string[] {
  return node.kind === 'region' ? [node.id, ...node.nodes.flatMap(idsWithin)] : [node.id];
}

/* Closes the gaps of the variadic inputs that `changed` names: cables, values and parameters. */
function renumberInputs(patch: PatchDocument, changed: readonly PortReference[]): PatchDocument {
  const indexed = changed.filter(reference => parsePortReference(reference)?.index !== undefined);
  const inputs = new Map([...new Set(indexed.map(inputOf))].map(input => [input, usedIndices(patch, input)]));
  if ([...inputs.values()].every(indices => indices.every((index, position) => index === position))) return patch;

  const renumbered = (reference: PortReference): PortReference => {
    const index = parsePortReference(reference)?.index;
    const indices = inputs.get(inputOf(reference));
    return index === undefined || !indices ? reference : `${inputOf(reference)}[${indices.indexOf(index)}]`;
  };

  return {
    ...patch,
    ...(patch.edges && { edges: patch.edges.map(edge => (renumbered(edge.to) === edge.to ? edge : { ...edge, to: renumbered(edge.to) })) }),
    ...(patch.defaults && {
      defaults: Object.fromEntries(Object.entries(patch.defaults).map(([port, value]) => [renumbered(port), value])),
    }),
    ...(patch.parameters && {
      parameters: patch.parameters.map(parameter => ({ ...parameter, port: renumbered(parameter.port) })),
    }),
  };
}

/* The target port without the index of the connection. */
function inputOf(reference: PortReference): string {
  return reference.replace(/\[[0-9]+]$/, '');
}
