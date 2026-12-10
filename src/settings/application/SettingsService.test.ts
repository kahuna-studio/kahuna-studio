import { describe, expect, it } from 'vitest';
import type { SettingsRepository } from './SettingsRepository';
import { SettingsService } from './SettingsService';

function createRepository(themeId: string | null, fontSize: string | null) {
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
  it('uses the default for missing or unknown stored values', () => {
    const { repository } = createRepository(null, 'extra-large');
    const settings = new SettingsService(repository);

    expect(settings.fontSize.get()).toBe('medium');
  });

  it('loads and persists the selected font size', () => {
    const { repository, getSavedFontSize } = createRepository(null, 'large');
    const settings = new SettingsService(repository);

    expect(settings.fontSize.get()).toBe('large');
    settings.changeFontSize('small');
    expect(settings.fontSize.get()).toBe('small');
    expect(getSavedFontSize()).toBe('small');
  });
});
