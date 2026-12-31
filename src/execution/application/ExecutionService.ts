import type { EventPublisher, EventSubscriber, Unsubscribe } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import { err, ok, type Result } from '../../shared/domain/Result';
import type { InstrumentEvent } from '../../instrument-management';
import type { DefaultValue, ParameterStarts, PatchingEvent } from '../../patching';
import { isActive, NO_TARGET, start, stop, withTarget, type Execution, type ExecutionError, type ExecutionTarget } from '../domain/Execution';
import { executionFailed, executionStarted, executionStopped, patchAccepted, patchRejected, type ExecutionEvent } from '../domain/events';
import { EMPTY_REPORT, withOutput, type RunReport } from '../domain/RunReport';
import type { AudioEngine, EngineEvent, IoFrame } from './AudioEngine';
import type { CpuMonitor } from './CpuMonitor';
import type { InputMonitor } from './InputMonitor';

/** Values by parameter id. */
export type TurnedParameters = Readonly<Record<string, DefaultValue>>;

/**
 * Starts and stops the engine for the loaded instrument and holds what the engine reports. The engine
 * plays the patch as it is edited. State changes happen synchronously; what a run reports after it was
 * stopped is ignored.
 */
export class ExecutionService {
  private readonly store = new StateStore<Execution>(NO_TARGET);
  public readonly execution: ReadableStore<Execution> = this.store;
  private readonly reportStore = new StateStore<RunReport>(EMPTY_REPORT);
  public readonly report: ReadableStore<RunReport> = this.reportStore;
  private readonly turnedStore = new StateStore<TurnedParameters>({});
  /** The parameters of the current run that play another value than the one they start at. */
  public readonly turned: ReadableStore<TurnedParameters> = this.turnedStore;
  private parameterStarts: ParameterStarts = {};
  /** Identifies the current run. */
  private latestRun = 0;
  /** The patch of the loaded instrument, saved or not; `null` until it is loaded. */
  private patch: string | null = null;

  private readonly engine: AudioEngine;
  private readonly inputs: InputMonitor;
  private readonly cpu: CpuMonitor;
  private readonly events: EventPublisher<ExecutionEvent>;

  constructor(
    engine: AudioEngine,
    inputs: InputMonitor,
    cpu: CpuMonitor,
    events: EventPublisher<ExecutionEvent>,
    incoming: EventSubscriber<InstrumentEvent | PatchingEvent>,
  ) {
    this.engine = engine;
    this.inputs = inputs;
    this.cpu = cpu;
    this.events = events;
    incoming.subscribe('InstrumentOpened', ({ instrument }) => this.switchTarget(instrument));
    incoming.subscribe('InstrumentClosed', () => this.switchTarget(null));
    incoming.subscribe('InstrumentUpdated', ({ instrument }) => this.retarget(instrument));
    incoming.subscribe('InstrumentSavedAs', ({ instrument }) => this.retarget(instrument));
    incoming.subscribe('PatchChanged', ({ patch, parameterStarts }) => this.changePatch(patch, parameterStarts));
  }

  public async toggle(): Promise<Result<Execution, ExecutionError>> {
    return isActive(this.store.get()) ? this.stop() : this.start();
  }

  /** Returns once the engine plays, or with `failed`; the report then says why. */
  public async start(): Promise<Result<Execution, ExecutionError>> {
    const starting = start(this.store.get());
    if (!starting.ok) return starting;

    const run = ++this.latestRun;
    this.reportStore.set(EMPTY_REPORT);
    this.turnedStore.set({});
    this.store.set(starting.value);
    try {
      const playing = this.engine.start(starting.value.target, (event) => {
        if (run === this.latestRun) this.receive(event);
      });
      // The engine starts with the saved patch, which edits may have left behind.
      if (this.patch !== null) this.engine.update(this.patch);
      await playing;
    } catch (error) {
      if (run !== this.latestRun) return err('not-running');
      this.fail(error instanceof Error ? error.message : String(error));
      return err('failed');
    }
    return run === this.latestRun ? this.started() : err('not-running');
  }

  public async stop(): Promise<Result<Execution, ExecutionError>> {
    const result = stop(this.store.get());
    if (!result.ok) return result;

    this.latestRun++;
    this.turnedStore.set({});
    this.store.set(result.value);
    this.events.publish(executionStopped(result.value.target));
    await this.engine.stop();
    return result;
  }

