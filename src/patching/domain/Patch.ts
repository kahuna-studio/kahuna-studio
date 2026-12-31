/* The patch of an instrument in the format of `patch.json`, as `schemas/patch.schema.json` of the
   compiler describes it. Loaded objects may carry fields that these types don't name: a change
   copies the objects it touches (`{ ...node }`), so that such fields are kept. */

export interface PatchDocument {
  readonly $schema?: string;
  /** The nodes outside of all regions; a region lists the nodes inside of it. */
  readonly nodes: readonly PatchNode[];
  /** One list for the whole patch: node ids are unique across all regions. */
  readonly edges?: readonly Edge[];
  /** Values of unconnected input ports, by port, e.g. `"adsr_0.release": 1.5`. */
  readonly defaults?: Readonly<Record<PortReference, DefaultValue>>;
  /** The values a host can automate, in the order it lists them. */
  readonly parameters?: readonly Parameter[];
}

/**
 * A port whose value can be set while the instrument plays. It starts at the value of the port in
 * `defaults`, else at the default of the unit.
 */
export interface Parameter {
  /** What saved host projects refer to the parameter by: it never changes. */
  readonly id: string;
  /** What the host shows. */
  readonly name: string;
  readonly port: PortReference;
  /** `[low, high]` of a number; the range of the port if left out. */
  readonly range?: readonly [number, number];
  /** What a number is measured in, e.g. `Hz`. */
  readonly unit?: string;
  /** How the knob of a number is divided: at `position`, the value is `low + (high - low) * position^(1 / skew)`. */
  readonly skew?: number;
}

export type PatchNode = InterfaceNode | RegionNode | UnitNode | MergeNode;

export interface InterfaceNode {
  readonly kind: 'interface';
  readonly id: string;
  readonly interface: 'midi_in' | 'midi_out' | 'audio_in' | 'audio_out';
}

/** A frame around `nodes` that runs them once per lane. */
export interface RegionNode {
  readonly kind: 'region';
  readonly id: string;
  /** The unit of the region, e.g. `kahuna-std/poly`. */
  readonly region: string;
  readonly lanes: number;
  readonly nodes: readonly PatchNode[];
}

export interface UnitNode {
  readonly kind: 'module' | 'converter' | 'operator';
  readonly id: string;
  /** `library/name`, e.g. `kahuna-std/adsr`. */
  readonly unit: string;
}

/** Combines the lanes of the region it is in; the one way out of a region. */
export interface MergeNode {
  readonly kind: 'merge';
  readonly id: string;
  readonly mode: 'average' | 'sum';
}

/** Signal flows from an output port to an input port. */
export interface Edge {
  readonly from: PortReference;
  readonly to: PortReference;
  /**
   * Make the edge a modulation: the range of the source is mapped onto these offsets, in the unit of
   * the port, and the result is added to the value of the port. `low` belongs to the smallest value
   * of the source.
   */
  readonly low?: number | null;
  readonly high?: number | null;
}

export type ModulationBound = 'low' | 'high';

export function isModulation(edge: Edge): boolean {
  return [edge.low, edge.high].some((offset) => offset !== undefined && offset !== null);
}

/** `node.port`, with the index of the connection for variadic inputs: `vca_0.in[1]`. */
export type PortReference = string;

export type DefaultValue = number | boolean;

export interface Port {
  readonly node: string;
  readonly port: string;
  readonly index?: number;
}

const PORT_REFERENCE = /^([A-Za-z_][A-Za-z0-9_-]*)\.([A-Za-z_][A-Za-z0-9_]*)(?:\[([0-9]+)])?$/;

/** All nodes of the patch, those inside of regions following their region. */
export function allNodes(patch: PatchDocument): PatchNode[] {
  return withNestedNodes(patch.nodes);
}

/** `null` for a text that is no port reference. */
export function parsePortReference(reference: PortReference): Port | null {
  const match = PORT_REFERENCE.exec(reference);
  if (!match) return null;
  const [, node, port, index] = match;
  return index === undefined ? { node, port } : { node, port, index: Number(index) };
}

function withNestedNodes(nodes: readonly PatchNode[]): PatchNode[] {
  return nodes.flatMap((node) => (node.kind === 'region' ? [node, ...withNestedNodes(node.nodes)] : [node]));
}
