import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent } from '../../instrument-management';
import type { PatchingEvent } from '../../patching';
import type { ExecutionEvent } from '../domain/events';
import type { AudioEngine, EngineEvent } from './AudioEngine';
import type { ExecutionTarget } from '../domain/Execution';
import type { CpuMonitor } from './CpuMonitor';
import type { InputLevels, InputMonitor } from './InputMonitor';
import type { IoFrame } from './AudioEngine';
import { ExecutionService } from './ExecutionService';

const instrument = { name: 'Sine Pad', location: '/x/sine-pad', handle: 'sine-pad', access: 'editable' as const };

/* Plays at once unless `held`; then the test decides with `ready` or `refuse`. */
class FakeEngine implements AudioEngine {
  public calls: string[] = [];
  public held = false;
  public send: (event: EngineEvent) => void = () => {};
  public ready: () => void = () => {};
  public refuse: (reason: unknown) => void = () => {};
  public start(_target: ExecutionTarget, listener: (event: EngineEvent) => void) {
    this.calls.push('start');
    this.send = listener;
    return new Promise<void>((resolve, reject) => {
      this.ready = resolve;
      this.refuse = reject;
      if (!this.held) resolve();
    });
  }
  public async stop() { this.calls.push('stop'); }
  public update(patch: string) { this.calls.push(`update ${patch}`); }
  public playDemo() { this.calls.push('demo'); }
  public setParameter(id: string, value: number | boolean) { this.calls.push(`set ${id} ${value}`); }
  public measure: (frame: IoFrame) => void = () => {};
  public onFrame(listener: (frame: IoFrame) => void) {
    this.measure = listener;
    return () => {};
  }
}

class FakeInputMonitor implements InputMonitor {
  public receive: (input: InputLevels) => void = () => {};
  public onInput(listener: (input: InputLevels) => void) {
    this.receive = listener;
    return () => {};
  }
}

class FakeCpuMonitor implements CpuMonitor {
  public onLoad() { return () => {}; }
}

