import { THEME_IDS, type ThemeId } from '../../domain/Theme';

/* Display data for the theme picker. Keep in sync with the palettes in styles/themes.css. */

export interface ThemeSwatch {
  id: ThemeId;
  name: string;
  color: string;
  surface: string;
}

const SWATCHES: Record<ThemeId, Omit<ThemeSwatch, 'id'>> = {
  velvet: { name: 'Velvet', color: '#9c83d8', surface: '#171820' },
  slate: { name: 'Slate', color: '#6fb1e8', surface: '#161c26' },
  ember: { name: 'Ember', color: '#e8905a', surface: '#1d1614' },
  moss: { name: 'Moss', color: '#7fc48f', surface: '#151c18' },
  paper: { name: 'Paper', color: '#6b52b0', surface: '#fbfaf7' },
};

export const THEME_SWATCHES: readonly ThemeSwatch[] = THEME_IDS.map((id) => ({ id, ...SWATCHES[id] }));
