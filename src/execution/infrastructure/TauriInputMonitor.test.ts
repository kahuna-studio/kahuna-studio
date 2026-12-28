import { describe, expect, it } from 'vitest';
import { StateStore } from '../../shared/application/StateStore';
import type { InputLevels } from '../application/InputMonitor';
import type { OpenChannel, RunDevices } from './TauriAudioEngine';
import { TauriInputMonitor } from './TauriInputMonitor';

const devices: RunDevices = { audioOutput: null, audioInput: null, midiInput: 'Keys', midiOutput: null };

describe('TauriInputMonitor', () => {
  const calls: unknown[] = [];
  let report: (activity: unknown) => void = () => {};
  const openChannel = ((onMessage: (activity: unknown) => void) => {
    report = onMessage;
    return 'channel';
  }) as OpenChannel;
  const invoke = async <T>(command: string, args?: Record<string, unknown>) => {
    calls.push([command, args?.devices]);
    return undefined as T;
  };

  it('watches the selected devices, also after they change, and passes their activity on', () => {
    const selected = new StateStore(devices);
    const monitor = new TauriInputMonitor(invoke, openChannel, selected);
    const inputs: InputLevels[] = [];
    monitor.onInput((input) => inputs.push(input));

    selected.set({ ...devices, midiInput: 'Pads' });
    report({ audio_in: 0.5, midi_in: true });

    expect(calls).toEqual([
      ['monitor_inputs', devices],
      ['monitor_inputs', { ...devices, midiInput: 'Pads' }],
    ]);
    expect(inputs).toEqual([{ audioIn: 0.5, midiIn: true }]);
  });
});
