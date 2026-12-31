import type { ExecutionTarget } from '../domain/Execution';
import type { Unsubscribe } from '../../shared/application/EventBus';

/** One measurement of the engine's inputs and outputs, emitted many times per second. */
export interface IoFrame {
  /** Peak level, 1 = full scale; values ≥ 1 clip. */
  audioIn: number;
  audioOut: number;
  /** MIDI activity since the previous frame. */
  midiIn: boolean;
  midiOut: boolean;
}

/** What a running engine reports. */
export type EngineEvent =
  /** A line of the engine's output, such as the progress of a build. */
  | { type: 'output'; line: string }
  /** The engine plays the patch. */
  | { type: 'applied' }
  /** The engine does not play the patch, one line per error. */
  | { type: 'rejected'; error: string }
  /** A started engine ended on its own. */
  | { type: 'ended'; reason: string };

/** Port: the real-time audio/MIDI engine. */
export interface AudioEngine {
  /**
   * Plays the saved patch of the target, replacing the previous run. Resolves once it plays, which can
   * take minutes; rejects with the reason if it cannot, also if it is stopped before.
   */
  start(target: ExecutionTarget, listener: (event: EngineEvent) => void): Promise<void>;
  stop(): Promise<void>;
  /**
   * Plays this patch, the text of a `patch.json`, in the current run; before it plays, once it does.
   * The listener of the run learns whether the latest patch is applied or rejected.
   */
  update(patch: string): void;
  /**
   * Sets a parameter of the patch that plays, if the instrument is playing. The value counts until a
   * patch starts the parameter at another one.
   */
  setParameter(id: string, value: number | boolean): void;
  /** Plays a few notes on the instrument, if it is playing. */
  playDemo(): void;
  onFrame(listener: (frame: IoFrame) => void): Unsubscribe;
}
