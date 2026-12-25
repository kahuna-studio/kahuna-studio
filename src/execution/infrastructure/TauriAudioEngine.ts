import type { Unsubscribe } from '../../shared/application/EventBus';
import type { AudioEngine, EngineEvent } from '../application/AudioEngine';
import type { ExecutionTarget } from '../domain/Execution';
import type { Invoke } from './TauriCpuMonitor';

/** Creates the argument through which a backend command streams messages (`Channel` of `@tauri-apps/api/core`). */
export type OpenChannel = <T>(onMessage: (message: T) => void) => unknown;

/** `LiveEvent` of the backend. */
type LiveEvent =
  | { type: 'output'; line: string }
  | { type: 'ready' }
  | { type: 'applied' }
  | { type: 'rejected'; error: string }
  | { type: 'exited'; reason: string };

/**
 * The instrument played by `kahuna-compiler live`, which the backend runs as a process. It reports
 * no levels and no MIDI activity, so there are no frames.
 */
export class TauriAudioEngine implements AudioEngine {
  private readonly invoke: Invoke;
  private readonly openChannel: OpenChannel;
  private latestRun = 0;
  /** Settles once the backend has started the latest run, so that a stop cannot overtake it. */
  private spawned: Promise<unknown> = Promise.resolve();

  constructor(invoke: Invoke, openChannel: OpenChannel) {
    this.invoke = invoke;
    this.openChannel = openChannel;
  }

  public start(target: ExecutionTarget, listener: (event: EngineEvent) => void): Promise<void> {
    const run = ++this.latestRun;
    return new Promise((resolve, reject) => {
      let playing = false;
      const onEvent = this.openChannel<LiveEvent>((event) => {
        if (event.type === 'ready') {
          playing = true;
          resolve();
        } else if (event.type !== 'exited') listener(event);
        else if (playing) listener({ type: 'ended', reason: event.reason });
        else reject(new Error(event.reason));
      });
      this.spawned = this.invoke('live_start', { run, path: target.location, onEvent }).catch(reject);
    });
  }

  public async stop(): Promise<void> {
    const run = this.latestRun;
    await this.spawned;
    await this.invoke('live_stop', { run });
  }

  public onFrame(): Unsubscribe {
    return () => {};
  }
}
