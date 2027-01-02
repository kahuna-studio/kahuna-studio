import type { CSSProperties } from 'react';
import { Tile, TileBody } from '../../workbench';
import { useStore } from '../../shared/presentation/useStore';
import { DeviceSettings } from './device/DeviceSettings';
import { ExportDirectorySettings } from './export-directory/ExportDirectorySettings';
import { useSettings } from './SettingsContext';
import { THEME_SWATCHES, type ThemeSwatch } from './theme/themeCatalog';
import { settingsTile } from './tileInfo';
import './SettingsTile.css';

export function SettingsTile() {
  const settings = useSettings();
  const themeId = useStore(settings.themeId);
  const fontSize = useStore(settings.fontSize);

  return (
    <Tile id={settingsTile.id} scope="Global">
      <TileBody>
        <section className="settings-section">
          <p className="section-title">THEME</p>
          <div className="theme-grid" role="radiogroup" aria-label="Theme">
            {THEME_SWATCHES.map((swatch) => (
              <ThemeCard
                key={swatch.id}
                swatch={swatch}
                selected={swatch.id === themeId}
                onSelect={() => settings.changeTheme(swatch.id)}
              />
            ))}
          </div>
        </section>
        <section className="settings-section">
          <p className="section-title">FONT SIZE</p>
          <div className="font-size-buttons" aria-label="Font Size">
            <button className="font-size-button small" disabled={!settings.canDecreaseFontSize()} onClick={() => settings.decreaseFontSize()}>-</button>
            <button className="font-size" disabled={true}>{fontSize.toString()}%</button>
            <button className="font-size-button small" disabled={!settings.canIncreaseFontSize()} onClick={() => settings.increaseFontSize()}>+</button>
          </div>
        </section>
        <DeviceSettings />
        <ExportDirectorySettings />
      </TileBody>
    </Tile>
  );
}

function ThemeCard({ swatch, selected, onSelect }: { swatch: ThemeSwatch; selected: boolean; onSelect: () => void }) {
  return (
    <button
      className={`theme-card ${selected ? 'active' : ''}`}
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      style={{ '--sw': swatch.color, '--sw-bg': swatch.surface } as CSSProperties}
      type="button"
    >
      <i className="theme-dot" />
      <span>{swatch.name}</span>
    </button>
  );
}