  /** Sets a parameter of the running instrument; the patch and its start value stay as they are. */
  public turnParameter(id: string, value: DefaultValue): void {
    if (this.store.get().status !== 'running') return;
    this.turnedStore.set({ ...this.turnedStore.get(), [id]: value });
    this.engine.setParameter(id, value);
  }

  /** Plays a few notes on the running instrument. */
  public playDemo(): void {
    if (this.store.get().status === 'running') this.engine.playDemo();
  }

  public onCpuLoad(listener: (load: number) => void): Unsubscribe {
    return this.cpu.onLoad(listener);
  }

  /**
   * The input side comes from the selected devices, running or not; the output side from the run.
   * MIDI input is also taken from the run, which may be the only one to have the port open.
   */
  public onIo(listener: (frame: IoFrame) => void): Unsubscribe {
    let audioIn = 0;
    let audioOut = 0;
    const unsubscribeInputs = this.inputs.onInput((input) => {
      audioIn = input.audioIn;
      listener({ audioIn, audioOut, midiIn: input.midiIn, midiOut: false });
    });
    const unsubscribeEngine = this.engine.onFrame((frame) => {
      audioOut = frame.audioOut;
      listener({ audioIn, audioOut, midiIn: frame.midiIn, midiOut: frame.midiOut });
    });
    return () => {
      unsubscribeInputs();
      unsubscribeEngine();
    };
  }

  private receive(event: EngineEvent) {
    const report = this.reportStore.get();
    if (event.type === 'output') this.reportStore.set(withOutput(report, event.line));
    else if (event.type === 'applied') this.accept();
    else if (event.type === 'rejected') this.reject(event.error);
    else this.fail(event.reason);
  }

  /* The name can have changed while the engine was starting. */
  private started(): Result<Execution, ExecutionError> {
    const current = this.store.get();
    if (current.status !== 'starting') return err('not-running');
    const running: Execution = { status: 'running', target: current.target };
    this.store.set(running);
    this.events.publish(executionStarted(running.target));
    // It can have rejected the patch before it was known to run.
    if (this.reportStore.get().rejection !== null) this.events.publish(patchRejected(running.target));
    return ok(running);
  }

  /* Only the change between rejected and played is published: editing passes through many invalid patches. */
  private reject(error: string) {
    const report = this.reportStore.get();
    this.reportStore.set({ ...report, rejection: error });
    const current = this.store.get();
    if (report.rejection === null && current.status === 'running') this.events.publish(patchRejected(current.target));
  }

  private accept() {
    const report = this.reportStore.get();
    this.reportStore.set({ ...report, rejection: null });
    const current = this.store.get();
    if (report.rejection !== null && current.status === 'running') this.events.publish(patchAccepted(current.target));
  }

  private changePatch(patch: string, parameterStarts: ParameterStarts) {
    this.forgetRestarted(parameterStarts);
    this.patch = patch;
    if (isActive(this.store.get())) this.engine.update(patch);
  }

  /* The engine keeps a turned value as long as the patch starts the parameter at the same one. */
  private forgetRestarted(parameterStarts: ParameterStarts) {
    const turned = Object.entries(this.turnedStore.get());
    const kept = turned.filter(([id]) => id in parameterStarts && parameterStarts[id] === this.parameterStarts[id]);
    this.parameterStarts = parameterStarts;
    if (kept.length < turned.length) this.turnedStore.set(Object.fromEntries(kept));
  }

  private fail(reason: string) {
    const current = this.store.get();
    if (!isActive(current)) return;
    this.latestRun++;
    this.turnedStore.set({});
    this.reportStore.set({ ...this.reportStore.get(), failure: reason });
    this.store.set(withTarget(current.target));
    this.events.publish(executionFailed(current.target));
  }

  /* Same instrument under a new name or location: keeps running. */
  private retarget({ name, location }: ExecutionTarget) {
    const current = this.store.get();
    if (current.status === 'no-target') return;
    this.store.set({ status: current.status, target: { name, location } });
  }

  private switchTarget(target: ExecutionTarget | null) {
    if (isActive(this.store.get())) void this.stop().catch((error: unknown) => console.error(error));
    this.patch = null;
    this.parameterStarts = {};
    this.turnedStore.set({});
    this.reportStore.set(EMPTY_REPORT);
    this.store.set(target ? withTarget({ name: target.name, location: target.location }) : NO_TARGET);
  }
}
