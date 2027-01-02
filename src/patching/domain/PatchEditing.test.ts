import { describe, expect, it } from 'vitest';
import defaultPatch from './defaultPatch.json';
import { allNodes, type PatchDocument } from './Patch';
import {
  addNode,
  connect,
  containersOf,
  deleteNodes,
  disconnect,
  exposeParameter,
  modulate,
  moveToContainers,
  removeParameter,
  setOffset,
  setDefault,
  setLanes,
  setMergeMode,
  withoutPositions,
  withPositions,
} from './PatchEditing';

const patch = defaultPatch as PatchDocument;
const ids = (document: PatchDocument) => allNodes(document).map(node => node.id);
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
    expect(changed.edges!.filter(edge => `${edge.from} ${edge.to}`.includes('adsr_0'))).toEqual([]);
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

const inputsOf = (document: PatchDocument, node: string) =>
  document.edges!.filter(edge => edge.to.startsWith(`${node}.`)).map(edge => `${edge.from} > ${edge.to}`);

describe('connect', () => {
  it('replaces the cable of an input and keeps its modulations', () => {
    const modulation = { from: 'adsr_0.envelope', to: 'sine_0.frequency', low: 0, high: 100 };
    const modulated = { ...patch, edges: [...patch.edges!, modulation] };

    const changed = connect(modulated, 'gate_0.out', { reference: 'sine_0.frequency', variadic: false });

    expect(inputsOf(changed, 'sine_0')).toEqual([
      'gate_0.out > sine_0.frequency',
      'adsr_0.envelope > sine_0.frequency',
    ]);
  });

  it('gives a variadic input another connection, or replaces the one named', () => {
    const added = connect(patch, 'freq_0.out', { reference: 'vca_0.in', variadic: true });
    const replaced = connect(added, 'gate_0.out', { reference: 'vca_0.in[0]', variadic: true });

    expect(inputsOf(replaced, 'vca_0')).toEqual([
      'gate_0.out > vca_0.in[0]',
      'adsr_0.envelope > vca_0.in[1]',
      'freq_0.out > vca_0.in[2]',
    ]);
  });

  it('returns the same patch for a cable that exists', () => {
    expect(connect(patch, 'freq_0.out', { reference: 'sine_0.frequency', variadic: false })).toBe(patch);
  });
});

describe('disconnect', () => {
  it('numbers the remaining connections of a variadic input from 0', () => {
    const cable = patch.edges!.find(edge => edge.to === 'vca_0.in[0]')!;

    expect(inputsOf(disconnect(patch, [cable]), 'vca_0')).toEqual(['adsr_0.envelope > vca_0.in[0]']);
  });
});

describe('setMergeMode', () => {
  const patch: PatchDocument = {
    nodes: [{ id: 'voices_0', kind: 'region', region: 'kahuna-std/poly', lanes: 2, nodes: [
      { id: 'merge_0', kind: 'merge', mode: 'average' },
    ] }],
    edges: [{ from: 'merge_0.out', to: 'audio_out_0.left' }],
  };

  it('replaces the unit of a merge inside a region and keeps its cables', () => {
    const replaced = setMergeMode(patch, 'merge_0', 'sum');

    expect(allNodes(replaced)[1]).toEqual({ id: 'merge_0', kind: 'merge', mode: 'sum' });
    expect(replaced.edges).toBe(patch.edges);
  });

  it('returns the same patch without a change', () => {
    expect(setMergeMode(patch, 'merge_0', 'average')).toBe(patch);
    expect(setMergeMode(patch, 'voices_0', 'sum')).toBe(patch);
  });
});

describe('setDefault', () => {
  it('sets and removes the value of an input', () => {
    const set = setDefault(patch, 'adsr_0.release', 1.5);

    expect(set.defaults).toEqual({ 'adsr_0.release': 1.5 });
    expect(setDefault(set, 'adsr_0.release', undefined)).not.toHaveProperty('defaults');
    expect(setDefault(set, 'adsr_0.release', 1.5)).toBe(set);
    expect(setDefault(patch, 'adsr_0.release', undefined)).toBe(patch);
  });
});

describe('modulate', () => {
  it('gives an input without cable and value the start value', () => {
    const changed = modulate(patch, 'freq_0.out', 'adsr_0.release', 0.2);

    expect(changed.edges).toContainEqual({ from: 'freq_0.out', to: 'adsr_0.release', low: 0, high: 1 });
    expect(changed.defaults).toEqual({ 'adsr_0.release': 0.2 });
    expect(modulate(changed, 'freq_0.out', 'adsr_0.release', 0.2)).toBe(changed);
  });

  it('leaves the values alone for a connected input', () => {
    expect(modulate(patch, 'adsr_0.envelope', 'sine_0.frequency', 440).defaults).toBeUndefined();
  });

  it('spans both directions for a source whose range starts below zero', () => {
    const added = (range?: [number | null, number | null]) =>
      modulate(patch, 'sine_0.out', 'adsr_0.release', 0.2, range).edges!.at(-1);

    expect(added([-1, 1])).toMatchObject({ low: -1, high: 1 });
    expect(added([null, 1])).toMatchObject({ low: -1, high: 1 });
    expect(added([0, 1])).toMatchObject({ low: 0, high: 1 });
    expect(added()).toMatchObject({ low: 0, high: 1 });
  });
});

