import type { PatchLayout } from '../domain/Layout';
import type { PatchDocument } from '../domain/Patch';

/* The text of the files of a patch. It depends only on the content, so that a diff shows what was
   changed: fields keep the order they were read in, and layout entries are sorted by node id. */

export function patchFileText(patch: PatchDocument): string {
  return fileText(patch);
}

export function layoutFileText(layout: PatchLayout): string {
  const nodes = layout.nodes
    && Object.fromEntries(Object.entries(layout.nodes).sort(([first], [second]) => (first < second ? -1 : 1)));
  return fileText({ ...layout, ...(nodes && { nodes }) });
}

function fileText(content: object): string {
  return `${JSON.stringify(content, null, 2)}\n`;
}
