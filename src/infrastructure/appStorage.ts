import type { JsonStore } from '../shared/application/JsonStore';
import { JsonObjectStore } from './JsonObjectStore';

/** Calls a command of the Tauri backend (`invoke` of `@tauri-apps/api/core`). */
export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/**
 * Opens the app's JSON file `fileName` (e.g. `settings.json`) in the user's config directory, which
 * the backend chooses (`%APPDATA%\kahuna` on Windows). Writes are queued, so they reach the disk in
 * order; a file that cannot be read or written never stops the app, it then keeps its values in memory.
 */
export async function openAppFile(fileName: string, invoke: Invoke): Promise<JsonStore> {
  const json = await invoke<string | null>('read_app_file', { name: fileName }).catch((error: unknown) => {
    console.error(`Cannot read ${fileName}`, error);
    return null;
  });

  let queue: Promise<void> = Promise.resolve();
  const persist = (contents: string) => {
    queue = queue
      .then(() => invoke<void>('write_app_file', { name: fileName, contents }))
      .catch((error: unknown) => console.error(`Cannot write ${fileName}`, error));
  };
  return new JsonObjectStore(json, persist);
}

/** Storage that keeps its values only while the app runs, for `npm run dev` in a browser. */
export function openMemoryFile(): JsonStore {
  return new JsonObjectStore(null, () => {});
}
