import type { Unsubscribe } from '../../shared/application/EventBus';

/** Port: reports the CPU load of the machine, a few times per second. */
export interface CpuMonitor {
  /** Calls `listener` with the load as a fraction, 0 = idle and 1 = all cores busy. */
  onLoad(listener: (load: number) => void): Unsubscribe;
}
