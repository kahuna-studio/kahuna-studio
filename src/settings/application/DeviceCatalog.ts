import type { DeviceLists } from '../domain/Device';

/** Port: the audio and MIDI devices that are connected to this machine right now. */
export interface DeviceCatalog {
  /** Never rejects; a device kind that cannot be listed is empty. */
  list(): Promise<DeviceLists>;
}
