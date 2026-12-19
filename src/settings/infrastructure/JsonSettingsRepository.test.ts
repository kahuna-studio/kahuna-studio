import { describe, expect, it } from 'vitest';
import type { JsonStore } from '../../shared/application/JsonStore';
import { JsonSettingsRepository } from './JsonSettingsRepository';

class MemoryStore implements JsonStore {
  public readonly values = new Map<string, unknown>();

  public read(key: string): unknown {
    return this.values.get(key);
  }

  public write(key: string, value: unknown): void {
    this.values.set(key, value);
  }
}

describe('JsonSettingsRepository', () => {
  it('loads nothing from an empty store', () => {
    const repository = new JsonSettingsRepository(new MemoryStore());

    expect(repository.loadThemeId()).toBeNull();
    expect(repository.loadFontSize()).toBeNull();
  });

  it('loads what was saved', () => {
    const repository = new JsonSettingsRepository(new MemoryStore());

    repository.saveThemeId('blue');
    repository.saveFontSize(120);

    expect(repository.loadThemeId()).toBe('blue');
    expect(repository.loadFontSize()).toBe(120);
  });

  it('ignores stored values of the wrong type', () => {
    const store = new MemoryStore();
    store.write('theme', 5);
    store.write('fontSize', '120');

    const repository = new JsonSettingsRepository(store);

    expect(repository.loadThemeId()).toBeNull();
    expect(repository.loadFontSize()).toBeNull();
  });

  it('stores the devices under their kind and loads them back', () => {
    const store = new MemoryStore();
    const repository = new JsonSettingsRepository(store);

    repository.saveDevice('audioOutput', 'Speakers');
    repository.saveDevice('midiInput', 'Keyboard');

    expect(store.values.get('audioOutput')).toBe('Speakers');
    expect(repository.loadDevice('audioOutput')).toBe('Speakers');
    expect(repository.loadDevice('midiInput')).toBe('Keyboard');
    expect(repository.loadDevice('midiOutput')).toBeNull();
  });

  it('loads the system default after it was selected again, and ignores devices of the wrong type', () => {
    const store = new MemoryStore();
    const repository = new JsonSettingsRepository(store);
    repository.saveDevice('audioOutput', 'Speakers');
    repository.saveDevice('audioOutput', null);
    store.write('midiInput', 7);

    expect(repository.loadDevice('audioOutput')).toBeNull();
    expect(repository.loadDevice('midiInput')).toBeNull();
  });
});
