import type { PatchCompiler } from '../application/PatchCompiler';
import type { Analysis } from '../domain/Analysis';
import type { Catalog } from '../domain/Catalog';

/** For `npm run dev` in a browser, where there is no compiler: the units of the default patch, and every patch is valid. */
export class MockPatchCompiler implements PatchCompiler {
  public catalog(): Promise<Catalog> {
    return Promise.resolve(MOCK_CATALOG);
  }

  public analyze(): Promise<Analysis> {
    return Promise.resolve({ diagnostics: [], ranges: { outputs: {} } });
  }
}

const MOCK_CATALOG: Catalog = {
  units: [
    {
      unit: 'kahuna-std/adsr',
      kind: 'module',
      shortName: 'adsr',
      inputs: [
        { name: 'gate', kind: 'parameter', valueType: 'bool', arity: 'required' },
        { name: 'attack', kind: 'parameter', valueType: 'f32', arity: 'optional', default: 0.01 },
        { name: 'decay', kind: 'parameter', valueType: 'f32', arity: 'optional', default: 0.1 },
        { name: 'sustain', kind: 'parameter', valueType: 'f32', arity: 'optional', default: 0.7 },
        { name: 'release', kind: 'parameter', valueType: 'f32', arity: 'optional', default: 0.2 },
      ],
      outputs: [
        { name: 'envelope', kind: 'signal', valueType: 'f32' },
      ],
    },
    {
      unit: 'kahuna-std/multiply',
      kind: 'operator',
      shortName: 'multiply',
      inputs: [
        { name: 'in', kind: 'number', valueType: 'f32', arity: 'variadic', minConnections: 2 },
      ],
      outputs: [
        { name: 'out', kind: 'number', valueType: 'f32' },
      ],
    },
    {
      unit: 'kahuna-std/poly',
      kind: 'region',
      shortName: 'poly',
      inputs: [
        { name: 'midi_events', kind: 'event', valueType: 'MidiEvent', arity: 'required' },
      ],
      outputs: [
        { name: 'out', kind: 'event', valueType: 'MidiEvent' },
      ],
    },
    {
      unit: 'kahuna-std/sine',
      kind: 'module',
      shortName: 'sine',
      inputs: [
        { name: 'frequency', kind: 'parameter', valueType: 'f32', arity: 'required' },
      ],
      outputs: [
        { name: 'out', kind: 'signal', valueType: 'f32' },
      ],
    },
    {
      unit: 'kahuna-std/to-freq',
      kind: 'converter',
      shortName: 'to-freq',
      inputs: [
        { name: 'midi_events', kind: 'event', valueType: 'MidiEvent', arity: 'required' },
      ],
      outputs: [
        { name: 'out', kind: 'parameter', valueType: 'f32' },
      ],
    },
    {
      unit: 'kahuna-std/to-gate',
      kind: 'converter',
      shortName: 'to-gate',
      inputs: [
        { name: 'midi_events', kind: 'event', valueType: 'MidiEvent', arity: 'required' },
      ],
      outputs: [
        { name: 'out', kind: 'parameter', valueType: 'bool' },
      ],
    },
  ],
  interfaces: [
    {
      interface: 'midi_in',
      inputs: [],
      outputs: [
        { name: 'midi_events', kind: 'event', valueType: 'MidiEvent' },
      ],
    },
    {
      interface: 'audio_out',
      inputs: [
        { name: 'left', kind: 'signal', valueType: 'f32', arity: 'required' },
        { name: 'right', kind: 'signal', valueType: 'f32', arity: 'required' },
      ],
      outputs: [],
    },
  ],
  merge: { modes: ['average', 'sum'], inputs: [{ name: 'in', arity: 'required' }], outputs: [{ name: 'out' }] },
  unsupportedUnits: [],
};
