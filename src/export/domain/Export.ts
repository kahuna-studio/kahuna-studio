/* The export of the loaded instrument: what is to be built and how the last build went. */

/** What `build --target` of the compiler can build. */
export type ExportTarget = 'clap' | 'vst3' | 'standalone';

export const EXPORT_TARGETS: readonly ExportTarget[] = ['clap', 'vst3', 'standalone'];

export interface ExportedInstrument {
  readonly name: string;
  readonly location: string;
}

/** The folder a target is put into. */
export interface Destination {
  readonly target: ExportTarget;
  readonly directory: string;
}

export interface Export {
  readonly instrument: ExportedInstrument | null;
  /** The selected targets, in the order of `EXPORT_TARGETS`. */
  readonly targets: readonly ExportTarget[];
  readonly status: 'idle' | 'building' | 'succeeded' | 'failed' | 'cancelled';
  /** The last lines of the compiler's output, oldest first. */
  readonly output: readonly string[];
  /** Why the build failed, else `null`. */
  readonly failure: string | null;
  /** What the export has put into the destinations. */
  readonly files: readonly string[];
}

export const OUTPUT_LINES = 500;

export const NO_EXPORT: Export = { instrument: null, targets: ['clap', 'vst3'], status: 'idle', output: [], failure: null, files: [] };

export function canStart({ instrument, targets, status }: Export): boolean {
  return instrument !== null && targets.length > 0 && status !== 'building';
}

/** Another instrument, or the same one elsewhere: what was built before says nothing about it. */
export function withInstrument({ targets }: Export, instrument: ExportedInstrument | null): Export {
  return { ...NO_EXPORT, targets, instrument };
}

export function toggled(state: Export, target: ExportTarget): Export {
  const selected = (candidate: ExportTarget) => state.targets.includes(candidate) !== (candidate === target);
  return { ...state, targets: EXPORT_TARGETS.filter(selected) };
}

export function building(state: Export): Export {
  return { ...state, status: 'building', output: [], failure: null, files: [] };
}

export function withOutput(state: Export, line: string): Export {
  return { ...state, output: [...state.output, line].slice(-OUTPUT_LINES) };
}

export function succeeded(state: Export, files: readonly string[]): Export {
  return { ...state, status: 'succeeded', files };
}

export function failed(state: Export, failure: string): Export {
  return { ...state, status: 'failed', failure };
}
