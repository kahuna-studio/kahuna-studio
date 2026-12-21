import { describe, expect, it, vi } from 'vitest';
import { TauriWindowControls, type TauriWindow } from './TauriWindowControls';

describe('TauriWindowControls', () => {
  it('reports the maximized state on subscription and after each resize', async () => {
    const { window, resize, setMaximized } = fakeWindow();
    const listener = vi.fn();

    new TauriWindowControls(window).onMaximizedChange(listener);
    await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith(false));

    setMaximized(true);
    resize();
    await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith(true));
  });

  it('stops listening for resizes on unsubscribe', async () => {
    const { window, unlisten } = fakeWindow();

    new TauriWindowControls(window).onMaximizedChange(() => {})();

    await vi.waitFor(() => expect(unlisten).toHaveBeenCalled());
  });
});

function fakeWindow() {
  let maximized = false;
  let onResize = () => {};
  const unlisten = vi.fn();
  const window: TauriWindow = {
    minimize: async () => {},
    toggleMaximize: async () => {},
    close: async () => {},
    isMaximized: async () => maximized,
    onResized: async (handler) => {
      onResize = () => handler({ event: 'tauri://resize', id: 0, payload: undefined as never });
      return unlisten;
    },
  };
  return {
    window,
    unlisten,
    resize: () => onResize(),
    setMaximized: (value: boolean) => { maximized = value; },
  };
}
