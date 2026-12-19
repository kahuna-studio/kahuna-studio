import type { DeviceCatalog } from '../application/DeviceCatalog';
import { NO_DEVICES, type DeviceLists } from '../domain/Device';

/** Calls a command of the Tauri backend (`invoke` of `@tauri-apps/api/core`). */
export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** The devices of this machine, listed by the backend command `list_devices`. */
export class TauriDeviceCatalog implements DeviceCatalog {
  private readonly invoke: Invoke;

  constructor(invoke: Invoke) {
    this.invoke = invoke;
  }

  public async list(): Promise<DeviceLists> {
    try {
      return await this.invoke<DeviceLists>('list_devices');
    } catch (error) {
      console.error('Cannot list the audio and MIDI devices', error);
      return NO_DEVICES;
    }
  }
}
