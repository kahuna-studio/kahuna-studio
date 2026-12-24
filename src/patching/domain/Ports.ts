/* What the ports of a patch carry and which of them fit, for feedback while a cable is drawn. Whether
   a patch is valid stays up to the compiler: only the kind of the stream and the value type are
   compared here. Pure functions. */

import type { Catalog, InterfaceDescription, MergeDescription, PortDescription, UnitDescription } from './Catalog';
import type { NodeTemplate } from './NodeTemplate';
import { allNodes, parsePortReference, type PatchDocument, type PatchNode, type PortReference } from './Patch';

/** What a cable carries. A part that is absent is not determined yet and fits everything. */
export interface Stream {
  readonly kind?: PortDescription['kind'];
  readonly valueType?: string;
}

export type PortSide = 'input' | 'output';

/** The loose end of a cable: the port it hangs on, and what that port carries or takes. */
export interface LooseCable {
  readonly reference: PortReference;
  readonly side: PortSide;
  readonly stream: Stream;
  /** Set for a variadic input. */
  readonly variadic?: boolean;
}

type NodeDescription = UnitDescription | InterfaceDescription | MergeDescription;

/** Whether an input that takes `target` can be fed by an output that provides `source`. */
export function fits(source: Stream, target: Stream): boolean {
  return kindsFit(source.kind, target.kind)
    && (source.valueType === undefined || target.valueType === undefined || source.valueType === target.valueType);
}

/** Whether a port of the given side can take the other end of the loose cable. */
export function completes(loose: LooseCable, side: PortSide, stream: Stream): boolean {
  if (loose.side === side) return false;
  return loose.side === 'output' ? fits(loose.stream, stream) : fits(stream, loose.stream);
}

/**
 * The port of a new node the loose cable would be connected to, the first one that fits; `null` if
 * none does. The outputs of a region feed only its own nodes, so a new region cannot feed a cable.
 */
export function fittingPort(template: NodeTemplate, catalog: Catalog, loose: LooseCable): PortDescription | null {
  if (template.kind === 'region' && loose.side === 'input') return null;

  const description = describeTemplate(template, catalog);
  const side: PortSide = loose.side === 'output' ? 'input' : 'output';
  const ports = (side === 'input' ? description?.inputs : description?.outputs) ?? [];
  return ports.find((port) => completes(loose, side, port)) ?? null;
}

/** The description of the unit, interface or merge of a node; `undefined` for an unknown one. */
export function describeNode(node: PatchNode, catalog: Catalog): NodeDescription | undefined {
  switch (node.kind) {
    case 'interface':
      return catalog.interfaces.find((candidate) => candidate.interface === node.interface);
    case 'merge':
      return catalog.merge;
    default:
      return catalog.units.find((candidate) => candidate.unit === (node.kind === 'region' ? node.region : node.unit));
  }
}

/**
 * What an output provides. A merge provides what is connected to it, and a `number` output of an
 * operator is a signal as soon as one of its inputs is, and a parameter otherwise.
 */
export function outputStreams(patch: PatchDocument, catalog: Catalog): (reference: PortReference) => Stream {
  const nodes = new Map(allNodes(patch).map((node) => [node.id, node]));
  const feeding = (patch.edges ?? []).filter((edge) => edge.amount === undefined || edge.amount === null);

  const resolve = (reference: PortReference, visited: ReadonlySet<string>): Stream => {
    const port = parsePortReference(reference);
    const node = port && nodes.get(port.node);
    if (!node) return {};

    const described = describeNode(node, catalog)?.outputs.find((output) => output.name === port.port);
    const isDerived = node.kind === 'merge' || described?.kind === 'number';
    if (!isDerived || visited.has(node.id)) return streamOf(described);

    const sources = feeding
      .filter((edge) => parsePortReference(edge.to)?.node === node.id)
      .map((edge) => resolve(edge.from, new Set([...visited, node.id])));
    if (node.kind === 'merge') return sources[0] ?? {};
    return { ...streamOf(described), kind: numberKind(sources) };
  };

  return (reference) => resolve(reference, new Set());
}

export function streamOf(port: PortDescription | undefined): Stream {
  return {
    ...(port?.kind !== undefined && { kind: port.kind }),
    ...(port?.valueType !== undefined && { valueType: port.valueType }),
  };
}

function describeTemplate(template: NodeTemplate, catalog: Catalog): NodeDescription | undefined {
  switch (template.kind) {
    case 'interface':
      return catalog.interfaces.find((candidate) => candidate.interface === template.interface);
    case 'merge':
      return catalog.merge;
    default:
      return catalog.units.find((candidate) => candidate.unit === template.unit);
  }
}

/* A `number` takes and provides signals and parameters. */
function kindsFit(source: Stream['kind'], target: Stream['kind']): boolean {
  if (source === undefined || target === undefined || source === target) return true;
  if (source === 'number') return target !== 'event';
  return target === 'number' && source !== 'event';
}

function numberKind(sources: readonly Stream[]): Stream['kind'] {
  if (sources.some((source) => source.kind === 'signal')) return 'signal';
  return sources.length > 0 && sources.every((source) => source.kind === 'parameter') ? 'parameter' : 'number';
}
