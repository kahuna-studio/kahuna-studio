import { beforeEach, describe, expect, it } from 'vitest';
import { expectOk } from '../../shared/domain/Result';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { parseInstrumentHandle } from '../domain/InstrumentHandle';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseVersion } from '../domain/Version';
import type { Instrument } from '../domain/Instrument';
import { TauriWorkspace, type KeyValueStore } from './TauriWorkspace';

const METADATA = { name: 'Aurora Veil', creator: 'kahuna-studio', handle: 'aurora-veil', version: '0.1.0' };
const MINE = '/home/me/instruments/aurora-veil';
const EXAMPLE = '/cache/examples/nebula-stack';

type Reply = Record<string, unknown>;

describe('TauriWorkspace', () => {
  let backend: FakeBackend;
  let store: MemoryStore;
  let workspace: TauriWorkspace;

  beforeEach(() => {
    backend = new FakeBackend();
    store = new MemoryStore();
    workspace = new TauriWorkspace(backend.invoke, store);
  });

  describe('recent instruments', () => {
    it('shows the metadata and refreshes the cached name', async () => {
      store.write('kahuna-recent-instruments', JSON.stringify([{ path: MINE, name: 'Old Name' }]));
      backend.instruments.set(MINE, { status: 'found', metadata: METADATA, readOnly: false });

      const [entry] = await workspace.recent();

      expect(entry).toMatchObject({ path: MINE, name: 'Aurora Veil', status: 'found', metadata: METADATA });
      expect(JSON.parse(store.read('kahuna-recent-instruments')!)).toEqual([{ path: MINE, name: 'Aurora Veil' }]);
    });

    it('keeps the cached name of missing and invalid instruments', async () => {
      store.write('kahuna-recent-instruments', JSON.stringify([
        { path: '/gone', name: 'Gone' },
        { path: '/broken', name: 'Broken' },
      ]));
      backend.instruments.set('/broken', { status: 'invalid', message: 'Invalid instrument.toml: oops' });

      const entries = await workspace.recent();

      expect(entries).toMatchObject([
        { path: '/gone', name: 'Gone', status: 'missing' },
        { path: '/broken', name: 'Broken', status: 'invalid', problem: 'Invalid instrument.toml: oops' },
      ]);
    });

    it('survives unusable stored data', async () => {
      store.write('kahuna-recent-instruments', '{ not json');
      expect(await workspace.recent()).toEqual([]);

      store.write('kahuna-recent-instruments', JSON.stringify([{ path: 1 }, 'x', { path: '/a', name: 'A' }]));
      expect(await workspace.recent()).toMatchObject([{ path: '/a', name: 'A' }]);
    });
  });

  describe('examples', () => {
    it('lists the example directories written by the backend, read once', async () => {
      backend.instruments.set(EXAMPLE, { status: 'found', metadata: { ...METADATA, name: 'Nebula Stack' }, readOnly: true });
      backend.examplePaths = [EXAMPLE];

      await workspace.examples();
      const entries = await workspace.examples();

      expect(entries).toMatchObject([{ path: EXAMPLE, name: 'Nebula Stack', status: 'found' }]);
      expect(backend.calls.filter((call) => call === 'list_examples')).toHaveLength(1);
    });
  });

  describe('load', () => {
    it('opens an instrument and moves it to the front of the recent list', async () => {
      store.write('kahuna-recent-instruments', JSON.stringify([{ path: '/other', name: 'Other' }]));
      backend.instruments.set(MINE, { status: 'found', metadata: METADATA, readOnly: false });

      const instrument = await workspace.load(MINE);

      expect(instrument).toMatchObject({ location: MINE, name: 'Aurora Veil', access: 'editable', version: '0.1.0' });
      expect(JSON.parse(store.read('kahuna-recent-instruments')!).map((item: { path: string }) => item.path)).toEqual([MINE, '/other']);
    });

    it('opens examples read-only and does not remember them', async () => {
      backend.instruments.set(EXAMPLE, { status: 'found', metadata: METADATA, readOnly: true });

      const instrument = await workspace.load(EXAMPLE);

      expect(instrument.access).toBe('read-only');
      expect(store.read('kahuna-recent-instruments')).toBeNull();
    });

    it('fails for missing and invalid instruments', async () => {
      backend.instruments.set('/broken', { status: 'invalid', message: 'Invalid instrument.toml: oops' });

      await expect(workspace.load('/gone')).rejects.toThrow('No instrument at /gone');
      await expect(workspace.load('/broken')).rejects.toThrow('Invalid instrument.toml: oops');
    });
  });

  describe('save and exists', () => {
    it('writes the details through the backend and remembers instrument, directory and creator', async () => {
      await workspace.save(instrument());

      expect(backend.saved).toEqual([{
        path: MINE,
        details: { name: 'Aurora Veil', creator: 'kahuna-studio', handle: 'aurora-veil', version: '0.1.0' },
      }]);
      expect(workspace.newInstrumentDefaults()).toEqual({ parentDirectory: '/home/me/instruments', creator: 'kahuna-studio' });
      expect(JSON.parse(store.read('kahuna-recent-instruments')!)).toEqual([{ path: MINE, name: 'Aurora Veil' }]);
    });

    it('copies the instrument through the backend and remembers the copy', async () => {
      const copy = { ...instrument(), location: '/home/me/more/my-veil', name: expectOk(parseInstrumentName('My Veil')) };

      await workspace.copy({ ...instrument(), location: EXAMPLE, access: 'read-only' }, copy);

      expect(backend.copied).toEqual([{
        source: EXAMPLE,
        target: '/home/me/more/my-veil',
        details: { name: 'My Veil', creator: 'kahuna-studio', handle: 'aurora-veil', version: '0.1.0' },
      }]);
      expect(backend.saved).toEqual([]);
      expect(workspace.newInstrumentDefaults()).toEqual({ parentDirectory: '/home/me/more', creator: 'kahuna-studio' });
      expect(JSON.parse(store.read('kahuna-recent-instruments')!)).toEqual([{ path: '/home/me/more/my-veil', name: 'My Veil' }]);
    });

    it('moves the instrument through the backend and replaces it in the recent list', async () => {
      store.write('kahuna-recent-instruments', JSON.stringify([{ path: MINE, name: 'Aurora Veil' }, { path: '/other', name: 'Other' }]));
      const moved = { ...instrument(), location: '/home/me/more/aurora-veil' };

      await workspace.move(instrument(), moved);

      expect(backend.moved).toEqual([{
        source: MINE,
        target: '/home/me/more/aurora-veil',
        details: { name: 'Aurora Veil', creator: 'kahuna-studio', handle: 'aurora-veil', version: '0.1.0' },
      }]);
      expect(JSON.parse(store.read('kahuna-recent-instruments')!)).toEqual([
        { path: '/home/me/more/aurora-veil', name: 'Aurora Veil' },
        { path: '/other', name: 'Other' },
      ]);
    });

    it('does not remember a copy that failed', async () => {
      backend.failCopy = 'Cannot copy';

      await expect(workspace.copy(instrument(), { ...instrument(), location: '/x' })).rejects.toThrow('Cannot copy');
      expect(store.read('kahuna-recent-instruments')).toBeNull();
    });

    it('treats everything that is not missing as existing', async () => {
      backend.instruments.set(MINE, { status: 'found', metadata: METADATA, readOnly: false });
      backend.instruments.set('/broken', { status: 'invalid', message: 'x' });

      expect(await workspace.exists(MINE)).toBe(true);
      expect(await workspace.exists('/broken')).toBe(true);
      expect(await workspace.exists('/gone')).toBe(false);
    });

    it('starts without defaults', () => {
      expect(workspace.newInstrumentDefaults()).toEqual({ parentDirectory: '', creator: '' });
    });
  });

  it('passes the start directory to the directory dialog', async () => {
    backend.chosen = '/picked';

    expect(await workspace.chooseParentDirectory('/start')).toBe('/picked');
    expect(await workspace.chooseInstrumentDirectory()).toBe('/picked');
    expect(backend.dialogStarts).toEqual(['/start', null]);
  });
});

