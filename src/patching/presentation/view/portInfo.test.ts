import { describe, expect, it } from 'vitest';
import { portInfo, type PortInfo } from './portInfo';

describe('portInfo', () => {
  it('tells stream, type, range, connection, default and the value of the patch of an input', () => {
    const info = portInfo({
      name: 'scale',
      side: 'input',
      stream: { kind: 'number', valueType: 'f32' },
      description: { name: 'scale', arity: 'optional', default: 1, range: [-1, 1] },
      patchValue: 0.5,
    });

    expect(info.name).toBe('scale');
    expect(lines(info)).toEqual([
      'Stream: signal or parameter',
      'Value type: f32',
      'Range: -1 … 1',
      'Connection: optional',
      'Default: 1',
      'Value in patch: 0.5',
    ]);
  });

  it('limits the span of the modulations to the range of the port', () => {
    const info = portInfo({
      name: 'scale',
      side: 'input',
      stream: { kind: 'parameter', valueType: 'f32' },
      description: { name: 'scale', range: [0, 1] },
      modulation: { value: 0.3, offsets: [{ low: -0.5, high: 0.1 }, { low: 0, high: 0.2 }] },
    });

    expect(lines(info)).toContain('Modulated span: 0 … 0.6');
  });

  it('shows an open side of a range as infinite', () => {
    const rangeOf = (range: [number | null, number | null]) =>
      lines(portInfo({ name: 'out', side: 'output', stream: {}, description: { name: 'out', range } }));

    expect(rangeOf([0, null])).toContain('Range: 0 … ∞');
    expect(rangeOf([null, 1])).toContain('Range: −∞ … 1');
  });

  it('lists the options of an enum port', () => {
    const info = portInfo({
      name: 'color',
      side: 'input',
      stream: { kind: 'parameter', valueType: 'NoiseColor' },
      description: { name: 'color', arity: 'optional', options: ['White', 'Pink', 'Brown'] },
    });

    expect(lines(info)).toContain('Options: White, Pink, Brown');
    expect(lines(info)).toContain('Default: none');
  });

  it('tells how many connections a variadic input needs', () => {
    const description = { name: 'in', arity: 'variadic', minConnections: 2 } as const;

    expect(lines(portInfo({ name: 'in[0]', side: 'input', stream: {}, description })))
      .toContain('Connection: variadic, at least 2');
  });

  it('shows no default for an event input', () => {
    const info = portInfo({
      name: 'events',
      side: 'input',
      stream: { kind: 'event', valueType: 'MidiEvent' },
      description: { name: 'events', arity: 'required' },
    });

    expect(lines(info)).toEqual(['Stream: event', 'Value type: MidiEvent', 'Connection: required']);
  });

  it('says nothing about connections and defaults of an output', () => {
    const info = portInfo({ name: 'out', side: 'output', stream: {}, description: { name: 'out' } });

    expect(lines(info)).toEqual(['Stream: that of what is connected', 'Value type: that of what is connected']);
  });
});

function lines({ facts }: PortInfo): string[] {
  return facts.map(({ label, value }) => `${label}: ${value}`);
}
