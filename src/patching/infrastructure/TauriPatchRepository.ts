import type { PatchRepository, SaveOutcome, StoredPatch } from '../application/PatchRepository';
import type { PatchLayout } from '../domain/Layout';
import type { PatchDocument } from '../domain/Patch';
import { layoutFileText, patchFileText } from './patchFiles';
import type { Invoke } from './TauriPatchCompiler';

/** `patch.json` and `patch.layout.json` in the instrument directory, accessed by the backend. */
export class TauriPatchRepository implements PatchRepository {
  private readonly invoke: Invoke;

  constructor(invoke: Invoke) {
    this.invoke = invoke;
  }

  public async load(instrumentPath: string): Promise<StoredPatch> {
    const files = await this.invoke<{ patch: string | null; layout: string | null }>('read_patch', { path: instrumentPath });
    return {
      patch: files.patch === null ? null : (JSON.parse(files.patch) as PatchDocument),
      layout: files.layout === null ? null : (JSON.parse(files.layout) as PatchLayout),
    };
  }

  public async save(
    instrumentPath: string,
    patch: PatchDocument,
    layout: PatchLayout | null,
    expected?: StoredPatch,
  ): Promise<SaveOutcome> {
    if (expected && !sameContent(await this.load(instrumentPath), expected)) return 'changed-on-disk';

    await this.invoke<void>('save_patch', {
      path: instrumentPath,
      patch: patchFileText(patch),
      layout: layout === null ? null : layoutFileText(layout),
    });
    return 'saved';
  }
}

/* Compared as the Studio would write it, so another formatting of the same content is no change. */
function sameContent(first: StoredPatch, second: StoredPatch): boolean {
  const text = ({ patch, layout }: StoredPatch) =>
    JSON.stringify([patch && patchFileText(patch), layout && layoutFileText(layout)]);
  return text(first) === text(second);
}
