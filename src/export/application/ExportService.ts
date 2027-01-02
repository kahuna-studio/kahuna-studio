import type { EventPublisher, EventSubscriber } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import type { InstrumentEvent } from '../../instrument-management';
import {
  building,
  canStart,
  failed,
  NO_EXPORT,
  succeeded,
  toggled,
  withInstrument,
  withOutput,
  type Destination,
  type Export,
  type ExportedInstrument,
  type ExportTarget,
} from '../domain/Export';
import { exportFailed, exportSucceeded, type ExportEvent } from '../domain/events';
import type { ExportDestinations } from './ExportDestinations';
import type { Exporter, ExporterEvent } from './Exporter';

type InstrumentReference = InstrumentEvent['instrument'];

/**
 * Exports the loaded instrument in the selected targets. An export is cancelled when the instrument is
 * left or moves elsewhere; what a cancelled build still reports is ignored.
 */
export class ExportService {
  private readonly store = new StateStore<Export>(NO_EXPORT);
  public readonly state: ReadableStore<Export> = this.store;
  /** Identifies the current build. */
  private latestRun = 0;
  /** Set while the user is asked for a folder. */
  private asking = false;

  private readonly exporter: Exporter;
  private readonly destinations: ExportDestinations;
  /** Writes what is edited, as the compiler reads the files; throws if that is not possible. */
  private readonly saveInstrument: () => Promise<void>;
  private readonly events: EventPublisher<ExportEvent>;

  constructor(
    exporter: Exporter,
    destinations: ExportDestinations,
    saveInstrument: () => Promise<void>,
    events: EventPublisher<ExportEvent>,
    incoming: EventSubscriber<InstrumentEvent>,
  ) {
    this.exporter = exporter;
    this.destinations = destinations;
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

  /** Exports into the folders that are set up. Returns once the build is started; see `state`. */
  public start(): Promise<void> {
    return this.exportInto((targets) => this.destinations.configured(targets));
  }

  /** Like `start`, into a folder that is asked for and not remembered. */
  public startInChosenFolder(): Promise<void> {
    return this.exportInto((targets) => this.destinations.chosen(targets));
  }

  public async cancel(): Promise<void> {
    if (this.store.get().status !== 'building') return;
    this.latestRun++;
    this.store.set({ ...this.store.get(), status: 'cancelled' });
    await this.exporter.cancel();
  }

  public async reveal(file: string): Promise<void> {
    await this.exporter.reveal(file);
  }

  private async exportInto(
    askDestinations: (targets: readonly ExportTarget[]) => Promise<readonly Destination[] | null>,
  ): Promise<void> {
    const state = this.store.get();
    const { instrument, targets } = state;
    if (!instrument || this.asking || !canStart(state)) return;

    let run = this.latestRun;
    try {
      this.asking = true;
      const destinations = await askDestinations(targets).finally(() => (this.asking = false));
      if (!destinations || run !== this.latestRun) return;

      run = ++this.latestRun;
      this.store.set(building(this.store.get()));
      await this.saveInstrument();
      if (run !== this.latestRun) return;
      await this.exporter.start(instrument.location, destinations, (event) => {
        if (run === this.latestRun) this.receive(event);
      });
    } catch (error) {
      if (run === this.latestRun) this.fail(error instanceof Error ? error.message : String(error));
    }
  }

  private receive(event: ExporterEvent) {
    const state = this.store.get();
    if (event.type === 'output') this.store.set(withOutput(state, event.line));
    else if (event.type === 'failed') this.fail(event.reason);
    else this.succeed(event.files);
  }

  private succeed(files: readonly string[]) {
    const state = this.store.get();
    if (!state.instrument) return;
    this.store.set(succeeded(state, files));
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
    // Also ends the wait for a folder, which `cancel` does not know about.
    this.latestRun++;
    this.store.set(withInstrument(this.store.get(), instrument && exported(instrument)));
  }
}

function exported({ name, location }: InstrumentReference): ExportedInstrument {
  return { name, location };
}
