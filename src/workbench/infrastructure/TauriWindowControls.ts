import type { Window } from '@tauri-apps/api/window';
import type { Unsubscribe } from '../../shared/application/EventBus';
import type { WindowControls } from '../application/WindowFrame';

/** The part of a Tauri window (`getCurrentWindow` of `@tauri-apps/api/window`) that is used here. */
export type TauriWindow = Pick<Window, 'minimize' | 'toggleMaximize' | 'close' | 'isMaximized' | 'onResized'>;

/** Window operations of the Tauri window. Each one needs its permission in `capabilities/default.json`. */
export class TauriWindowControls implements WindowControls {
  private readonly window: TauriWindow;

  constructor(window: TauriWindow) {
    this.window = window;
  }

  public minimize(): Promise<void> {
    return this.window.minimize();
  }

  public toggleMaximize(): Promise<void> {
    return this.window.toggleMaximize();
  }

  public close(): Promise<void> {
    return this.window.close();
  }

  public onMaximizedChange(listener: (maximized: boolean) => void): Unsubscribe {
    const report = () => void this.window.isMaximized().then(listener).catch(console.error);
    // Maximizing and restoring have no events of their own, but both resize the window.
    const listening = this.window.onResized(report);
    report();
    return () => void listening.then((unlisten) => unlisten()).catch(console.error);
  }
}
