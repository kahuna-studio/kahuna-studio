import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryEventBus } from '../../infrastructure/InMemoryEventBus';
import type { InstrumentEvent } from '../../instrument-management';
import type { Destination, ExportTarget } from '../domain/Export';
import type { ExportEvent } from '../domain/events';
import type { ExportDestinations } from './ExportDestinations';
import type { Exporter, ExporterEvent } from './Exporter';
import { ExportService } from './ExportService';

describe('ExportService', () => {
  let exporter: FakeExporter;
  let destinations: FakeDestinations;
  let events: InMemoryEventBus<InstrumentEvent | ExportEvent>;
  let save: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let service: ExportService;
  let published: string[];

  beforeEach(() => {
    exporter = new FakeExporter();
    destinations = new FakeDestinations();
    events = new InMemoryEventBus();
    save = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    service = new ExportService(exporter, destinations, save, events, events);
    published = [];
    events.subscribe('ExportSucceeded', ({ type }) => published.push(type));
    events.subscribe('ExportFailed', ({ type }) => published.push(type));
    open('/synth');
  });

  it('saves the instrument and builds the selected targets', async () => {
    service.toggleTarget('vst3');
    service.toggleTarget('standalone');

    await service.start();

    expect(save).toHaveBeenCalled();
    expect(exporter.started).toEqual([['/synth', [to('clap', '/plugins'), to('standalone', '/plugins')]]]);
    expect(service.state.get().status).toBe('building');
  });

  it('keeps the output and reports the success', async () => {
    await service.start();

    exporter.report({ type: 'output', line: 'Compiling' });
    exporter.report({ type: 'finished', files: [] });

    expect(service.state.get()).toMatchObject({ status: 'succeeded', output: ['Compiling'] });
    expect(published).toEqual(['ExportSucceeded']);
  });

  it('reports why a build failed', async () => {
    await service.start();

    exporter.report({ type: 'failed', reason: 'no such unit' });

    expect(service.state.get()).toMatchObject({ status: 'failed', failure: 'no such unit' });
    expect(published).toEqual(['ExportFailed']);
  });

  it('builds nothing if the instrument cannot be saved', async () => {
    save.mockRejectedValue(new Error('not saved'));

    await service.start();

    expect(exporter.started).toEqual([]);
    expect(service.state.get()).toMatchObject({ status: 'failed', failure: 'not saved' });
  });

  it('builds nothing without a target', async () => {
    service.toggleTarget('clap');
    service.toggleTarget('vst3');

    await service.start();

    expect(exporter.started).toEqual([]);
  });

  it('ignores a cancelled build', async () => {
    await service.start();

    await service.cancel();
    exporter.report({ type: 'finished', files: [] });

    expect(exporter.cancelled).toBe(1);
    expect(service.state.get().status).toBe('cancelled');
    expect(published).toEqual([]);
  });

  it('cancels the build of an instrument that is left', async () => {
    await service.start();

    open('/other');

    expect(exporter.cancelled).toBe(1);
    expect(service.state.get()).toMatchObject({ status: 'idle', instrument: { location: '/other' } });
  });

  it('puts everything into a folder chosen for this once', async () => {
    await service.startInChosenFolder();

    expect(exporter.started).toEqual([['/synth', [to('clap', '/chosen'), to('vst3', '/chosen')]]]);
  });

  it('builds nothing if no folder is picked', async () => {
    destinations.givesUp = true;

    await service.start();

    expect(exporter.started).toEqual([]);
    expect(service.state.get().status).toBe('idle');
  });

  it('builds nothing if the instrument is left while a folder is asked for', async () => {
    const started = service.start();

    open('/other');
    await started;

    expect(exporter.started).toEqual([]);
  });

  it('keeps what was exported', async () => {
    await service.start();

    exporter.report({ type: 'finished', files: ['/plugins/synth.clap'] });

    expect(service.state.get().files).toEqual(['/plugins/synth.clap']);
  });

  function to(target: ExportTarget, directory: string): Destination {
    return { target, directory };
  }

  function open(location: string) {
    events.publish({
      type: 'InstrumentOpened',
      occurredAt: new Date(),
      instrument: { location, name: 'Synth', handle: 'synth', access: 'editable' },
    });
  }
});

class FakeExporter implements Exporter {
  public readonly started: [string, readonly Destination[]][] = [];
  public cancelled = 0;
  private listener: (event: ExporterEvent) => void = () => {};

  public async start(location: string, destinations: readonly Destination[], listener: (event: ExporterEvent) => void) {
    this.started.push([location, destinations]);
    this.listener = listener;
  }

  public async cancel() {
    this.cancelled++;
  }

  public async reveal() {}

  public report(event: ExporterEvent) {
    this.listener(event);
  }
}

class FakeDestinations implements ExportDestinations {
  public givesUp = false;

  public async configured(targets: readonly ExportTarget[]) {
    return this.into('/plugins', targets);
  }

  public async chosen(targets: readonly ExportTarget[]) {
    return this.into('/chosen', targets);
  }

  private into(directory: string, targets: readonly ExportTarget[]) {
    return this.givesUp ? null : targets.map((target) => ({ target, directory }));
  }
}
