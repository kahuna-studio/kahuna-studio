import { isMac } from '../platform';

/* The modifier of the Studio's shortcuts is Alt everywhere; on macOS the key is labelled Option (⌥).
   Commands that every application has, such as saving, use the one of the platform instead. */

export const MODIFIER_LABEL = isMac() ? '⌥' : 'Alt';
export const COMMAND_LABEL = isMac() ? '⌘' : 'Ctrl';

/** Ctrl (⌘ on macOS) with the letter `key`, with Shift only if asked for, and no other modifier. */
export function isCommand(event: KeyboardEvent, key: string, { shift = false } = {}): boolean {
  const command = isMac() ? event.metaKey : event.ctrlKey;
  return command && !event.altKey && event.shiftKey === shift && event.key.toLowerCase() === key;
}

/** Alt (⌥ on macOS) with the key `code`, and neither Ctrl nor ⌘. */
export function isStudioShortcut(event: KeyboardEvent, code: string): boolean {
  return event.altKey && !event.ctrlKey && !event.metaKey && event.code === code;
}