describe('ExecutionService', () => {
  let bus: InMemoryEventBus<InstrumentEvent | PatchingEvent | ExecutionEvent>;
  let engine: FakeEngine;
  let inputs: FakeInputMonitor;
  let service: ExecutionService;
  let published: string[];

  beforeEach(() => {
    bus = new InMemoryEventBus();
    engine = new FakeEngine();
    inputs = new FakeInputMonitor();
    service = new ExecutionService(engine, inputs, new FakeCpuMonitor(), bus, bus);
    published = [];
    bus.subscribe('ExecutionStarted', (event) => published.push(`${event.type} ${event.target.name}`));
    bus.subscribe('ExecutionStopped', (event) => published.push(`${event.type} ${event.target.name}`));
    bus.subscribe('ExecutionFailed', (event) => published.push(`${event.type} ${event.target.name}`));
    bus.subscribe('PatchRejected', (event) => published.push(`${event.type} ${event.target.name}`));
    bus.subscribe('PatchAccepted', (event) => published.push(`${event.type} ${event.target.name}`));
  });

  const open = () => bus.publish({ type: 'InstrumentOpened', occurredAt: new Date(), instrument });
  const edit = (patch: string, parameterStarts: Record<string, number> = {}) =>
    bus.publish({ type: 'PatchChanged', occurredAt: new Date(), patch, parameterStarts });
  const close = () => bus.publish({ type: 'InstrumentClosed', occurredAt: new Date(), instrument });

  it('turns parameters of a running instrument until their start value changes', async () => {
    open();
    edit('first', { cutoff: 100, level: 1 });
    service.turnParameter('cutoff', 200);
    await service.start();
    service.turnParameter('cutoff', 300);
    service.turnParameter('level', 0.5);

    edit('second', { cutoff: 100, level: 0.8 });

    expect(engine.calls).toContain('set cutoff 300');
    expect(engine.calls).not.toContain('set cutoff 200');
    expect(service.turned.get()).toEqual({ cutoff: 300 });
    await service.stop();
    expect(service.turned.get()).toEqual({});
  });

  it('shows the input of the devices without an instrument', () => {
    const frames: IoFrame[] = [];
    service.onIo((frame) => frames.push(frame));
    inputs.receive({ audioIn: 0.5, midiIn: true });
    expect(frames).toEqual([{ audioIn: 0.5, audioOut: 0, midiIn: true, midiOut: false }]);
  });

  it('takes the output from the run and keeps the audio input of the devices', () => {
    const frames: IoFrame[] = [];
    service.onIo((frame) => frames.push(frame));
    inputs.receive({ audioIn: 0.5, midiIn: false });
    engine.measure({ audioIn: 0, audioOut: 0.25, midiIn: false, midiOut: true });
    expect(frames.at(-1)).toEqual({ audioIn: 0.5, audioOut: 0.25, midiIn: false, midiOut: true });
  });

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

  it('is starting until the engine plays, and shows its output', async () => {
    engine.held = true;
    open();
    const started = service.start();
    engine.send({ type: 'output', line: 'Compiling' });
    expect(service.execution.get().status).toBe('starting');
    expect(service.report.get().output).toEqual(['Compiling']);
    expect(published).toEqual([]);

    engine.ready();
    await started;
    expect(service.execution.get().status).toBe('running');
    expect(published).toEqual(['ExecutionStarted Sine Pad']);
  });

  it('can be stopped while starting, and ignores what the stopped run still reports', async () => {
    engine.held = true;
    open();
    const started = service.start();
    await service.toggle();
    engine.send({ type: 'output', line: 'late' });
    engine.refuse(new Error('killed'));

    expect(await started).toEqual({ ok: false, error: 'not-running' });
    expect(service.execution.get().status).toBe('stopped');
    expect(service.report.get()).toEqual({ output: [], failure: null, rejection: null });
    expect(published).toEqual(['ExecutionStopped Sine Pad']);
  });

  it('keeps the reason if the engine cannot start', async () => {
    engine.held = true;
    open();
    const started = service.start();
    engine.refuse('Cannot run the Kahuna compiler');

    expect(await started).toEqual({ ok: false, error: 'failed' });
    expect(service.execution.get().status).toBe('stopped');
    expect(service.report.get().failure).toBe('Cannot run the Kahuna compiler');
    expect(published).toEqual(['ExecutionFailed Sine Pad']);
  });

  it('stops if the engine ends on its own', async () => {
    open();
    await service.start();
    engine.send({ type: 'ended', reason: 'no audio output' });

    expect(service.execution.get().status).toBe('stopped');
    expect(service.report.get().failure).toBe('no audio output');
    expect(published).toEqual(['ExecutionStarted Sine Pad', 'ExecutionFailed Sine Pad']);
  });

  it('keeps running with a rejected patch and says so', async () => {
    engine.held = true;
    open();
    const started = service.start();
    engine.send({ type: 'rejected', error: 'no such unit' });
    engine.ready();
    await started;

    expect(service.execution.get().status).toBe('running');
    expect(service.report.get().rejection).toBe('no such unit');
    expect(published).toEqual(['ExecutionStarted Sine Pad', 'PatchRejected Sine Pad']);
  });

  it('starts with the patch as it is edited and sends every change while it runs', async () => {
    open();
    edit('first');
    await service.start();
    edit('second');
    await service.stop();
    edit('third');

    expect(engine.calls).toEqual(['start', 'update first', 'update second', 'stop']);
  });

  it('sends the changes made while starting', async () => {
    engine.held = true;
    open();
    const started = service.start();
    edit('loaded late');
    engine.ready();
    await started;

    expect(engine.calls).toEqual(['start', 'update loaded late']);
  });

  it('forgets the patch of a closed instrument', async () => {
    open();
    edit('first');
    close();
    open();
    await service.start();

    expect(engine.calls).toEqual(['start']);
  });

  it('says once that the patch is rejected, and once that it is played again', async () => {
    open();
    await service.start();
    engine.send({ type: 'rejected', error: 'no such unit' });
    engine.send({ type: 'rejected', error: 'still no such unit' });
    engine.send({ type: 'applied' });
    engine.send({ type: 'applied' });

    expect(published).toEqual(['ExecutionStarted Sine Pad', 'PatchRejected Sine Pad', 'PatchAccepted Sine Pad']);
  });

  it('plays demo notes only while running', async () => {
    open();
    service.playDemo();
    await service.start();
    service.playDemo();

    expect(engine.calls).toEqual(['start', 'demo']);
  });
});
