import type { PatchLayout } from '../domain/Layout';
import type { PatchDocument } from '../domain/Patch';

/** What is stored for an instrument; `null` for what it does not have yet. */
export interface StoredPatch {
  patch: PatchDocument | null;
  layout: PatchLayout | null;
}

/** Port: where the patch of an instrument and its layout are stored. */
export interface PatchRepository {
  /**
   * Rejects with the reason if the instrument requires a toolchain whose patches the Studio does
   * not know, or if something stored cannot be read.
   */
  load(instrumentPath: string): Promise<StoredPatch>;
  /** A layout of `null` leaves the stored one as it is. */
  save(instrumentPath: string, patch: PatchDocument, layout: PatchLayout | null): Promise<void>;
}
