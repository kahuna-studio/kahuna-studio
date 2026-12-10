import { describe, expect, it } from 'vitest';
import { createDefaultPatch } from '../domain/defaultPatch';
import { EMPTY_PATCH } from '../domain/Patch';
import { NODE_HEIGHT, toPatchView } from './PatchView';

describe('toPatchView', () => {
  it('places a signal chain in successive columns on one row', () => {
    const view = toPatchView(createDefaultPatch());
    const xs = view.nodes.map((node) => node.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(new Set(view.nodes.map((node) => node.y)).size).toBe(1);
  });

  it('draws one wire per connection, starting at the output port', () => {
    const view = toPatchView(createDefaultPatch());
    const source = view.nodes[0];
    expect(view.wires).toHaveLength(3);
    expect(view.wires[0].path.startsWith(`M ${source.x + 155} ${source.y + NODE_HEIGHT / 2}`)).toBe(true);
  });

  it('handles an empty patch', () => {
    expect(toPatchView(EMPTY_PATCH)).toMatchObject({ nodes: [], wires: [] });
  });
});
