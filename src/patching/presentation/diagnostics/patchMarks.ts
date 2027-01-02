import type { Diagnostic } from '../../domain/Diagnostic';
import { parsePortReference } from '../../domain/Patch';
import { portKey, type NodeView, type PatchView, type PortView } from '../view/PatchView';

/* Where the diagnostics of the compiler are shown in the drawn patch. Pure functions. */

export interface PatchMarks {
  /** The messages about a node and its ports, by node id. */
  nodes: ReadonlyMap<string, string>;
  /** The messages about a port, by `node.port` handle. */
  ports: ReadonlyMap<string, string>;
  /** The inputs that lack a connection, by `node.port` handle. */
  unconnected: ReadonlySet<string>;
  /** The ids of the wires with an error. */
  wires: ReadonlySet<string>;
}

export function markPatch(view: PatchView, diagnostics: readonly Diagnostic[]): PatchMarks {
  const located = diagnostics.flatMap((diagnostic) => {
    const node = view.nodes.find((candidate) => candidate.id === diagnostic.node);
    return node ? [{ node, diagnostic }] : [];
  });

  return {
    nodes: messagesBy(located.map(({ node, diagnostic }) => [node.id, diagnostic.message])),
    ports: messagesBy(located.flatMap(({ node, diagnostic }) =>
      faultyPorts(node, diagnostic).map((port) => [portKey(node.id, port.id), diagnostic.message] as const))),
    unconnected: new Set(located
      .filter(({ diagnostic }) => diagnostic.code === 'missing_connection')
      .flatMap(({ node, diagnostic }) => faultyPorts(node, diagnostic).map((port) => portKey(node.id, port.id)))
      .filter((handle) => !view.wires.some((wire) => !wire.isModulation && portKey(wire.target, wire.targetPort) === handle))),
    wires: new Set(view.wires
      .filter((wire) => diagnostics.some(({ edge }) => edge?.from === wire.edge.from && edge.to === wire.edge.to))
      .map((wire) => wire.id)),
  };
}

/** The drawn nodes to look at for a diagnostic: its own, else those its cable connects. */
export function nodesConcerned(view: PatchView, { node, edge }: Diagnostic): string[] {
  const drawn = (ids: (string | undefined)[]) => ids.filter((id) => view.nodes.some((candidate) => candidate.id === id)) as string[];
  const own = drawn([node]);
  return own.length > 0 ? own : drawn([edge?.from, edge?.to].map((end) => parsePortReference(end ?? '')?.node));
}

/*
 * The compiler names a port without the index of a connection. The cable of the diagnostic tells which
 * connection of a variadic input is meant; without one, all rows of the port are.
 */
function faultyPorts(node: NodeView, { port, edge }: Diagnostic): PortView[] {
  if (port === undefined) return [];

  const isEndAtPort = (end: string) => {
    const parsed = parsePortReference(end);
    return parsed?.node === node.id && parsed.port === port;
  };
  const end = [edge?.to, edge?.from].find((candidate) => candidate !== undefined && isEndAtPort(candidate));
  if (end !== undefined) {
    const side = end === edge!.to ? node.inputs : node.outputs;
    return side.filter((candidate) => portKey(node.id, candidate.id) === end);
  }

  const named = (ports: PortView[]) => ports.filter((candidate) => candidate.id.replace(/\[[0-9]+]$/, '') === port);
  const inputs = named(node.inputs);
  return inputs.length > 0 ? inputs : named(node.outputs);
}

function messagesBy(entries: (readonly [string, string])[]): Map<string, string> {
  return entries.reduce(
    (messages, [key, message]) => messages.set(key, [messages.get(key), message].filter(Boolean).join('\n')),
    new Map<string, string>(),
  );
}
