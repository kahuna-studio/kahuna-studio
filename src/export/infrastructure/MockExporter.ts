import type { Exporter, ExporterEvent } from '../application/Exporter';
import type { ExportTarget } from '../domain/Export';

const BUILD_MILLISECONDS = 1500;

/** Pretends to build, for the Studio in a browser. */
export class MockExporter implements Exporter {
  private timer: ReturnType<typeof setTimeout> | undefined;

  public async start(
    _location: string,
    targets: readonly ExportTarget[],
    listener: (event: ExporterEvent) => void,
  ): Promise<void> {
    listener({ type: 'output', line: `   Compiling ${targets.join(', ')} (mock)` });
    this.timer = setTimeout(() => listener({ type: 'finished' }), BUILD_MILLISECONDS);
  }

  public async cancel(): Promise<void> {
    clearTimeout(this.timer);
  }

  public async showResults(): Promise<void> {
    throw new Error('There is no file manager to open in a browser');
  }
}
