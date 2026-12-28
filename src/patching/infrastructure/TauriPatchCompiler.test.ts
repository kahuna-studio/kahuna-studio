import { describe, expect, it } from 'vitest';
import { TauriPatchCompiler, type Invoke } from './TauriPatchCompiler';

describe('TauriPatchCompiler', () => {
  let calls: [string, unknown][] = [];

  const answering = (answer: unknown) => {
    calls = [];
    const invoke = (async (command: string, args?: unknown) => {
      calls.push([command, args]);
      return answer;
    }) as Invoke;
    return new TauriPatchCompiler(invoke);
  };

  it('reads the catalog of the compiler', async () => {
    const compiler = answering({
      units: [
        {
          unit: 'kahuna-std/multiply',
          kind: 'operator',
          short_name: 'multiply',
          inputs: [{ name: 'in', kind: 'number', value_type: 'f32', arity: 'variadic', min_connections: 2 }],
          outputs: [{ name: 'out', kind: 'number', value_type: 'f32' }],
        },
      ],
      interfaces: [{ interface: 'midi_in', inputs: [], outputs: [{ name: 'midi_events', kind: 'event', value_type: 'MidiEvent' }] }],
      merge: { modes: ['average', 'sum'], inputs: [{ name: 'in', arity: 'required' }], outputs: [{ name: 'out' }] },
      unsupported_units: [{ unit: 'kahuna-std/select', reason: 'type parameters' }],
    });

    const catalog = await compiler.catalog('/instrument');

    expect(calls).toEqual([['compiler_catalog', { path: '/instrument' }]]);
    expect(catalog.units[0]).toEqual({
      unit: 'kahuna-std/multiply',
      kind: 'operator',
      shortName: 'multiply',
      inputs: [{ name: 'in', kind: 'number', valueType: 'f32', arity: 'variadic', minConnections: 2 }],
      outputs: [{ name: 'out', kind: 'number', valueType: 'f32' }],
    });
    expect(catalog.interfaces[0].outputs[0].valueType).toBe('MidiEvent');
    expect(catalog.merge.inputs).toStrictEqual([{ name: 'in', arity: 'required' }]);
    expect(catalog.unsupportedUnits).toEqual([{ unit: 'kahuna-std/select', reason: 'type parameters' }]);
  });

  it('has a patch checked for an instrument', async () => {
    const analysis = {
      diagnostics: [{ code: 'range_exceeded', message: 'exceeded', node: 'sine_0', port: 'frequency' }],
      ranges: { inputs: {}, outputs: { 'mult_0.out': [-0.5, 0.5] } },
    };
    const compiler = answering(analysis);

    expect(await compiler.analyze('/instrument', '{}')).toEqual(analysis);
    expect(calls).toEqual([['compiler_analyze', { path: '/instrument', patch: '{}' }]]);
  });
});
