import type { Exporter, ExporterEvent } from '../application/Exporter';
import type { ExportTarget } from '../domain/Export';

export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** Creates the argument through which a backend command streams messages (`Channel` of `@tauri-apps/api/core`). */
export type OpenChannel = <T>(onMessage: (message: T) => void) => unknown;

/** `kahuna-compiler build`, which the backend runs as a process. */
export class TauriExporter implements Exporter {
  private readonly invoke: Invoke;
  private readonly openChannel: OpenChannel;
  private latestExport = 0;
  /** Settles once the backend has started the latest build, so that a cancel cannot overtake it. */
  private spawned: Promise<unknown> = Promise.resolve();

  constructor(invoke: Invoke, openChannel: OpenChannel) {
    this.invoke = invoke;
    this.openChannel = openChannel;
  }

  public async start(
    location: string,
    targets: readonly ExportTarget[],
    listener: (event: ExporterEvent) => void,
  ): Promise<void> {
    const onEvent = this.openChannel<ExporterEvent>(listener);
    const started = this.invoke<void>('export_start', { export: ++this.latestExport, path: location, targets, onEvent });
    this.spawned = started.catch(() => {});
    await started;
  }

  public async cancel(): Promise<void> {
    const latest = this.latestExport;
    await this.spawned;
    await this.invoke<void>('export_cancel', { export: latest });
  }

  public async showResults(location: string): Promise<void> {
    await this.invoke<void>('open_export_directory', { path: location });
  }
}
