import type { DefaultValue } from '../../domain/Patch';

/** What the editor needs to turn the parameters of the instrument while it plays. */
export interface ParameterPlayer {
  /** Whether the instrument is playing. */
  playing: boolean;
  /** By parameter id: the values that differ from the start value. */
  values: Readonly<Record<string, DefaultValue>>;
  turn: (id: string, value: DefaultValue) => void;
}
