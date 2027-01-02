import { describe, expect, it } from 'vitest';
import defaultPatch from '../../domain/defaultPatch.json';
import type { PatchDocument } from '../../domain/Patch';
import { MockPatchCompiler } from '../../infrastructure/MockPatchCompiler';
import { markPatch, nodesConcerned } from './patchMarks';
import { toPatchView } from '../view/PatchView';

const catalog = await new MockPatchCompiler().catalog();
const view = toPatchView(defaultPatch as PatchDocument, catalog, null, { openInputs: true });
const message = 'wrong';

describe('markPatch', () => {
  it('marks the port and the node a diagnostic names', () => {
    const marks = markPatch(view, [{ code: 'missing_connection', message, node: 'sine_0', port: 'frequency' }]);

    expect([...marks.nodes]).toEqual([['sine_0', message]]);
    expect([...marks.ports]).toEqual([['sine_0.frequency', message]]);
    expect(marks.wires.size).toBe(0);
  });

  it('marks all rows of a variadic input, or only that of the cable', () => {
    const allRows = markPatch(view, [{ code: 'invalid_index', message, node: 'vca_0', port: 'in' }]);
    const edge = defaultPatch.edges.find(candidate => candidate.to === 'vca_0.in[1]')!;
    const oneRow = markPatch(view, [{ code: 'type_mismatch', message, node: 'vca_0', port: 'in', edge }]);

    expect([...allRows.ports.keys()]).toEqual(['vca_0.in[0]', 'vca_0.in[1]', 'vca_0.in[2]']);
    expect([...oneRow.ports.keys()]).toEqual(['vca_0.in[1]']);
    expect(oneRow.wires.size).toBe(1);
  });

  it('names the inputs that lack a connection', () => {
    const lacking = markPatch(view, [{ code: 'missing_connection', message, node: 'vca_0', port: 'in' }]);
    const other = markPatch(view, [{ code: 'type_mismatch', message, node: 'sine_0', port: 'frequency' }]);

    expect([...lacking.unconnected]).toEqual(['vca_0.in[2]']);
    expect([...other.unconnected]).toEqual([]);
  });

  it('collects the messages of a node', () => {
    const marks = markPatch(view, [
      { code: 'cycle', message: 'first', node: 'sine_0' },
      { code: 'cycle', message: 'second', node: 'sine_0' },
    ]);

    expect(marks.nodes.get('sine_0')).toBe('first\nsecond');
  });

  it('marks nothing for a diagnostic without a place in the patch', () => {
    const marks = markPatch(view, [{ code: 'unknown_node', message, node: 'gone_0', port: 'in' }]);

    expect([marks.nodes.size, marks.ports.size, marks.wires.size]).toEqual([0, 0, 0]);
  });
});

describe('nodesConcerned', () => {
  it('names the node of a diagnostic, else those of its cable', () => {
    const edge = { from: 'midi_in_0.midi_events', to: 'gone_0.in' };

    expect(nodesConcerned(view, { code: 'cycle', message, node: 'sine_0' })).toEqual(['sine_0']);
    expect(nodesConcerned(view, { code: 'unknown_node', message, node: 'gone_0', edge })).toEqual(['midi_in_0']);
    expect(nodesConcerned(view, { code: 'invalid_json', message })).toEqual([]);
  });
});
