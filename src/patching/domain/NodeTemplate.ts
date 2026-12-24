/* What can be added to a patch: everything the catalog describes, as one list. */

import type { Catalog } from './Catalog';
import type { InterfaceNode, MergeNode } from './Patch';

export type NodeTemplate =
  | { kind: 'module' | 'converter' | 'operator' | 'region'; unit: string; shortName: string }
  | { kind: 'interface'; interface: InterfaceNode['interface'] }
  | { kind: 'merge'; mode: MergeNode['mode'] };

export function nodeTemplates(catalog: Catalog): NodeTemplate[] {
  return [
    ...catalog.units.map(({ kind, unit, shortName }): NodeTemplate => ({ kind, unit, shortName })),
    ...catalog.interfaces.map((description): NodeTemplate => ({
      kind: 'interface',
      interface: description.interface as InterfaceNode['interface'],
    })),
    ...catalog.merge.modes.map((mode): NodeTemplate => ({ kind: 'merge', mode: mode as MergeNode['mode'] })),
  ];
}
