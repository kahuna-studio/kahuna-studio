import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import { MockWorkspace } from '../infrastructure/MockWorkspace';
import { expectOk } from '../../shared/domain/Result';
import { parseDirectoryPath } from '../domain/DirectoryPath';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { INITIAL_VERSION, parseVersion } from '../domain/Version';
import type { InstrumentChanges, NewInstrumentProps } from '../domain/Instrument';
import { getParentDirectory } from '../domain/DirectoryPath';
import type { InstrumentEvent } from '../domain/events';
import { InstrumentSession } from './InstrumentSession';

const EXAMPLE = '/opt/kahuna/examples/sine-pad';
const RECENT = '/home/bastian/instruments/sub-bass';

function props(handle: string, name = 'Fat Bass'): NewInstrumentProps {
  return {
    parentDirectory: expectOk(parseDirectoryPath('/tmp')),
    name: expectOk(parseInstrumentName(name)),
    handle: expectOk(parseInstrumentHandle(handle)),
    creator: expectOk(parseCreatorHandle('me')),
    version: INITIAL_VERSION,
  };
}

function changesFor(session: InstrumentSession): InstrumentChanges {
  const current = session.current.get()!;
  return {
    name: expectOk(parseInstrumentName('Deep Bass')),
    creator: expectOk(parseCreatorHandle('me')),
    version: expectOk(parseVersion('1.0.0')),
    handle: current.handle,
    parentDirectory: expectOk(parseDirectoryPath(getParentDirectory(current.location))),
    actionOnDirectoryChange: 'move',
  };
}

function sessionRecordingMoves() {
  const workspace = new MockWorkspace();
  const moved: string[] = [];
  const move = workspace.move.bind(workspace);
  workspace.move = async (source, target) => {
    moved.push(`${source.location} -> ${target.location}`);
    await move(source, target);
  };
  return { moved, session: new InstrumentSession(workspace, new InMemoryEventBus<InstrumentEvent>()) };
}

describe('InstrumentSession', () => {
  let published: string[];
  let session: InstrumentSession;

  beforeEach(() => {
    const events = new InMemoryEventBus<InstrumentEvent>();
    published = [];
    const types = ['InstrumentCreated', 'InstrumentOpened', 'InstrumentUpdated', 'InstrumentSavedAs', 'InstrumentClosed'] as const;
    for (const type of types) {
      events.subscribe(type, (event) => published.push(`${event.type} ${event.instrument.name}`));
    }
    session = new InstrumentSession(new MockWorkspace(), events);
  });

  it('opens examples', async () => {
    const result = await session.open(EXAMPLE);
    expect(result).toMatchObject({ ok: true, value: { name: 'Sine Pad', access: 'example' } });
    expect(published).toEqual(['InstrumentOpened Sine Pad']);
  });

  it('closes the previous instrument before opening the next', async () => {
    await session.open(EXAMPLE);
    await session.open(RECENT);
    expect(published).toEqual(['InstrumentOpened Sine Pad', 'InstrumentClosed Sine Pad', 'InstrumentOpened Sub Bass']);
  });

  it('creates an instrument, then opens it', async () => {
    await session.create(props('fat-bass'));
    expect(session.current.get()?.location).toBe('/tmp/fat-bass');
    expect(published).toEqual(['InstrumentCreated Fat Bass', 'InstrumentOpened Fat Bass']);
  });

  it('refuses to create into an existing directory', async () => {
    await session.create(props('fat-bass'));
    expect(await session.create(props('fat-bass'))).toEqual({ ok: false, error: 'already-exists' });
  });

  it('saves changed details, but not for examples', async () => {
    await session.open(RECENT);
    const changes = changesFor(session);
    expect(await session.saveDetails(changes)).toMatchObject({ ok: true, value: { name: 'Deep Bass' } });
    expect(published.at(-1)).toBe('InstrumentUpdated Deep Bass');

    await session.open(EXAMPLE);
    expect(await session.saveDetails(changes)).toEqual({ ok: false, error: 'example' });
  });

  describe('a new handle', () => {
    const newHandle = expectOk(parseInstrumentHandle('deep-bass'));

    it('moves the directory if the user chose so, and loads the instrument from there', async () => {
      const { moved, session } = sessionRecordingMoves();
      await session.open(RECENT);

      const result = await session.saveDetails({ ...changesFor(session), handle: newHandle, actionOnDirectoryChange: 'move' });

      expect(result).toMatchObject({ ok: true, value: { location: '/home/bastian/instruments/deep-bass', handle: 'deep-bass' } });
      expect(moved).toEqual([`${RECENT} -> /home/bastian/instruments/deep-bass`]);
      expect(session.current.get()?.location).toBe('/home/bastian/instruments/deep-bass');
    });

    it('keeps the directory if the user chose so', async () => {
      const { moved, session } = sessionRecordingMoves();
      await session.open(RECENT);

      await session.saveDetails({ ...changesFor(session), handle: newHandle, actionOnDirectoryChange: 'keep' });

      expect(moved).toEqual([]);
      expect(session.current.get()).toMatchObject({ location: RECENT, handle: 'deep-bass' });
    });

    it('moves to another parent directory, and refuses a place that is taken', async () => {
      const { moved, session } = sessionRecordingMoves();
      await session.open(RECENT);
      await session.create(props('taken'));
      await session.open(RECENT);

      const elsewhere = { ...changesFor(session), parentDirectory: expectOk(parseDirectoryPath('/tmp')) };
      expect(await session.saveDetails({ ...elsewhere, handle: expectOk(parseInstrumentHandle('taken')) }))
        .toEqual({ ok: false, error: 'already-exists' });
      expect(moved).toEqual([]);

      await session.saveDetails(elsewhere);
      expect(moved).toEqual([`${RECENT} -> /tmp/sub-bass`]);
    });
  });

  it('saves as a copy and continues with it, without closing', async () => {
    await session.open(EXAMPLE);
    const result = await session.saveAs(props('my-pad', 'My Pad'));
    expect(result).toMatchObject({ ok: true, value: { location: '/tmp/my-pad', access: 'editable' } });
    expect(published).toEqual(['InstrumentOpened Sine Pad', 'InstrumentSavedAs My Pad']);
    expect(session.current.get()?.name).toBe('My Pad');
  });

  it('copies the whole instrument through the repository instead of saving the details only', async () => {
    const workspace = new MockWorkspace();
    const copies: string[] = [];
    workspace.copy = async (source, target) => {
      copies.push(`${source.location} -> ${target.location}`);
    };
    const copying = new InstrumentSession(workspace, new InMemoryEventBus<InstrumentEvent>());

    await copying.open(EXAMPLE);
    await copying.saveAs(props('my-pad', 'My Pad'));

    expect(copies).toEqual([`${EXAMPLE} -> /tmp/my-pad`]);
  });

  it('refuses to close or switch while there is unsaved work, unless discarded', async () => {
    await session.open(RECENT);
    let unsaved = true;
    session.trackUnsavedWork(work(() => unsaved));

    expect(await session.close()).toEqual({ ok: false, error: 'unsaved-changes' });
    expect(await session.open(EXAMPLE)).toEqual({ ok: false, error: 'unsaved-changes' });
    expect((await session.close({ discardChanges: true })).ok).toBe(true);

    unsaved = false;
    expect(published.at(-1)).toBe('InstrumentClosed Sub Bass');
  });

  it('saves all unsaved work and stops at the first that cannot be saved', async () => {
    const saved: string[] = [];
    session.trackUnsavedWork(work(() => true, async () => void saved.push('patch')));
    session.trackUnsavedWork(work(() => false, async () => void saved.push('unchanged')));
    session.trackUnsavedWork(work(() => true, () => Promise.reject(new Error('Disk full'))));
    session.trackUnsavedWork(work(() => true, async () => void saved.push('after failure')));

    await expect(session.saveUnsavedWork()).rejects.toThrow('Disk full');
    expect(saved).toEqual(['patch']);
  });

  it('counts refusals to leave because of unsaved work, so views can draw attention to them', async () => {
    await session.open(RECENT);
    let unsaved = false;
    session.trackUnsavedWork(work(() => unsaved));

    expect(session.allowsLeaving()).toBe(true);
    expect(session.refusedLeaving.get()).toBe(0);

    unsaved = true;
    expect(session.allowsLeaving()).toBe(false);
    await session.open(EXAMPLE);
    await session.create(props('other'));
    expect(session.refusedLeaving.get()).toBe(3);
    expect(session.current.get()?.location).toBe(RECENT);
  });
});

