import type { Exporter, ExporterEvent } from '../application/Exporter';
import type { Destination } from '../domain/Export';

const BUILD_MILLISECONDS = 1500;

/** Pretends to build, for the Studio in a browser. */
export class MockExporter implements Exporter {
  private timer: ReturnType<typeof setTimeout> | undefined;

  public async start(
    _location: string,
    destinations: readonly Destination[],
    listener: (event: ExporterEvent) => void,
  ): Promise<void> {
    const targets = destinations.map(({ target }) => target).join(', ');
    const files = destinations.map(({ target, directory }) => `${directory}/instrument.${target}`);
    listener({ type: 'output', line: `   Compiling ${targets} (mock)` });
    this.timer = setTimeout(() => listener({ type: 'finished', files }), BUILD_MILLISECONDS);
  }

  public async cancel(): Promise<void> {
    clearTimeout(this.timer);
  }

  public async reveal(): Promise<void> {
    throw new Error('There is no file manager to open in a browser');
  }
}
