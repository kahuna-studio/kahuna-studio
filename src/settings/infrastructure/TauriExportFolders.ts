import type { ExportFolders } from '../application/ExportFolders';
import { NO_EXPORT_DIRECTORIES } from '../domain/ExportDirectory';

type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** The plugin folders of the system and its folder dialog, both through the backend. */
export async function tauriExportFolders(invoke: Invoke): Promise<ExportFolders> {
  const plugins = await invoke<{ clap: string; vst3: string }>('default_plugin_directories');
  return {
    defaults: { ...NO_EXPORT_DIRECTORIES, ...plugins },
    choose: (start) => invoke<string | null>('select_directory', { start }),
  };
}
