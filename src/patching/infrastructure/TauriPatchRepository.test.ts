import { describe, expect, it } from 'vitest';
import type { Invoke } from './TauriPatchCompiler';
import { TauriPatchRepository } from './TauriPatchRepository';

function answering(answer: unknown) {
  const calls: [string, Record<string, unknown> | undefined][] = [];
  const invoke = ((command: string, args?: Record<string, unknown>) => {
    calls.push([command, args]);
    return Promise.resolve(answer);
  }) as Invoke;
  return { repository: new TauriPatchRepository(invoke), calls };
}

/* Fields the Studio does not know, on every level, and a region. */
const patch = `{
  "$schema": "patch.schema.json",
  "nodes": [
    {
      "id": "voices_0",
      "kind": "region",
      "region": "kahuna-std/poly",
      "lanes": 4,
      "nodes": [
        {
          "id": "adsr_0",
          "kind": "module",
          "unit": "kahuna-std/adsr",
          "future": true
        }
      ]
    }
  ],
  "edges": [],
  "defaults": {
    "adsr_0.release": 1.5
  },
  "future": {
    "kept": 1
  }
}
`;

describe('TauriPatchRepository', () => {
  it('reads patch and layout and keeps fields it does not know', async () => {
    const { repository, calls } = answering({ patch: '{"nodes":[],"future":1}', layout: '{"nodes":{}}' });

    expect(await repository.load('/instrument')).toEqual({ patch: { nodes: [], future: 1 }, layout: { nodes: {} } });
    expect(calls).toEqual([['read_patch', { path: '/instrument' }]]);
  });

  it('gives null for an instrument without files', async () => {
    const { repository } = answering({ patch: null, layout: null });

    expect(await repository.load('/instrument')).toEqual({ patch: null, layout: null });
  });

  it('writes a loaded patch back as it was', async () => {
    const loaded = await answering({ patch, layout: null }).repository.load('/instrument');
    const { repository, calls } = answering(undefined);

    await repository.save('/instrument', loaded.patch!, null);

    expect(calls).toEqual([['save_patch', { path: '/instrument', patch, layout: null }]]);
  });

  it('writes if the files hold what is expected, however they are formatted', async () => {
    const { repository, calls } = answering({ patch: '{"nodes":[]}', layout: null });

    const outcome = await repository.save('/instrument', { nodes: [] }, null, { patch: { nodes: [] }, layout: null });

    expect(outcome).toBe('saved');
    expect(calls.map(([command]) => command)).toEqual(['read_patch', 'save_patch']);
  });

  it('writes nothing over files that somebody else changed', async () => {
    const { repository, calls } = answering({ patch: '{"nodes":[],"edited":true}', layout: null });

    const outcome = await repository.save('/instrument', { nodes: [] }, null, { patch: { nodes: [] }, layout: null });

    expect(outcome).toBe('changed-on-disk');
    expect(calls.map(([command]) => command)).toEqual(['read_patch']);
  });

  it('writes the layout sorted by node id', async () => {
    const { repository, calls } = answering(undefined);

    await repository.save('/instrument', { nodes: [] }, { nodes: { b: { x: 1, y: 2 }, a: { x: 3, y: 4 } } });

    expect(Object.keys(JSON.parse(calls[0][1]!.layout as string).nodes)).toEqual(['a', 'b']);
  });
});
