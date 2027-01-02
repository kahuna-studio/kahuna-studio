import { describe, expect, it } from 'vitest';
import { DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../domain/FontSize';
import { NO_DEVICES } from '../domain/Device';
import type { DeviceCatalog } from './DeviceCatalog';
import type { SettingsRepository } from './SettingsRepository';
import { SettingsService } from './SettingsService';

const noDevices: DeviceCatalog = { list: () => Promise.resolve(NO_DEVICES) };

function createRepository(themeId: string | null, fontSize: number | null) {
  let savedFontSize = fontSize;
  const repository: SettingsRepository = {
    loadThemeId: () => themeId,
    saveThemeId: () => {},
    loadFontSize: () => fontSize,
    saveFontSize: (size) => {
      savedFontSize = size;
    },
    loadDevice: () => null,
    saveDevice: () => {},
    loadExportDirectory: () => null,
    saveExportDirectory: () => {},
  };

  return { repository, getSavedFontSize: () => savedFontSize };
}

describe('SettingsService font size', () => {
  it('uses the default for missing or out-of-range stored values', () => {
    for (const stored of [null, MIN_FONT_SIZE - 10, MAX_FONT_SIZE + 10]) {
      const { repository } = createRepository(null, stored);

      expect(new SettingsService(repository, noDevices).fontSize.get()).toBe(DEFAULT_FONT_SIZE);
    }
  });

  it('loads the stored font size', () => {
    const { repository } = createRepository(null, 120);

    expect(new SettingsService(repository, noDevices).fontSize.get()).toBe(120);
  });

  it('increases and decreases in steps of 10 and persists the result', () => {
    const { repository, getSavedFontSize } = createRepository(null, 100);
    const settings = new SettingsService(repository, noDevices);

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
    const max = new SettingsService(atMax, noDevices);
    max.increaseFontSize();
    expect(max.fontSize.get()).toBe(MAX_FONT_SIZE);
    expect(max.canIncreaseFontSize()).toBe(false);
    expect(max.canDecreaseFontSize()).toBe(true);

    const { repository: atMin } = createRepository(null, MIN_FONT_SIZE);
    const min = new SettingsService(atMin, noDevices);
    min.decreaseFontSize();
    expect(min.fontSize.get()).toBe(MIN_FONT_SIZE);
    expect(min.canDecreaseFontSize()).toBe(false);
    expect(min.canIncreaseFontSize()).toBe(true);
  });
});

describe('SettingsService devices', () => {
  function createDeviceRepository(stored: Record<string, string>) {
    const saved: Record<string, string | null> = {};
    const repository: SettingsRepository = {
      loadThemeId: () => null,
      saveThemeId: () => {},
      loadFontSize: () => null,
      saveFontSize: () => {},
      loadDevice: (kind) => stored[kind] ?? null,
      loadExportDirectory: () => null,
      saveExportDirectory: () => {},
      saveDevice: (kind, name) => {
        saved[kind] = name;
      },
    };
    return { repository, saved };
  }

  it('starts with the stored devices and the system default for the rest', () => {
    const { repository } = createDeviceRepository({ audioOutput: 'Speakers', midiInput: 'Keyboard' });

    expect(new SettingsService(repository, noDevices).devices.get()).toEqual({
      audioOutput: 'Speakers',
      audioInput: null,
      midiInput: 'Keyboard',
      midiOutput: null,
    });
  });

  it('stores a selected device and keeps the others', () => {
    const { repository, saved } = createDeviceRepository({ midiInput: 'Keyboard' });
    const settings = new SettingsService(repository, noDevices);

    settings.selectDevice('audioOutput', 'Headphones');

    expect(settings.devices.get().audioOutput).toBe('Headphones');
    expect(settings.devices.get().midiInput).toBe('Keyboard');
    expect(saved).toEqual({ audioOutput: 'Headphones' });
  });

  it('stores the system default as null', () => {
    const { repository, saved } = createDeviceRepository({ audioOutput: 'Speakers' });
    const settings = new SettingsService(repository, noDevices);

    settings.selectDevice('audioOutput', null);

    expect(settings.devices.get().audioOutput).toBeNull();
    expect(saved).toEqual({ audioOutput: null });
  });

  it('lists the devices of the catalog', async () => {
    const lists = { ...NO_DEVICES, midiOutput: ['Synth'] };
    const { repository } = createDeviceRepository({});
    const settings = new SettingsService(repository, { list: () => Promise.resolve(lists) });

    expect(await settings.listDevices()).toBe(lists);
  });
});

describe('SettingsService export folders', () => {
  const folders = {
    defaults: { clap: '/plugins/clap', vst3: '/plugins/vst3', standalone: null },
    choose: () => Promise.resolve('/chosen'),
  };

  it('uses the folders of the system until others are selected', async () => {
    const service = new SettingsService(createRepository(null, null).repository, noDevices, folders);

    await service.chooseExportDirectory('clap');

    expect(service.exportDirectory('clap')).toBe('/chosen');
    expect(service.exportDirectory('vst3')).toBe('/plugins/vst3');
    expect(service.exportDirectory('standalone')).toBeNull();
  });

  it('returns to the folder of the system', () => {
    const service = new SettingsService(createRepository(null, null).repository, noDevices, folders);
    service.selectExportDirectory('clap', '/own');

    service.selectExportDirectory('clap', null);

    expect(service.exportDirectory('clap')).toBe('/plugins/clap');
  });
});
