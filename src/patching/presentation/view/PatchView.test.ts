import { describe, expect, it } from 'vitest';
import type { Catalog } from '../../domain/Catalog';
import defaultPatch from '../../domain/defaultPatch.json';
import type { PatchDocument } from '../../domain/Patch';
import { MockPatchCompiler } from '../../infrastructure/MockPatchCompiler';
import { portKey, portsCompleting, toPatchView, type NodeView, type PatchView } from './PatchView';

const catalog: Catalog = await new MockPatchCompiler().catalog();
const view = toPatchView(defaultPatch as PatchDocument, catalog);

const node = (id: string, patchView: PatchView = view) => patchView.nodes.find((candidate) => candidate.id === id)!;
const portIds = (ports: NodeView['inputs']) => ports.map((port) => port.id);

function overlap(first: NodeView, second: NodeView) {
  return first.x < second.x + second.width && second.x < first.x + first.width
    && first.y < second.y + second.height && second.y < first.y + first.height;
}

describe('toPatchView', () => {
  it('shows every port of the catalog, connected or not', () => {
    expect(portIds(node('adsr_0').inputs)).toEqual(['gate', 'attack', 'decay', 'sustain', 'release']);
  });

  it('tells about every port what it carries', () => {
    const gate = node('adsr_0').inputs[0];

    expect(gate.info.name).toBe('gate');
    expect(gate.info.facts).toEqual(expect.arrayContaining([
      { label: 'Stream', value: 'parameter' },
      { label: 'Value type', value: 'bool' },
      { label: 'Connection', value: 'required' },
    ]));
    expect(node('vca_0').inputs[1].info.name).toBe('in');
    expect(node('vca_0').inputs[1].info.note).toBeUndefined();
  });

  it('names units and ports with spaces and without the index of a variadic input', () => {
    expect(node('midi_in_0').caption).toBe('midi in');
    expect(node('freq_0').caption).toBe('to freq');
    expect(node('freq_0').inputs[0].name).toBe('midi events');
    expect(node('vca_0').inputs.map((port) => port.name)).toEqual(['in', 'in']);
  });

  it('tells about every cable where it leads and what it carries', () => {
    const wire = view.wires.find((candidate) => candidate.id === 'sine_0.out->vca_0.in[0]')!;

    expect(wire.info.facts).toEqual(expect.arrayContaining([
      { label: 'From', value: 'sine · out' },
      { label: 'To', value: 'multiply · in' },
      { label: 'Stream', value: 'signal' },
      { label: 'Value type', value: 'f32' },
    ]));
  });

  it('shows a variadic input once per connection', () => {
    expect(portIds(node('vca_0').inputs)).toEqual(['in[0]', 'in[1]']);
  });

  it('frames the nodes of a region, which list after it', () => {
    const region = node('voices_0');
    const children = view.nodes.filter((candidate) => candidate.parentId === region.id);

    expect(region.isRegion).toBe(true);
    expect(children.length).toBeGreaterThan(0);
    for (const child of children) {
      expect(view.nodes.indexOf(child)).toBeGreaterThan(view.nodes.indexOf(region));
      expect(child.x).toBeGreaterThan(0);
      expect(child.x + child.width).toBeLessThan(region.width);
      expect(child.y + child.height).toBeLessThan(region.height);
    }
  });

  it('places sources left of their targets and no node on another one', () => {
    expect(node('midi_in_0').x).toBeLessThan(node('voices_0').x);
    expect(node('voices_0').x).toBeLessThan(node('audio_out_0').x);
    for (const first of view.nodes) {
      const siblings = view.nodes.filter((other) => other !== first && other.parentId === first.parentId);
      expect(siblings.filter((other) => overlap(first, other))).toEqual([]);
    }
  });

  it('puts a node where the layout has it and computes the others', () => {
    const stored = toPatchView(defaultPatch as PatchDocument, catalog, { nodes: { audio_out_0: { x: -40, y: 900 } } });

    expect(node('audio_out_0', stored)).toMatchObject({ x: -40, y: 900 });
    expect(node('midi_in_0', stored)).toMatchObject({ x: node('midi_in_0').x, y: node('midi_in_0').y });
  });

  it('grows a region around a node that was moved far out', () => {
    const stored = toPatchView(defaultPatch as PatchDocument, catalog, { nodes: { adsr_0: { x: 2000, y: 1500 } } });
    const region = node('voices_0', stored);
    const moved = node('adsr_0', stored);

    expect(moved).toMatchObject({ x: 2000, y: 1500 });
    expect(region.width).toBeGreaterThan(moved.x + moved.width);
    expect(region.height).toBeGreaterThan(moved.y + moved.height);
  });

  it('draws one wire per edge, between ports that the nodes have', () => {
    expect(view.wires).toHaveLength(defaultPatch.edges.length);
    for (const wire of view.wires) {
      expect(portIds(node(wire.source).outputs)).toContain(wire.sourcePort);
      expect(portIds(node(wire.target).inputs)).toContain(wire.targetPort);
    }
  });

  it('shows the cabled ports of a unit the catalog does not know', () => {
    const unknown = toPatchView({
      nodes: [{ kind: 'module', id: 'a', unit: 'x/y' }, { kind: 'module', id: 'b', unit: 'x/y' }],
      edges: [{ from: 'a.out', to: 'b.in' }],
    }, catalog);

    expect(node('a', unknown).caption).toBe('x/y (unknown)');
    expect(portIds(node('b', unknown).inputs)).toEqual(['in']);
  });

  it('leaves out edges to unknown nodes', () => {
    const dangling: PatchDocument = { nodes: [], edges: [{ from: 'a.out', to: 'b.in' }] };

    expect(toPatchView(dangling, catalog)).toEqual({ nodes: [], wires: [] });
  });
});

