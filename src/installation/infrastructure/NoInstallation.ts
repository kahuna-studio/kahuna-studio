import type { Installation } from '../application/Installation';

/** In a browser there is nothing to set up or update. */
export class NoInstallation implements Installation {
  public async prepareToolchain(): Promise<void> {}

  public async updateAvailable(): Promise<boolean> {
    return false;
  }

  public async installUpdate(): Promise<void> {}
}
