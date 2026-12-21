import { isMac } from '../platform';

/* The shortcut modifier is Alt everywhere; on macOS the key is labelled Option (⌥). */

export const MODIFIER_LABEL = isMac() ? '⌥' : 'Alt';
