import type { Unsubscribe } from '../../shared/application/EventBus';

/** Port: closing the window, which unsaved work can stand in the way of. */
export interface CloseGuard {
  /** Asks `mayClose` whenever the window is about to be closed, and keeps it open if that says no. */
  guard(mayClose: () => boolean): Unsubscribe;
  /** Closes the window without asking, giving up what is unsaved. */
  close(): Promise<void>;
}