describe('cables', () => {
  const patch = defaultPatch as PatchDocument;
  const editable = toPatchView(patch, catalog, null, { openInputs: true });

  it('offers a free row on a variadic input', () => {
    expect(portIds(node('vca_0', editable).inputs)).toEqual(['in[0]', 'in[1]', 'in']);
  });

  it('names the ports that can take the other end of a cable', () => {
    const fromGate = portsCompleting(editable, {
      reference: 'gate_0.out',
      side: 'output',
      stream: { kind: 'parameter', valueType: 'bool' },
    });

    expect([...fromGate]).toContain('adsr_0.gate');
    expect([...fromGate]).not.toContain('adsr_0.attack');
    expect([...fromGate]).not.toContain('gate_0.out');
  });

  it('keeps the edge of the patch on its wire', () => {
    expect(view.wires.map((wire) => wire.edge)).toEqual(patch.edges);
    expect(view.wires[0].edge).toBe(patch.edges![0]);
  });
});

describe('values', () => {
  const patch = defaultPatch as PatchDocument;
  const port = (patchView: PatchView, nodeId: string, portId: string) =>
    node(nodeId, patchView).inputs.find((candidate) => candidate.id === portId)!;

  it('shows the value of the patch, else that of the unit', () => {
    const set = toPatchView({ ...patch, defaults: { 'adsr_0.release': 2 } }, catalog);

    expect(port(set, 'adsr_0', 'release').value).toMatchObject({ current: 2, unitDefault: 0.2, isSet: true });
    expect(port(set, 'adsr_0', 'attack').value).toMatchObject({ current: 0.01, isSet: false });
  });

  it('shows none for a connected input', () => {
    expect(port(view, 'sine_0', 'frequency').value).toBeUndefined();
  });

  it('offers modulation targets for cables that can modulate', () => {
    const fromEnvelope = portsCompleting(view, {
      reference: 'adsr_0.envelope',
      side: 'output',
      stream: { kind: 'signal', valueType: 'f32' },
    });

    expect([...fromEnvelope]).toContain('sine_0.frequency~');
    expect([...fromEnvelope]).not.toContain('adsr_0.gate~');
  });
});

