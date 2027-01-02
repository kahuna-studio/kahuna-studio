import type { JsonStore } from '../../shared/application/JsonStore';
import type { DeviceKind } from '../domain/Device';
import type { ExportFormat } from '../domain/ExportDirectory';
import type { SettingsRepository } from '../application/SettingsRepository';

const THEME_KEY = 'theme';
const FONT_SIZE_KEY = 'fontSize';
const EXPORT_DIRECTORY_KEY = 'exportDirectory';

/** Keeps the preferences in a JsonStore. Stored values of the wrong type count as not stored. */
export class JsonSettingsRepository implements SettingsRepository {
  private readonly store: JsonStore;

  constructor(store: JsonStore) {
    this.store = store;
  }

  public loadThemeId(): string | null {
    const value = this.store.read(THEME_KEY);
    return typeof value === 'string' ? value : null;
  }

  public saveThemeId(id: string): void {
    this.store.write(THEME_KEY, id);
  }

  public loadFontSize(): number | null {
    const value = this.store.read(FONT_SIZE_KEY);
    return typeof value === 'number' ? value : null;
  }

  public saveFontSize(size: number): void {
    this.store.write(FONT_SIZE_KEY, size);
  }

  /** The device kinds are the keys in the file: `audioOutput`, `audioInput`, `midiInput`, `midiOutput`. */
  public loadDevice(kind: DeviceKind): string | null {
    const value = this.store.read(kind);
    return typeof value === 'string' ? value : null;
  }

  public saveDevice(kind: DeviceKind, name: string | null): void {
    this.store.write(kind, name);
  }

  public loadExportDirectory(format: ExportFormat): string | null {
    const value = this.store.read(`${EXPORT_DIRECTORY_KEY}.${format}`);
    return typeof value === 'string' ? value : null;
  }

  public saveExportDirectory(format: ExportFormat, directory: string | null): void {
    this.store.write(`${EXPORT_DIRECTORY_KEY}.${format}`, directory);
  }
}
