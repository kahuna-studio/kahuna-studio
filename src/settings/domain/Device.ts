/* Audio and MIDI devices the user can select in the settings. */

export const DEVICE_KINDS = ['audioOutput', 'audioInput', 'midiInput', 'midiOutput'] as const;

export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** The names of the devices that are available, by kind. */
export type DeviceLists = Record<DeviceKind, string[]>;

/** The selected device name per kind. `null` means the system default (for MIDI: no device). */
export type DeviceSelection = Record<DeviceKind, string | null>;

export const NO_DEVICES: DeviceLists = { audioOutput: [], audioInput: [], midiInput: [], midiOutput: [] };

export function isAvailable(lists: DeviceLists, kind: DeviceKind, name: string): boolean {
  return lists[kind].includes(name);
}
