import type { DeviceCatalog } from '../application/DeviceCatalog';
import { NO_DEVICES, type DeviceLists } from '../domain/Device';

/** For a browser (`npm run dev`), where the devices of the machine cannot be listed. */
export class NoDeviceCatalog implements DeviceCatalog {
  public list(): Promise<DeviceLists> {
    return Promise.resolve(NO_DEVICES);
  }
}
