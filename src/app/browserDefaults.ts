import { isMac } from '../shared/platform';

export interface BrowserDefaultsOptions {
  /** Running from source (`npm start`, `npm run dev`): F12 stays available. */
  developerMode: boolean;
  /** Opens the dev tools of the webview. Without it, F12 is left to the browser in developer mode. */
  openDevtools?: () => void;
}

/**
 * Turns off what the webview does on its own and an application does not: the context menu and the
 * browser shortcuts. The Studio's own handlers still get all of these events.
 */
export function disableBrowserDefaults(target: EventTarget, options: BrowserDefaultsOptions): () => void {
  const onContextMenu = (event: Event) => event.preventDefault();
  const onKeyDown = (event: Event) => handleKeyDown(event as KeyboardEvent, options);

  // In the capture phase, so that a component that stops the propagation cannot bring a default back.
  target.addEventListener('contextmenu', onContextMenu, true);
  target.addEventListener('keydown', onKeyDown, true);
  return () => {
    target.removeEventListener('contextmenu', onContextMenu, true);
    target.removeEventListener('keydown', onKeyDown, true);
  };
}

function handleKeyDown(event: KeyboardEvent, { developerMode, openDevtools }: BrowserDefaultsOptions) {
  if (developerMode && event.key === 'F12') {
    if (!openDevtools) return;
    event.preventDefault();
    if (!event.repeat) openDevtools();
  } else if (isBrowserShortcut(event)) {
    event.preventDefault();
  }
}

function isBrowserShortcut(event: KeyboardEvent): boolean {
  return BROWSER_FUNCTION_KEYS.has(event.key) || isBrowserCommand(event) || isDevtoolsCombination(event);
}

/* Ctrl (⌘ on macOS) with a key, with or without Shift. */
function isBrowserCommand(event: KeyboardEvent): boolean {
  const command = isMac() ? event.metaKey : event.ctrlKey;
  return command && !event.altKey && BROWSER_COMMAND_KEYS.has(event.key.toLowerCase());
}

/* Ctrl + Shift on Windows and Linux, ⌘ ⌥ on macOS. Matched by the physical key, as ⌥ changes the character. */
function isDevtoolsCombination(event: KeyboardEvent): boolean {
  const modifiers = isMac()
    ? event.metaKey && event.altKey
    : event.ctrlKey && event.shiftKey && !event.altKey;
  return modifiers && DEVTOOLS_KEY_CODES.has(event.code);
}

/* Find next, reload, caret browsing, dev tools. */
const BROWSER_FUNCTION_KEYS = new Set(['F3', 'F5', 'F7', 'F12']);

/* Reload, find, find next, print, save page, open file, view source, downloads, page zoom. */
const BROWSER_COMMAND_KEYS = new Set(['r', 'f', 'g', 'p', 's', 'o', 'u', 'j', '+', '-', '=', '0']);

/* Inspector, console, element picker. */
const DEVTOOLS_KEY_CODES = new Set(['KeyI', 'KeyJ', 'KeyC']);
