import type { Analysis } from '../domain/Analysis';
import type { Catalog } from '../domain/Catalog';

/** Port: the compiler of an instrument, which knows its units and the rules of patches. */
export interface PatchCompiler {
  catalog(instrumentPath: string): Promise<Catalog>;
  /**
   * The errors and warnings of `patch`, the text of a `patch.json` that need not be saved, and the values
   * that can arrive at its ports. A patch with errors has no ranges.
   */
  analyze(instrumentPath: string, patch: string): Promise<Analysis>;
}
