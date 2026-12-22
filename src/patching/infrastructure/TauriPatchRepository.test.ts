import { describe, expect, it } from 'vitest';
import type { Invoke } from './TauriPatchCompiler';
import { TauriPatchRepository } from './TauriPatchRepository';

function answering(answer: string | null) {
  const calls: unknown[] = [];
  const invoke = ((command: string, args?: Record<string, unknown>) => {
    calls.push([command, args]);
    return Promise.resolve(answer);
  }) as Invoke;
  return { repository: new TauriPatchRepository(invoke), calls };
}

describe('TauriPatchRepository', () => {
  it('reads the patch of the instrument and keeps fields it does not know', async () => {
    const { repository, calls } = answering('{"nodes":[],"future":1}');

    expect(await repository.load('/instrument')).toEqual({ nodes: [], future: 1 });
    expect(calls).toEqual([['read_patch', { path: '/instrument' }]]);
  });

  it('gives null for an instrument without a patch', async () => {
    expect(await answering(null).repository.load('/instrument')).toBeNull();
  });
});