describe('setOffset', () => {
  it('changes one offset of a modulation and nothing of a cable', () => {
    const modulated = modulate(patch, 'adsr_0.envelope', 'sine_0.frequency');
    const changed = setOffset(modulated, modulated.edges!.at(-1)!, 'high', 600);

    expect(changed.edges!.at(-1)).toEqual({ from: 'adsr_0.envelope', to: 'sine_0.frequency', low: 0, high: 600 });
    expect(setOffset(changed, changed.edges!.at(-1)!, 'high', 600)).toBe(changed);
    expect(setOffset(patch, patch.edges![0], 'low', 2)).toBe(patch);
  });
});

describe('setLanes', () => {
  const patch: PatchDocument = {
    nodes: [{
      kind: 'region',
      id: 'outer',
      region: 'kahuna-std/poly',
      lanes: 8,
      nodes: [{ kind: 'region', id: 'inner', region: 'kahuna-std/unison', lanes: 3, nodes: [] }],
    }],
  };

  it('changes the lanes of a region, also of a nested one', () => {
    expect(setLanes(patch, 'outer', 4).nodes[0]).toMatchObject({ lanes: 4 });
    expect(setLanes(patch, 'inner', 5).nodes[0]).toMatchObject({ lanes: 8, nodes: [{ lanes: 5 }] });
  });

  it('leaves the patch as it is for the same or an impossible number', () => {
    for (const lanes of [8, 0, -1, 1.5]) expect(setLanes(patch, 'outer', lanes)).toBe(patch);
    expect(setLanes(patch, 'unknown', 2)).toBe(patch);
  });
});

describe('parameters', () => {
  const exposed = exposeParameter(patch, 'adsr_0.release', { name: 'Amp Release', start: 0.5 });

  it('adds the parameter with an id of its name and sets the start value', () => {
    expect(exposed.parameters).toEqual([{ id: 'amp_release', name: 'Amp Release', port: 'adsr_0.release' }]);
    expect(exposed.defaults?.['adsr_0.release']).toBe(0.5);
  });

  it('gives ids that are valid and unique', () => {
    const second = exposeParameter(exposed, 'adsr_0.decay', { name: 'amp release' });
    const third = exposeParameter(second, 'adsr_0.attack', { name: '2. Attack' });

    expect(third.parameters!.map(parameter => parameter.id)).toEqual(['amp_release', 'amp_release_2', 'parameter_2_attack']);
  });

  it('keeps the id and what the settings do not name', () => {
    const skewed = { ...exposed, parameters: [{ ...exposed.parameters![0], skew: 0.5, range: [0, 2] as const }] };

    const renamed = exposeParameter(skewed, 'adsr_0.release', { name: 'Release' });

    expect(renamed.parameters).toEqual([{ id: 'amp_release', name: 'Release', port: 'adsr_0.release', skew: 0.5 }]);
  });

  it('returns the same patch if nothing changes', () => {
    expect(exposeParameter(exposed, 'adsr_0.release', { name: 'Amp Release' })).toBe(exposed);
    expect(removeParameter(exposed, 'adsr_0.decay')).toBe(exposed);
  });

  it('drops the list with the last parameter', () => {
    expect(removeParameter(exposed, 'adsr_0.release')).not.toHaveProperty('parameters');
  });

  it('removes the parameters of deleted nodes', () => {
    expect(deleteNodes(exposed, ['voices_0']).patch).not.toHaveProperty('parameters');
    expect(deleteNodes(exposed, ['sine_0']).patch.parameters).toEqual(exposed.parameters);
  });
});

describe('values of variadic inputs', () => {
  const patch: PatchDocument = {
    nodes: [],
    edges: [{ from: 'a.out', to: 'mult_0.in[0]' }, { from: 'b.out', to: 'mult_0.in[2]' }],
    defaults: { 'mult_0.in[1]': 0.5 },
    parameters: [{ id: 'depth', name: 'Depth', port: 'mult_0.in[1]' }],
  };

  it('keep their index while it is in use', () => {
    const changed = setDefault(patch, 'mult_0.in[1]', undefined);

    expect(changed.edges?.map(edge => edge.to)).toEqual(['mult_0.in[0]', 'mult_0.in[2]']);
  });

  it('move down with their parameters when a cable before them goes', () => {
    const changed = disconnect(patch, [patch.edges![0]]);

    expect(changed.edges?.map(edge => edge.to)).toEqual(['mult_0.in[1]']);
    expect(changed.defaults).toEqual({ 'mult_0.in[0]': 0.5 });
    expect(changed.parameters?.[0].port).toBe('mult_0.in[0]');
  });

  it('are counted when a cable gets the next index', () => {
    const changed = connect(patch, 'c.out', { reference: 'mult_0.in', variadic: true });

    expect(changed.edges?.at(-1)?.to).toBe('mult_0.in[3]');
  });
});
