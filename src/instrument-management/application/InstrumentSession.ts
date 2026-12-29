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

/** `cancelled`: the user was asked about leaving an example and decided to stay. */
export type SessionError = 'nothing-loaded' | 'unsaved-changes' | 'cancelled' | 'already-exists' | 'example';

/** Something the user edits that is only kept once it is saved, e.g. a form or a patch. */
export interface UnsavedWork {
  isUnsaved: () => boolean;
  /** Rejects with the reason if it cannot be saved. */
  save: () => Promise<void>;
}

/** The document of the loaded instrument that is written while it is edited, i.e. the patch. */
export interface AutoSavedDocument {
  /** Writes what is not written yet. Never rejects: what cannot be written stays unsaved work. */
  flush: () => Promise<void>;
  /** True if it differs from what it was when the instrument was opened. */
  isChangedSinceOpened: () => boolean;
}

/** What the user is asked about an example: whether to keep it before leaving, or to keep a copy now. */
export interface ExampleQuestion {
  readonly instrument: Instrument;
  readonly reason: 'leaving' | 'keeping';
}

/**
 * Use cases around the loaded instrument. At most one instrument is loaded; loading another
 * one closes the current one first, which is refused while there is unsaved work. Leaving a changed
 * example asks the user first, because it is not kept.
 */
export class InstrumentSession {
  private readonly store = new StateStore<Instrument | null>(null);
  public readonly current: ReadableStore<Instrument | null> = this.store;

  private readonly refusals = new StateStore(0);
  /** Counts how often leaving the loaded instrument was refused because of unsaved work, so views can draw attention to it. */
  public readonly refusedLeaving: ReadableStore<number> = this.refusals;

  private readonly exampleQuestion = new StateStore<ExampleQuestion | null>(null);
  /** Set while the user is asked whether a changed example may be left. */
  public readonly question: ReadableStore<ExampleQuestion | null> = this.exampleQuestion;
  private answer: ((mayLeave: boolean) => void) | null = null;
  private document: AutoSavedDocument | null = null;

  private readonly repository: InstrumentRepository;
  private readonly events: EventPublisher<InstrumentEvent>;
  private readonly unsavedWork = new Set<UnsavedWork>();

  constructor(repository: InstrumentRepository, events: EventPublisher<InstrumentEvent>) {
    this.repository = repository;
    this.events = events;
  }

  public async open(path: string): Promise<Result<Instrument, SessionError>> {
    const confirmed = await this.confirmLeaving();
    if (!confirmed.ok) return confirmed;
    this.unload();

    const instrument = await this.repository.load(path);
    this.load(instrument);
    return ok(instrument);
  }

  public async create(props: NewInstrumentProps): Promise<Result<Instrument, SessionError>> {
    const instrument = createInstrument(props);
    if (await this.repository.exists(instrument.location)) return err('already-exists');

    const confirmed = await this.confirmLeaving();
    if (!confirmed.ok) return confirmed;
    // Keeping a copy of an example before leaving it may have taken the directory.
    if (await this.repository.exists(instrument.location)) return err('already-exists');
    this.unload();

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
      await this.document?.flush();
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

    await this.document?.flush();
    await this.repository.copy(current, copy);
    this.store.set(copy);
    this.events.publish(instrumentSavedAs(current, copy));
    return ok(copy);
  }

  public async close(options: { discardChanges?: boolean } = {}): Promise<Result<void, SessionError>> {
    const confirmed = await this.confirmLeaving(options);
    if (confirmed.ok) this.unload();
    return confirmed;
  }

  /**
   * Gets the loaded instrument ready to be left: writes its patch, refuses while there is unsaved
   * work and asks about a changed example. `discardChanges` gives up the unsaved work, but not
   * without asking about the example.
   */
  public async confirmLeaving(
    { discardChanges = false } = {},
  ): Promise<Result<void, 'unsaved-changes' | 'cancelled'>> {
    if (this.answer) return err('cancelled');

    await this.flush();
    if (!discardChanges && !this.allowsLeaving()) return err('unsaved-changes');

    const example = this.changedExample();
    if (!example) return ok(undefined);
    return await this.ask(example) ? ok(undefined) : err('cancelled');
  }

  /** True if the loaded instrument can be left right away: nothing to write, to save or to ask. */
  public canLeaveAtOnce(isWritten: boolean): boolean {
    return isWritten && !this.hasUnsavedChanges() && !this.changedExample();
  }

  /** Asks the user to keep a copy of the loaded example, without leaving it. */
  public keepCopyOfExample(): void {
    const current = this.store.get();
    if (current?.access === 'example') this.exampleQuestion.set({ instrument: current, reason: 'keeping' });
  }

  /** Closes the question; `mayLeave` answers whether what asked for leaving goes on. */
  public answerQuestion(mayLeave: boolean): void {
    const answer = this.answer;
    this.answer = null;
    this.exampleQuestion.set(null);
    answer?.(mayLeave);
  }

  /** Writes what the document of the instrument has not written yet. */
  public async flush(): Promise<void> {
    await this.document?.flush();
  }

  /** Registers the document that is saved automatically. */
  public attachDocument(document: AutoSavedDocument): void {
    this.document = document;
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

  private changedExample(): Instrument | null {
    const current = this.store.get();
    return current?.access === 'example' && this.document?.isChangedSinceOpened() ? current : null;
  }

  private ask(instrument: Instrument): Promise<boolean> {
    return new Promise((answer) => {
      this.answer = answer;
      this.exampleQuestion.set({ instrument, reason: 'leaving' });
    });
  }

  private unload() {
    const current = this.store.get();
    if (!current) return;
    this.store.set(null);
    this.events.publish(instrumentClosed(current));
  }

  private load(instrument: Instrument) {
    this.store.set(instrument);
    this.events.publish(instrumentOpened(instrument));
  }
}
