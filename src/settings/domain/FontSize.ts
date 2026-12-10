
export const DEFAULT_FONT_SIZE = 100;
export const MIN_FONT_SIZE = 70;
export const MAX_FONT_SIZE = 130;

export function isValidFontSize(value: number | null): boolean {
  return value != null && value >= MIN_FONT_SIZE && value <= MAX_FONT_SIZE;
}
