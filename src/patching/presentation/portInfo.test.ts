import { describe, expect, it } from 'vitest';
import { portInfo } from './portInfo';

describe('portInfo', () => {
  it('tells stream, type, range, connection, default and the value of the patch of an input', () => {
    const info = portInfo({
      name: 'scale',
      side: 'input',
      stream: { kind: 'number', valueType: 'f32' },
      description: { name: 'scale', arity: 'optional', default: 1, range: [-1, 1] },
      patchValue: 0.5,
    });

    expect(info.split('\n')).toEqual([
      'scale',
      'Stream: signal or parameter',
      'Value type: f32',
      'Range: -1 … 1',
      'Connection: optional',
      'Default: 1',
      'Value in patch: 0.5',
    ]);
  });

  it('lists the options of an enum port', () => {
    const info = portInfo({
      name: 'color',
      side: 'input',
      stream: { kind: 'parameter', valueType: 'NoiseColor' },
      description: { name: 'color', arity: 'optional', options: ['White', 'Pink', 'Brown'] },
    });

    expect(info).toContain('Options: White, Pink, Brown');
    expect(info).toContain('Default: none');
  });

  it('tells how many connections a variadic input needs', () => {
    const description = { name: 'in', arity: 'variadic', minConnections: 2 } as const;

    expect(portInfo({ name: 'in[0]', side: 'input', stream: {}, description }))
      .toContain('Connection: variadic, at least 2');
  });

  it('says nothing about connections and defaults of an output', () => {
    const info = portInfo({ name: 'out', side: 'output', stream: {}, description: { name: 'out' } });

    expect(info.split('\n')).toEqual(['out', 'Stream: that of what is connected', 'Value type: that of what is connected']);
  });
});
