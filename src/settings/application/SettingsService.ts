import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { DEFAULT_FONT_SIZE, isValidFontSize, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../domain/FontSize';
import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '../domain/Theme';
import type { SettingsRepository } from './SettingsRepository';

/** User preferences. Unknown stored values fall back to defaults. */
export class SettingsService {
  private readonly repository: SettingsRepository;
  private readonly store: StateStore<ThemeId>;
  private readonly fontSizeStore: StateStore<number>;
  public readonly themeId: ReadableStore<ThemeId>;
  public readonly fontSize: ReadableStore<number>;

  constructor(repository: SettingsRepository) {
    this.repository = repository;
    const stored = repository.loadThemeId();
    this.store = new StateStore<ThemeId>(isThemeId(stored) ? stored : DEFAULT_THEME_ID);
    this.themeId = this.store;

    const storedFontSize = repository.loadFontSize();
    this.fontSizeStore = new StateStore<number>(
      isValidFontSize(storedFontSize) ? storedFontSize! : DEFAULT_FONT_SIZE,
    );
    this.fontSize = this.fontSizeStore;
  }

  public changeTheme(id: ThemeId) {
    this.store.set(id);
    this.repository.saveThemeId(id);
  }

  public canIncreaseFontSize() {
    return this.fontSizeStore.get() < MAX_FONT_SIZE;
  }

  public increaseFontSize() {
    this.changeFontSizeIfValid(this.fontSizeStore.get() + 10);
  }

  public canDecreaseFontSize() {
    return this.fontSizeStore.get() > MIN_FONT_SIZE;
  }

  public decreaseFontSize() {
    this.changeFontSizeIfValid(this.fontSizeStore.get() - 10);
  }

  private changeFontSizeIfValid(size: number) {
    if (isValidFontSize(size)) {
      this.fontSizeStore.set(size);
      this.repository.saveFontSize(size);
    }
  }

}
