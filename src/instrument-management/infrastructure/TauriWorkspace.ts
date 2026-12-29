import type { JsonStore } from '../../shared/application/JsonStore';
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

/**
 * Instruments on the file system and native dialogs, through the commands of `src-tauri`.
 * The recent list is kept in the given store (in the app a file in the user's config directory) as
 * paths with the last known name. The metadata is read from `instrument.toml` every time the list is
 * shown, so names stay current; instruments that were moved or deleted are dropped from the list.
 * Examples are written by the backend to the app cache directory, anew whenever one is opened;
 * "save as" copies the whole directory of an example or instrument.
 */
export class TauriWorkspace implements InstrumentRepository, FileDialogs {
  private readonly invoke: Invoke;
  private readonly store: JsonStore;
  private examplePaths: Promise<string[]> | undefined;

  constructor(invoke: Invoke, store: JsonStore) {
    this.invoke = invoke;
    this.store = store;
  }

  public async recent(): Promise<InstrumentEntry[]> {
    const remembered = this.rememberedInstruments();
    const inspected = await Promise.all(remembered.map(({ path, name }) => this.entryAt(path, name)));
    const entries = inspected.filter((entry) => entry !== null);
    this.storeRecent(entries.map(({ path, name }) => ({ path, name })));
    return entries;
  }

  public async examples(): Promise<InstrumentEntry[]> {
    const paths = await this.exampleDirectories();
    const inspected = await Promise.all(paths.map((path) => this.entryAt(path, lastSegment(path))));
    return inspected.filter((entry) => entry !== null);
  }

  public async exists(location: string): Promise<boolean> {
    return (await this.inspect(location)).status !== 'missing';
  }

  public async load(path: string): Promise<Instrument> {
    let found = await this.inspect(path);
    if (found.status === 'found' && found.example) {
      await this.invoke('reset_example', { path });
      found = await this.inspect(path);
    }
    if (found.status === 'missing') throw new Error(`No instrument at ${path}`);
    if (found.status === 'invalid') throw new Error(found.message);

    const instrument = toInstrument(path, found.metadata, found.example);
    if (!found.example) this.remember({ path, name: instrument.name });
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
      parentDirectory: storedText(this.store.read(LAST_DIRECTORY_KEY)),
      creator: storedText(this.store.read(LAST_CREATOR_KEY)),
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

  /** Null if there is no instrument at the path any more. */
  private async entryAt(path: string, cachedName: string): Promise<InstrumentEntry | null> {
    const found = await this.inspect(path);
    switch (found.status) {
      case 'found':
        return { path, name: found.metadata.name, status: 'found', metadata: found.metadata };
      case 'invalid':
        return { path, name: cachedName, status: 'invalid', problem: found.message };
      case 'missing':
        return null;
    }
  }

  private inspect(path: string): Promise<BackendStatus> {
    return this.invoke<BackendStatus>('read_instrument', { path });
  }

  private rememberedInstruments(): RememberedInstrument[] {
    const stored = this.store.read(RECENT_KEY);
    return Array.isArray(stored) ? stored.filter(isRememberedInstrument) : [];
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
    this.store.write(RECENT_KEY, instruments.slice(0, RECENT_LIMIT));
  }
}

const RECENT_KEY = 'instruments';
const LAST_DIRECTORY_KEY = 'lastDirectory';
const LAST_CREATOR_KEY = 'lastCreator';
const RECENT_LIMIT = 12;

interface RememberedInstrument {
  path: string;
  name: string;
}

/** What the backend command `read_instrument` answers. */
type BackendStatus =
  | { status: 'found'; metadata: InstrumentMetadata; example: boolean }
  | { status: 'missing' }
  | { status: 'invalid'; message: string };

function isRememberedInstrument(value: unknown): value is RememberedInstrument {
  const candidate = value as Partial<RememberedInstrument> | null;
  return typeof candidate?.path === 'string' && typeof candidate.name === 'string';
}

function storedText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toInstrument(path: string, metadata: InstrumentMetadata, example: boolean): Instrument {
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
    access: example ? 'example' : 'editable',
  };
}

function detailsOf({ name, creator, handle, version }: Instrument) {
  return { name, creator, handle, version };
}

function lastSegment(path: string): string {
  return path.split(/[/\\]/).filter(Boolean).pop() ?? path;
}
