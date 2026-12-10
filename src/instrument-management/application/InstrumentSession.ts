import type { EventPublisher, Unsubscribe } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { err, ok, type Result } from '../../shared/domain/Result';
import {
  changeDetails,
  copyInstrument,
  createInstrument,
  type Instrument,
  type InstrumentDetails,
  type NewInstrumentProps,
} from '../domain/Instrument';
import {
  instrumentClosed,
  instrumentCreated,
  instrumentOpened,
  instrumentSavedAs,
  instrumentUpdated,
  type InstrumentEvent,
} from '../domain/events';
import type { InstrumentRepository } from './InstrumentRepository';

export type SessionError = 'nothing-loaded' | 'unsaved-changes' | 'already-exists' | 'read-only';

/**
 * Use cases around the loaded instrument. At most one instrument is loaded; loading another
 * one closes the current one first, which is refused while there is unsaved work.
 */
export class InstrumentSession {
  private readonly store = new StateStore<Instrument | null>(null);
  readonly current: ReadableStore<Instrument | null> = this.store;

  private readonly repository: InstrumentRepository;
  private readonly events: EventPublisher<InstrumentEvent>;
  private readonly unsavedWork = new Set<() => boolean>();

  constructor(repository: InstrumentRepository, events: EventPublisher<InstrumentEvent>) {
    this.repository = repository;
    this.events = events;
  }

  async open(path: string): Promise<Result<Instrument, SessionError>> {
    const closed = this.close();
    if (!closed.ok) return closed;

    const instrument = await this.repository.load(path);
    this.load(instrument);
    return ok(instrument);
  }

  async create(props: NewInstrumentProps): Promise<Result<Instrument, SessionError>> {
    const instrument = createInstrument(props);
    if (await this.repository.exists(instrument.location)) return err('already-exists');

    const closed = this.close();
    if (!closed.ok) return closed;

    await this.repository.save(instrument);
    this.events.publish(instrumentCreated(instrument));
    this.load(instrument);
    return ok(instrument);
  }

  async saveDetails(details: InstrumentDetails): Promise<Result<Instrument, SessionError>> {
    const current = this.store.get();
    if (!current) return err('nothing-loaded');

    const changed = changeDetails(current, details);
    if (!changed.ok) return changed;

    await this.repository.save(changed.value);
    this.store.set(changed.value);
    this.events.publish(instrumentUpdated(changed.value));
    return changed;
  }

  /** Saves the loaded instrument to a new location and continues working on the copy. */
  async saveAs(props: NewInstrumentProps): Promise<Result<Instrument, SessionError>> {
    const current = this.store.get();
    if (!current) return err('nothing-loaded');

    const copy = copyInstrument(current, props);
    if (await this.repository.exists(copy.location)) return err('already-exists');

    await this.repository.save(copy);
    this.store.set(copy);
    this.events.publish(instrumentSavedAs(current, copy));
    return ok(copy);
  }

  close(options: { discardChanges?: boolean } = {}): Result<void, SessionError> {
    const current = this.store.get();
    if (!current) return ok(undefined);
    if (!options.discardChanges && this.hasUnsavedChanges()) return err('unsaved-changes');

    this.store.set(null);
    this.events.publish(instrumentClosed(current));
    return ok(undefined);
  }

  hasUnsavedChanges(): boolean {
    return [...this.unsavedWork].some((isUnsaved) => isUnsaved());
  }

  /** Registers a source of unsaved work, e.g. an edited form or a modified patch. */
  trackUnsavedWork(isUnsaved: () => boolean): Unsubscribe {
    this.unsavedWork.add(isUnsaved);
    return () => {
      this.unsavedWork.delete(isUnsaved);
    };
  }

  private load(instrument: Instrument) {
    this.store.set(instrument);
    this.events.publish(instrumentOpened(instrument));
  }
}
