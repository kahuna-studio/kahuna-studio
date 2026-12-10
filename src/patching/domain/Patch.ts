import { err, ok, type Result } from '../../shared/domain/Result';

/* The patch: nodes with typed ports and the connections between them. Immutable;
   every change returns a new Patch or an error explaining why it is not allowed. */

export type NodeKind = 'interface' | 'module' | 'operator';

export interface PatchNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly name: string;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
}

export interface PortRef {
  readonly node: string;
  readonly port: string;
}

/** Signal flows from an output port to an input port. */
export interface Connection {
  readonly from: PortRef;
  readonly to: PortRef;
}

export interface Patch {
  readonly nodes: readonly PatchNode[];
  readonly connections: readonly Connection[];
}

export type PatchError =
  | { type: 'duplicate-node'; node: string }
  | { type: 'unknown-output'; port: PortRef }
  | { type: 'unknown-input'; port: PortRef }
  | { type: 'input-already-connected'; port: PortRef };

export const EMPTY_PATCH: Patch = { nodes: [], connections: [] };

export function addNode(patch: Patch, node: PatchNode): Result<Patch, PatchError> {
  if (patch.nodes.some((existing) => existing.id === node.id)) {
    return err({ type: 'duplicate-node', node: node.id });
  }
  return ok({ ...patch, nodes: [...patch.nodes, node] });
}

/** An input accepts one connection; an output can feed any number of inputs. */
export function connect(patch: Patch, from: PortRef, to: PortRef): Result<Patch, PatchError> {
  if (!hasPort(patch, from, 'outputs')) return err({ type: 'unknown-output', port: from });
  if (!hasPort(patch, to, 'inputs')) return err({ type: 'unknown-input', port: to });
  if (patch.connections.some((connection) => samePort(connection.to, to))) {
    return err({ type: 'input-already-connected', port: to });
  }
  return ok({ ...patch, connections: [...patch.connections, { from, to }] });
}

export function findNode(patch: Patch, id: string): PatchNode | undefined {
  return patch.nodes.find((node) => node.id === id);
}

function hasPort(patch: Patch, ref: PortRef, side: 'inputs' | 'outputs'): boolean {
  return findNode(patch, ref.node)?.[side].includes(ref.port) ?? false;
}

function samePort(a: PortRef, b: PortRef): boolean {
  return a.node === b.node && a.port === b.port;
}
