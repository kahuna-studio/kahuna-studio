import type { EventPublisher, EventSubscriber } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { err, ok, type Result } from '../../shared/domain/Result';
import type { InstrumentEvent, InstrumentReference } from '../../instrument-management';
import type { Analysis } from '../domain/Analysis';
import type { Catalog, PortDescription } from '../domain/Catalog';
import defaultPatch from '../domain/defaultPatch.json';
import type { PatchLayout, Position } from '../domain/Layout';
import type { NodeTemplate } from '../domain/NodeTemplate';
import { patchChanged, type PatchingEvent } from '../domain/events';
import type { DefaultValue, Edge, MergeNode, ModulationBound, PatchDocument, PortReference } from '../domain/Patch';
import {
  addNode,
  connect,
  deleteNodes,
  disconnect,
  modulate,
  moveToContainers,
  renameNode,
  renamePosition,
  setOffset,
  setDefault,
  setLanes,
  setMergeMode,
  withoutPositions,
  withPositions,
  type ContainerId,
  type InputTarget,
  type Positions,
  type RenameError,
} from '../domain/PatchEditing';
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
  | {
    status: 'ready';
    patch: PatchDocument;
    layout: PatchLayout | null;
    catalog: Catalog;
    check: PatchCheck;
    /** True while the patch or its layout differ from what was saved last. */
    modified: boolean;
  };

/** What the compiler said last about the patch; while it checks a change, about the one before. */
export interface PatchCheck extends Analysis {
  /** Why the patch could not be checked, else `null`. */
  failure: string | null;
}

const UNANALYZED: Analysis = { diagnostics: [], ranges: { outputs: {} } };
const UNCHECKED: PatchCheck = { ...UNANALYZED, failure: null };

/** Where a node is put: its container, and its position relative to it. */
export interface Placement {
  container: ContainerId;
  position: Position;
}

export type NodeMove = Placement & { id: string };

/** The cable of a new node: `port` is its own port, the other end exists. */
export type NewNodeCable =
  | { port: string; variadic: boolean; from: PortReference }
  | { port: string; to: InputTarget };

/** What an edit changes and undo restores. */
interface PatchState {
  patch: PatchDocument;
  layout: PatchLayout | null;
}

export type SaveError = 'nothing-loaded' | 'read-only';

/**
 * Holds the patch of the loaded instrument, with the catalog that describes its units, and follows
 * its lifecycle via events from instrument-management. An instrument without a patch starts with the
 * default patch.
 *
 * The compiler checks the patch once it is loaded and after every change of it, not of its layout. The
 * same changes are published as `PatchChanged`.
 *
 * Every edit can be undone. Edits take `drawn`, the positions at which the nodes are currently shown:
 * they are stored with the edit, so that nodes placed automatically stay where they are.
 */
export class PatchService {
  private readonly store = new StateStore<LoadedPatch | null>(null);
  public readonly loaded: ReadableStore<LoadedPatch | null> = this.store;

  private readonly repository: PatchRepository;
  private readonly compiler: PatchCompiler;
  private readonly events: EventPublisher<PatchingEvent>;
  /** Identifies the latest load, so that a slower, outdated one is dropped. */
  private latestLoad = 0;
  /** The load whose patch is being checked, if a check is running. */
  private checkingLoad: number | null = null;
  private checked: PatchDocument | null = null;
  /** The states before and after the current one. */
  private past: PatchState[] = [];
  private future: PatchState[] = [];
  private saved: PatchState | null = null;

  constructor(
    instrumentEvents: EventSubscriber<InstrumentEvent>,
    repository: PatchRepository,
    compiler: PatchCompiler,
    events: EventPublisher<PatchingEvent>,
  ) {
    this.repository = repository;
    this.compiler = compiler;
    this.events = events;

    instrumentEvents.subscribe('InstrumentOpened', ({ instrument }) => void this.load(instrument));
    // The patch in memory carries over to the copy, whose files are copies of the stored ones.
    instrumentEvents.subscribe('InstrumentSavedAs', ({ instrument }) => this.carryOver(instrument));
    instrumentEvents.subscribe('InstrumentUpdated', ({ instrument }) => this.rebind(instrument));
    instrumentEvents.subscribe('InstrumentClosed', () => this.unload());
  }

  public hasUnsavedChanges(): boolean {
    const loaded = this.store.get();
    return loaded?.status === 'ready' && loaded.modified;
  }

  /** Returns the id of the new node, or `null` if the patch cannot be edited. */
  public addNode(template: NodeTemplate, placement: Placement, drawn: Positions): string | null {
    let added: string | null = null;
    this.edit(({ patch, layout }) => {
      const result = addNode(patch, template, placement.container);
      added = result.id;
      return { patch: result.patch, layout: withPositions(layout, { ...drawn, [result.id]: placement.position }) };
    });
    return added;
  }

