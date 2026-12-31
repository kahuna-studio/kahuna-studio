import type { ExportTarget } from '../domain/Export';

/** What a build reports, in the order it happens. `finished` or `failed` is the last event. */
export type ExporterEvent =
  | { readonly type: 'output'; readonly line: string }
  | { readonly type: 'finished' }
  | { readonly type: 'failed'; readonly reason: string };

/** Builds the instrument stored at a location, one build at a time. */
export interface Exporter {
  /** Returns once the build is started. */
  start(location: string, targets: readonly ExportTarget[], listener: (event: ExporterEvent) => void): Promise<void>;
  /** Ends the latest build. */
  cancel(): Promise<void>;
  /** Shows what has been built of the instrument to the user. */
  showResults(location: string): Promise<void>;
}
