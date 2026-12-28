import type { Installation } from '../application/Installation';

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
type OpenChannel = <T>(onMessage: (message: T) => void) => unknown;

export class TauriInstallation implements Installation {
  private readonly invoke: Invoke;
  private readonly openChannel: OpenChannel;

  constructor(invoke: Invoke, openChannel: OpenChannel) {
    this.invoke = invoke;
    this.openChannel = openChannel;
  }

  public prepareToolchain(onProgress: (message: string) => void): Promise<void> {
    return this.invoke('prepare_toolchain', { onProgress: this.openChannel<string>(onProgress) });
  }

  public updateAvailable(): Promise<boolean> {
    return this.invoke('update_available');
  }

  public installUpdate(): Promise<void> {
    return this.invoke('install_update');
  }
}
