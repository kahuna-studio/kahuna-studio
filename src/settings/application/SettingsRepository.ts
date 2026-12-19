import type { DeviceKind } from '../domain/Device';

/** Port: persistence of user preferences. */
export interface SettingsRepository {
  loadThemeId(): string | null;
  saveThemeId(id: string): void;
  loadFontSize(): number | null;
  saveFontSize(size: number): void;
  /** The name of the last selected device of this kind, or null for the system default. */
  loadDevice(kind: DeviceKind): string | null;
  saveDevice(kind: DeviceKind, name: string | null): void;
}
