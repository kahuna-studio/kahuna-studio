import type { ExportFolders } from '../application/ExportFolders';

/** Folders that do not exist, for the Studio in a browser. */
export const mockExportFolders: ExportFolders = {
  defaults: { clap: '~/.clap', vst3: '~/.vst3', standalone: null },
  choose: () => Promise.resolve('~/exports'),
};
