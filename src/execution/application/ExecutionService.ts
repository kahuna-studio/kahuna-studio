import type { EventPublisher, EventSubscriber, Unsubscribe } from '../../shared/application/EventBus';
import { StateStore, type ReadableStore } from '../../shared/application/StateStore';
import type { Result } from '../../shared/domain/Result';
import type { InstrumentEvent } from '../../instrument-management';
import { NO_TARGET, start, stop, withTarget, type Execution, type ExecutionError, type ExecutionTarget } from '../domain/Execution';
import { executionStarted, executionStopped, type ExecutionEvent } from '../domain/events';
import type { AudioEngine, SignalFrame } from './AudioEngine';
import type { CpuMonitor } from './CpuMonitor';

/**
 * Starts and stops the engine for the loaded instrument. State changes happen synchronously,
 * so events from instrument-management can never interleave with a pending engine call.
 */
export class ExecutionService {
  private readonly store = new StateStore<Execution>(NO_TARGET);
  public readonly execution: ReadableStore<Execution> = this.store;

  private readonly engine: AudioEngine;
  private readonly cpu: CpuMonitor;
  private readonly events: EventPublisher<ExecutionEvent>;

  constructor(
    engine: AudioEngine,
    cpu: CpuMonitor,
    events: EventPublisher<ExecutionEvent>,
    instrumentEvents: EventSubscriber<InstrumentEvent>,
  ) {
    this.engine = engine;
    this.cpu = cpu;
    this.events = events;
    instrumentEvents.subscribe('InstrumentOpened', ({ instrument }) => this.switchTarget(instrument));
    instrumentEvents.subscribe('InstrumentClosed', () => this.switchTarget(null));
    instrumentEvents.subscribe('InstrumentUpdated', ({ instrument }) => this.retarget(instrument));
    instrumentEvents.subscribe('InstrumentSavedAs', ({ instrument }) => this.retarget(instrument));
  }

  public async toggle(): Promise<Result<Execution, ExecutionError>> {
    return this.store.get().status === 'running' ? this.stop() : this.start();
  }

  public async start(): Promise<Result<Execution, ExecutionError>> {
    const result = start(this.store.get());
    if (!result.ok) return result;

    const { target } = result.value;
    this.store.set(result.value);
    try {
      await this.engine.start(target);
    } catch (error) {
      this.store.set(withTarget(target));
      throw error;
    }
    this.events.publish(executionStarted(target));
    return result;
  }

  public async stop(): Promise<Result<Execution, ExecutionError>> {
    const result = stop(this.store.get());
    if (!result.ok) return result;

    this.store.set(result.value);
    this.events.publish(executionStopped(result.value.target));
    await this.engine.stop();
    return result;
  }

  public onCpuLoad(listener: (load: number) => void): Unsubscribe {
    return this.cpu.onLoad(listener);
  }

  public onSignals(listener: (frame: SignalFrame) => void): Unsubscribe {
    return this.engine.onFrame(listener);
  }

  /* Same instrument under a new name or location: keeps running. */
  private retarget({ name, location }: ExecutionTarget) {
    const current = this.store.get();
    if (current.status === 'no-target') return;
    this.store.set({ status: current.status, target: { name, location } });
  }

  private switchTarget(target: ExecutionTarget | null) {
    const current = this.store.get();
    if (current.status === 'running') {
      this.store.set(withTarget(current.target));
      this.events.publish(executionStopped(current.target));
      this.engine.stop().catch((error: unknown) => console.error(error));
    }
    this.store.set(target ? withTarget({ name: target.name, location: target.location }) : NO_TARGET);
  }
}

