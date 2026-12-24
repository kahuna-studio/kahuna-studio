import { describe, expect, it } from 'vitest';
import type { PatchNode } from './Patch';
import { acceptsModulation, canModulate, valueInputOf } from './Values';

const module: PatchNode = { kind: 'module', id: 'a', unit: 'x/y' };
const operator: PatchNode = { kind: 'operator', id: 'b', unit: 'x/y' };
const frequency = { name: 'frequency', kind: 'parameter', valueType: 'f32', arity: 'required' } as const;

describe('valueInputOf', () => {
  it('offers values for parameters of modules and operators', () => {
    expect(valueInputOf(module, frequency)).toBe('number');
    expect(valueInputOf(operator, { ...frequency, kind: 'number', valueType: 'bool' })).toBe('boolean');
  });

  it('offers none for signals, enums, variadic inputs and other nodes', () => {
    expect(valueInputOf(module, { ...frequency, kind: 'signal' })).toBeNull();
    expect(valueInputOf(module, { ...frequency, valueType: 'NoiseColor' })).toBeNull();
    expect(valueInputOf(operator, { ...frequency, arity: 'variadic' })).toBeNull();
    expect(valueInputOf({ kind: 'converter', id: 'c', unit: 'x/y' }, frequency)).toBeNull();
  });
});

describe('modulation', () => {
  it('leads to f32 parameters of modules', () => {
    expect(acceptsModulation(module, frequency)).toBe(true);
    expect(acceptsModulation(operator, frequency)).toBe(false);
  });

  it('comes from f32 signals and parameters', () => {
    expect(canModulate({ kind: 'signal', valueType: 'f32' })).toBe(true);
    expect(canModulate({ kind: 'parameter', valueType: 'bool' })).toBe(false);
    expect(canModulate({ kind: 'event' })).toBe(false);
  });
});
