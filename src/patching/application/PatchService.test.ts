import { describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import { PatchService } from './PatchService';

const example: InstrumentReference = { location: '/opt/x', name: 'X', handle: 'x', access: 'read-only' };
const copy: InstrumentReference = { location: '/home/y', name: 'Y', handle: 'y', access: 'editable' };
const at = new Date();

describe('PatchService', () => {
  it('opens read-only instruments with a read-only patch and keeps the patch on save as', () => {
    const events = new InMemoryEventBus<InstrumentEvent>();
    const service = new PatchService(events);

    events.publish({ type: 'InstrumentOpened', occurredAt: at, instrument: example });
    const opened = service.loaded.get();
    expect(opened?.readOnly).toBe(true);

    events.publish({ type: 'InstrumentSavedAs', occurredAt: at, instrument: copy, previous: example });
    expect(service.loaded.get()).toMatchObject({ instrument: copy, readOnly: false, patch: opened?.patch });

    events.publish({ type: 'InstrumentClosed', occurredAt: at, instrument: copy });
    expect(service.loaded.get()).toBeNull();
  });
});
