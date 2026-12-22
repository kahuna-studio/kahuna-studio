import type { PatchCompiler } from '../application/PatchCompiler';
import type { Catalog } from '../domain/Catalog';
import type { Diagnostic } from '../domain/Diagnostic';

/** For `npm run dev` in a browser, where there is no compiler: a few units, and every patch is valid. */
export class MockPatchCompiler implements PatchCompiler {
  public catalog(): Promise<Catalog> {
    return Promise.resolve(MOCK_CATALOG);
  }

  public analyze(): Promise<Diagnostic[]> {
    return Promise.resolve([]);
  }
}

const MOCK_CATALOG: Catalog = {
  units: [
    {
      unit: 'kahuna-std/sine',
      kind: 'module',
      shortName: 'sine',
      inputs: [{ name: 'frequency', kind: 'parameter', valueType: 'f32', arity: 'required' }],
      outputs: [{ name: 'out', kind: 'signal', valueType: 'f32' }],
    },
    {
      unit: 'kahuna-std/to-freq',
      kind: 'converter',
      shortName: 'to-freq',
      inputs: [{ name: 'midi_events', kind: 'event', valueType: 'MidiEvent', arity: 'required' }],
      outputs: [{ name: 'out', kind: 'parameter', valueType: 'f32' }],
    },
  ],
  interfaces: [
    { interface: 'midi_in', inputs: [], outputs: [{ name: 'midi_events', kind: 'event', valueType: 'MidiEvent' }] },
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
