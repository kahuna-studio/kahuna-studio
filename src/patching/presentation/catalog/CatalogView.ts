import type { Catalog } from '../../domain/Catalog';
import { nodeTemplates, type NodeTemplate } from '../../domain/NodeTemplate';
import { displayName } from '../view/displayName';

/* View model of the catalog overlay: what can be added, grouped by kind and narrowed by the text
   the user typed. Pure functions. */

export interface CatalogGroup {
  title: string;
  entries: CatalogEntry[];
}

export interface CatalogEntry {
  key: string;
  name: string;
  detail: string;
  template: NodeTemplate;
}

const GROUP_TITLES: Record<NodeTemplate['kind'], string> = {
  module: 'MODULES',
  converter: 'CONVERTERS',
  operator: 'OPERATORS',
  region: 'REGIONS',
  /* Right below the regions: a merge is how signals leave one. */
  merge: 'MERGE',
  interface: 'INPUTS AND OUTPUTS',
};

/** Groups without a matching entry are left out. */
export function toCatalogView(
  catalog: Catalog,
  filter: string,
  offers: (template: NodeTemplate) => boolean = () => true,
): CatalogGroup[] {
  const needle = searchable(filter.trim());
  const matches = nodeTemplates(catalog)
    .filter(offers)
    .map(toEntry)
    .filter((entry) => searchable(`${entry.name} ${entry.detail}`).includes(needle));

  return Object.entries(GROUP_TITLES)
    .map(([kind, title]) => ({
      title,
      entries: matches
        .filter((entry) => entry.template.kind === kind)
        .sort((first, second) => rank(first, needle) - rank(second, needle) || first.name.localeCompare(second.name)),
    }))
    .filter((group) => group.entries.length > 0);
}

function toEntry(template: NodeTemplate): CatalogEntry {
  switch (template.kind) {
    case 'interface':
      return { key: template.interface, name: displayName(template.interface), detail: 'interface', template };
    case 'merge':
      return { key: `merge-${template.mode}`, name: `merge · ${template.mode}`, detail: 'merge', template };
    default:
      return { key: template.unit, name: displayName(template.shortName), detail: template.unit, template };
  }
}

/* Names that start with the filter come first. */
function rank(entry: CatalogEntry, needle: string): number {
  return searchable(entry.name).startsWith(needle) ? 0 : 1;
}

/* Finds names however their words are separated. */
function searchable(text: string): string {
  return displayName(text).toLowerCase();
}
