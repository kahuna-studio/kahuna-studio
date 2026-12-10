import type { Unsubscribe } from '../../shared/application/EventBus';
import type { ExecutionTarget } from '../domain/Execution';

/** One measurement of the engine's inputs and outputs, emitted many times per second. */
export interface SignalFrame {
  /** Peak level, 1 = full scale; values ≥ 1 clip. */
  audioIn: number;
  audioOut: number;
  /** MIDI activity since the previous frame. */
  midiIn: boolean;
  midiOut: boolean;
  /** 0–1. */
  cpuLoad: number;
}

/** Port: the real-time audio/MIDI engine. */
export interface AudioEngine {
  start(target: ExecutionTarget): Promise<void>;
  stop(): Promise<void>;
  onFrame(listener: (frame: SignalFrame) => void): Unsubscribe;
}
