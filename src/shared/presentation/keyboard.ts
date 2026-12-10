/* The shortcut modifier is Alt everywhere; on macOS the key is labelled Option (⌥). */

export const MODIFIER_LABEL = isMac() ? '⌥' : 'Alt';

function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
}
