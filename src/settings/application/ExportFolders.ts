import { NO_EXPORT_DIRECTORIES, type ExportDirectories } from '../domain/ExportDirectory';

/** Port: the folders of this system that exports can go to. */
export interface ExportFolders {
  /** Where the system expects each format; `null` for a format without such a place. */
  readonly defaults: ExportDirectories;
  /** Lets the user pick a folder; `null` if they give up. */
  choose(start: string | null): Promise<string | null>;
}

export const NO_EXPORT_FOLDERS: ExportFolders = {
  defaults: NO_EXPORT_DIRECTORIES,
  choose: () => Promise.resolve(null),
};
