import { describe, expect, it, vi } from 'vitest';
import { TauriCloseGuard, type ClosableWindow } from './TauriCloseGuard';

describe('TauriCloseGuard', () => {
  it('keeps the window open only while it may not be closed', () => {
    const { window, requestClose } = fakeWindow();
    let allowed = false;

    new TauriCloseGuard(window).guard(() => allowed);

    expect(requestClose()).toHaveBeenCalled();
    allowed = true;
    expect(requestClose()).not.toHaveBeenCalled();
  });

  it('closes the window without asking', async () => {
    const { window, destroy } = fakeWindow();

    await new TauriCloseGuard(window).close();

    expect(destroy).toHaveBeenCalled();
  });

  it('stops listening on unsubscribe', async () => {
    const { window, unlisten } = fakeWindow();

    new TauriCloseGuard(window).guard(() => true)();

    await vi.waitFor(() => expect(unlisten).toHaveBeenCalled());
  });
});

function fakeWindow() {
  let handler: Parameters<ClosableWindow['onCloseRequested']>[0] = () => {};
  const unlisten = vi.fn();
  const destroy = vi.fn(async () => {});
  const window: ClosableWindow = {
    destroy,
    onCloseRequested: async (registered) => {
      handler = registered;
      return unlisten;
    },
  };
  const requestClose = () => {
    const preventDefault = vi.fn();
    void handler({ preventDefault } as unknown as Parameters<typeof handler>[0]);
    return preventDefault;
  };
  return { window, unlisten, destroy, requestClose };
}
