/* Where exports are put, one folder per format. */

export type ExportFormat = 'clap' | 'vst3' | 'standalone';

export const EXPORT_FORMATS: readonly ExportFormat[] = ['clap', 'vst3', 'standalone'];

/** `null`: there is no folder for this format. */
export type ExportDirectories = Readonly<Record<ExportFormat, string | null>>;

export const NO_EXPORT_DIRECTORIES: ExportDirectories = { clap: null, vst3: null, standalone: null };
