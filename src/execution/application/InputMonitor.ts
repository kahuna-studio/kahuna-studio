import type { Unsubscribe } from '../../shared/application/EventBus';

/** What arrived at the selected inputs since the previous report. */
export interface InputLevels {
  /** Peak level, 1 = full scale; values ≥ 1 clip. */
  readonly audioIn: number;
  readonly midiIn: boolean;
}

/** Port: watches the selected audio and MIDI inputs, whether an instrument runs or not. */
export interface InputMonitor {
  onInput(listener: (input: InputLevels) => void): Unsubscribe;
}
