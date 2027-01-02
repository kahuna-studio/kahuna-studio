import type { Destination } from '../domain/Export';

/** What a build reports, in the order it happens. `finished` or `failed` is the last event. */
export type ExporterEvent =
  | { readonly type: 'output'; readonly line: string }
  | { readonly type: 'finished'; readonly files: readonly string[] }
  | { readonly type: 'failed'; readonly reason: string };

/** Builds the instrument stored at a location and puts the results into their folders, one export at a time. */
export interface Exporter {
  /** Returns once the build is started. */
  start(location: string, destinations: readonly Destination[], listener: (event: ExporterEvent) => void): Promise<void>;
  /** Ends the latest build. */
  cancel(): Promise<void>;
  /** Shows an exported file in its folder. */
  reveal(file: string): Promise<void>;
}
