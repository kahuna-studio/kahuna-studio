import type { PatchDocument } from '../domain/Patch';

/** Port: where the patch of an instrument is stored. */
export interface PatchRepository {
  /**
   * The stored patch, or `null` if the instrument has none yet. Rejects with the reason if the
   * instrument requires a toolchain whose patches the Studio does not know, or if the patch cannot
   * be read.
   */
  load(instrumentPath: string): Promise<PatchDocument | null>;
}
