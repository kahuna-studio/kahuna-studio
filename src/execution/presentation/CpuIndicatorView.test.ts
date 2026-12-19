import { describe, expect, it } from 'vitest';
import { cpuLabel } from './CpuIndicatorView';

describe('cpuLabel', () => {
  it('shows the load as a rounded percentage', () => {
    expect(cpuLabel(0.256)).toBe('CPU 26%');
    expect(cpuLabel(0)).toBe('CPU 0%');
  });

  it('shows a dash while the load is unknown', () => {
    expect(cpuLabel(undefined)).toBe('CPU –');
  });
});