describe('leaving an example', () => {
  let changed: boolean;
  let flushed: number;
  let session: InstrumentSession;

  beforeEach(async () => {
    session = new InstrumentSession(new MockWorkspace(), new InMemoryEventBus<InstrumentEvent>());
    changed = true;
    flushed = 0;
    session.attachDocument({ flush: async () => void flushed++, isChangedSinceOpened: () => changed });
    await session.open(EXAMPLE);
  });

  const asked = () => new Promise((resolve) => setTimeout(resolve));

  it.each([
    ['closing', () => session.close()],
    ['opening another one', () => session.open(RECENT)],
    ['creating another one', () => session.create(props('fat-bass'))],
    ['exiting', () => session.confirmLeaving()],
  ])('asks before %s, and stays if the user cancels', async (_, leave) => {
    const leaving = leave();
    await asked();
    expect(session.question.get()).toMatchObject({ reason: 'leaving', instrument: { name: 'Sine Pad' } });

    session.answerQuestion(false);

    expect(await leaving).toEqual({ ok: false, error: 'cancelled' });
    expect(session.current.get()?.location).toBe(EXAMPLE);
    expect(session.question.get()).toBeNull();
  });

  it('goes on if the user gives up the changes', async () => {
    const opening = session.open(RECENT);
    await asked();
    session.answerQuestion(true);

    expect((await opening).ok).toBe(true);
    expect(session.current.get()?.location).toBe(RECENT);
  });

  it('goes on after a copy was kept', async () => {
    const closing = session.close();
    await asked();
    await session.saveAs(props('my-pad', 'My Pad'));
    session.answerQuestion(true);

    expect((await closing).ok).toBe(true);
    expect(session.current.get()).toBeNull();
  });

  it('does not ask about an unchanged example', async () => {
    changed = false;

    expect((await session.close()).ok).toBe(true);
  });

  it('writes what is pending before it decides', async () => {
    changed = false;
    await session.close();

    expect(flushed).toBeGreaterThan(0);
  });

  it('can be left at once only if nothing is pending or to be asked', () => {
    expect(session.canLeaveAtOnce(true)).toBe(false);
    changed = false;
    expect(session.canLeaveAtOnce(true)).toBe(true);
    expect(session.canLeaveAtOnce(false)).toBe(false);
  });

  it('asks for a copy to keep without leaving', () => {
    session.keepCopyOfExample();

    expect(session.question.get()).toMatchObject({ reason: 'keeping' });
  });
});

function work(isUnsaved: () => boolean, save: () => Promise<void> = async () => {}) {
  return { isUnsaved, save };
}
