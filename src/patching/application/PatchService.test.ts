import { describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import defaultPatch from '../domain/defaultPatch.json';
import type { PatchDocument } from '../domain/Patch';
import { MockPatchCompiler } from '../infrastructure/MockPatchCompiler';
import type { PatchRepository } from './PatchRepository';
import { PatchService } from './PatchService';

const example: InstrumentReference = { location: '/opt/x', name: 'X', handle: 'x', access: 'read-only' };
const copy: InstrumentReference = { location: '/home/y', name: 'Y', handle: 'y', access: 'editable' };
const at = new Date();
const stored: PatchDocument = { nodes: [{ kind: 'interface', id: 'midi_in_0', interface: 'midi_in' }] };

function setUp(load: PatchRepository['load']) {
  const events = new InMemoryEventBus<InstrumentEvent>();
  const service = new PatchService(events, { load }, new MockPatchCompiler());
  const open = () => events.publish({ type: 'InstrumentOpened', occurredAt: at, instrument: example });
  return { events, service, open };
}

const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('PatchService', () => {
  it('loads the stored patch with the catalog', async () => {
    const { service, open } = setUp(() => Promise.resolve(stored));

    open();
    expect(service.loaded.get()).toMatchObject({ status: 'loading', readOnly: true });
    await settled();

    expect(service.loaded.get()).toMatchObject({ status: 'ready', patch: stored, readOnly: true });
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

  it('keeps the patch on save as and drops it on close', async () => {
    const { events, service, open } = setUp(() => Promise.resolve(stored));
    open();
    await settled();

    events.publish({ type: 'InstrumentSavedAs', occurredAt: at, instrument: copy, previous: example });
    expect(service.loaded.get()).toMatchObject({ instrument: copy, readOnly: false, patch: stored });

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
});
