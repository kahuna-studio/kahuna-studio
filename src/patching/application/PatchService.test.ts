import { afterEach, describe, expect, it, vi } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import defaultPatch from '../domain/defaultPatch.json';
import type { Diagnostic } from '../domain/Diagnostic';
import type { PatchingEvent } from '../domain/events';
import type { PatchDocument } from '../domain/Patch';
import { MockPatchCompiler } from '../infrastructure/MockPatchCompiler';
import type { PatchCompiler } from './PatchCompiler';
import type { PatchRepository } from './PatchRepository';
import { AUTO_SAVE_DELAY_MS, PatchService, type LoadedPatch } from './PatchService';

const example: InstrumentReference = { location: '/opt/x', name: 'X', handle: 'x', access: 'example' };
const copy: InstrumentReference = { location: '/home/y', name: 'Y', handle: 'y', access: 'editable' };
const at = new Date();
const stored: PatchDocument = { nodes: [{ kind: 'interface', id: 'midi_in_0', interface: 'midi_in' }] };

function setUp(
  load: () => Promise<PatchDocument | null>,
  instrument = example,
  compiler: PatchCompiler = new MockPatchCompiler(),
) {
  const events = new InMemoryEventBus<InstrumentEvent | PatchingEvent>();
  const changes: PatchDocument[] = [];
  events.subscribe('PatchChanged', ({ patch }) => changes.push(JSON.parse(patch) as PatchDocument));
  const saves: unknown[] = [];
  const repository: PatchRepository = {
    load: async () => ({ patch: await load(), layout: null }),
    save: async (path, patch, layout) => {
      saves.push([path, patch, layout]);
      return 'saved';
    },
  };
  const service = new PatchService(events, repository, compiler, events);
  const open = () => events.publish({ type: 'InstrumentOpened', occurredAt: at, instrument });
  return { events, service, open, saves, changes, repository };
}

const settled = () => new Promise((resolve) => setTimeout(resolve));

const sine = { kind: 'module', unit: 'kahuna-std/sine', shortName: 'sine' } as const;
const placement = { container: null, position: { x: 10, y: 20 } };
const drawn = { midi_in_0: { x: 0, y: 0 } };

async function setUpEditable() {
  const setup = setUp(() => Promise.resolve(stored), copy);
  setup.open();
  await settled();
  const ready = () => setup.service.loaded.get() as Extract<LoadedPatch, { status: 'ready' }>;
  return { ...setup, ready };
}

const ranges = { outputs: { 'sine_0.out': [-1, 1] as [number, number] } };

/* A compiler whose checks are answered by the test, in the order they were asked for. */
function controlledCompiler() {
  const checks: { patch: PatchDocument; answer: (diagnostics: Diagnostic[]) => void; fail: (reason: string) => void }[] = [];
  const compiler: PatchCompiler = {
    catalog: () => new MockPatchCompiler().catalog(),
    analyze: (_instrumentPath, patch) => new Promise((answer, fail) => {
      checks.push({
        patch: JSON.parse(patch) as PatchDocument,
        answer: (diagnostics) => answer({ diagnostics, ranges }),
        fail,
      });
    }),
  };
  return { compiler, checks };
}

async function setUpChecked() {
  const { compiler, checks } = controlledCompiler();
  const setup = setUp(() => Promise.resolve(stored), copy, compiler);
  setup.open();
  await settled();
  const ready = () => setup.service.loaded.get() as Extract<LoadedPatch, { status: 'ready' }>;
  return { ...setup, checks, ready };
}

const problem: Diagnostic = { code: 'cycle', message: 'wrong' };

