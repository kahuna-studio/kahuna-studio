import { describe, expect, it } from 'vitest';
import { MockPatchCompiler } from '../infrastructure/MockPatchCompiler';
import defaultPatch from './defaultPatch.json';
import type { PatchDocument } from './Patch';
import { fits, fittingPort, outputStreams, type LooseCable } from './Ports';

const catalog = await new MockPatchCompiler().catalog();
const patch = defaultPatch as PatchDocument;
const adsr = { kind: 'module', unit: 'kahuna-std/adsr', shortName: 'adsr' } as const;
const poly = { kind: 'region', unit: 'kahuna-std/poly', shortName: 'poly' } as const;

describe('fits', () => {
  it('compares the kind of the stream and the value type', () => {
    expect(fits({ kind: 'signal', valueType: 'f32' }, { kind: 'signal', valueType: 'f32' })).toBe(true);
    expect(fits({ kind: 'signal', valueType: 'f32' }, { kind: 'parameter', valueType: 'f32' })).toBe(false);
    expect(fits({ kind: 'parameter', valueType: 'bool' }, { kind: 'parameter', valueType: 'f32' })).toBe(false);
  });

  it('lets a number take and provide signals and parameters, but no events', () => {
    expect(fits({ kind: 'signal' }, { kind: 'number' })).toBe(true);
    expect(fits({ kind: 'number' }, { kind: 'parameter' })).toBe(true);
    expect(fits({ kind: 'event' }, { kind: 'number' })).toBe(false);
    expect(fits({ kind: 'number' }, { kind: 'event' })).toBe(false);
  });

  it('lets what is not determined fit', () => {
    expect(fits({}, { kind: 'event', valueType: 'MidiEvent' })).toBe(true);
    expect(fits({ kind: 'signal', valueType: 'f32' }, {})).toBe(true);
  });
});

describe('outputStreams', () => {
  it('derives the outputs of operators and merges from what feeds them', () => {
    const streamOf = outputStreams(patch, catalog);

    expect(streamOf('vca_0.out')).toEqual({ kind: 'signal', valueType: 'f32' });
    expect(streamOf('voices_merge_0.out')).toEqual({ kind: 'signal', valueType: 'f32' });
  });

  it('leaves them open without connections, and ends at a cycle', () => {
    const cycle: PatchDocument = {
      nodes: [{ kind: 'merge', id: 'a', mode: 'sum' }, { kind: 'merge', id: 'b', mode: 'sum' }],
      edges: [{ from: 'a.out', to: 'b.in' }, { from: 'b.out', to: 'a.in' }],
    };

    expect(outputStreams(cycle, catalog)('a.out')).toEqual({});
  });
});

describe('fittingPort', () => {
  const gate: LooseCable = {
    reference: 'gate_0.out',
    side: 'output',
    stream: { kind: 'parameter', valueType: 'bool' },
  };
  const events: LooseCable = {
    reference: 'freq_0.midi_events',
    side: 'input',
    stream: { kind: 'event', valueType: 'MidiEvent' },
  };

  it('names the first port of a new node that fits', () => {
    expect(fittingPort(adsr, catalog, gate)?.name).toBe('gate');
    expect(fittingPort(adsr, catalog, events)).toBeNull();
  });

  it('offers no region as the source of a cable', () => {
    expect(fittingPort(poly, catalog, events)).toBeNull();
  });
});
