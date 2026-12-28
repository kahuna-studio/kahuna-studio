import type { Unsubscribe } from '../../shared/application/EventBus';
import type { InputMonitor } from '../application/InputMonitor';

/** For a browser, which has no access to the devices of the Studio. */
export class NoInputMonitor implements InputMonitor {
  public onInput(): Unsubscribe {
    return () => {};
  }
}
