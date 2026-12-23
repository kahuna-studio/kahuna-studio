import type { PatchRepository, StoredPatch } from '../application/PatchRepository';
import type { PatchLayout } from '../domain/Layout';
import type { PatchDocument } from '../domain/Patch';

/** For `npm run dev` in a browser, where there are no files: what is saved lasts until a reload. */
export class MockPatchRepository implements PatchRepository {
  private readonly stored = new Map<string, StoredPatch>();

  public load(instrumentPath: string): Promise<StoredPatch> {
    return Promise.resolve(this.stored.get(instrumentPath) ?? { patch: null, layout: null });
  }

  public save(instrumentPath: string, patch: PatchDocument, layout: PatchLayout | null): Promise<void> {
    const previous = this.stored.get(instrumentPath)?.layout ?? null;
    this.stored.set(instrumentPath, { patch, layout: layout ?? previous });
    return Promise.resolve();
  }
}
