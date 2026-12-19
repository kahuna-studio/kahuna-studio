import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent } from '../../instrument-management';
import type { ExecutionEvent } from '../domain/events';
import type { AudioEngine } from './AudioEngine';
import type { CpuMonitor } from './CpuMonitor';
import { ExecutionService } from './ExecutionService';

const instrument = { name: 'Sine Pad', location: '/x/sine-pad', handle: 'sine-pad', access: 'editable' as const };

class FakeEngine implements AudioEngine {
  public calls: string[] = [];
  public async start() { this.calls.push('start'); }
  public async stop() { this.calls.push('stop'); }
}

class FakeCpuMonitor implements CpuMonitor {
  public onLoad() { return () => {}; }
}

describe('ExecutionService', () => {
  let bus: InMemoryEventBus<InstrumentEvent | ExecutionEvent>;
  let engine: FakeEngine;
  let service: ExecutionService;
  let published: string[];

  beforeEach(() => {
    bus = new InMemoryEventBus();
    engine = new FakeEngine();
    service = new ExecutionService(engine, new FakeCpuMonitor(), bus, bus);
    published = [];
    bus.subscribe('ExecutionStarted', (event) => published.push(`${event.type} ${event.target.name}`));
    bus.subscribe('ExecutionStopped', (event) => published.push(`${event.type} ${event.target.name}`));
  });

  const open = () => bus.publish({ type: 'InstrumentOpened', occurredAt: new Date(), instrument });
  const close = () => bus.publish({ type: 'InstrumentClosed', occurredAt: new Date(), instrument });

  it('cannot start without an instrument', async () => {
    expect(await service.start()).toEqual({ ok: false, error: 'no-target' });
    expect(engine.calls).toEqual([]);
  });

  it('starts and stops the loaded instrument', async () => {
    open();
    await service.toggle();
    expect(service.execution.get().status).toBe('running');
    await service.toggle();
    expect(service.execution.get().status).toBe('stopped');
    expect(published).toEqual(['ExecutionStarted Sine Pad', 'ExecutionStopped Sine Pad']);
    expect(engine.calls).toEqual(['start', 'stop']);
  });

  it('stops when the instrument is closed', async () => {
    open();
    await service.start();
    close();
    expect(service.execution.get()).toEqual({ status: 'no-target' });
    expect(published).toEqual(['ExecutionStarted Sine Pad', 'ExecutionStopped Sine Pad']);
  });

  it('keeps running when the instrument is saved as a copy', async () => {
    open();
    await service.start();
    const copy = { ...instrument, name: 'My Pad', location: '/home/my-pad' };
    bus.publish({ type: 'InstrumentSavedAs', occurredAt: new Date(), instrument: copy, previous: instrument });
    expect(service.execution.get()).toEqual({ status: 'running', target: { name: 'My Pad', location: '/home/my-pad' } });
    expect(engine.calls).toEqual(['start']);
  });
});
