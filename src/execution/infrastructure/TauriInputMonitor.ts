import type { Unsubscribe } from '../../shared/application/EventBus';
import type { ReadableStore } from '../../shared/application/StateStore';
import type { InputLevels, InputMonitor } from '../application/InputMonitor';
import type { OpenChannel, RunDevices } from './TauriAudioEngine';
import type { Invoke } from './TauriCpuMonitor';

/** `InputActivity` of the backend. */
interface InputActivity {
  audio_in: number;
  midi_in: boolean;
}

/** The inputs that the backend watches, following the selection in the settings. */
export class TauriInputMonitor implements InputMonitor {
  private readonly invoke: Invoke;
  private readonly openChannel: OpenChannel;
  private readonly devices: ReadableStore<RunDevices>;
  private readonly listeners = new Set<(input: InputLevels) => void>();

  constructor(invoke: Invoke, openChannel: OpenChannel, devices: ReadableStore<RunDevices>) {
    this.invoke = invoke;
    this.openChannel = openChannel;
    this.devices = devices;
    devices.subscribe(() => this.watch());
    this.watch();
  }

  public onInput(listener: (input: InputLevels) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private watch() {
    const onInput = this.openChannel<InputActivity>(({ audio_in, midi_in }) =>
      this.listeners.forEach((listener) => listener({ audioIn: audio_in, midiIn: midi_in })));
    void this.invoke('monitor_inputs', { devices: this.devices.get(), onInput })
      .catch((error: unknown) => console.error(error));
  }
}