  public moveNodes(moves: readonly NodeMove[], drawn: Positions): void {
    if (moves.length === 0) return;

    this.edit(({ patch, layout }) => ({
      patch: moveToContainers(patch, new Map(moves.map((move) => [move.id, move.container]))),
      layout: withPositions(layout, {
        ...drawn,
        ...Object.fromEntries(moves.map((move) => [move.id, move.position])),
      }),
    }));
  }

  /** Replaces the merge unit of a merge node. */
  public setMergeMode(id: string, mode: MergeNode['mode'], drawn: Positions): void {
    this.editPatch((patch) => setMergeMode(patch, id, mode), drawn);
  }

  public setLanes(id: string, lanes: number, drawn: Positions): void {
    this.editPatch((patch) => setLanes(patch, id, lanes), drawn);
  }

  public connect(from: PortReference, to: InputTarget, drawn: Positions): void {
    this.editPatch((patch) => connect(patch, from, to), drawn);
  }

  public modulate(
    from: PortReference,
    to: PortReference,
    startValue: DefaultValue | undefined,
    sourceRange: PortDescription['range'],
    drawn: Positions,
  ): void {
    this.editPatch((patch) => modulate(patch, from, to, startValue, sourceRange), drawn);
  }

  public setOffset(cable: Edge, bound: ModulationBound, offset: number, drawn: Positions): void {
    this.editPatch((patch) => setOffset(patch, cable, bound, offset), drawn);
  }

  /** Sets the value of an input, or removes it with `undefined`. */
  public setDefault(port: PortReference, value: DefaultValue | undefined, drawn: Positions): void {
    this.editPatch((patch) => setDefault(patch, port, value), drawn);
  }

  /**
   * Adds a node with a cable to a port that exists, as one edit. Returns the id of the new node, or
   * `null` if the patch cannot be edited.
   */
  public addConnectedNode(
    template: NodeTemplate,
    placement: Placement,
    cable: NewNodeCable,
    drawn: Positions,
  ): string | null {
    let added: string | null = null;
    this.edit(({ patch, layout }) => {
      const result = addNode(patch, template, placement.container);
      added = result.id;
      const own = `${result.id}.${cable.port}`;
      return {
        patch: 'from' in cable
          ? connect(result.patch, cable.from, { reference: own, variadic: cable.variadic })
          : connect(result.patch, own, cable.to),
        layout: withPositions(layout, { ...drawn, [result.id]: placement.position }),
      };
    });
    return added;
  }

  /** Removes nodes and cables as one edit. */
  public remove(nodeIds: readonly string[], cables: readonly Edge[], drawn: Positions): void {
    this.edit((state) => {
      const disconnected = disconnect(state.patch, cables);
      const { patch, deletedIds } = deleteNodes(disconnected, nodeIds);
      if (patch === state.patch) return state;
      return { patch, layout: withoutPositions(withPositions(state.layout, drawn), deletedIds) };
    });
  }

  public renameNode(id: string, newId: string, drawn: Positions): Result<void, RenameError> {
    let result: Result<void, RenameError> = ok(undefined);
    this.edit((state) => {
      const renamed = renameNode(state.patch, id, newId);
      if (!renamed.ok) {
        result = err(renamed.error);
        return state;
      }
      if (renamed.value === state.patch) return state;
      return { patch: renamed.value, layout: renamePosition(withPositions(state.layout, drawn), id, newId) };
    });
    return result;
  }

  public undo(): void {
    this.step(this.past, this.future);
  }

  public redo(): void {
    this.step(this.future, this.past);
  }

  /** Stores the patch and its layout. Rejects with the reason if they cannot be written. */
  public async save(): Promise<Result<InstrumentReference, SaveError>> {
    const loaded = this.store.get();
    if (loaded?.status !== 'ready') return err('nothing-loaded');
    if (loaded.readOnly) return err('read-only');

    const state = stateOf(loaded);
    // Undone back to no layout: the stored positions have to be removed, not left as they are.
    const layout = state.layout ?? (this.saved?.layout ? {} : null);
    const load = this.latestLoad;
    await this.repository.save(loaded.instrument.location, state.patch, layout);
    if (load === this.latestLoad) this.markSaved(state);
    return ok(loaded.instrument);
  }

  private edit(change: (state: PatchState) => PatchState) {
    const loaded = this.store.get();
    if (loaded?.status !== 'ready' || loaded.readOnly) return;

    const current = stateOf(loaded);
    const next = change(current);
    if (next === current) return;

    this.past.push(current);
    this.future = [];
    this.apply(loaded, next);
  }

