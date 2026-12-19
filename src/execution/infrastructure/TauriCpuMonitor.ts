import type { Unsubscribe } from '../../shared/application/EventBus';
import type { CpuMonitor } from '../application/CpuMonitor';

/** Calls a command of the Tauri backend (`invoke` of `@tauri-apps/api/core`). */
export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

const POLL_MS = 1000;

/**
 * CPU load of the whole machine, measured by the backend command `cpu_load`. The backend
 * measures the time since its previous call, so the poll interval is the averaging window.
 * Polls only while somebody listens.
 */
export class TauriCpuMonitor implements CpuMonitor {
  private readonly invoke: Invoke;
  private readonly listeners = new Set<(load: number) => void>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(invoke: Invoke) {
    this.invoke = invoke;
  }

  public onLoad(listener: (load: number) => void): Unsubscribe {
    this.listeners.add(listener);
    if (this.timer === undefined) {
      this.timer = setInterval(() => void this.poll(), POLL_MS);
      void this.poll();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    };
  }

  private async poll() {
    try {
      const load = await this.invoke<number>('cpu_load');
      this.listeners.forEach((listener) => listener(load));
    } catch (error) {
      console.error(error);
    }
  }
}
