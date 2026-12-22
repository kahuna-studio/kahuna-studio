import type { EventSubscriber } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import defaultPatch from '../domain/defaultPatch.json';
import type { PatchDocument } from '../domain/Patch';

export interface LoadedPatch {
  instrument: InstrumentReference;
  patch: PatchDocument;
  /** Patches of read-only instruments can be viewed, not edited. */
  readOnly: boolean;
}

/**
 * Holds the patch of the loaded instrument and follows its lifecycle via events from
 * instrument-management. Until patches are stored, every opened instrument gets the default.
 */
export class PatchService {
  private readonly store = new StateStore<LoadedPatch | null>(null);
  public readonly loaded: ReadableStore<LoadedPatch | null> = this.store;

  constructor(instrumentEvents: EventSubscriber<InstrumentEvent>) {
    instrumentEvents.subscribe('InstrumentOpened', ({ instrument }) => {
      this.store.set({ instrument, patch: defaultPatch as PatchDocument, readOnly: instrument.access === 'read-only' });
    });

    // The patch in memory carries over to the copy; once patches are stored, write it there.
    instrumentEvents.subscribe('InstrumentSavedAs', ({ instrument }) => this.rebind(instrument));
    instrumentEvents.subscribe('InstrumentUpdated', ({ instrument }) => this.rebind(instrument));
    instrumentEvents.subscribe('InstrumentClosed', () => this.store.set(null));
  }

  /** False until the patch can be edited; then it tracks changes since the last save. */
  public hasUnsavedChanges(): boolean {
    return false;
  }

  private rebind(instrument: InstrumentReference) {
    const loaded = this.store.get();
    if (!loaded) return;
    this.store.set({ ...loaded, instrument, readOnly: instrument.access === 'read-only' });
  }
}