describe('PatchService', () => {
  it('publishes the loaded patch and every change of it, undo included', async () => {
    const { service, changes, ready } = await setUpEditable();
    service.addNode(sine, placement, drawn);
    const added = ready().patch;
    service.undo();
    service.redo();

    expect(changes).toEqual([stored, added, stored, added]);
  });

  it('publishes nothing for a change of the layout or a save', async () => {
    const { service, changes } = await setUpEditable();

    service.moveNodes([{ id: 'midi_in_0', ...placement }], drawn);
    service.undo();
    await service.save();

    expect(changes).toEqual([stored]);
  });

  it('has the compiler check the loaded patch', async () => {
    const { checks, ready } = await setUpChecked();
    expect(checks.map((check) => check.patch)).toEqual([stored]);

    checks[0].answer([problem]);
    await settled();

    expect(ready().check).toEqual({ diagnostics: [problem], ranges, failure: null });
  });

  it('checks one patch at a time, and then the latest one', async () => {
    const { service, checks, ready } = await setUpChecked();
    service.addNode(sine, placement, drawn);
    service.addNode(sine, placement, drawn);
    expect(checks).toHaveLength(1);

    checks[0].answer([]);
    await settled();

    expect(checks).toHaveLength(2);
    expect(checks[1].patch).toEqual(ready().patch);
  });

  it('does not check again for a change of the layout or a save', async () => {
    const { service, checks } = await setUpChecked();
    checks[0].answer([]);
    await settled();

    service.moveNodes([{ id: 'midi_in_0', ...placement }], drawn);
    await service.save();

    expect(checks).toHaveLength(1);
  });

  it('says why a patch could not be checked', async () => {
    const { checks, ready } = await setUpChecked();

    checks[0].fail('no compiler');
    await settled();

    expect(ready().check).toEqual({ diagnostics: [], ranges: { outputs: {} }, failure: 'no compiler' });
  });

  it('drops the answer for an instrument that was closed', async () => {
    const { events, service, checks } = await setUpChecked();

    events.publish({ type: 'InstrumentClosed', occurredAt: at, instrument: copy });
    checks[0].answer([problem]);
    await settled();

    expect(service.loaded.get()).toBeNull();
  });

  it('loads the stored patch with the catalog', async () => {
    const { service, open } = setUp(() => Promise.resolve(stored));

    open();
    expect(service.loaded.get()).toMatchObject({ status: 'loading', example: true });
    await settled();

    expect(service.loaded.get()).toMatchObject({ status: 'ready', patch: stored, example: true });
  });

  it('gives an instrument without a patch the default one', async () => {
    const { service, open } = setUp(() => Promise.resolve(null));

    open();
    await settled();

    expect(service.loaded.get()).toMatchObject({ patch: defaultPatch });
  });

  it('says why a patch cannot be shown', async () => {
    const { service, open } = setUp(() => Promise.reject('requires Kahuna 0.2'));

    open();
    await settled();

    expect(service.loaded.get()).toMatchObject({ status: 'failed', reason: 'requires Kahuna 0.2' });
  });

  it('saves the patch of an editable instrument', async () => {
    const { service, open, saves } = setUp(() => Promise.resolve(stored), copy);
    open();
    await settled();

    expect(await service.save()).toEqual({ ok: true, value: copy });
    expect(saves).toEqual([[copy.location, stored, null]]);
  });

  it('saves nothing without a loaded patch', async () => {
    const { service, saves } = setUp(() => Promise.resolve(stored));

    expect(await service.save()).toEqual({ ok: false, error: 'nothing-loaded' });
    expect(saves).toEqual([]);
  });

  it('keeps the patch on save as and drops it on close', async () => {
    const { events, service, open } = setUp(() => Promise.resolve(stored));
    open();
    await settled();

    events.publish({ type: 'InstrumentSavedAs', occurredAt: at, instrument: copy, previous: example });
    expect(service.loaded.get()).toMatchObject({ instrument: copy, example: false, patch: stored });

    events.publish({ type: 'InstrumentClosed', occurredAt: at, instrument: copy });
    expect(service.loaded.get()).toBeNull();
  });

  it('drops a load that finishes after the instrument was closed', async () => {
    const { events, service, open } = setUp(() => Promise.resolve(stored));

    open();
    events.publish({ type: 'InstrumentClosed', occurredAt: at, instrument: example });
    await settled();

    expect(service.loaded.get()).toBeNull();
  });

  it('stores the drawn positions with an edit, and undoes and redoes it', async () => {
    const { service, ready } = await setUpEditable();

    expect(service.addNode(sine, placement, drawn)).toBe('sine_0');
    expect(ready().layout).toEqual({ nodes: { midi_in_0: { x: 0, y: 0 }, sine_0: { x: 10, y: 20 } } });
    expect(service.hasUnsavedChanges()).toBe(true);

    service.undo();
    expect(ready()).toMatchObject({ patch: stored, layout: null, modified: false });

    service.redo();
    expect(ready().patch.nodes).toHaveLength(2);
    expect(service.hasUnsavedChanges()).toBe(true);
  });

  it('forgets what could be redone after another edit', async () => {
    const { service, ready } = await setUpEditable();
    service.addNode(sine, placement, drawn);
    service.undo();

    service.remove(['midi_in_0'], [], drawn);
    service.redo();

    expect(ready().patch.nodes).toEqual([]);
    expect(ready().layout).toEqual({ nodes: {} });
  });

  it('is unmodified after saving, and modified again when undoing past that', async () => {
    const { service, saves } = await setUpEditable();
    service.addNode(sine, placement, drawn);

    await service.save();
    expect(service.hasUnsavedChanges()).toBe(false);

    service.undo();
    expect(service.hasUnsavedChanges()).toBe(true);
    await service.save();
    // The stored positions are removed, not left as they are.
    expect(saves[1]).toEqual([copy.location, stored, {}]);
  });

  describe('auto-save', () => {
    afterEach(() => vi.useRealTimers());

    async function setUpTimed() {
      const setup = await setUpEditable();
      vi.useFakeTimers();
      const wait = () => vi.advanceTimersByTimeAsync(AUTO_SAVE_DELAY_MS);
      return { ...setup, wait };
    }

    it('saves once, shortly after the last edit', async () => {
      const { service, saves, ready, wait } = await setUpTimed();

      service.addNode(sine, placement, drawn);
      service.addNode(sine, placement, drawn);
      expect(saves).toEqual([]);
      await wait();

      expect(saves).toEqual([[copy.location, ready().patch, ready().layout]]);
      expect(service.hasUnsavedChanges()).toBe(false);
    });

    it('writes what is pending when flushed, and nothing otherwise', async () => {
      const { service, saves } = await setUpTimed();

      await service.flush();
      expect(saves).toEqual([]);
      service.addNode(sine, placement, drawn);
      await service.flush();

      expect(saves).toHaveLength(1);
    });

    it('pauses if the files were changed by somebody else, until the user overwrites them', async () => {
      const { service, repository, ready, wait } = await setUpTimed();
      const written: boolean[] = [];
      repository.save = async (_path, _patch, _layout, expected) => {
        written.push(!expected);
        return expected ? 'changed-on-disk' : 'saved';
      };

      service.addNode(sine, placement, drawn);
      await wait();
      expect(ready().saveProblem).toEqual({ kind: 'changed-on-disk' });
      service.addNode(sine, placement, drawn);
      await wait();
      expect(written).toEqual([false]);

      await service.overwrite();

      expect(written).toEqual([false, true]);
      expect(ready()).toMatchObject({ saveProblem: null, modified: false });
    });

    it('keeps the reason if the patch cannot be written', async () => {
      const { service, repository, ready, wait } = await setUpTimed();
      repository.save = () => Promise.reject(new Error('Disk full'));
      vi.spyOn(console, 'error').mockImplementationOnce(() => {});

      service.addNode(sine, placement, drawn);
      await wait();

      expect(ready().saveProblem).toEqual({ kind: 'failed', reason: 'Disk full' });
      expect(service.hasUnsavedChanges()).toBe(true);
    });

    it('reverts to the opened state, as an edit that can be undone', async () => {
      const { service, ready } = await setUpTimed();
      service.addNode(sine, placement, drawn);
      const edited = ready().patch;
      await service.flush();
      expect(service.isChangedSinceOpened()).toBe(true);

      service.revertToOpened();
      expect(ready().patch).toEqual(stored);
      expect(service.isChangedSinceOpened()).toBe(false);
      service.undo();

      expect(ready().patch).toBe(edited);
    });
  });

  it('saves unsaved edits into the copy made by save as', async () => {
    const { events, service, saves } = await setUpEditable();
    service.addNode(sine, placement, drawn);
    const other = { ...copy, location: '/home/z' };

    events.publish({ type: 'InstrumentSavedAs', occurredAt: at, instrument: other, previous: copy });
    await settled();

    expect(saves).toEqual([[other.location, expect.anything(), expect.anything()]]);
    expect(service.hasUnsavedChanges()).toBe(false);
  });

  it('adds a node with its cable as one edit', async () => {
    const { service, ready } = await setUpEditable();
    const template = { kind: 'converter', unit: 'kahuna-std/to-freq', shortName: 'to-freq' } as const;

    service.addConnectedNode(
      template,
      placement,
      { port: 'midi_events', variadic: false, from: 'midi_in_0.midi_events' },
      drawn,
    );
    expect(ready().patch.edges).toEqual([{ from: 'midi_in_0.midi_events', to: 'to_freq_0.midi_events' }]);

    service.undo();
    expect(ready().patch).toBe(stored);
  });

  it('removes a cable, and records no edit for a cable that exists already', async () => {
    const { service, ready } = await setUpEditable();
    service.addNode(sine, placement, drawn);
    const target = { reference: 'sine_0.frequency', variadic: false };
    service.connect('midi_in_0.midi_events', target, drawn);
    const connected = ready().patch;

    service.connect('midi_in_0.midi_events', target, drawn);
    expect(ready().patch).toBe(connected);

    service.remove([], connected.edges!, drawn);
    expect(ready().patch.edges).toEqual([]);
  });
});