describe('a modulated input', () => {
  const modulations = [
    { from: 'adsr_0.envelope', to: 'sine_0.frequency', low: 0, high: 600 },
    { from: 'gate_0.out', to: 'sine_0.frequency', low: 5, high: -5 },
  ];
  const patch = defaultPatch as PatchDocument;
  const unfed = patch.edges!.filter((edge) => edge.to !== 'sine_0.frequency');
  const modulated = toPatchView(
    { ...patch, edges: [...unfed, ...modulations], defaults: { 'sine_0.frequency': 440 } },
    catalog,
  );
  const sine = node('sine_0', modulated);
  const [frequency, ...others] = sine.inputs;

  it('keeps its value and lists every modulation in a row below', () => {
    expect(frequency.value).toMatchObject({ current: 440 });
    expect(frequency.modulations!.map(({ edge, low, high }) => [edge.from, low, high])).toEqual([
      ['adsr_0.envelope', 0, 600],
      ['gate_0.out', 5, -5],
    ]);
    const rows = [frequency.offsetY, ...frequency.modulations!.map((row) => row.offsetY)];
    expect(rows).toEqual([...rows].sort((first, second) => first - second));
    for (const other of others) expect(other.offsetY).toBeGreaterThan(rows.at(-1)!);
  });

  it('tells the span the modulations reach', () => {
    expect(frequency.info.facts).toContainEqual({ label: 'Modulated span', value: '435 … 1045' });
  });

  it('makes the node higher', () => {
    const plain = node('sine_0', toPatchView({ ...patch, edges: unfed }, catalog));
    expect(sine.height).toBeGreaterThan(plain.height);
  });
});

describe('the range of an output', () => {
  const patch: PatchDocument = { nodes: [{ id: 'multiply_0', kind: 'operator', unit: 'kahuna-std/multiply' }] };
  const output = (view: PatchView) => view.nodes[0].outputs[0];

  it('is the one the compiler derived', () => {
    const port = output(toPatchView(patch, catalog, null, { ranges: { outputs: { 'multiply_0.out': [-0.5, 0.5] } } }));

    expect(port.range).toEqual([-0.5, 0.5]);
    expect(port.info.facts).toContainEqual({ label: 'Range', value: '-0.5 … 0.5' });
  });

  it('is absent for an operator without a derived one', () => {
    expect(output(toPatchView(patch, catalog)).range).toBeUndefined();
  });
});

describe('the merge section of a region', () => {
  const region = node('voices_0');
  const children = view.nodes.filter((candidate) => candidate.parentId === region.id);
  const merges = children.filter((child) => child.mergeMode);

  it('holds the merges, right of all other nodes, with a free place below them', () => {
    const { left, slotY } = region.mergeSection!;

    expect(merges.length).toBeGreaterThan(0);
    for (const child of children) {
      if (child.mergeMode) expect(child.x).toBeGreaterThan(left);
      else expect(child.x + child.width).toBeLessThan(left);
    }
    expect(slotY).toBeGreaterThan(Math.max(...merges.map((merge) => merge.y + merge.height)));
    expect(slotY).toBeLessThan(region.height);
  });

  it('keeps a merge in its place, wherever the layout has it', () => {
    const [merge] = merges;
    const stored = toPatchView(defaultPatch as PatchDocument, catalog, { nodes: { [merge.id]: { x: 5, y: 900 } } });

    expect(node(merge.id, stored)).toMatchObject({ x: merge.x, y: merge.y });
  });
});

describe('a connector', () => {
  it('carries at a connected input what its cable carries', () => {
    const connectors = view.nodes.flatMap((candidate) => [...candidate.inputs, ...candidate.outputs]
      .map((port) => [portKey(candidate.id, port.id), port.connector] as const));
    const connectorOf = new Map(connectors);

    for (const wire of view.wires.filter((candidate) => !candidate.isModulation)) {
      expect(connectorOf.get(portKey(wire.target, wire.targetPort))).toBe(wire.kind);
    }
  });
});
