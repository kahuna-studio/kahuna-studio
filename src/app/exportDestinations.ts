import type { Destination, ExportDestinations, ExportTarget } from '../export';
import type { ExportFolders, SettingsService } from '../settings';

/** The folders of the settings as destinations of exports. Connects two contexts that do not know each other. */
export function exportDestinations(settings: SettingsService, folders: ExportFolders): ExportDestinations {
  return {
    async configured(targets) {
      const destinations: Destination[] = [];
      // One after the other, as each missing folder opens a dialog.
      for (const target of targets) {
        const directory = settings.exportDirectory(target) ?? (await settings.chooseExportDirectory(target));
        if (directory === null) return null;
        destinations.push({ target, directory });
      }
      return destinations;
    },
    async chosen(targets: readonly ExportTarget[]) {
      const directory = await folders.choose(null);
      return directory === null ? null : targets.map((target) => ({ target, directory }));
    },
  };
}
