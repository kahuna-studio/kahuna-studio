import type { EventPublisher, Unsubscribe } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { err, ok, type Result } from '../../shared/domain/Result';
import {
  changeInstrument,
  copyInstrument,
  createInstrument,
  type Instrument,
  type InstrumentChanges,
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

/** Something the user edits that is only kept once it is saved, e.g. a form or a patch. */
export interface UnsavedWork {
  isUnsaved: () => boolean;
  /** Rejects with the reason if it cannot be saved. */
  save: () => Promise<void>;
}

/**
 * Use cases around the loaded instrument. At most one instrument is loaded; loading another
 * one closes the current one first, which is refused while there is unsaved work.
 */
export class InstrumentSession {
  private readonly store = new StateStore<Instrument | null>(null);
  public readonly current: ReadableStore<Instrument | null> = this.store;

  private readonly refusals = new StateStore(0);
  /** Counts how often leaving the loaded instrument was refused because of unsaved work, so views can draw attention to it. */
  public readonly refusedLeaving: ReadableStore<number> = this.refusals;

  private readonly repository: InstrumentRepository;
  private readonly events: EventPublisher<InstrumentEvent>;
  private readonly unsavedWork = new Set<UnsavedWork>();

  constructor(repository: InstrumentRepository, events: EventPublisher<InstrumentEvent>) {
    this.repository = repository;
    this.events = events;
  }

  public async open(path: string): Promise<Result<Instrument, SessionError>> {
    if (!this.allowsLeaving()) return err('unsaved-changes');
    this.close();

    const instrument = await this.repository.load(path);
    this.load(instrument);
    return ok(instrument);
  }

  public async create(props: NewInstrumentProps): Promise<Result<Instrument, SessionError>> {
    const instrument = createInstrument(props);
    if (await this.repository.exists(instrument.location)) return err('already-exists');

    if (!this.allowsLeaving()) return err('unsaved-changes');
    this.close();

    await this.repository.save(instrument);
    this.events.publish(instrumentCreated(instrument));
    this.load(instrument);
    return ok(instrument);
  }

  /**
   * Saves changes of the loaded instrument. If they put it at another location, its directory is
   * moved and the instrument is loaded from there.
   */
  public async saveDetails(changes: InstrumentChanges): Promise<Result<Instrument, SessionError>> {
    const current = this.store.get();
    if (!current) return err('nothing-loaded');

    const changed = changeInstrument(current, changes);
    if (!changed.ok) return changed;

    const { instrument, moved } = changed.value;
    if (moved) {
      if (await this.repository.exists(instrument.location)) return err('already-exists');
      await this.repository.move(current, instrument);
    } else {
      await this.repository.save(instrument);
    }
    this.store.set(instrument);
    this.events.publish(instrumentUpdated(instrument));
    return ok(instrument);
  }

  /** Copies the loaded instrument with all its files to a new location and continues working on the copy. */
  public async saveAs(props: NewInstrumentProps): Promise<Result<Instrument, SessionError>> {
    const current = this.store.get();
    if (!current) return err('nothing-loaded');

    const copy = copyInstrument(props);
    if (await this.repository.exists(copy.location)) return err('already-exists');

    await this.repository.copy(current, copy);
    this.store.set(copy);
    this.events.publish(instrumentSavedAs(current, copy));
    return ok(copy);
  }

  public close(options: { discardChanges?: boolean } = {}): Result<void, SessionError> {
    const current = this.store.get();
    if (!current) return ok(undefined);
    if (!options.discardChanges && this.hasUnsavedChanges()) return err('unsaved-changes');

    this.store.set(null);
    this.events.publish(instrumentClosed(current));
    return ok(undefined);
  }

  /**
   * True if the loaded instrument may be left for another one. Otherwise `refusedLeaving` counts
   * up, and the caller tells the user why.
   */
  public allowsLeaving(): boolean {
    if (!this.hasUnsavedChanges()) return true;
    this.refusals.set(this.refusals.get() + 1);
    return false;
  }

  public hasUnsavedChanges(): boolean {
    return [...this.unsavedWork].some((work) => work.isUnsaved());
  }

  /**
   * Saves all unsaved work, one source after the other in the order of registration. Rejects with
   * the reason of the first one that cannot be saved; the ones after it are left as they are.
   */
  public async saveUnsavedWork(): Promise<void> {
    for (const work of [...this.unsavedWork]) {
      if (work.isUnsaved()) await work.save();
    }
  }

  /** Registers a source of unsaved work. */
  public trackUnsavedWork(work: UnsavedWork): Unsubscribe {
    this.unsavedWork.add(work);
    return () => {
      this.unsavedWork.delete(work);
    };
  }

  private load(instrument: Instrument) {
    this.store.set(instrument);
    this.events.publish(instrumentOpened(instrument));
  }
}
