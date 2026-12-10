/* Which colour themes exist. The palettes themselves are presentation (styles/themes.css). */

export const THEME_IDS = ['velvet', 'slate', 'ember', 'moss', 'paper'] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME_ID: ThemeId = 'velvet';

export function isThemeId(value: string | null): value is ThemeId {
  return THEME_IDS.includes(value as ThemeId);
}
