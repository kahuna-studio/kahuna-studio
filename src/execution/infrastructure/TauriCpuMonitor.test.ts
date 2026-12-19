import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TauriCpuMonitor, type Invoke } from './TauriCpuMonitor';

describe('TauriCpuMonitor', () => {
  let calls: string[];
  let monitor: TauriCpuMonitor;

  beforeEach(() => {
    vi.useFakeTimers();
    calls = [];
    const invoke = (async (command: string) => {
      calls.push(command);
      return 0.25;
    }) as Invoke;
    monitor = new TauriCpuMonitor(invoke);
  });

  afterEach(() => vi.useRealTimers());

  it('reports the load right away and then every second', async () => {
    const loads: number[] = [];
    const unsubscribe = monitor.onLoad((load) => loads.push(load));
    await vi.advanceTimersByTimeAsync(0);
    expect(loads).toEqual([0.25]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(loads).toEqual([0.25, 0.25, 0.25]);
    expect(calls).toEqual(['cpu_load', 'cpu_load', 'cpu_load']);
    unsubscribe();
  });

  it('stops polling when the last listener leaves', async () => {
    const unsubscribe = monitor.onLoad(() => {});
    await vi.advanceTimersByTimeAsync(0);
    unsubscribe();
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(1);
  });

  it('keeps polling while another listener remains', async () => {
    const first = monitor.onLoad(() => {});
    const second = monitor.onLoad(() => {});
    await vi.advanceTimersByTimeAsync(0);
    first();
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(2);
    second();
  });
});
