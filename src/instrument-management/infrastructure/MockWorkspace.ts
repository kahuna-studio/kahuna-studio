import { expectOk } from '../../shared/domain/Result';
import { STANDARD_LIBRARIES, type Instrument } from '../domain/Instrument';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle, suggestInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { INITIAL_VERSION } from '../domain/Version';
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

  async recent(): Promise<InstrumentEntry[]> {
    return [...this.recentEntries];
  }

  async examples(): Promise<InstrumentEntry[]> {
    return [...EXAMPLE_INSTRUMENTS];
  }

  async exists(location: string): Promise<boolean> {
    return this.saved.has(location) || this.findEntry(location) !== undefined;
  }

  async load(path: string): Promise<Instrument> {
    const saved = this.saved.get(path);
    if (saved) return saved;

    const entry = this.findEntry(path);
    if (!entry) throw new Error(`No instrument at ${path}`);
    return instrumentFromEntry(entry, isExample(path));
  }

  async save(instrument: Instrument): Promise<void> {
    if (isExample(instrument.location)) throw new Error('Examples cannot be overwritten');
    this.saved.set(instrument.location, instrument);
    this.remember({ name: instrument.name, path: instrument.location });
  }

  newInstrumentDefaults(): NewInstrumentDefaults {
    return { directory: '/home/bastian/instruments', creator: 'bastian' };
  }

  async chooseInstrumentFolder(): Promise<string | null> {
    throw new Error('Opening from disk will be provided by Tauri');
  }

  async chooseParentDirectory(): Promise<string | null> {
    throw new Error('Choosing a folder will be provided by Tauri');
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
  { name: 'Velvet Keys', path: '/home/bastian/instruments/velvet-keys' },
  { name: 'Sub Bass', path: '/home/bastian/instruments/sub-bass' },
  { name: 'Wavetable Pad', path: '/home/bastian/instruments/wavetable-pad' },
];

const EXAMPLE_INSTRUMENTS: readonly InstrumentEntry[] = [
  { name: 'White Noise', path: '/opt/kahuna/examples/white-noise' },
  { name: 'Simple Synth', path: '/opt/kahuna/examples/simple-synth' },
  { name: 'Sine Pad', path: '/opt/kahuna/examples/sine-pad' },
];

function isExample(path: string): boolean {
  return EXAMPLE_INSTRUMENTS.some((entry) => entry.path === path);
}

function instrumentFromEntry(entry: InstrumentEntry, readOnly: boolean): Instrument {
  return {
    location: entry.path,
    name: expectOk(parseInstrumentName(entry.name)),
    handle: expectOk(parseInstrumentHandle(suggestInstrumentHandle(entry.name))),
    creator: expectOk(parseCreatorHandle('kahuna-studio')),
    version: INITIAL_VERSION,
    libraries: STANDARD_LIBRARIES,
    access: readOnly ? 'read-only' : 'editable',
  };
}
