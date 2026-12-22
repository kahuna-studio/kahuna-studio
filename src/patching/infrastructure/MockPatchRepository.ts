import type { PatchRepository } from '../application/PatchRepository';
import type { PatchDocument } from '../domain/Patch';

/** For `npm run dev` in a browser, where there are no files: no instrument has a patch yet. */
export class MockPatchRepository implements PatchRepository {
  public load(): Promise<PatchDocument | null> {
    return Promise.resolve(null);
  }
}
