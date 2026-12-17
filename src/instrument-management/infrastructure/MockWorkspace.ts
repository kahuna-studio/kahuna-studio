import { expectOk } from '../../shared/domain/Result';
import type { Instrument } from '../domain/Instrument';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle, suggestInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { INITIAL_VERSION, parseVersion } from '../domain/Version';
import type {
  InstrumentEntry,
  InstrumentRepository,
  NewInstrumentDefaults,
} from '../application/InstrumentRepository';
import type { FileDialogs } from '../application/FileDialogs';

/**
 * In-memory stand-in for the file system and native dialogs until the Tauri adapters exist.
 * Examples are read-only, like a system-wide installation would be.
 */
export class MockWorkspace implements InstrumentRepository, FileDialogs {
  private readonly recentEntries: InstrumentEntry[] = [...RECENT_INSTRUMENTS];
  private readonly saved = new Map<string, Instrument>();

  public async recent(): Promise<InstrumentEntry[]> {
    return [...this.recentEntries];
  }

  public async examples(): Promise<InstrumentEntry[]> {
    return [...EXAMPLE_INSTRUMENTS];
  }

  public async exists(location: string): Promise<boolean> {
    return this.saved.has(location) || this.findEntry(location)?.status === 'found';
  }

  public async load(path: string): Promise<Instrument> {
    const saved = this.saved.get(path);
    if (saved) return saved;

    const entry = this.findEntry(path);
    if (entry?.status !== 'found') throw new Error(`No instrument at ${path}`);
    return instrumentFromEntry(entry, isExample(path));
  }

  public async save(instrument: Instrument): Promise<void> {
    if (isExample(instrument.location)) throw new Error('Examples cannot be overwritten');
    this.saved.set(instrument.location, instrument);
    this.remember(entryOf(instrument));
  }

  public async copy(_source: Instrument, target: Instrument): Promise<void> {
    await this.save(target);
  }

  public async move(source: Instrument, target: Instrument): Promise<void> {
    if (isExample(source.location)) throw new Error('Examples cannot be moved');
    this.saved.delete(source.location);
    const index = this.recentEntries.findIndex((candidate) => candidate.path === source.location);
    if (index >= 0) this.recentEntries.splice(index, 1);
    await this.save(target);
  }

  public newInstrumentDefaults(): NewInstrumentDefaults {
    return { parentDirectory: '/home/bastian/instruments', creator: 'bastian' };
  }

  public async chooseInstrumentDirectory(): Promise<string | null> {
    throw new Error('Opening from disk will be provided by Tauri');
  }

  public async chooseParentDirectory(): Promise<string | null> {
    throw new Error('Choosing a directory will be provided by Tauri');
  }

  private findEntry(path: string): InstrumentEntry | undefined {
    return [...this.recentEntries, ...EXAMPLE_INSTRUMENTS].find((candidate) => candidate.path === path);
  }

  private remember(entry: InstrumentEntry) {
    const index = this.recentEntries.findIndex((candidate) => candidate.path === entry.path);
    if (index >= 0) this.recentEntries.splice(index, 1);
    this.recentEntries.unshift(entry);
  }
}

const RECENT_INSTRUMENTS: readonly InstrumentEntry[] = [
  foundEntry('Velvet Keys', '/home/bastian/instruments/velvet-keys', 'bastian'),
  foundEntry('Sub Bass', '/home/bastian/instruments/sub-bass', 'bastian'),
  foundEntry('Wavetable Pad', '/home/bastian/instruments/wavetable-pad', 'bastian'),
  { name: 'Old Lead', path: '/home/bastian/instruments/old-lead', status: 'missing' },
];

const EXAMPLE_INSTRUMENTS: readonly InstrumentEntry[] = [
  foundEntry('White Noise', '/opt/kahuna/examples/white-noise'),
  foundEntry('Simple Synth', '/opt/kahuna/examples/simple-synth'),
  foundEntry('Sine Pad', '/opt/kahuna/examples/sine-pad'),
];

function isExample(path: string): boolean {
  return EXAMPLE_INSTRUMENTS.some((entry) => entry.path === path);
}

function foundEntry(name: string, path: string, creator = 'kahuna-studio'): InstrumentEntry {
  const metadata = { name, creator, handle: suggestInstrumentHandle(name), version: INITIAL_VERSION };
  return { name, path, status: 'found', metadata };
}

function entryOf(instrument: Instrument): InstrumentEntry {
  const { name, creator, handle, version } = instrument;
  return { name, path: instrument.location, status: 'found', metadata: { name, creator, handle, version } };
}

function instrumentFromEntry(entry: InstrumentEntry, readOnly: boolean): Instrument {
  const metadata = entry.metadata!;
  return {
    location: entry.path,
    name: expectOk(parseInstrumentName(metadata.name)),
    handle: expectOk(parseInstrumentHandle(metadata.handle)),
    creator: expectOk(parseCreatorHandle(metadata.creator)),
    version: expectOk(parseVersion(metadata.version)),
    access: readOnly ? 'read-only' : 'editable',
  };
}
