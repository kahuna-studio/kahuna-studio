import { describe, expect, it } from 'vitest';
import { meterView } from './IoIndicatorsView';

describe('meterView', () => {
  it('fills the meter linearly in decibels down to -60 dBFS', () => {
    expect(meterView(1, false).fill).toBe(1);
    expect(meterView(0.1, false).fill).toBeCloseTo(2 / 3);
    expect(meterView(0.001, false).fill).toBeCloseTo(0);
    expect(meterView(0, false).fill).toBe(0);
    expect(meterView(2, true).fill).toBe(1);
  });
});
