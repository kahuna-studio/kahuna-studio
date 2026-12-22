import { describe, expect, it } from 'vitest';
import defaultPatch from '../domain/defaultPatch.json';
import type { PatchDocument } from '../domain/Patch';
import { NODE_HEIGHT, NODE_WIDTH, toPatchView } from './PatchView';

const patch = defaultPatch as PatchDocument;

describe('toPatchView', () => {
  it('places every node, also those of regions, right of its sources', () => {
    const view = toPatchView(patch);
    const x = (id: string) => view.nodes.find((node) => node.id === id)!.x;

    expect(view.nodes).toHaveLength(9);
    expect(x('midi_in_0')).toBeLessThan(x('voices_0'));
    expect(x('voices_0')).toBeLessThan(x('freq_0'));
    expect(x('voices_merge_0')).toBeLessThan(x('audio_out_0'));
  });

  it('shows the connected ports, variadic ones with their index', () => {
    const vca = toPatchView(patch).nodes.find((node) => node.id === 'vca_0')!;

    expect(vca.ports.map((port) => port.key)).toEqual(['in:in[0]', 'in:in[1]', 'out:out']);
  });

  it('draws one wire per edge, starting at the output port', () => {
    const view = toPatchView(patch);
    const source = view.nodes[0];

    expect(view.wires).toHaveLength(10);
    expect(view.wires[0].path.startsWith(`M ${source.x + NODE_WIDTH} ${source.y + NODE_HEIGHT / 2}`)).toBe(true);
  });

  it('leaves out edges to unknown nodes', () => {
    const dangling: PatchDocument = { nodes: [], edges: [{ from: 'a.out', to: 'b.in' }] };

    expect(toPatchView(dangling)).toMatchObject({ nodes: [], wires: [] });
  });
});
