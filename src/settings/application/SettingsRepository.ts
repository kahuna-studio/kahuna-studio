import type { DeviceKind } from '../domain/Device';
import type { ExportFormat } from '../domain/ExportDirectory';

/** Port: persistence of user preferences. */
export interface SettingsRepository {
  loadThemeId(): string | null;
  saveThemeId(id: string): void;
  loadFontSize(): number | null;
  saveFontSize(size: number): void;
  /** The name of the last selected device of this kind, or null for the system default. */
  loadDevice(kind: DeviceKind): string | null;
  saveDevice(kind: DeviceKind, name: string | null): void;
  /** The folder the user selected for this format, or null for the default. */
  loadExportDirectory(format: ExportFormat): string | null;
  saveExportDirectory(format: ExportFormat, directory: string | null): void;
}