  /* A change that returns the patch it was given is no edit. */
  private editPatch(change: (patch: PatchDocument) => PatchDocument, drawn: Positions) {
    this.edit((state) => {
      const patch = change(state.patch);
      return patch === state.patch ? state : { patch, layout: withPositions(state.layout, drawn) };
    });
  }

  private step(from: PatchState[], to: PatchState[]) {
    const loaded = this.store.get();
    if (loaded?.status !== 'ready' || loaded.readOnly) return;

    const next = from.pop();
    if (!next) return;
    to.push(stateOf(loaded));
    this.apply(loaded, next);
  }

  private apply(loaded: ReadyPatch, state: PatchState) {
    this.store.set({ ...loaded, ...state, modified: this.differsFromSaved(state) });
    if (state.patch !== loaded.patch) this.publishChange(state.patch);
    void this.checkPatch();
  }

  private publishChange(patch: PatchDocument) {
    this.events.publish(patchChanged(JSON.stringify(patch)));
  }

  /* One check at a time: what is changed while it runs is covered by the next one. */
  private async checkPatch(): Promise<void> {
    const loaded = this.store.get();
    const load = this.latestLoad;
    if (loaded?.status !== 'ready' || loaded.patch === this.checked || this.checkingLoad === load) return;

    this.checkingLoad = load;
    const check = await this.analyze(loaded.instrument.location, loaded.patch);
    if (load !== this.latestLoad) return;
    this.checkingLoad = null;
    this.checked = loaded.patch;
    const current = this.store.get();
    if (current?.status === 'ready') this.store.set({ ...current, check });
    await this.checkPatch();
  }

  private async analyze(location: string, patch: PatchDocument): Promise<PatchCheck> {
    try {
      return { ...await this.compiler.analyze(location, JSON.stringify(patch)), failure: null };
    } catch (error) {
      return { ...UNANALYZED, failure: reasonOf(error) };
    }
  }

  private markSaved(state: PatchState) {
    this.saved = state;
    const loaded = this.store.get();
    if (loaded?.status === 'ready') this.apply(loaded, stateOf(loaded));
  }

  /* States are never changed, so the same objects mean the same content. */
  private differsFromSaved(state: PatchState): boolean {
    return state.patch !== this.saved?.patch || state.layout !== this.saved?.layout;
  }

  /* "Save as" copies the stored files; edits that are not in them yet are saved into the copy. */
  private carryOver(instrument: InstrumentReference) {
    this.rebind(instrument);
    // If that fails, the patch stays marked as modified, and saving it again reports why.
    if (this.hasUnsavedChanges()) void this.save().catch((error: unknown) => console.error(error));
  }

  private async load(instrument: InstrumentReference) {
    const load = ++this.latestLoad;
    this.resetHistory();
    this.checked = null;
    this.show(instrument, { status: 'loading' });

    const content = await this.readContent(instrument.location);
    if (load !== this.latestLoad) return;
    if (content.status === 'ready') this.saved = { patch: content.patch, layout: content.layout };
    this.show(instrument, content);
    if (content.status === 'ready') this.publishChange(content.patch);
  }

  private async readContent(location: string): Promise<PatchContent> {
    try {
      // The patch first: why it cannot be read says more than the failure of the catalog would.
      const stored = await this.repository.load(location);
      const catalog = await this.compiler.catalog(location);
      const patch = stored.patch ?? (defaultPatch as PatchDocument);
      return { status: 'ready', patch, layout: stored.layout, catalog, check: UNCHECKED, modified: false };
    } catch (error) {
      return { status: 'failed', reason: reasonOf(error) };
    }
  }

  private show(instrument: InstrumentReference, content: PatchContent) {
    this.store.set({ instrument, readOnly: instrument.access === 'read-only', ...content });
    void this.checkPatch();
  }

  private unload() {
    this.latestLoad++;
    this.resetHistory();
    this.store.set(null);
  }

  private resetHistory() {
    this.past = [];
    this.future = [];
    this.saved = null;
  }

  /* What is not loaded yet is loaded from where the instrument is now. */
  private rebind(instrument: InstrumentReference) {
    const loaded = this.store.get();
    if (!loaded) return;
    if (loaded.status === 'ready') this.show(instrument, contentOf(loaded));
    else void this.load(instrument);
  }
}

type ReadyPatch = Extract<LoadedPatch, { status: 'ready' }>;

function contentOf({ patch, layout, catalog, check, modified }: ReadyPatch): PatchContent {
  return { status: 'ready', patch, layout, catalog, check, modified };
}

function stateOf({ patch, layout }: ReadyPatch): PatchState {
  return { patch, layout };
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
