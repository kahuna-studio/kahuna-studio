import { readItem, writeItem } from '../../infrastructure/browserStorage';
import type { SettingsRepository } from '../application/SettingsRepository';

const THEME_KEY = 'kahuna-theme';
const FONT_SIZE_KEY = 'kahuna-font-size';

/** Stores preferences in the webview's localStorage. */
export class LocalSettingsRepository implements SettingsRepository {
  loadThemeId(): string | null {
    return readItem(THEME_KEY);
  }

  saveThemeId(id: string): void {
    writeItem(THEME_KEY, id);
  }

  loadFontSize(): number | null {
    const value = readItem(FONT_SIZE_KEY);
    return value ? parseInt(value, 10) : null;
  }

  saveFontSize(size: number): void {
    writeItem(FONT_SIZE_KEY, size.toString());
  }
}
