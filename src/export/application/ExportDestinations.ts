import type { Destination, ExportTarget } from '../domain/Export';

/** Port: where exports are put. `null` means the user gave up when asked for a folder. */
export interface ExportDestinations {
  /** The folder set up for each target; asks for the ones that are missing. */
  configured(targets: readonly ExportTarget[]): Promise<readonly Destination[] | null>;
  /** Asks for one folder that takes all targets this once. */
  chosen(targets: readonly ExportTarget[]): Promise<readonly Destination[] | null>;
}
