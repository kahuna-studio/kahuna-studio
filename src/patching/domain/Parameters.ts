import type { Catalog } from './Catalog';
import { allNodes, parsePortReference, type DefaultValue, type PatchDocument } from './Patch';
import { describeNode } from './Ports';

/** The value every parameter starts at, by parameter id; `undefined` if its port has none. */
export type ParameterStarts = Readonly<Record<string, DefaultValue | undefined>>;

export function parameterStarts(patch: PatchDocument, catalog: Catalog): ParameterStarts {
  const nodes = new Map(allNodes(patch).map((node) => [node.id, node]));

  return Object.fromEntries((patch.parameters ?? []).map(({ id, port }) => {
    const target = parsePortReference(port);
    const node = target && nodes.get(target.node);
    const described = node && describeNode(node, catalog)?.inputs.find((input) => input.name === target.port);
    return [id, patch.defaults?.[port] ?? described?.default];
  }));
}
