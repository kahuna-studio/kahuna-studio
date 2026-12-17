import type { Result } from '../../shared/domain/Result';
import type { FileDialogs } from '../application/FileDialogs';
import type {
  InstrumentEntry,
  InstrumentMetadata,
  InstrumentRepository,
  NewInstrumentDefaults,
} from '../application/InstrumentRepository';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { getParentDirectory } from '../domain/DirectoryPath';
import type { Instrument } from '../domain/Instrument';
import { parseInstrumentHandle } from '../domain/InstrumentHandle';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseVersion } from '../domain/Version';

/** Calls a command of the Tauri backend (`invoke` of `@tauri-apps/api/core`). */
export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/** Small persistent storage; in the app it is the webview's localStorage. */
export interface KeyValueStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

/**
 * Instruments on the file system and native dialogs, through the commands of `src-tauri`.
 * The recent list is kept in the webview's storage as paths with the last known name; the
 * metadata is read from `instrument.toml` every time the list is shown, so names stay current
 * and instruments that were moved or deleted show up as missing.
 * Examples are written by the backend to the app cache directory and are read-only; "save as"
 * copies the whole directory of an example or instrument.
 */
export class TauriWorkspace implements InstrumentRepository, FileDialogs {
  private readonly invoke: Invoke;
  private readonly store: KeyValueStore;
  private examplePaths: Promise<string[]> | undefined;

  constructor(invoke: Invoke, store: KeyValueStore) {
    this.invoke = invoke;
    this.store = store;
  }

  public async recent(): Promise<InstrumentEntry[]> {
    const remembered = this.rememberedInstruments();
    const entries = await Promise.all(remembered.map(({ path, name }) => this.entryAt(path, name)));
    this.storeRecent(entries.map(({ path, name }) => ({ path, name })));
    return entries;
  }

  public async examples(): Promise<InstrumentEntry[]> {
    const paths = await this.exampleDirectories();
    return Promise.all(paths.map((path) => this.entryAt(path, lastSegment(path))));
  }

  public async exists(location: string): Promise<boolean> {
    return (await this.inspect(location)).status !== 'missing';
  }

  public async load(path: string): Promise<Instrument> {
    const found = await this.inspect(path);
    if (found.status === 'missing') throw new Error(`No instrument at ${path}`);
    if (found.status === 'invalid') throw new Error(found.message);

    const instrument = toInstrument(path, found.metadata, found.readOnly);
    if (!found.readOnly) this.remember({ path, name: instrument.name });
    return instrument;
  }

  public async save(instrument: Instrument): Promise<void> {
    await this.invoke('save_instrument', { path: instrument.location, details: detailsOf(instrument) });
    this.rememberSaved(instrument);
  }

  public async copy(source: Instrument, target: Instrument): Promise<void> {
    await this.invoke('copy_instrument', {
      source: source.location,
      target: target.location,
      details: detailsOf(target),
    });
    this.rememberSaved(target);
  }

  public async move(source: Instrument, target: Instrument): Promise<void> {
    await this.invoke('move_instrument', {
      source: source.location,
      target: target.location,
      details: detailsOf(target),
    });
    this.forget(source.location);
    this.rememberSaved(target);
  }

  public newInstrumentDefaults(): NewInstrumentDefaults {
    return {
      parentDirectory: this.store.read(LAST_DIRECTORY_KEY) ?? '',
      creator: this.store.read(LAST_CREATOR_KEY) ?? '',
    };
  }

  public chooseInstrumentDirectory(): Promise<string | null> {
    return this.selectDirectory(null);
  }

  public chooseParentDirectory(start: string): Promise<string | null> {
    return this.selectDirectory(start);
  }

  private selectDirectory(start: string | null): Promise<string | null> {
    return this.invoke<string | null>('select_directory', { start });
  }

  private exampleDirectories(): Promise<string[]> {
    this.examplePaths ??= this.invoke<string[]>('list_examples').catch((error: unknown) => {
      this.examplePaths = undefined;
      throw error;
    });
    return this.examplePaths;
  }

  private async entryAt(path: string, cachedName: string): Promise<InstrumentEntry> {
    const found = await this.inspect(path);
    switch (found.status) {
      case 'found':
        return { path, name: found.metadata.name, status: 'found', metadata: found.metadata };
      case 'invalid':
        return { path, name: cachedName, status: 'invalid', problem: found.message };
      case 'missing':
        return { path, name: cachedName, status: 'missing' };
    }
  }

  private inspect(path: string): Promise<BackendStatus> {
    return this.invoke<BackendStatus>('read_instrument', { path });
  }

  private rememberedInstruments(): RememberedInstrument[] {
    try {
      const parsed: unknown = JSON.parse(this.store.read(RECENT_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(isRememberedInstrument) : [];
    } catch {
      return [];
    }
  }

  private forget(path: string) {
    this.storeRecent(this.rememberedInstruments().filter((candidate) => candidate.path !== path));
  }

  private rememberSaved(instrument: Instrument) {
    this.remember({ path: instrument.location, name: instrument.name });
    this.store.write(LAST_CREATOR_KEY, instrument.creator);
    this.store.write(LAST_DIRECTORY_KEY, getParentDirectory(instrument.location));
  }

  /** Moves the instrument to the front of the recent list. */
  private remember(instrument: RememberedInstrument) {
    const others = this.rememberedInstruments().filter((candidate) => candidate.path !== instrument.path);
    this.storeRecent([instrument, ...others]);
  }

  private storeRecent(instruments: RememberedInstrument[]) {
    this.store.write(RECENT_KEY, JSON.stringify(instruments.slice(0, RECENT_LIMIT)));
  }
}

const RECENT_KEY = 'kahuna-recent-instruments';
const LAST_DIRECTORY_KEY = 'kahuna-last-instrument-directory';
const LAST_CREATOR_KEY = 'kahuna-last-creator';
const RECENT_LIMIT = 12;

interface RememberedInstrument {
  path: string;
  name: string;
}

/** What the backend command `read_instrument` answers. */
type BackendStatus =
  | { status: 'found'; metadata: InstrumentMetadata; readOnly: boolean }
  | { status: 'missing' }
  | { status: 'invalid'; message: string };

function isRememberedInstrument(value: unknown): value is RememberedInstrument {
  const candidate = value as Partial<RememberedInstrument> | null;
  return typeof candidate?.path === 'string' && typeof candidate.name === 'string';
}

function toInstrument(path: string, metadata: InstrumentMetadata, readOnly: boolean): Instrument {
  const checked = <T>(field: string, result: Result<T, unknown>): T => {
    if (!result.ok) throw new Error(`The ${field} of the instrument at ${path} is not valid.`);
    return result.value;
  };

  return {
    location: path,
    name: checked('name', parseInstrumentName(metadata.name)),
    handle: checked('handle', parseInstrumentHandle(metadata.handle)),
    creator: checked('creator', parseCreatorHandle(metadata.creator)),
    version: checked('version', parseVersion(metadata.version)),
    access: readOnly ? 'read-only' : 'editable',
  };
}

function detailsOf({ name, creator, handle, version }: Instrument) {
  return { name, creator, handle, version };
}

function lastSegment(path: string): string {
  return path.split(/[/\\]/).filter(Boolean).pop() ?? path;
}
