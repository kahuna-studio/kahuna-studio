import type { Window } from '@tauri-apps/api/window';
import type { Unsubscribe } from '../../shared/application/EventBus';
import type { CloseGuard } from '../application/CloseGuard';

/** The part of a Tauri window that is used here. */
export type ClosableWindow = Pick<Window, 'onCloseRequested' | 'destroy'>;

/**
 * Guards the Tauri window. Listening for close requests makes Tauri close the window from the
 * frontend, which needs `core:window:allow-destroy` in `capabilities/default.json`.
 */
export class TauriCloseGuard implements CloseGuard {
  private readonly window: ClosableWindow;

  constructor(window: ClosableWindow) {
    this.window = window;
  }

  public guard(mayClose: () => boolean): Unsubscribe {
    const listening = this.window.onCloseRequested((event) => {
      if (!mayClose()) event.preventDefault();
    });
    return () => void listening.then((unlisten) => unlisten()).catch(console.error);
  }

  public close(): Promise<void> {
    // Unlike `close`, this raises no further close request.
    return this.window.destroy();
  }
}
