import type { Catalog } from '../domain/Catalog';
import type { Diagnostic } from '../domain/Diagnostic';

/** Port: the compiler of an instrument, which knows its units and the rules of patches. */
export interface PatchCompiler {
  catalog(instrumentPath: string): Promise<Catalog>;
  /** The errors of `patch`, the text of a `patch.json` that need not be saved; empty for a valid one. */
  analyze(instrumentPath: string, patch: string): Promise<Diagnostic[]>;
}
