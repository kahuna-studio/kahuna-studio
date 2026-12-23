import type { EventSubscriber } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { err, ok, type Result } from '../../shared/domain/Result';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import type { Catalog } from '../domain/Catalog';
import defaultPatch from '../domain/defaultPatch.json';
import type { PatchLayout } from '../domain/Layout';
import type { PatchDocument } from '../domain/Patch';
import type { PatchCompiler } from './PatchCompiler';
import type { PatchRepository } from './PatchRepository';

export type LoadedPatch = {
  instrument: InstrumentReference;
  /** Patches of read-only instruments can be viewed, not edited. */
  readOnly: boolean;
} & PatchContent;

export type PatchContent =
  | { status: 'loading' }
  | { status: 'failed'; reason: string }
  | { status: 'ready'; patch: PatchDocument; layout: PatchLayout | null; catalog: Catalog };

export type SaveError = 'nothing-loaded' | 'read-only';

/**
 * Holds the patch of the loaded instrument, with the catalog that describes its units, and follows
 * its lifecycle via events from instrument-management. An instrument without a patch starts with the
 * default patch.
 */
export class PatchService {
  private readonly store = new StateStore<LoadedPatch | null>(null);
  public readonly loaded: ReadableStore<LoadedPatch | null> = this.store;

  private readonly repository: PatchRepository;
  private readonly compiler: PatchCompiler;
  /** Identifies the latest load, so that a slower, outdated one is dropped. */
  private latestLoad = 0;

  constructor(
    instrumentEvents: EventSubscriber<InstrumentEvent>,
    repository: PatchRepository,
    compiler: PatchCompiler,
  ) {
    this.repository = repository;
    this.compiler = compiler;

    instrumentEvents.subscribe('InstrumentOpened', ({ instrument }) => void this.load(instrument));
    // The patch in memory carries over to the copy, whose files are copies of the stored ones.
    instrumentEvents.subscribe('InstrumentSavedAs', ({ instrument }) => this.rebind(instrument));
    instrumentEvents.subscribe('InstrumentUpdated', ({ instrument }) => this.rebind(instrument));
    instrumentEvents.subscribe('InstrumentClosed', () => this.unload());
  }

  /** False until the patch can be edited; then it tracks changes since the last save. */
  public hasUnsavedChanges(): boolean {
    return false;
  }

  /** Stores the patch and its layout. Rejects with the reason if they cannot be written. */
  public async save(): Promise<Result<InstrumentReference, SaveError>> {
    const loaded = this.store.get();
    if (loaded?.status !== 'ready') return err('nothing-loaded');
    if (loaded.readOnly) return err('read-only');

    await this.repository.save(loaded.instrument.location, loaded.patch, loaded.layout);
    return ok(loaded.instrument);
  }

  private async load(instrument: InstrumentReference) {
    const load = ++this.latestLoad;
    this.show(instrument, { status: 'loading' });

    const content = await this.readContent(instrument.location);
    if (load === this.latestLoad) this.show(instrument, content);
  }

  private async readContent(location: string): Promise<PatchContent> {
    try {
      // The patch first: why it cannot be read says more than the failure of the catalog would.
      const stored = await this.repository.load(location);
      const catalog = await this.compiler.catalog(location);
      const patch = stored.patch ?? (defaultPatch as PatchDocument);
      return { status: 'ready', patch, layout: stored.layout, catalog };
    } catch (error) {
      return { status: 'failed', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  private show(instrument: InstrumentReference, content: PatchContent) {
    this.store.set({ instrument, readOnly: instrument.access === 'read-only', ...content });
  }

  private unload() {
    this.latestLoad++;
    this.store.set(null);
  }

  /* What is not loaded yet is loaded from where the instrument is now. */
  private rebind(instrument: InstrumentReference) {
    const loaded = this.store.get();
    if (!loaded) return;
    if (loaded.status === 'ready') this.show(instrument, contentOf(loaded));
    else void this.load(instrument);
  }
}

function contentOf({ patch, layout, catalog }: Extract<LoadedPatch, { status: 'ready' }>): PatchContent {
  return { status: 'ready', patch, layout, catalog };
}
