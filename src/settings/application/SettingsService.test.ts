import { describe, expect, it } from 'vitest';
import { DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../domain/FontSize';
import type { SettingsRepository } from './SettingsRepository';
import { SettingsService } from './SettingsService';

function createRepository(themeId: string | null, fontSize: number | null) {
  let savedFontSize = fontSize;
  const repository: SettingsRepository = {
    loadThemeId: () => themeId,
    saveThemeId: () => {},
    loadFontSize: () => fontSize,
    saveFontSize: (size) => {
      savedFontSize = size;
    },
  };

  return { repository, getSavedFontSize: () => savedFontSize };
}

describe('SettingsService font size', () => {
  it('uses the default for missing or out-of-range stored values', () => {
    for (const stored of [null, MIN_FONT_SIZE - 10, MAX_FONT_SIZE + 10]) {
      const { repository } = createRepository(null, stored);

      expect(new SettingsService(repository).fontSize.get()).toBe(DEFAULT_FONT_SIZE);
    }
  });

  it('loads the stored font size', () => {
    const { repository } = createRepository(null, 120);

    expect(new SettingsService(repository).fontSize.get()).toBe(120);
  });

  it('increases and decreases in steps of 10 and persists the result', () => {
    const { repository, getSavedFontSize } = createRepository(null, 100);
    const settings = new SettingsService(repository);

    settings.increaseFontSize();
    expect(settings.fontSize.get()).toBe(110);
    expect(getSavedFontSize()).toBe(110);

    settings.decreaseFontSize();
    settings.decreaseFontSize();
    expect(settings.fontSize.get()).toBe(90);
    expect(getSavedFontSize()).toBe(90);
  });

  it('stops at the limits', () => {
    const { repository: atMax } = createRepository(null, MAX_FONT_SIZE);
    const max = new SettingsService(atMax);
    max.increaseFontSize();
    expect(max.fontSize.get()).toBe(MAX_FONT_SIZE);
    expect(max.canIncreaseFontSize()).toBe(false);
    expect(max.canDecreaseFontSize()).toBe(true);

    const { repository: atMin } = createRepository(null, MIN_FONT_SIZE);
    const min = new SettingsService(atMin);
    min.decreaseFontSize();
    expect(min.fontSize.get()).toBe(MIN_FONT_SIZE);
    expect(min.canDecreaseFontSize()).toBe(false);
    expect(min.canIncreaseFontSize()).toBe(true);
  });
});
