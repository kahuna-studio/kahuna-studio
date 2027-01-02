import { describe, expect, it } from 'vitest';
import defaultPatch from '../../domain/defaultPatch.json';
import type { PatchDocument } from '../../domain/Patch';
import { MockPatchCompiler } from '../../infrastructure/MockPatchCompiler';
import { inMergeSection, movesOf, placementAt } from './patchPlacement';
import { toPatchView } from '../view/PatchView';

const view = toPatchView(defaultPatch as PatchDocument, await new MockPatchCompiler().catalog());
const node = (id: string) => view.nodes.find((candidate) => candidate.id === id)!;
const region = node('voices_0');
const sine = node('sine_0');

describe('placementAt', () => {
  it('finds the region at a point, relative to it', () => {
    const point = { x: region.x + 300, y: region.y + 100 };

    expect(placementAt(view, point)).toEqual({ container: 'voices_0', position: { x: 300, y: 100 } });
    expect(placementAt(view, { x: -50, y: -50 })).toEqual({ container: null, position: { x: -50, y: -50 } });
  });

  it('keeps a node clear of the ports of the region', () => {
    expect(placementAt(view, { x: region.x + 1, y: region.y + 1 }).position).toEqual(region.contentOrigin);
  });
});

describe('movesOf', () => {
  it('leaves out nodes that were dropped where they were', () => {
    expect(movesOf(view, [{ id: 'sine_0', position: { x: sine.x, y: sine.y } }])).toEqual([]);
  });

  it('takes a node out of the region when its center leaves it', () => {
    const [move] = movesOf(view, [{ id: 'sine_0', position: { x: -region.x - 2000, y: sine.y } }]);

    expect(move).toEqual({ id: 'sine_0', container: null, position: { x: -2000, y: region.y + sine.y } });
  });

  it('puts a node into the region it is dropped on', () => {
    const [move] = movesOf(view, [{ id: 'midi_in_0', position: { x: region.x + 300, y: region.y + 100 } }]);

    expect(move).toEqual({ id: 'midi_in_0', container: 'voices_0', position: { x: 300, y: 100 } });
  });

  it('does not put a region into itself', () => {
    const [move] = movesOf(view, [{ id: 'voices_0', position: { x: region.x + 10, y: region.y } }]);

    expect(move.container).toBeNull();
  });
});

describe('inMergeSection', () => {
  const at = (x: number) => ({ x: region.x + x, y: region.y + 100 });

  it('is the right side of a region', () => {
    expect(inMergeSection(view, at(region.mergeSection!.left + 1))).toBe(true);
    expect(inMergeSection(view, at(region.mergeSection!.left - 1))).toBe(false);
    expect(inMergeSection(view, at(region.width + 1))).toBe(false);
  });
});
