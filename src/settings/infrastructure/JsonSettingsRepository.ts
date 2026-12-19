import type { JsonStore } from '../../shared/application/JsonStore';
import type { SettingsRepository } from '../application/SettingsRepository';

const THEME_KEY = 'theme';
const FONT_SIZE_KEY = 'fontSize';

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
}
