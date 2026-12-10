/** Port: persistence of user preferences. */
export interface SettingsRepository {
  loadThemeId(): string | null;
  saveThemeId(id: string): void;
  loadFontSize(): number | null;
  saveFontSize(size: number): void;
}
