import type { Unsubscribe } from '../../shared/application/EventBus';
import type { CpuMonitor } from '../application/CpuMonitor';

/** For a browser (`npm run dev`), where the machine cannot be measured. Never reports a load. */
export class NoCpuMonitor implements CpuMonitor {
  public onLoad(): Unsubscribe {
    return () => {};
  }
}
