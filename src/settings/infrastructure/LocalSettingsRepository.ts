import { readItem, writeItem } from '../../infrastructure/browserStorage';
import type { SettingsRepository } from '../application/SettingsRepository';

const THEME_KEY = 'kahuna-theme';
const FONT_SIZE_KEY = 'kahuna-font-size';

/** Stores preferences in the webview's localStorage. */
export class LocalSettingsRepository implements SettingsRepository {
  public loadThemeId(): string | null {
    return readItem(THEME_KEY);
  }

  public saveThemeId(id: string): void {
    writeItem(THEME_KEY, id);
  }

  public loadFontSize(): number | null {
    const value = readItem(FONT_SIZE_KEY);
    return value ? parseInt(value, 10) : null;
  }

  public saveFontSize(size: number): void {
    writeItem(FONT_SIZE_KEY, size.toString());
  }
}
