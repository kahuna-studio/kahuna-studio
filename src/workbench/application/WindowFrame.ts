import type { Unsubscribe } from '../../shared/application/EventBus';

/** Who provides the window buttons: the toolbar, macOS on top of the toolbar, or the surrounding browser. */
export type WindowFrame =
  | { kind: 'toolbar-buttons'; controls: WindowControls }
  | { kind: 'traffic-lights' }
  | { kind: 'browser' };

/** The window operations behind the buttons of the toolbar. */
export interface WindowControls {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  /** Reports the current state right away and again whenever the window may have changed it. */
  onMaximizedChange(listener: (maximized: boolean) => void): Unsubscribe;
}
