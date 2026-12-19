import { describe, expect, it, vi } from 'vitest';
import { NO_DEVICES } from '../domain/Device';
import { TauriDeviceCatalog, type Invoke } from './TauriDeviceCatalog';

describe('TauriDeviceCatalog', () => {
  it('returns the lists of the backend command list_devices', async () => {
    const lists = { ...NO_DEVICES, audioOutput: ['Speakers'] };
    const invoke = vi.fn().mockResolvedValue(lists);

    expect(await new TauriDeviceCatalog(invoke as Invoke).list()).toBe(lists);
    expect(invoke).toHaveBeenCalledWith('list_devices');
  });

  it('lists no devices when the backend fails', async () => {
    const invoke = vi.fn().mockRejectedValue(new Error('no audio system'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await new TauriDeviceCatalog(invoke as Invoke).list()).toEqual(NO_DEVICES);
  });
});
