import type { Unsubscribe } from '../../shared/application/EventBus';
import type { AudioEngine, EngineEvent, IoFrame } from '../application/AudioEngine';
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
  | ({ type: 'io' } & IoEvent)
  | { type: 'exited'; reason: string };

interface IoEvent {
  audio_in: number;
  audio_out: number;
  midi_in: boolean;
  midi_out: boolean;
}

/** The devices to play on, by name; `null` is the system default for audio and no port for MIDI. */
export interface RunDevices {
  readonly audioOutput: string | null;
  readonly audioInput: string | null;
  readonly midiInput: string | null;
  readonly midiOutput: string | null;
}

const SILENCE: IoFrame = { audioIn: 0, audioOut: 0, midiIn: false, midiOut: false };

interface Run {
  readonly id: number;
  readonly listener: (event: EngineEvent) => void;
  playing: boolean;
  /** The patch to send once the instrument plays. */
  patch: string | null;
  /** The host answers every patch in order, first the saved one it starts with. */
  pendingReplies: number;
}

/**
 * The instrument played by `kahuna-compiler live`, which the backend runs as a process. It reports
 * levels and MIDI activity while something happens; the end of a run is followed by a silent frame.
 */
export class TauriAudioEngine implements AudioEngine {
  private readonly invoke: Invoke;
  private readonly openChannel: OpenChannel;
  /** The devices as selected now; a run keeps those it started with. */
  private readonly selectedDevices: () => RunDevices;
  private latestRun = 0;
  private current: Run | null = null;
  private readonly frameListeners = new Set<(frame: IoFrame) => void>();
  /** Settles once the backend has started the latest run, so that a stop cannot overtake it. */
  private spawned: Promise<unknown> = Promise.resolve();
  /** Settles once the backend has taken all patches and values, so that they cannot overtake each other. */
  private sent: Promise<unknown> = Promise.resolve();

  constructor(invoke: Invoke, openChannel: OpenChannel, selectedDevices: () => RunDevices) {
    this.invoke = invoke;
    this.openChannel = openChannel;
    this.selectedDevices = selectedDevices;
  }

  public start(target: ExecutionTarget, listener: (event: EngineEvent) => void): Promise<void> {
    const run: Run = { id: ++this.latestRun, listener, playing: false, patch: null, pendingReplies: 1 };
    this.current = run;
    this.emit(SILENCE);
    return new Promise((resolve, reject) => {
      const onEvent = this.openChannel<LiveEvent>((event) => {
        if (event.type === 'output') listener(event);
        else if (event.type === 'ready') {
          this.play(run);
          resolve();
        } else if (event.type === 'io') this.measure(run, event);
        else if (event.type !== 'exited') this.answer(run, event);
        else {
          if (run === this.current) this.emit(SILENCE);
          if (run.playing) listener({ type: 'ended', reason: event.reason });
          else reject(new Error(event.reason));
        }
      });
      this.spawned = this.invoke('live_start', { run: run.id, path: target.location, devices: this.selectedDevices(), onEvent })
        .catch(reject);
    });
  }

  public async stop(): Promise<void> {
    const run = this.latestRun;
    this.current = null;
    this.emit(SILENCE);
    await this.spawned;
    await this.invoke('live_stop', { run });
  }

  public update(patch: string): void {
    const run = this.current;
    if (!run) return;
    if (run.playing) this.send(run, patch);
    else run.patch = patch;
  }

  public setParameter(id: string, value: number | boolean): void {
    const run = this.current;
    if (!run?.playing) return;
    this.sent = this.sent
      .then(() => this.invoke('live_parameter', { run: run.id, id, value }))
      .catch((error: unknown) => console.error(error));
  }

  public playDemo(): void {
    const run = this.current;
    if (!run?.playing) return;
    void this.invoke('live_demo', { run: run.id }).catch((error: unknown) => console.error(error));
  }

  public onFrame(listener: (frame: IoFrame) => void): Unsubscribe {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  private play(run: Run) {
    run.playing = true;
    if (run.patch !== null) this.send(run, run.patch);
  }

  private send(run: Run, patch: string) {
    run.pendingReplies++;
    this.sent = this.sent
      .then(() => this.invoke('live_patch', { run: run.id, patch }))
      // What the backend has not taken gets no reply of the host.
      .catch((error: unknown) => this.answer(run, { type: 'rejected', error: String(error) }));
  }

  /* A run that is stopped or replaced can still have frames on the way. */
  private measure(run: Run, { audio_in, audio_out, midi_in, midi_out }: IoEvent) {
    if (run === this.current) this.emit({ audioIn: audio_in, audioOut: audio_out, midiIn: midi_in, midiOut: midi_out });
  }

  private emit(frame: IoFrame) {
    this.frameListeners.forEach((listener) => listener(frame));
  }

  /* A reply to a patch that a newer one has replaced says nothing about what is edited now. */
  private answer(run: Run, reply: Extract<EngineEvent, { type: 'applied' | 'rejected' }>) {
    run.pendingReplies--;
    if (run.pendingReplies === 0) run.listener(reply);
  }
}
