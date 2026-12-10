import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import { MockWorkspace } from '../infrastructure/MockWorkspace';
import { expectOk } from '../../shared/domain/Result';
import { parseDirectoryPath } from '../domain/DirectoryPath';
import { parseInstrumentName } from '../domain/InstrumentName';
import { parseInstrumentHandle } from '../domain/InstrumentHandle';
import { parseCreatorHandle } from '../domain/CreatorHandle';
import { INITIAL_VERSION, parseVersion } from '../domain/Version';
import type { NewInstrumentProps } from '../domain/Instrument';
import type { InstrumentEvent } from '../domain/events';
import { InstrumentSession } from './InstrumentSession';

const EXAMPLE = '/opt/kahuna/examples/sine-pad';
const RECENT = '/home/bastian/instruments/sub-bass';

function props(handle: string, name = 'Fat Bass'): NewInstrumentProps {
  return {
    directory: expectOk(parseDirectoryPath('/tmp')),
    name: expectOk(parseInstrumentName(name)),
    handle: expectOk(parseInstrumentHandle(handle)),
    creator: expectOk(parseCreatorHandle('me')),
    version: INITIAL_VERSION,
  };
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

  it('opens examples read-only', async () => {
    const result = await session.open(EXAMPLE);
    expect(result).toMatchObject({ ok: true, value: { name: 'Sine Pad', access: 'read-only' } });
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

  it('refuses to create into an existing folder', async () => {
    await session.create(props('fat-bass'));
    expect(await session.create(props('fat-bass'))).toEqual({ ok: false, error: 'already-exists' });
  });

  it('saves changed details, but not for read-only instruments', async () => {
    await session.open(RECENT);
    const details = { name: expectOk(parseInstrumentName('Deep Bass')), creator: expectOk(parseCreatorHandle('me')), version: expectOk(parseVersion('1.0.0')) };
    expect(await session.saveDetails(details)).toMatchObject({ ok: true, value: { name: 'Deep Bass' } });
    expect(published.at(-1)).toBe('InstrumentUpdated Deep Bass');

    await session.open(EXAMPLE);
    expect(await session.saveDetails(details)).toEqual({ ok: false, error: 'read-only' });
  });

  it('saves as a copy and continues with it, without closing', async () => {
    await session.open(EXAMPLE);
    const result = await session.saveAs(props('my-pad', 'My Pad'));
    expect(result).toMatchObject({ ok: true, value: { location: '/tmp/my-pad', access: 'editable' } });
    expect(published).toEqual(['InstrumentOpened Sine Pad', 'InstrumentSavedAs My Pad']);
    expect(session.current.get()?.name).toBe('My Pad');
  });

  it('refuses to close or switch while there is unsaved work, unless discarded', async () => {
    await session.open(RECENT);
    let unsaved = true;
    session.trackUnsavedWork(() => unsaved);

    expect(session.close()).toEqual({ ok: false, error: 'unsaved-changes' });
    expect(await session.open(EXAMPLE)).toEqual({ ok: false, error: 'unsaved-changes' });
    expect(session.close({ discardChanges: true }).ok).toBe(true);

    unsaved = false;
    expect(published.at(-1)).toBe('InstrumentClosed Sub Bass');
  });
});