function instrument(): Instrument {
  return {
    location: MINE,
    name: expectOk(parseInstrumentName('Aurora Veil')),
    handle: expectOk(parseInstrumentHandle('aurora-veil')),
    creator: expectOk(parseCreatorHandle('kahuna-studio')),
    version: expectOk(parseVersion('0.1.0')),
    access: 'editable',
  };
}

class FakeBackend {
  public readonly instruments = new Map<string, Reply>();
  public readonly saved: Reply[] = [];
  public readonly copied: Reply[] = [];
  public readonly moved: Reply[] = [];
  public failCopy: string | null = null;
  public readonly calls: string[] = [];
  public readonly dialogStarts: unknown[] = [];
  public examplePaths: string[] = [];
  public chosen: string | null = null;

  public readonly invoke = async <T>(command: string, args: Record<string, unknown> = {}): Promise<T> => {
    this.calls.push(command);
    switch (command) {
      case 'read_instrument':
        return (this.instruments.get(args.path as string) ?? { status: 'missing' }) as T;
      case 'save_instrument':
        this.saved.push(args);
        return undefined as T;
      case 'copy_instrument':
        if (this.failCopy) throw new Error(this.failCopy);
        this.copied.push(args);
        return undefined as T;
      case 'move_instrument':
        this.moved.push(args);
        return undefined as T;
      case 'list_examples':
        return this.examplePaths as T;
      case 'select_directory':
        this.dialogStarts.push(args.start);
        return this.chosen as T;
      default:
        throw new Error(`Unexpected command ${command}`);
    }
  };
}

class MemoryStore implements KeyValueStore {
  private readonly values = new Map<string, string>();

  public read(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public write(key: string, value: string): void {
    this.values.set(key, value);
  }
}
