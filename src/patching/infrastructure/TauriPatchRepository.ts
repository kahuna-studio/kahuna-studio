import type { PatchRepository } from '../application/PatchRepository';
import type { PatchDocument } from '../domain/Patch';
import type { Invoke } from './TauriPatchCompiler';

/** `patch.json` in the instrument directory, read by the backend. */
export class TauriPatchRepository implements PatchRepository {
  private readonly invoke: Invoke;

  constructor(invoke: Invoke) {
    this.invoke = invoke;
  }

  public async load(instrumentPath: string): Promise<PatchDocument | null> {
    const text = await this.invoke<string | null>('read_patch', { path: instrumentPath });
    return text === null ? null : (JSON.parse(text) as PatchDocument);
  }
}
