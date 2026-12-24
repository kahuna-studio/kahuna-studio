import { describe, expect, it } from 'vitest';
import defaultPatch from './defaultPatch.json';
import { allNodes, type PatchDocument } from './Patch';
import { addNode, containersOf, deleteNodes, moveToContainers, withoutPositions, withPositions } from './PatchEditing';

const patch = defaultPatch as PatchDocument;
const ids = (document: PatchDocument) => allNodes(document).map((node) => node.id);
const sine = { kind: 'module', unit: 'kahuna-std/sine', shortName: 'sine' } as const;

describe('addNode', () => {
  it('names the node after its unit, with the first free number', () => {
    const outside = addNode(patch, sine, null);
    const inside = addNode(outside.patch, sine, 'voices_0');

    expect([outside.id, inside.id]).toEqual(['sine_1', 'sine_2']);
    expect(containersOf(inside.patch).get('sine_1')).toBeNull();
    expect(containersOf(inside.patch).get('sine_2')).toBe('voices_0');
  });

  it('avoids hyphens in ids', () => {
    const template = { kind: 'converter', unit: 'kahuna-std/to-freq', shortName: 'to-freq' } as const;

    expect(addNode({ nodes: [] }, template, null).id).toBe('to_freq_0');
  });

  it('gives each kind of node the fields it needs', () => {
    const region = addNode({ nodes: [] }, { kind: 'region', unit: 'kahuna-std/poly', shortName: 'poly' }, null);
    const merge = addNode(region.patch, { kind: 'merge', mode: 'sum' }, region.id);

    expect(merge.patch.nodes).toEqual([{
      id: 'poly_0',
      kind: 'region',
      region: 'kahuna-std/poly',
      lanes: 8,
      nodes: [{ id: 'merge_0', kind: 'merge', mode: 'sum' }],
    }]);
  });
});

describe('deleteNodes', () => {
  it('removes the node with its cables and port values', () => {
    const withDefault = { ...patch, defaults: { 'adsr_0.release': 1, 'sine_0.frequency': 440 } };

    const { patch: changed, deletedIds } = deleteNodes(withDefault, ['adsr_0']);

    expect(deletedIds).toEqual(['adsr_0']);
    expect(ids(changed)).not.toContain('adsr_0');
    expect(changed.edges!.filter((edge) => `${edge.from} ${edge.to}`.includes('adsr_0'))).toEqual([]);
    expect(changed.defaults).toEqual({ 'sine_0.frequency': 440 });
  });

  it('removes a region with everything inside of it', () => {
    const { patch: changed } = deleteNodes(patch, ['voices_0']);

    expect(ids(changed)).toEqual(['midi_in_0', 'audio_out_0']);
    expect(changed.edges).toEqual([]);
  });

  it('numbers the remaining connections of a variadic input from 0', () => {
    const { patch: changed } = deleteNodes(patch, ['sine_0']);

    expect(changed.edges).toContainEqual({ from: 'adsr_0.envelope', to: 'vca_0.in[0]' });
  });

  it('keeps fields it does not know', () => {
    const annotated = { ...patch, comment: 'keep' } as PatchDocument;

    expect(deleteNodes(annotated, ['sine_0']).patch).toMatchObject({ comment: 'keep' });
  });

  it('changes nothing for unknown ids', () => {
    expect(deleteNodes(patch, ['nothing']).patch).toBe(patch);
  });
});

describe('moveToContainers', () => {
  it('moves a node out of its region and back, with its cables', () => {
    const outside = moveToContainers(patch, new Map([['sine_0', null]]));
    const back = moveToContainers(outside, new Map([['sine_0', 'voices_0']]));

    expect(containersOf(outside).get('sine_0')).toBeNull();
    expect(containersOf(back).get('sine_0')).toBe('voices_0');
    expect(back.edges).toBe(patch.edges);
  });

  it('leaves the patch as it is if no container changes', () => {
    expect(moveToContainers(patch, new Map([['sine_0', 'voices_0']]))).toBe(patch);
  });

  it('does not move a region into itself', () => {
    expect(moveToContainers(patch, new Map([['voices_0', 'voices_0']]))).toBe(patch);
  });
});

describe('layout', () => {
  it('stores whole positions and keeps what it does not name', () => {
    const layout = { nodes: { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } } };

    expect(withPositions(layout, { b: { x: 5.4, y: 6.6 } })).toEqual({ nodes: { a: { x: 1, y: 2 }, b: { x: 5, y: 7 } } });
    expect(withoutPositions(layout, ['a'])).toEqual({ nodes: { b: { x: 3, y: 4 } } });
  });
});
