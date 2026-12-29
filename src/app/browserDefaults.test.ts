import { afterEach, describe, expect, it, vi } from 'vitest';
import { disableBrowserDefaults, type BrowserDefaultsOptions } from './browserDefaults';

describe('disableBrowserDefaults', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('suppresses the context menu', () => {
    expect(dispatch('contextmenu').defaultPrevented).toBe(true);
  });

  it.each([
    { key: 'F5' },
    { key: 'F12' },
    { key: 'r', ctrlKey: true },
    { key: 'R', ctrlKey: true, shiftKey: true },
    { key: 'p', ctrlKey: true },
    { key: 'I', code: 'KeyI', ctrlKey: true, shiftKey: true },
  ])('suppresses %o', (keys) => {
    expect(dispatch('keydown', keys).defaultPrevented).toBe(true);
  });

  it.each([
    { key: 'c', code: 'KeyC', ctrlKey: true },
    { key: 'v', ctrlKey: true },
    { key: 'z', ctrlKey: true },
    { key: 'r' },
    { key: 'F2' },
  ])('leaves %o alone', (keys) => {
    expect(dispatch('keydown', keys).defaultPrevented).toBe(false);
  });

  it('uses ⌘ instead of Ctrl on macOS', () => {
    vi.stubGlobal('navigator', { userAgent: 'Macintosh' });

    expect(dispatch('keydown', { key: 'r', metaKey: true }).defaultPrevented).toBe(true);
    expect(dispatch('keydown', { key: 'Dead', code: 'KeyI', metaKey: true, altKey: true }).defaultPrevented).toBe(true);
    expect(dispatch('keydown', { key: 'f', ctrlKey: true }).defaultPrevented).toBe(false);
  });

  it('opens the dev tools on F12 in developer mode', () => {
    const openDevtools = vi.fn();

    dispatch('keydown', { key: 'F12' }, { developerMode: true, openDevtools });

    expect(openDevtools).toHaveBeenCalledOnce();
  });

  it('leaves F12 to the browser in developer mode if it cannot open the dev tools itself', () => {
    expect(dispatch('keydown', { key: 'F12' }, { developerMode: true }).defaultPrevented).toBe(false);
  });
});

function dispatch(type: string, properties: object = {}, options: BrowserDefaultsOptions = { developerMode: false }): Event {
  const target = new EventTarget();
  disableBrowserDefaults(target, options);
  const defaults = { key: '', code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false };
  const event = Object.assign(new Event(type, { cancelable: true }), { ...defaults, ...properties });
  target.dispatchEvent(event);
  return event;
}
