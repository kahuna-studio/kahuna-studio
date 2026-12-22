import { describe, expect, it } from 'vitest';
import defaultPatch from './defaultPatch.json';
import { allNodes, parsePortReference, type PatchDocument } from './Patch';

const nested: PatchDocument = {
  nodes: [
    {
      id: 'voices_0',
      kind: 'region',
      region: 'kahuna-std/poly',
      lanes: 4,
      nodes: [
        {
          id: 'stack_0',
          kind: 'region',
          region: 'kahuna-std/unison',
          lanes: 3,
          nodes: [{ id: 'saw_0', kind: 'module', unit: 'kahuna-std/saw' }],
        },
        { id: 'voices_merge_0', kind: 'merge', mode: 'sum' },
      ],
    },
    { id: 'audio_out_0', kind: 'interface', interface: 'audio_out' },
  ],
};

describe('Patch', () => {
  it('lists the nodes of nested regions after their region', () => {
    expect(allNodes(nested).map((node) => node.id)).toEqual([
      'voices_0', 'stack_0', 'saw_0', 'voices_merge_0', 'audio_out_0',
    ]);
  });

  it('reads plain and indexed port references', () => {
    expect(parsePortReference('adsr_0.release')).toEqual({ node: 'adsr_0', port: 'release' });
    expect(parsePortReference('vca_0.in[1]')).toEqual({ node: 'vca_0', port: 'in', index: 1 });
  });

  it('rejects what is no port reference', () => {
    expect(['adsr_0', '0.out', 'a.in[x]', 'a.b.c'].map(parsePortReference)).toEqual([null, null, null, null]);
  });

  it('has a default patch whose edges connect its own nodes', () => {
    const patch = defaultPatch as PatchDocument;
    const ids = allNodes(patch).map((node) => node.id);
    const referenced = patch.edges!.flatMap(({ from, to }) => [from, to]).map((ref) => parsePortReference(ref)?.node);

    expect(new Set(ids).size).toBe(ids.length);
    expect(referenced.filter((node) => !node || !ids.includes(node))).toEqual([]);
  });
});
