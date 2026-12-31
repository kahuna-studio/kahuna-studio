import type { EventPublisher, EventSubscriber } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import type { InstrumentEvent } from '../../instrument-management';
import {
  building,
  canStart,
  failed,
  NO_EXPORT,
  toggled,
  withInstrument,
  withOutput,
  type Export,
  type ExportedInstrument,
  type ExportTarget,
} from '../domain/Export';
import { exportFailed, exportSucceeded, type ExportEvent } from '../domain/events';
import type { Exporter, ExporterEvent } from './Exporter';

type InstrumentReference = InstrumentEvent['instrument'];

/**
 * Builds the loaded instrument into the selected targets. A build is cancelled when the instrument is
 * left or moves elsewhere; what a cancelled build still reports is ignored.
 */
export class ExportService {
  private readonly store = new StateStore<Export>(NO_EXPORT);
  public readonly state: ReadableStore<Export> = this.store;
  /** Identifies the current build. */
  private latestRun = 0;

  private readonly exporter: Exporter;
  /** Writes what is edited, as the compiler reads the files; throws if that is not possible. */
  private readonly saveInstrument: () => Promise<void>;
  private readonly events: EventPublisher<ExportEvent>;

  constructor(
    exporter: Exporter,
    saveInstrument: () => Promise<void>,
    events: EventPublisher<ExportEvent>,
    incoming: EventSubscriber<InstrumentEvent>,
  ) {
    this.exporter = exporter;
    this.saveInstrument = saveInstrument;
    this.events = events;
    incoming.subscribe('InstrumentOpened', ({ instrument }) => this.switchInstrument(instrument));
    incoming.subscribe('InstrumentClosed', () => this.switchInstrument(null));
    incoming.subscribe('InstrumentUpdated', ({ instrument }) => this.updateInstrument(instrument));
    incoming.subscribe('InstrumentSavedAs', ({ instrument }) => this.updateInstrument(instrument));
  }

  public toggleTarget(target: ExportTarget): void {
    if (this.store.get().status !== 'building') this.store.set(toggled(this.store.get(), target));
  }

  /** Returns once the build is started; its progress and result arrive in `state`. */
  public async start(): Promise<void> {
    const state = this.store.get();
    const { instrument, targets } = state;
    if (!instrument || !canStart(state)) return;

    const run = ++this.latestRun;
    this.store.set(building(state));
    try {
      await this.saveInstrument();
      if (run !== this.latestRun) return;
      await this.exporter.start(instrument.location, targets, (event) => {
        if (run === this.latestRun) this.receive(event);
      });
    } catch (error) {
      if (run === this.latestRun) this.fail(error instanceof Error ? error.message : String(error));
    }
  }

  public async cancel(): Promise<void> {
    if (this.store.get().status !== 'building') return;
    this.latestRun++;
    this.store.set({ ...this.store.get(), status: 'cancelled' });
    await this.exporter.cancel();
  }

  public async showResults(): Promise<void> {
    const { instrument, status } = this.store.get();
    if (instrument && status === 'succeeded') await this.exporter.showResults(instrument.location);
  }

  private receive(event: ExporterEvent) {
    const state = this.store.get();
    if (event.type === 'output') this.store.set(withOutput(state, event.line));
    else if (event.type === 'failed') this.fail(event.reason);
    else this.succeed();
  }

  private succeed() {
    const state = this.store.get();
    if (!state.instrument) return;
    this.store.set({ ...state, status: 'succeeded' });
    this.events.publish(exportSucceeded(state.instrument));
  }

  private fail(reason: string) {
    const state = this.store.get();
    if (!state.instrument) return;
    this.store.set(failed(state, reason));
    this.events.publish(exportFailed(state.instrument));
  }

  /* A new name does not disturb a build, a new location does. */
  private updateInstrument(instrument: InstrumentReference) {
    const state = this.store.get();
    if (state.instrument?.location !== instrument.location) this.switchInstrument(instrument);
    else this.store.set({ ...state, instrument: exported(instrument) });
  }

  private switchInstrument(instrument: InstrumentReference | null) {
    void this.cancel().catch((error: unknown) => console.error(error));
    this.store.set(withInstrument(this.store.get(), instrument && exported(instrument)));
  }
}

function exported({ name, location, access }: InstrumentReference): ExportedInstrument {
  return { name, location, example: access === 'example' };
}
