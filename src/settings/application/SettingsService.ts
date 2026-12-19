import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { DEFAULT_FONT_SIZE, isValidFontSize, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../domain/FontSize';
import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '../domain/Theme';
import { DEVICE_KINDS, type DeviceKind, type DeviceLists, type DeviceSelection } from '../domain/Device';
import type { DeviceCatalog } from './DeviceCatalog';
import type { SettingsRepository } from './SettingsRepository';

/** User preferences. Unknown stored values fall back to defaults. */
export class SettingsService {
  private readonly repository: SettingsRepository;
  private readonly store: StateStore<ThemeId>;
  private readonly fontSizeStore: StateStore<number>;
  public readonly themeId: ReadableStore<ThemeId>;
  public readonly fontSize: ReadableStore<number>;
  private readonly catalog: DeviceCatalog;
  private readonly deviceStore: StateStore<DeviceSelection>;
  public readonly devices: ReadableStore<DeviceSelection>;

  constructor(repository: SettingsRepository, catalog: DeviceCatalog) {
    this.repository = repository;
    this.catalog = catalog;
    const stored = repository.loadThemeId();
    this.store = new StateStore<ThemeId>(isThemeId(stored) ? stored : DEFAULT_THEME_ID);
    this.themeId = this.store;

    const storedFontSize = repository.loadFontSize();
    this.fontSizeStore = new StateStore<number>(
      isValidFontSize(storedFontSize) ? storedFontSize! : DEFAULT_FONT_SIZE,
    );
    this.fontSize = this.fontSizeStore;

    this.deviceStore = new StateStore<DeviceSelection>(loadDeviceSelection(repository));
    this.devices = this.deviceStore;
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

  /** Remembers the device of this kind; `null` selects the system default. */
  public selectDevice(kind: DeviceKind, name: string | null) {
    this.deviceStore.set({ ...this.deviceStore.get(), [kind]: name });
    this.repository.saveDevice(kind, name);
  }

  /** The devices that are connected right now. */
  public listDevices(): Promise<DeviceLists> {
    return this.catalog.list();
  }

  private changeFontSizeIfValid(size: number) {
    if (isValidFontSize(size)) {
      this.fontSizeStore.set(size);
      this.repository.saveFontSize(size);
    }
  }

}

function loadDeviceSelection(repository: SettingsRepository): DeviceSelection {
  const entries = DEVICE_KINDS.map((kind) => [kind, repository.loadDevice(kind)]);
  return Object.fromEntries(entries) as DeviceSelection;
}
